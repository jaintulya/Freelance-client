"use client";

import { RouteErrorFallback } from "@/components/layout/route-error-fallback";

export default function SettingsPageError({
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
      eyebrow="Account & Studio"
      title="Could not load settings"
      backHref="/dashboard"
      backLabel="Back to Dashboard"
    />
  );
}
