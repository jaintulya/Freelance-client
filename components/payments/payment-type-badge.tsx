import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { PaymentType } from "@/types";

export const PAYMENT_TYPE_META: Record<
  PaymentType,
  { label: string; color: string; badgeClass: string }
> = {
  advance: {
    label: "Advance",
    color: "#8E8A83",
    badgeClass: "border-border bg-secondary text-secondary-foreground",
  },
  milestone: {
    label: "Milestone",
    color: "var(--gold)",
    badgeClass:
      "border-[color:var(--gold)]/45 bg-[color:var(--gold)]/14 text-primary",
  },
  final: {
    label: "Final",
    color: "#86B79A",
    badgeClass:
      "border-[color:var(--positive)]/40 bg-[color:var(--positive)]/14 text-[color:var(--positive)]",
  },
  other: {
    label: "Other",
    color: "#6C665D",
    badgeClass: "border-border bg-muted text-muted-foreground",
  },
};

export function PaymentTypeBadge({
  type,
  className,
}: {
  type: PaymentType;
  className?: string;
}) {
  const meta = PAYMENT_TYPE_META[type];
  return (
    <Badge className={cn(meta.badgeClass, className)}>{meta.label}</Badge>
  );
}
