import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { authConfig } from "@/lib/auth.config";
import { connectDB } from "@/lib/db";
import { verifyFirebaseIdToken } from "@/lib/firebase-verify";
import { verifyOtpLoginAssertion } from "@/lib/otp-assertion";
import { User } from "@/models/User";
import { loginSchema } from "@/schemas/auth";

export const { handlers, auth, signIn, signOut, unstable_update } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      id: "credentials",
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) {
          return null;
        }

        await connectDB();
        const user = await User.findOne({
          email: parsed.data.email.toLowerCase(),
        })
          .select("+passwordHash")
          .lean();

        if (!user || !user.passwordHash) {
          return null;
        }

        if (user.emailVerified === false) {
          return null;
        }

        const passwordMatches = await bcrypt.compare(
          parsed.data.password,
          user.passwordHash
        );
        if (!passwordMatches) {
          return null;
        }

        return {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          roleTitle: user.roleTitle || "Freelance developer",
          onboardingCompleted: user.onboardingCompleted !== false,
        };
      },
    }),
    Credentials({
      id: "firebase-google",
      name: "Google",
      credentials: {
        idToken: { label: "Firebase ID Token", type: "text" },
      },
      async authorize(credentials) {
        const idToken =
          typeof credentials?.idToken === "string" ? credentials.idToken : "";
        if (!idToken) {
          return null;
        }

        let verified: Awaited<ReturnType<typeof verifyFirebaseIdToken>>;
        try {
          verified = await verifyFirebaseIdToken(idToken);
        } catch (err) {
          console.error("Firebase Google token verification failed:", err);
          return null;
        }
        await connectDB();

        let user = await User.findOne({
          $or: [{ email: verified.email }, { firebaseUid: verified.uid }],
        });

        if (user) {
          const providers = new Set(user.authProviders ?? []);
          providers.add("google");
          user.authProviders = Array.from(providers) as (
            | "credentials"
            | "google"
          )[];
          if (!user.firebaseUid) {
            user.firebaseUid = verified.uid;
          }
          user.emailVerified = true;
          if (!user.avatarUrl && verified.picture) {
            user.avatarUrl = verified.picture;
          }
          await user.save();
        } else {
          const fallbackName =
            verified.name || verified.email.split("@")[0] || "Freelancer";
          user = await User.create({
            name: fallbackName,
            email: verified.email,
            authProviders: ["google"],
            firebaseUid: verified.uid,
            avatarUrl: verified.picture || undefined,
            emailVerified: true,
            onboardingCompleted: false,
            roleTitle: "Freelance specialist",
          });
        }

        return {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          roleTitle: user.roleTitle || "Freelance specialist",
          onboardingCompleted: user.onboardingCompleted !== false,
        };
      },
    }),
    Credentials({
      id: "internal-otp-verified",
      name: "OTP Verified",
      credentials: {
        assertion: { label: "Assertion", type: "text" },
      },
      async authorize(credentials) {
        const assertion =
          typeof credentials?.assertion === "string"
            ? credentials.assertion
            : "";
        const userId = assertion ? verifyOtpLoginAssertion(assertion) : null;
        if (!userId) {
          return null;
        }

        await connectDB();
        const user = await User.findById(userId).lean();
        if (!user || user.emailVerified === false) {
          return null;
        }

        return {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          roleTitle: user.roleTitle || "Freelance developer",
          onboardingCompleted: user.onboardingCompleted !== false,
        };
      },
    }),
  ],
});
