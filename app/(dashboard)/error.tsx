"use client";

import { RouteErrorFallback } from "@/components/layout/route-error-fallback";

export default function DashboardLayoutError({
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
      eyebrow="Workspace Error"
      title="Unable to render studio workspace"
    />
  );
}
