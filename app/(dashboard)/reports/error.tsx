"use client";

import { RouteErrorFallback } from "@/components/layout/route-error-fallback";

export default function ReportsPageError({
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
      eyebrow="Analytics & Exports"
      title="Could not load reports"
      backHref="/dashboard"
      backLabel="Back to Dashboard"
    />
  );
}
