import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { DeliverableStatus } from "@/types";

export const DELIVERABLE_STATUS_META: Record<
  DeliverableStatus,
  { color: string; dotClass: string; badgeClass: string }
> = {
  Pending: {
    color: "var(--muted-foreground)",
    dotClass: "bg-muted-foreground",
    badgeClass: "border-border bg-secondary text-secondary-foreground",
  },
  Submitted: {
    color: "var(--gold)",
    dotClass: "bg-primary",
    badgeClass:
      "border-[color:var(--gold)]/45 bg-[color:var(--gold)]/14 text-primary",
  },
  Approved: {
    color: "var(--positive)",
    dotClass: "bg-[color:var(--positive)]",
    badgeClass:
      "border-[color:var(--positive)]/40 bg-[color:var(--positive)]/14 text-[color:var(--positive)]",
  },
  "Revision Required": {
    color: "var(--negative)",
    dotClass: "bg-destructive",
    badgeClass: "border-destructive/45 bg-destructive/14 text-destructive",
  },
};

export function DeliverableStatusBadge({
  status,
  className,
}: {
  status: DeliverableStatus;
  className?: string;
}) {
  return (
    <Badge
      className={cn(DELIVERABLE_STATUS_META[status].badgeClass, className)}
    >
      {status}
    </Badge>
  );
}
