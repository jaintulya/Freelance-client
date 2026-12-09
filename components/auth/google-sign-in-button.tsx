"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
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
  const router = useRouter();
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

      const destination =
        result.data.redirectTo === "/onboarding"
          ? "/onboarding"
          : callbackUrl;

      toast.success(
        destination === "/onboarding"
          ? `Welcome, ${name || "freelancer"}! Let's tailor your Vault.`
          : "Signed in with Google"
      );
      router.push(destination);
      router.refresh();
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
            viewBox="0 0 24 24"
            className="h-[18px] w-[18px] shrink-0"
          >
            <path
              fill="#EA4335"
              d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.8-5.4 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12S6.8 21.5 12 21.5c6.9 0 9.1-4.8 9.1-7.3 0-.5-.1-.9-.1-1.3H12z"
            />
            <path
              fill="#34A853"
              d="M3.7 7.3l3.2 2.3C7.8 7.5 9.7 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5c-3.7 0-6.9 2.1-8.3 4.8z"
            />
            <path
              fill="#FBBC05"
              d="M12 21.5c2.6 0 4.8-.9 6.4-2.4l-3-2.4c-.8.6-1.9 1-3.4 1-2.6 0-4.8-1.7-5.6-4.1l-3.2 2.5C4.7 19.2 8.1 21.5 12 21.5z"
            />
            <path
              fill="#4285F4"
              d="M21.1 14.2c0-.5-.1-.9-.1-1.3H12v3.9h5.4c-.3 1.2-1 2.2-2 2.9l3 2.4c1.8-1.6 2.7-4 2.7-7.9z"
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
