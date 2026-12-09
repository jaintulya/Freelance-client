"use client";

import { RouteErrorFallback } from "@/components/layout/route-error-fallback";

export default function AuthError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <RouteErrorFallback
      error={error}
      reset={reset}
      eyebrow="Authentication"
      title="Sign-in view encountered an error"
      backHref="/login"
      backLabel="Return to Login"
    />
  );
}
