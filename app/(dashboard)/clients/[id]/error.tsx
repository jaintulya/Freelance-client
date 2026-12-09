"use client";

import { RouteErrorFallback } from "@/components/layout/route-error-fallback";

export default function ClientProfileError({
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
      eyebrow="Client Profile"
      title="Could not load client profile"
      backHref="/clients"
      backLabel="Back to Clients"
    />
  );
}
