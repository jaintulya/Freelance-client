"use server";

import mongoose from "mongoose";
import { revalidatePath } from "next/cache";
import { auth, unstable_update } from "@/lib/auth";
import { AiConfigError, generateValidatedAiJson } from "@/lib/ai-client";
import { connectDB } from "@/lib/db";
import { User, type AuthProviderKind } from "@/models/User";
import {
  aiPolishProfileInputSchema,
  aiPolishProfileOutputSchema,
  onboardingSchema,
  type AiPolishProfileOutput,
} from "@/schemas/auth";
import type { ActionResult } from "@/types";

export interface OnboardingProfileDTO {
  name: string;
  email: string;
  roleTitle: string;
  studioName: string;
  services: string[];
  experienceLevel: string;
  preferredCurrency: string;
  typicalProjectRate: string;
  bio: string;
  onboardingCompleted: boolean;
  authProviders: AuthProviderKind[];
}

async function getAuthenticatedUserId(): Promise<string | null> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
    return null;
  }
  return userId;
}

export async function getOnboardingProfileAction(): Promise<
  ActionResult<OnboardingProfileDTO>
> {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  try {
    await connectDB();
    const user = await User.findById(userId)
      .select(
        "name email roleTitle studioName services experienceLevel preferredCurrency typicalProjectRate bio onboardingCompleted authProviders"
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
        authProviders: user.authProviders ?? ["credentials"],
      },
    };
  } catch (err) {
    console.error("getOnboardingProfileAction error:", err);
    return {
      success: false,
      error: "Unable to load your profile right now.",
    };
  }
}

export async function aiPolishOnboardingProfileAction(
  input: unknown
): Promise<ActionResult<AiPolishProfileOutput>> {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  const parsed = aiPolishProfileInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ??
        "Share a quick sentence about your freelance work first.",
    };
  }

  try {
    const currency = parsed.data.preferredCurrency || "INR";

    const systemPrompt = [
      "You are an editorial brand strategist helping an independent freelancer sharpen their client positioning.",
      "Respond ONLY with valid JSON matching this exact structure:",
      "{",
      '  "roleTitle": "Concise 2-5 word title, e.g. Full-Stack Product Engineer",',
      '  "studioNameSuggestion": "Clean solo studio or practice name (or empty string if none fits)",',
      '  "services": ["3 to 6 crisp client-ready service tags"],',
      `  "typicalProjectRate": "Realistic project range formatted cleanly with ${currency}, e.g. ${currency === "INR" ? "₹80,000 – ₹2,20,000 / project" : "$3,000 – $8,500 / project"}",`,
      '  "bio": "2-3 polished first-person sentences describing what you build, who you help, and the outcomes you deliver."',
      "}",
      "Keep tone calm, assured, executive, and jargon-free. Do not use emojis.",
    ].join("\n");

    const userPrompt = [
      `Freelancer rough notes: ${parsed.data.roughWorkNotes}`,
      `Preferred billing currency: ${currency}`,
    ].join("\n");

    const polished = await generateValidatedAiJson(
      systemPrompt,
      userPrompt,
      aiPolishProfileOutputSchema
    );

    return { success: true, data: polished };
  } catch (err) {
    if (err instanceof AiConfigError) {
      return { success: false, error: err.message };
    }
    console.error("aiPolishOnboardingProfileAction error:", err);
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "AI profile assist could not complete right now.",
    };
  }
}

export async function saveOnboardingProfileAction(
  input: unknown
): Promise<
  ActionResult<{
    redirectTo: string;
    profile: { name: string; roleTitle: string; onboardingCompleted: boolean };
  }>
> {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ??
        "Please complete the required profile details.",
    };
  }

  try {
    await connectDB();

    const cleanedServices = Array.from(
      new Set(parsed.data.services.map((s) => s.trim()).filter(Boolean))
    ).slice(0, 10);

    if (cleanedServices.length === 0) {
      return {
        success: false,
        error: "Select or add at least one freelance service.",
      };
    }

    const updated = await User.findByIdAndUpdate(
      userId,
      {
        $set: {
          name: parsed.data.name,
          roleTitle: parsed.data.roleTitle,
          studioName: parsed.data.studioName,
          services: cleanedServices,
          experienceLevel: parsed.data.experienceLevel,
          preferredCurrency: parsed.data.preferredCurrency,
          typicalProjectRate: parsed.data.typicalProjectRate,
          bio: parsed.data.bio,
          onboardingCompleted: true,
        },
      },
      { new: true, runValidators: true }
    )
      .select("name roleTitle onboardingCompleted")
      .lean();

    if (!updated) {
      return { success: false, error: "Account not found." };
    }

    await unstable_update({
      user: {
        name: updated.name,
        roleTitle: updated.roleTitle,
        onboardingCompleted: true,
      },
    }).catch(() => null);

    revalidatePath("/dashboard");
    revalidatePath("/onboarding");
    revalidatePath("/profile");
    revalidatePath("/settings");
    revalidatePath("/clients");
    revalidatePath("/projects");
    revalidatePath("/payments");
    revalidatePath("/reports");

    return {
      success: true,
      data: {
        redirectTo: "/dashboard",
        profile: {
          name: updated.name,
          roleTitle: updated.roleTitle,
          onboardingCompleted: true,
        },
      },
    };
  } catch (err) {
    console.error("saveOnboardingProfileAction error:", err);
    return {
      success: false,
      error: "Unable to save your studio profile right now. Please try again.",
    };
  }
}

export async function skipOnboardingAction(): Promise<
  ActionResult<{ redirectTo: string }>
> {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  try {
    await connectDB();
    const updated = await User.findByIdAndUpdate(
      userId,
      { $set: { onboardingCompleted: true } },
      { new: true }
    )
      .select("name roleTitle")
      .lean();

    if (!updated) {
      return { success: false, error: "Account not found." };
    }

    await unstable_update({
      user: {
        name: updated.name,
        roleTitle: updated.roleTitle,
        onboardingCompleted: true,
      },
    }).catch(() => null);

    revalidatePath("/dashboard");
    revalidatePath("/onboarding");
    revalidatePath("/profile");
    revalidatePath("/settings");

    return { success: true, data: { redirectTo: "/dashboard" } };
  } catch (err) {
    console.error("skipOnboardingAction error:", err);
    return {
      success: false,
      error: "Unable to continue to Dashboard right now. Please try again.",
    };
  }
}
