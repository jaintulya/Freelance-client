import { cache } from "react";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";

/** Deduplicates NextAuth session lookup within a single React Server Component request tree. */
export const getCachedSession = cache(async () => auth());

export const getCachedUserObjectId = cache(
  async (): Promise<mongoose.Types.ObjectId | null> => {
    const session = await getCachedSession();
    const rawId = session?.user?.id;
    if (!rawId || !mongoose.Types.ObjectId.isValid(rawId)) {
      return null;
    }
    return new mongoose.Types.ObjectId(rawId);
  }
);

export const getCachedLayoutUser = cache(async (userId: string) => {
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    return null;
  }
  await connectDB();
  return User.findById(userId)
    .select("name email roleTitle onboardingCompleted")
    .lean();
});
