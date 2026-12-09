"use client";

import { RouteErrorFallback } from "@/components/layout/route-error-fallback";

export default function PaymentsPageError({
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
      eyebrow="Financial Ledger"
      title="Could not load payments ledger"
      backHref="/dashboard"
      backLabel="Back to Dashboard"
    />
  );
}
