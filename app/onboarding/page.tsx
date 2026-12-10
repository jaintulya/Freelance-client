import * as React from "react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getOnboardingProfileAction } from "@/actions/onboarding";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";

export const dynamic = "force-dynamic";

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/onboarding");
  }

  const resolvedParams = await searchParams;
  const isEditMode = resolvedParams.edit === "1";

  const profileResult = await getOnboardingProfileAction();
  if (!profileResult.success) {
    redirect("/login?stale=1");
  }

  if (profileResult.data.onboardingCompleted && isEditMode) {
    redirect("/settings");
  }

  if (profileResult.data.onboardingCompleted && !isEditMode) {
    redirect("/dashboard");
  }

  return (
    <OnboardingWizard
      initialProfile={profileResult.data}
      isEditMode={isEditMode}
    />
  );
}
