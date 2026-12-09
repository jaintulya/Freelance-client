"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function ThemeToggle({
  showLabel = false,
  className,
}: {
  showLabel?: boolean;
  className?: string;
}) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted ? resolvedTheme !== "light" : true;
  const label = isDark ? "Switch to Ivory light theme" : "Switch to Vault dark theme";

  return (
    <Button
      type="button"
      variant="outline"
      size={showLabel ? "sm" : "icon"}
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={label}
      title={label}
      className={cn(
        "rounded-full border-border bg-card/80 text-foreground hover:border-[var(--border-gold)] hover:bg-primary/10 hover:text-primary",
        !showLabel && "h-9 w-9",
        className
      )}
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-primary" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4 text-primary" aria-hidden="true" />
      )}
      {showLabel && (
        <span className="font-mono text-[11px] uppercase tracking-[0.14em]">
          {isDark ? "Ivory Mode" : "Vault Dark"}
        </span>
      )}
    </Button>
  );
}
