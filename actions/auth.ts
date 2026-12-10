"use server";

import crypto from "crypto";
import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { connectDB } from "@/lib/db";
import { signIn, signOut } from "@/lib/auth";
import { verifyFirebaseIdToken } from "@/lib/firebase-verify";
import { createOtpLoginAssertion } from "@/lib/otp-assertion";
import { sendOtpVerificationEmail } from "@/lib/otp-mailer";
import { EmailOtp } from "@/models/EmailOtp";
import { User } from "@/models/User";
import {
  forgotPasswordRequestSchema,
  forgotPasswordResetSchema,
  loginSchema,
  registerSchema,
  resendOtpSchema,
  verifyOtpSchema,
} from "@/schemas/auth";
import type { ActionResult } from "@/types";

const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const RESEND_COOLDOWN_SECONDS = 45;
const MAX_OTP_ATTEMPTS = 3;
const MAX_OTP_RESENDS = 5;
const MAX_PASSWORD_ATTEMPTS = 3;

function getOtpHmacSecret(): string {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET is required for OTP verification.");
  }
  return secret;
}

function generateSixDigitOtp(): string {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
}

function hashOtpCode(
  email: string,
  otp: string,
  purpose: "register" | "reset-password"
): string {
  return crypto
    .createHmac("sha256", getOtpHmacSecret())
    .update(`${purpose}:${email.toLowerCase()}:${otp}`)
    .digest("hex");
}

function timingSafeHexEqual(a: string, b: string): boolean {
  try {
    const bufA = Buffer.from(a, "hex");
    const bufB = Buffer.from(b, "hex");
    if (bufA.length === 0 || bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

function getCooldownRemainingSeconds(lastSentAt: Date): number {
  const elapsedMs = Date.now() - new Date(lastSentAt).getTime();
  const remainingMs = RESEND_COOLDOWN_SECONDS * 1000 - elapsedMs;
  return remainingMs > 0 ? Math.ceil(remainingMs / 1000) : 0;
}

function formatLockRemaining(lockUntil: Date): string {
  const remainingSec = Math.max(
    1,
    Math.ceil((new Date(lockUntil).getTime() - Date.now()) / 1000)
  );
  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  if (mins > 0) {
    return `${mins}m ${secs}s`;
  }
  return `${secs}s`;
}

export async function requestRegistrationOtpAction(
  input: unknown
): Promise<
  ActionResult<{
    email: string;
    expiresInMinutes: number;
    cooldownSeconds: number;
  }>
> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid registration details.",
    };
  }

  try {
    await connectDB();
    const email = parsed.data.email.toLowerCase();

    const existingUser = await User.findOne({ email })
      .select("+passwordHash authProviders")
      .lean();
    if (existingUser) {
      const hasGoogleOnly =
        !existingUser.passwordHash &&
        existingUser.authProviders?.includes("google");
      const hasBoth =
        Boolean(existingUser.passwordHash) &&
        existingUser.authProviders?.includes("google");
      return {
        success: false,
        error: hasGoogleOnly
          ? "This email is already registered with Google Sign-In. Go to Sign in and click Continue with Google."
          : hasBoth
          ? "This email is already registered. Sign in with your password or Continue with Google."
          : "This email is already registered. Sign in with your password or reset it via Forgot password.",
      };
    }

    const existingOtp = await EmailOtp.findOne({ email });
    if (existingOtp && existingOtp.purpose === "register") {
      const waitSeconds = getCooldownRemainingSeconds(existingOtp.lastSentAt);
      if (waitSeconds > 0) {
        return {
          success: false,
          error: `A code was just sent. Please wait ${waitSeconds}s before requesting another.`,
        };
      }
      if (
        existingOtp.resendCount >= MAX_OTP_RESENDS &&
        new Date(existingOtp.expiresAt).getTime() > Date.now()
      ) {
        return {
          success: false,
          error:
            "Too many verification codes requested recently. Please try again in a few minutes.",
        };
      }
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const otpCode = generateSixDigitOtp();
    const otpHash = hashOtpCode(email, otpCode, "register");
    const now = new Date();
    const expiresAt = new Date(now.getTime() + OTP_TTL_MS);

    await sendOtpVerificationEmail({
      toEmail: email,
      recipientName: parsed.data.name,
      otpCode,
      purpose: "register",
    });

    const isFreshWindow =
      !existingOtp ||
      existingOtp.purpose !== "register" ||
      new Date(existingOtp.expiresAt).getTime() <= now.getTime();

    await EmailOtp.findOneAndUpdate(
      { email },
      {
        $set: {
          email,
          purpose: "register",
          name: parsed.data.name,
          roleTitle: parsed.data.roleTitle || "",
          passwordHash,
          otpHash,
          attempts: 0,
          resendCount: isFreshWindow
            ? 0
            : (existingOtp?.resendCount ?? 0) + 1,
          lastSentAt: now,
          expiresAt,
        },
      },
      { upsert: true, new: true }
    );

    return {
      success: true,
      data: {
        email,
        expiresInMinutes: 5,
        cooldownSeconds: RESEND_COOLDOWN_SECONDS,
      },
    };
  } catch (err) {
    console.error("requestRegistrationOtpAction error:", err);
    return {
      success: false,
      error:
        err instanceof Error && err.message
          ? err.message
          : "Unable to send verification code right now. Please try again.",
    };
  }
}

export async function resendRegistrationOtpAction(
  input: unknown
): Promise<ActionResult<{ cooldownSeconds: number }>> {
  const parsed = resendOtpSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Valid email is required.",
    };
  }

  try {
    await connectDB();
    const email = parsed.data.email.toLowerCase();

    const pending = await EmailOtp.findOne({ email });
    if (
      !pending ||
      pending.purpose !== "register" ||
      new Date(pending.expiresAt).getTime() <= Date.now()
    ) {
      return {
        success: false,
        error:
          "Your 5-minute verification code has expired. Please go back and submit your details again.",
      };
    }

    const waitSeconds = getCooldownRemainingSeconds(pending.lastSentAt);
    if (waitSeconds > 0) {
      return {
        success: false,
        error: `Please wait ${waitSeconds}s before resending a new code.`,
      };
    }

    if (pending.resendCount >= MAX_OTP_RESENDS) {
      return {
        success: false,
        error:
          "Maximum resend limit reached for this session. Please restart signup after a few minutes.",
      };
    }

    const otpCode = generateSixDigitOtp();
    const otpHash = hashOtpCode(email, otpCode, "register");
    const now = new Date();
    const expiresAt = new Date(now.getTime() + OTP_TTL_MS);

    await sendOtpVerificationEmail({
      toEmail: email,
      recipientName: pending.name,
      otpCode,
      purpose: "register",
    });

    pending.otpHash = otpHash;
    pending.attempts = 0;
    pending.resendCount += 1;
    pending.lastSentAt = now;
    pending.expiresAt = expiresAt;
    await pending.save();

    return {
      success: true,
      data: { cooldownSeconds: RESEND_COOLDOWN_SECONDS },
    };
  } catch (err) {
    console.error("resendRegistrationOtpAction error:", err);
    return {
      success: false,
      error:
        err instanceof Error && err.message
          ? err.message
          : "Could not resend verification code right now.",
    };
  }
}

export async function verifyRegistrationOtpAction(
  input: unknown
): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = verifyOtpSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ??
        "Enter the 6-digit verification code.",
    };
  }

  try {
    await connectDB();
    const email = parsed.data.email.toLowerCase();

    const pending = await EmailOtp.findOne({ email });
    if (!pending || pending.purpose !== "register") {
      return {
        success: false,
        error:
          "No pending verification code found for this email. Please restart registration.",
      };
    }

    if (new Date(pending.expiresAt).getTime() <= Date.now()) {
      await EmailOtp.deleteOne({ _id: pending._id });
      return {
        success: false,
        error:
          "That 5-minute code has expired. Please restart registration to get a fresh code.",
      };
    }

    if (pending.attempts >= MAX_OTP_ATTEMPTS) {
      return {
        success: false,
        error:
          "3 wrong OTP attempts reached. Request a fresh verification code to continue.",
      };
    }

    const candidateHash = hashOtpCode(email, parsed.data.otp, "register");
    if (!timingSafeHexEqual(candidateHash, pending.otpHash)) {
      pending.attempts += 1;
      await pending.save();
      const remaining = Math.max(0, MAX_OTP_ATTEMPTS - pending.attempts);
      return {
        success: false,
        error:
          remaining > 0
            ? `Incorrect OTP. ${remaining} attempt${
                remaining === 1 ? "" : "s"
              } remaining.`
            : "3 wrong OTP attempts reached. Click Resend code after cooldown or go back.",
      };
    }

    const existingUser = await User.findOne({ email }).select("_id").lean();
    if (existingUser) {
      await EmailOtp.deleteOne({ _id: pending._id });
      return {
        success: false,
        error: "An account with this email already exists. Please sign in.",
      };
    }

    const created = await User.create({
      name: pending.name,
      email: pending.email,
      passwordHash: pending.passwordHash,
      roleTitle: pending.roleTitle || "",
      authProviders: ["credentials"],
      emailVerified: true,
      onboardingCompleted: false,
      failedLoginAttempts: 0,
      lockUntil: null,
    });

    await EmailOtp.deleteOne({ _id: pending._id });

    const assertion = createOtpLoginAssertion(created._id.toString());
    await signIn("internal-otp-verified", {
      assertion,
      redirect: false,
    });

    return {
      success: true,
      data: { redirectTo: "/onboarding" },
    };
  } catch (err) {
    if (err instanceof AuthError) {
      return {
        success: false,
        error: "Account verified, please sign in with your new password.",
      };
    }
    console.error("verifyRegistrationOtpAction error:", err);
    return {
      success: false,
      error: "Unable to complete verification right now. Please try again.",
    };
  }
}

export async function requestPasswordResetOtpAction(
  input: unknown
): Promise<
  ActionResult<{
    email: string;
    expiresInMinutes: number;
    cooldownSeconds: number;
  }>
> {
  const parsed = forgotPasswordRequestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? "Enter your registered email address.",
    };
  }

  try {
    await connectDB();
    const email = parsed.data.email.toLowerCase();

    const user = await User.findOne({ email })
      .select("+passwordHash name authProviders")
      .lean();

    if (!user) {
      return {
        success: false,
        error:
          "No account found with this email address. Please create a free account first.",
      };
    }

    // Strict user requirement: Google Sign-In-only users without a password cannot reset via Forgot Password OTP.
    if (!user.passwordHash) {
      return {
        success: false,
        error:
          "This email uses Google Sign-In and does not have a password set. Sign in with Continue with Google (you can optionally set a backup password inside Settings).",
      };
    }

    const existingOtp = await EmailOtp.findOne({ email });
    if (existingOtp && existingOtp.purpose === "reset-password") {
      const waitSeconds = getCooldownRemainingSeconds(existingOtp.lastSentAt);
      if (waitSeconds > 0) {
        return {
          success: false,
          error: `A reset code was just sent. Wait ${waitSeconds}s before requesting another.`,
        };
      }
      if (
        existingOtp.resendCount >= MAX_OTP_RESENDS &&
        new Date(existingOtp.expiresAt).getTime() > Date.now()
      ) {
        return {
          success: false,
          error:
            "Too many password reset codes requested recently. Please wait a few minutes.",
        };
      }
    }

    const otpCode = generateSixDigitOtp();
    const otpHash = hashOtpCode(email, otpCode, "reset-password");
    const now = new Date();
    const expiresAt = new Date(now.getTime() + OTP_TTL_MS);

    await sendOtpVerificationEmail({
      toEmail: user.email,
      recipientName: user.name || "Freelancer",
      otpCode,
      purpose: "reset-password",
    });

    const isFreshWindow =
      !existingOtp ||
      existingOtp.purpose !== "reset-password" ||
      new Date(existingOtp.expiresAt).getTime() <= now.getTime();

    await EmailOtp.findOneAndUpdate(
      { email: user.email },
      {
        $set: {
          email: user.email,
          purpose: "reset-password",
          name: user.name || "",
          roleTitle: "",
          passwordHash: "",
          otpHash,
          attempts: 0,
          resendCount: isFreshWindow
            ? 0
            : (existingOtp?.resendCount ?? 0) + 1,
          lastSentAt: now,
          expiresAt,
        },
      },
      { upsert: true, new: true }
    );

    return {
      success: true,
      data: {
        email: user.email,
        expiresInMinutes: 5,
        cooldownSeconds: RESEND_COOLDOWN_SECONDS,
      },
    };
  } catch (err) {
    console.error("requestPasswordResetOtpAction error:", err);
    return {
      success: false,
      error:
        err instanceof Error && err.message
          ? err.message
          : "Unable to send password reset code right now.",
    };
  }
}

export async function resendPasswordResetOtpAction(
  input: unknown
): Promise<ActionResult<{ cooldownSeconds: number }>> {
  const parsed = resendOtpSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Valid email is required.",
    };
  }

  try {
    await connectDB();
    const email = parsed.data.email.toLowerCase();

    const user = await User.findOne({ email })
      .select("+passwordHash name")
      .lean();
    if (!user || !user.passwordHash) {
      return {
        success: false,
        error:
          "This account cannot receive a password reset OTP. Please sign in with Google.",
      };
    }

    const pending = await EmailOtp.findOne({ email });
    if (
      !pending ||
      pending.purpose !== "reset-password" ||
      new Date(pending.expiresAt).getTime() <= Date.now()
    ) {
      return {
        success: false,
        error:
          "Your 5-minute reset code has expired. Please enter your email again to request a new code.",
      };
    }

    const waitSeconds = getCooldownRemainingSeconds(pending.lastSentAt);
    if (waitSeconds > 0) {
      return {
        success: false,
        error: `Please wait ${waitSeconds}s before resending a new code.`,
      };
    }

    if (pending.resendCount >= MAX_OTP_RESENDS) {
      return {
        success: false,
        error: "Maximum resend limit reached. Please wait a few minutes.",
      };
    }

    const otpCode = generateSixDigitOtp();
    const otpHash = hashOtpCode(email, otpCode, "reset-password");
    const now = new Date();
    const expiresAt = new Date(now.getTime() + OTP_TTL_MS);

    await sendOtpVerificationEmail({
      toEmail: user.email,
      recipientName: user.name || "Freelancer",
      otpCode,
      purpose: "reset-password",
    });

    pending.otpHash = otpHash;
    pending.attempts = 0;
    pending.resendCount += 1;
    pending.lastSentAt = now;
    pending.expiresAt = expiresAt;
    await pending.save();

    return {
      success: true,
      data: { cooldownSeconds: RESEND_COOLDOWN_SECONDS },
    };
  } catch (err) {
    console.error("resendPasswordResetOtpAction error:", err);
    return {
      success: false,
      error:
        err instanceof Error && err.message
          ? err.message
          : "Could not resend password reset code.",
    };
  }
}

export async function verifyResetOtpAndChangePasswordAction(
  input: unknown
): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = forgotPasswordResetSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? "Invalid password reset details.",
    };
  }

  try {
    await connectDB();
    const email = parsed.data.email.toLowerCase();

    const pending = await EmailOtp.findOne({ email });
    if (!pending || pending.purpose !== "reset-password") {
      return {
        success: false,
        error:
          "No active password reset code found for this email. Request a fresh code.",
      };
    }

    if (new Date(pending.expiresAt).getTime() <= Date.now()) {
      await EmailOtp.deleteOne({ _id: pending._id });
      return {
        success: false,
        error:
          "That 5-minute reset code has expired. Please request a fresh code.",
      };
    }

    if (pending.attempts >= MAX_OTP_ATTEMPTS) {
      return {
        success: false,
        error:
          "3 wrong OTP attempts reached. Request a new code before trying again.",
      };
    }

    const candidateHash = hashOtpCode(
      email,
      parsed.data.otp,
      "reset-password"
    );
    if (!timingSafeHexEqual(candidateHash, pending.otpHash)) {
      pending.attempts += 1;
      await pending.save();
      const remaining = Math.max(0, MAX_OTP_ATTEMPTS - pending.attempts);
      return {
        success: false,
        error:
          remaining > 0
            ? `Incorrect OTP. ${remaining} attempt${
                remaining === 1 ? "" : "s"
              } remaining.`
            : "3 wrong OTP attempts reached. Request a fresh code to continue.",
      };
    }

    const user = await User.findOne({ email }).select("+passwordHash");
    if (!user || !user.passwordHash) {
      await EmailOtp.deleteOne({ _id: pending._id });
      return {
        success: false,
        error:
          "This account uses Google Sign-In and cannot be reset via password OTP.",
      };
    }

    const nextHash = await bcrypt.hash(parsed.data.password, 12);
    const providers = new Set(user.authProviders ?? []);
    providers.add("credentials");

    user.passwordHash = nextHash;
    user.authProviders = Array.from(providers) as ("credentials" | "google")[];
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    await user.save();

    await EmailOtp.deleteOne({ _id: pending._id });

    return {
      success: true,
      data: { redirectTo: "/login?reset=1" },
    };
  } catch (err) {
    console.error("verifyResetOtpAndChangePasswordAction error:", err);
    return {
      success: false,
      error: "Unable to reset password right now. Please try again.",
    };
  }
}

export async function loginAction(
  input: unknown
): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    const firstError =
      parsed.error.issues[0]?.message ?? "Invalid credentials.";
    return { success: false, error: firstError };
  }

  await connectDB();
  const email = parsed.data.email.toLowerCase();
  const existing = await User.findOne({ email })
    .select("+passwordHash onboardingCompleted authProviders lockUntil failedLoginAttempts")
    .lean();

  if (!existing) {
    return {
      success: false,
      error:
        "No account found with this email address. Create a free account first.",
    };
  }

  if (!existing.passwordHash) {
    return {
      success: false,
      error:
        "This email is registered with Google Sign-In (no password set yet). Click Continue with Google below, or set a backup password inside Settings later.",
    };
  }

  if (
    existing.lockUntil &&
    new Date(existing.lockUntil).getTime() > Date.now()
  ) {
    return {
      success: false,
      error: `Account temporarily locked after 3 wrong password attempts. Try again in ${formatLockRemaining(
        existing.lockUntil
      )}, reset via Forgot password, or sign in with Google.`,
    };
  }

  try {
    await signIn("credentials", {
      email,
      password: parsed.data.password,
      redirect: false,
    });

    return { success: true, data: { redirectTo: "/dashboard" } };
  } catch (err) {
    if (err instanceof AuthError) {
      if (err.type === "CredentialsSignin") {
        const after = await User.findOne({ email })
          .select("failedLoginAttempts lockUntil")
          .lean();

        if (
          after?.lockUntil &&
          new Date(after.lockUntil).getTime() > Date.now()
        ) {
          return {
            success: false,
            error:
              "Account locked for 15 minutes after 3 wrong password attempts. Reset via Forgot password or use Continue with Google.",
          };
        }

        const attemptsUsed = after?.failedLoginAttempts ?? 1;
        const remaining = Math.max(1, MAX_PASSWORD_ATTEMPTS - attemptsUsed);
        return {
          success: false,
          error: `Incorrect password. ${remaining} attempt${
            remaining === 1 ? "" : "s"
          } remaining before a 15-minute lock.`,
        };
      }
      return {
        success: false,
        error: "Authentication failed. Please try again.",
      };
    }
    console.error("loginAction error:", err);
    return {
      success: false,
      error: "Unable to sign in right now. Please try again.",
    };
  }
}

export async function loginWithGoogleTokenAction(
  idToken: string
): Promise<ActionResult<{ redirectTo: string }>> {
  if (!idToken || typeof idToken !== "string") {
    return {
      success: false,
      error: "Missing Google authentication token.",
    };
  }

  try {
    const verified = await verifyFirebaseIdToken(idToken);
    await signIn("firebase-google", {
      idToken,
      redirect: false,
    });

    await connectDB();
    const user =
      (await User.findOne({ email: verified.email })
        .select("onboardingCompleted")
        .lean()) ??
      (await User.findOne({ firebaseUid: verified.uid })
        .select("onboardingCompleted")
        .lean());

    const redirectTo =
      user?.onboardingCompleted === false ? "/onboarding" : "/dashboard";

    return { success: true, data: { redirectTo } };
  } catch (err) {
    if (err instanceof AuthError) {
      return {
        success: false,
        error: "Google sign-in could not establish a session. Please try again.",
      };
    }
    console.error("loginWithGoogleTokenAction error:", err);
    return {
      success: false,
      error:
        err instanceof Error && err.message
          ? err.message
          : "Google sign-in failed. Please try again.",
    };
  }
}

export async function logoutSessionAction(): Promise<{ ok: true }> {
  await signOut({ redirect: false });
  return { ok: true };
}

export async function logoutAction(): Promise<void> {
  await signOut({ redirect: false });
  redirect("/login");
}
