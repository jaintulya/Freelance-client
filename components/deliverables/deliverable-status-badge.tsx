import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { DeliverableStatus } from "@/types";

export const DELIVERABLE_STATUS_META: Record<
  DeliverableStatus,
  { color: string; dotClass: string; badgeClass: string }
> = {
  Pending: {
    color: "#8E8A83",
    dotClass: "bg-[#8E8A83]",
    badgeClass: "border-border bg-secondary text-secondary-foreground",
  },
  Submitted: {
    color: "#D9B876",
    dotClass: "bg-[#D9B876]",
    badgeClass:
      "border-[color:var(--gold)]/45 bg-[color:var(--gold)]/14 text-primary",
  },
  Approved: {
    color: "#86B79A",
    dotClass: "bg-[#86B79A]",
    badgeClass:
      "border-[color:var(--positive)]/40 bg-[color:var(--positive)]/14 text-[color:var(--positive)]",
  },
  "Revision Required": {
    color: "#D98A73",
    dotClass: "bg-[#D98A73]",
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
