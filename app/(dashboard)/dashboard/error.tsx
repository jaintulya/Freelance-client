"use client";

import { RouteErrorFallback } from "@/components/layout/route-error-fallback";

export default function DashboardPageError({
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
      eyebrow="Dashboard Overview"
      title="Could not load studio dashboard"
      description="Aggregating studio metrics, earnings charts, or deadlines hit a snag."
      backHref="/projects"
      backLabel="Open Projects"
    />
  );
}
