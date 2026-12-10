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
      label: "8+ characters",
      met: password.length >= 8,
    },
    {
      label: "1 capital letter (A–Z)",
      met: /[A-Z]/.test(password),
    },
    {
      label: "1 number (0–9)",
      met: /[0-9]/.test(password),
    },
  ];

  return (
    <ul
      aria-label="Password requirements"
      className={cn("flex flex-wrap gap-2 pt-1", className)}
    >
      {rules.map((rule) => (
        <li
          key={rule.label}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em] transition-colors",
            rule.met
              ? "border-[color:var(--positive)]/45 bg-[color:var(--positive)]/12 text-[color:var(--positive)]"
              : "border-border bg-background/40 text-muted-foreground"
          )}
        >
          {rule.met ? (
            <Check className="h-3 w-3 shrink-0" />
          ) : (
            <Circle className="h-2.5 w-2.5 shrink-0 opacity-60" />
          )}
          <span>{rule.label}</span>
        </li>
      ))}
    </ul>
  );
}
