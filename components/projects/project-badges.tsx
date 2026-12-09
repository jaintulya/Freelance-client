import { Badge } from "@/components/ui/badge";
import { PROJECT_STATUS_COLORS } from "@/lib/project-constants";
import { cn } from "@/lib/utils";
import type { PriorityLevel, ProjectStatus } from "@/types";

export const PROJECT_STATUS_META: Record<
  ProjectStatus,
  { color: string; badgeClass: string }
> = {
  Completed: {
    color: PROJECT_STATUS_COLORS.Completed,
    badgeClass:
      "border-[color:var(--gold)]/45 bg-[color:var(--gold)]/16 text-primary",
  },
  "In Progress": {
    color: PROJECT_STATUS_COLORS["In Progress"],
    badgeClass:
      "border-[color:var(--positive)]/40 bg-[color:var(--positive)]/14 text-[color:var(--positive)]",
  },
  Planning: {
    color: PROJECT_STATUS_COLORS.Planning,
    badgeClass: "border-border bg-secondary text-secondary-foreground",
  },
  "On Hold": {
    color: PROJECT_STATUS_COLORS["On Hold"],
    badgeClass:
      "border-[color:var(--gold)]/30 bg-muted text-muted-foreground",
  },
  Cancelled: {
    color: PROJECT_STATUS_COLORS.Cancelled,
    badgeClass:
      "border-destructive/40 bg-destructive/14 text-destructive",
  },
};

export function ProjectStatusBadge({
  status,
  className,
}: {
  status: ProjectStatus;
  className?: string;
}) {
  return (
    <Badge
      className={cn(PROJECT_STATUS_META[status].badgeClass, className)}
    >
      {status}
    </Badge>
  );
}

export function PriorityBadge({
  priority,
  className,
}: {
  priority: PriorityLevel;
  className?: string;
}) {
  const styles: Record<PriorityLevel, string> = {
    Urgent:
      "border-destructive/45 bg-destructive/[0.12] text-destructive",
    High: "border-[color:var(--gold)]/45 bg-[color:var(--gold)]/[0.12] text-primary",
    Medium: "border-border bg-transparent text-muted-foreground",
    Low: "border-transparent bg-secondary text-secondary-foreground",
  };

  return (
    <Badge className={cn(styles[priority], className)}>{priority}</Badge>
  );
}
