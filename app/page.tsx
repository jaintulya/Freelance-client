import { redirect } from "next/navigation";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";
import { LandingView } from "@/components/landing/landing-view";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await auth().catch(() => null);
  const userId = session?.user?.id;

  if (userId && mongoose.Types.ObjectId.isValid(userId)) {
    await connectDB();
    const dbUser = await User.findById(userId)
      .select("onboardingCompleted")
      .lean();

    if (dbUser) {
      redirect(
        dbUser.onboardingCompleted === false ? "/onboarding" : "/dashboard"
      );
    }
  }

  return <LandingView />;
}
