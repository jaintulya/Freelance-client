import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground",
        secondary:
          "border-border bg-secondary text-secondary-foreground",
        destructive:
          "border-[#D98A73]/40 bg-[#D98A73]/14 text-[#D98A73]",
        outline:
          "border-[color:var(--border-gold)] bg-transparent text-foreground",
        muted: "border-border bg-transparent text-muted-foreground",
        success:
          "border-[color:var(--positive)]/35 bg-[color:var(--positive)]/14 text-[color:var(--positive)]",
        info: "border-[color:var(--gold)]/35 bg-[color:var(--gold)]/12 text-[color:var(--gold)]",
        warning:
          "border-[color:var(--gold)]/45 bg-[color:var(--gold)]/16 text-[color:var(--gold)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
