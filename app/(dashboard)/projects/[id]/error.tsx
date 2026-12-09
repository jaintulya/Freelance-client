"use client";

import { RouteErrorFallback } from "@/components/layout/route-error-fallback";

export default function ProjectWorkspaceError({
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
      eyebrow="Project Workspace"
      title="Could not load project workspace"
      backHref="/projects"
      backLabel="Back to Projects"
    />
  );
}
