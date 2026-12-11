import type { NextAuthConfig } from "next-auth";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/clients",
  "/projects",
  "/payments",
  "/reports",
  "/onboarding",
  "/profile",
  "/settings",
];

const AUTH_ROUTES = ["/login", "/register", "/forgot-password"];

export const authConfig: NextAuthConfig = {
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
  },
  providers: [],
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = Boolean(auth?.user);
      const pathname = nextUrl.pathname;

      const isProtected = PROTECTED_PREFIXES.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
      );

      if (isProtected && !isLoggedIn) {
        return false; // Redirects to /login?callbackUrl=...
      }

      if (
        AUTH_ROUTES.includes(pathname) &&
        isLoggedIn &&
        nextUrl.searchParams.get("stale") !== "1"
      ) {
        const destination =
          auth?.user?.onboardingCompleted === false
            ? "/onboarding"
            : "/dashboard";
        return Response.redirect(new URL(destination, nextUrl));
      }

      return true;
    },
    jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.roleTitle = user.roleTitle ?? "Freelance developer";
        token.onboardingCompleted = user.onboardingCompleted ?? true;
      }
      if (trigger === "update" && session) {
        const rawSession = session as {
          onboardingCompleted?: boolean;
          roleTitle?: string;
          name?: string;
          user?: {
            onboardingCompleted?: boolean;
            roleTitle?: string;
            name?: string;
          };
        };
        const updatePayload = rawSession.user ?? rawSession;
        if (typeof updatePayload.onboardingCompleted === "boolean") {
          token.onboardingCompleted = updatePayload.onboardingCompleted;
        }
        if (typeof updatePayload.roleTitle === "string") {
          token.roleTitle = updatePayload.roleTitle;
        }
        if (typeof updatePayload.name === "string") {
          token.name = updatePayload.name;
        }
      }
      return token;
    },
    session({ session, token }) {
      if (session.user && token.id) {
        session.user.id = token.id;
        session.user.roleTitle =
          token.roleTitle ?? "Freelance developer";
        session.user.onboardingCompleted =
          typeof token.onboardingCompleted === "boolean"
            ? token.onboardingCompleted
            : true;
        if (typeof token.name === "string") {
          session.user.name = token.name;
        }
      }
      return session;
    },
  },
};
