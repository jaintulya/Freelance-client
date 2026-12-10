"use client";

import { Check, Circle } from "lucide-react";
import { cn } from "@/lib/utils";

export function PasswordStrengthChecklist({
  password,
  className,
}: {
  password: string;
  className?: string;
}) {
  const rules = [
    {
      label: "8+ chars",
      met: password.length >= 8,
    },
    {
      label: "1 uppercase",
      met: /[A-Z]/.test(password),
    },
    {
      label: "1 number",
      met: /[0-9]/.test(password),
    },
  ];

  return (
    <div
      aria-label="Password requirements"
      className={cn(
        "flex items-center justify-between gap-3 overflow-x-auto whitespace-nowrap rounded-[12px] border border-border/80 bg-background/45 px-3.5 py-2",
        className
      )}
    >
      {rules.map((rule) => (
        <span
          key={rule.label}
          className={cn(
            "inline-flex items-center gap-1.5 text-[11.5px] font-medium transition-colors",
            rule.met
              ? "text-[color:var(--positive)]"
              : "text-muted-foreground"
          )}
        >
          {rule.met ? (
            <Check className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <Circle className="h-2.5 w-2.5 shrink-0 opacity-55" />
          )}
          <span>{rule.label}</span>
        </span>
      ))}
    </div>
  );
}
