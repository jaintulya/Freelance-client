"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { loginWithGoogleTokenAction } from "@/actions/auth";
import {
  isFirebaseGoogleConfigured,
  signInWithFirebaseGoogle,
} from "@/lib/firebase-client";

interface GoogleSignInButtonProps {
  mode?: "signin" | "signup";
  callbackUrl?: string;
  onErrorMessage?: (message: string | null) => void;
}

export function GoogleSignInButton({
  mode = "signin",
  callbackUrl = "/dashboard",
  onErrorMessage,
}: GoogleSignInButtonProps) {
  const [isLoading, setIsLoading] = React.useState(false);

  async function handleGoogleContinue() {
    onErrorMessage?.(null);

    if (!isFirebaseGoogleConfigured()) {
      const msg =
        "Google Sign-In needs Firebase config (NEXT_PUBLIC_FIREBASE_* keys in .env.local).";
      onErrorMessage?.(msg);
      toast.error("Google Sign-In is not configured yet", {
        description:
          "Add your NEXT_PUBLIC_FIREBASE_* keys to .env.local to enable Google popup auth.",
      });
      return;
    }

    setIsLoading(true);
    try {
      const { idToken, name } = await signInWithFirebaseGoogle();
      const result = await loginWithGoogleTokenAction(idToken);

      if (!result.success) {
        onErrorMessage?.(result.error);
        toast.error(result.error);
        return;
      }

      const safeCallback = callbackUrl.startsWith("/onboarding")
        ? "/dashboard"
        : callbackUrl;
      const destination =
        result.data.redirectTo === "/onboarding"
          ? "/onboarding"
          : safeCallback;

      toast.success(
        destination === "/onboarding"
          ? `Welcome, ${name || "freelancer"}! Let's tailor your Vault.`
          : "Signed in with Google"
      );
      window.location.assign(destination);
    } catch (err) {
      const code =
        typeof err === "object" && err !== null && "code" in err
          ? String((err as { code?: unknown }).code)
          : "";

      let friendly = "Google sign-in could not be completed. Please try again.";
      if (code === "auth/popup-closed-by-user") {
        friendly = "Google popup closed before finishing sign-in.";
      } else if (code === "auth/popup-blocked") {
        friendly =
          "Popup blocked by your browser. Please allow popups for this site.";
      } else if (code === "auth/unauthorized-domain") {
        friendly =
          "This domain is not authorized in Firebase Auth → Settings → Authorized domains.";
      } else if (
        code.includes("api-key-not-valid") ||
        code === "auth/invalid-api-key"
      ) {
        friendly =
          "Firebase Web API Key was rejected. Re-copy apiKey from Firebase Console → Project Settings, verify Google Sign-In is enabled & saved, and restart the dev server.";
      } else if (err instanceof Error && err.message) {
        friendly = err.message;
      }

      onErrorMessage?.(friendly);
      toast.error(friendly);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleGoogleContinue}
      disabled={isLoading}
      className="flex min-h-[50px] w-full cursor-pointer items-center justify-center gap-3 rounded-[14px] border border-border bg-background/60 px-5 font-sans text-[15px] font-semibold text-foreground transition-all hover:border-[var(--border-gold-soft)] hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-60"
    >
      {isLoading ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          Connecting Google...
        </>
      ) : (
        <>
          <svg
            aria-hidden="true"
            viewBox="0 0 48 48"
            className="h-[18px] w-[18px] shrink-0"
          >
            <path
              fill="#EA4335"
              d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
            />
            <path
              fill="#4285F4"
              d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
            />
            <path
              fill="#FBBC05"
              d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
            />
            <path
              fill="#34A853"
              d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
            />
          </svg>
          <span>
            {mode === "signup"
              ? "Continue with Google"
              : "Continue with Google"}
          </span>
        </>
      )}
    </button>
  );
}
