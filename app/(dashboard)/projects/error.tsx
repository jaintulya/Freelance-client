"use client";

import { RouteErrorFallback } from "@/components/layout/route-error-fallback";

export default function ProjectsPageError({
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
      eyebrow="Projects Hub"
      title="Could not load projects"
      backHref="/dashboard"
      backLabel="Back to Dashboard"
    />
  );
}
