import * as React from "react";
import { redirect } from "next/navigation";
import mongoose from "mongoose";
import {
  getCachedLayoutUser,
  getCachedSession,
} from "@/lib/auth-helpers";
import { DashboardShell } from "@/components/layout/dashboard-shell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getCachedSession();
  const userId = session?.user?.id;
  if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
    redirect(session?.user ? "/login?stale=1" : "/login");
  }

  const dbUser = await getCachedLayoutUser(userId);

  if (!dbUser) {
    redirect("/login?stale=1");
  }

  if (dbUser.onboardingCompleted === false) {
    redirect("/onboarding");
  }

  return (
    <DashboardShell
      user={{
        id: dbUser._id.toString(),
        name: dbUser.name || session.user.name || "Freelancer",
        email: dbUser.email || session.user.email || "",
        roleTitle:
          dbUser.roleTitle || session.user.roleTitle || "Freelance developer",
      }}
    >
      {children}
    </DashboardShell>
  );
}
