import * as React from "react";
import { AlertCircle } from "lucide-react";
import { listProjects } from "@/actions/project";
import { ProjectsView } from "@/components/projects/projects-view";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{
    search?: string;
    status?: string;
    client?: string;
    priority?: string;
  }>;
}) {
  const sp = await searchParams;
  const search = sp.search?.trim() ?? "";
  const status = sp.status?.trim() ?? "all";
  const clientId = sp.client?.trim() ?? "all";
  const priority = sp.priority?.trim() ?? "all";

  const result = await listProjects({
    search,
    status,
    clientId,
    priority,
  });

  if (!result.success) {
    return (
      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <AlertCircle className="h-5 w-5" />
            Unable to load projects
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          {result.error}
        </CardContent>
      </Card>
    );
  }

  return (
    <ProjectsView
      data={result.data}
      initialFilters={{ search, status, clientId, priority }}
    />
  );
}
