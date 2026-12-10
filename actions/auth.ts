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
  loginSchema,
  registerSchema,
  resendOtpSchema,
  verifyOtpSchema,
} from "@/schemas/auth";
import type { ActionResult } from "@/types";

const OTP_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_SECONDS = 45;
const MAX_OTP_ATTEMPTS = 5;
const MAX_OTP_RESENDS = 5;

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

function hashOtpCode(email: string, otp: string): string {
  return crypto
    .createHmac("sha256", getOtpHmacSecret())
    .update(`${email.toLowerCase()}:${otp}`)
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
      .select("_id authProviders")
      .lean();
    if (existingUser) {
      const hasGoogleOnly =
        existingUser.authProviders?.includes("google") &&
        !existingUser.authProviders?.includes("credentials");
      return {
        success: false,
        error: hasGoogleOnly
          ? "This email is already linked to Google Sign-In. Please sign in with Google."
          : "An account with this email already exists. Try signing in instead.",
      };
    }

    const existingOtp = await EmailOtp.findOne({ email });
    if (existingOtp) {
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
    const otpHash = hashOtpCode(email, otpCode);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + OTP_TTL_MS);

    await sendOtpVerificationEmail({
      toEmail: email,
      recipientName: parsed.data.name,
      otpCode,
    });

    const isFreshWindow =
      !existingOtp || new Date(existingOtp.expiresAt).getTime() <= now.getTime();

    await EmailOtp.findOneAndUpdate(
      { email },
      {
        $set: {
          email,
          name: parsed.data.name,
          roleTitle: parsed.data.roleTitle || "Freelance developer",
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
        expiresInMinutes: 10,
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
    if (!pending || new Date(pending.expiresAt).getTime() <= Date.now()) {
      return {
        success: false,
        error:
          "Your verification session has expired. Please go back and submit your details again.",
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
    const otpHash = hashOtpCode(email, otpCode);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + OTP_TTL_MS);

    await sendOtpVerificationEmail({
      toEmail: email,
      recipientName: pending.name,
      otpCode,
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
    if (!pending) {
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
        error: "That code has expired. Please request a fresh verification code.",
      };
    }

    if (pending.attempts >= MAX_OTP_ATTEMPTS) {
      return {
        success: false,
        error:
          "Too many incorrect attempts. Request a new code or restart signup.",
      };
    }

    const candidateHash = hashOtpCode(email, parsed.data.otp);
    if (!timingSafeHexEqual(candidateHash, pending.otpHash)) {
      pending.attempts += 1;
      await pending.save();
      const remaining = Math.max(0, MAX_OTP_ATTEMPTS - pending.attempts);
      return {
        success: false,
        error:
          remaining > 0
            ? `Incorrect code. ${remaining} attempt${
                remaining === 1 ? "" : "s"
              } remaining.`
            : "Too many incorrect attempts. Please request a new verification code.",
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
      roleTitle: pending.roleTitle || "Freelance developer",
      authProviders: ["credentials"],
      emailVerified: true,
      onboardingCompleted: false,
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

export async function loginAction(
  input: unknown
): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    const firstError =
      parsed.error.issues[0]?.message ?? "Invalid credentials.";
    return { success: false, error: firstError };
  }

  try {
    await connectDB();
    const email = parsed.data.email.toLowerCase();
    const existing = await User.findOne({ email })
      .select("+passwordHash onboardingCompleted authProviders")
      .lean();

    if (
      existing &&
      !existing.passwordHash &&
      existing.authProviders?.includes("google")
    ) {
      return {
        success: false,
        error:
          "This account uses Google Sign-In. Please click Continue with Google.",
      };
    }

    await signIn("credentials", {
      email,
      password: parsed.data.password,
      redirect: false,
    });

    const redirectTo =
      existing?.onboardingCompleted === false ? "/onboarding" : "/dashboard";

    return { success: true, data: { redirectTo } };
  } catch (err) {
    if (err instanceof AuthError) {
      if (err.type === "CredentialsSignin") {
        return { success: false, error: "Invalid email or password." };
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
    const user = await User.findOne({
      $or: [{ email: verified.email }, { firebaseUid: verified.uid }],
    })
      .select("onboardingCompleted")
      .lean();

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
