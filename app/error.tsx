"use client";

import { RouteErrorFallback } from "@/components/layout/route-error-fallback";

export default function RootError({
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
      eyebrow="Application Error"
      title="Unable to render FreelanceFlow"
      backHref="/login"
      backLabel="Go to Sign In"
    />
  );
}
