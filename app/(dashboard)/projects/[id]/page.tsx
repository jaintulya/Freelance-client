import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getProjectWorkspace } from "@/actions/project";
import { MorphLink } from "@/components/layout/morph-link";
import { ProjectWorkspace } from "@/components/projects/project-workspace";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default async function ProjectWorkspacePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const result = await getProjectWorkspace(id);

  if (!result.success) {
    return (
      <div className="space-y-6">
        <MorphLink
          href="/projects"
          className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[color:var(--border-gold)] px-4 py-1.5 font-mono text-xs uppercase tracking-[0.12em] text-foreground transition-colors hover:bg-primary/10"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to projects
        </MorphLink>

        <Card className="border-dashed py-12 text-center">
          <CardContent className="mx-auto max-w-md space-y-3 pt-2">
            <h1 className="font-display text-2xl font-normal">
              Project not found
            </h1>
            <p className="text-sm text-muted-foreground">{result.error}</p>
            <div className="pt-2">
              <Button asChild variant="outline">
                <Link href="/projects">Return to Projects</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <ProjectWorkspace workspace={result.data} initialTab={sp.tab ?? "overview"} />
  );
}
