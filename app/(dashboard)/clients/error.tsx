"use client";

import { RouteErrorFallback } from "@/components/layout/route-error-fallback";

export default function ClientsPageError({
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
      eyebrow="Clients Directory"
      title="Could not load clients"
      backHref="/dashboard"
      backLabel="Back to Dashboard"
    />
  );
}
