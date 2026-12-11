"use server";

import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { revalidatePath } from "next/cache";
import { auth, signOut } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Activity } from "@/models/Activity";
import { Client } from "@/models/Client";
import { Deliverable } from "@/models/Deliverable";
import { EmailOtp } from "@/models/EmailOtp";
import { Payment } from "@/models/Payment";
import { Project } from "@/models/Project";
import { Task } from "@/models/Task";
import { User, type AuthProviderKind } from "@/models/User";
import { changePasswordSchema, deleteAccountSchema } from "@/schemas/auth";
import type { OnboardingProfileDTO } from "@/actions/onboarding";
import type { ActionResult } from "@/types";

export interface SettingsPageDataDTO extends OnboardingProfileDTO {
  hasPassword: boolean;
}

async function getAuthenticatedUserId(): Promise<string | null> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
    return null;
  }
  return userId;
}

export async function getSettingsPageDataAction(): Promise<
  ActionResult<SettingsPageDataDTO>
> {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  try {
    await connectDB();
    const user = await User.findById(userId)
      .select(
        "+passwordHash name email roleTitle studioName services experienceLevel preferredCurrency typicalProjectRate bio onboardingCompleted authProviders"
      )
      .lean();

    if (!user) {
      return { success: false, error: "Account not found." };
    }

    return {
      success: true,
      data: {
        name: user.name,
        email: user.email,
        roleTitle: user.roleTitle || "",
        studioName: user.studioName || "",
        services: user.services ?? [],
        experienceLevel: user.experienceLevel || "Mid-Senior (3–6 yrs)",
        preferredCurrency: user.preferredCurrency || "INR",
        typicalProjectRate: user.typicalProjectRate || "",
        bio: user.bio || "",
        onboardingCompleted: user.onboardingCompleted !== false,
        authProviders: (user.authProviders ?? ["credentials"]) as AuthProviderKind[],
        hasPassword: Boolean(user.passwordHash),
      },
    };
  } catch (err) {
    console.error("getSettingsPageDataAction error:", err);
    return {
      success: false,
      error: "Unable to load account settings right now.",
    };
  }
}

export async function updatePasswordInSettingsAction(
  input: unknown
): Promise<
  ActionResult<{
    hasPassword: boolean;
    authProviders: AuthProviderKind[];
    mode: "set" | "changed";
  }>
> {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid password details.",
    };
  }

  try {
    await connectDB();
    const user = await User.findById(userId).select(
      "+passwordHash authProviders failedLoginAttempts lockUntil"
    );

    if (!user) {
      return { success: false, error: "Account not found." };
    }

    const hadPassword = Boolean(user.passwordHash);

    if (hadPassword && user.passwordHash) {
      const current = parsed.data.currentPassword?.trim() ?? "";
      if (!current) {
        return {
          success: false,
          error: "Enter your current password to confirm the change.",
        };
      }
      const matches = await bcrypt.compare(current, user.passwordHash);
      if (!matches) {
        return {
          success: false,
          error: "Current password is incorrect.",
        };
      }
      if (current === parsed.data.newPassword) {
        return {
          success: false,
          error: "Choose a new password different from your current password.",
        };
      }
    }

    const nextHash = await bcrypt.hash(parsed.data.newPassword, 12);
    const providers = new Set(user.authProviders ?? []);
    providers.add("credentials");

    user.passwordHash = nextHash;
    user.authProviders = Array.from(providers) as AuthProviderKind[];
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    await user.save();

    revalidatePath("/settings");
    revalidatePath("/profile");

    return {
      success: true,
      data: {
        hasPassword: true,
        authProviders: user.authProviders,
        mode: hadPassword ? "changed" : "set",
      },
    };
  } catch (err) {
    console.error("updatePasswordInSettingsAction error:", err);
    return {
      success: false,
      error: "Unable to update password right now. Please try again.",
    };
  }
}

export async function deleteAccountAction(
  input: unknown
): Promise<ActionResult<{ redirectTo: string }>> {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  const parsed = deleteAccountSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ??
        "Type DELETE exactly to confirm permanent account deletion.",
    };
  }

  try {
    await connectDB();
    const objectId = new mongoose.Types.ObjectId(userId);
    const user = await User.findById(objectId).select("email").lean();

    if (!user) {
      return { success: false, error: "Account not found." };
    }

    await Promise.all([
      Activity.deleteMany({ userId: objectId }),
      Task.deleteMany({ userId: objectId }),
      Deliverable.deleteMany({ userId: objectId }),
      Payment.deleteMany({ userId: objectId }),
      Project.deleteMany({ userId: objectId }),
      Client.deleteMany({ userId: objectId }),
      EmailOtp.deleteMany({ email: user.email }),
    ]);

    await User.findByIdAndDelete(objectId);
    await signOut({ redirect: false });

    return {
      success: true,
      data: { redirectTo: "/login?deleted=1" },
    };
  } catch (err) {
    console.error("deleteAccountAction error:", err);
    return {
      success: false,
      error: "Unable to delete your account right now. Please try again.",
    };
  }
}
