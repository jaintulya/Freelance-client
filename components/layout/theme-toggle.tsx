"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { triggerAnimatedThemeChange } from "@/lib/theme-transition";
import { cn } from "@/lib/utils";

export function ThemeToggle({
  showLabel = false,
  className,
}: {
  showLabel?: boolean;
  className?: string;
}) {
  const { resolvedTheme, setTheme } = useTheme();
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted ? resolvedTheme !== "light" : true;
  const label = isDark
    ? "Switch to Royal Beige light theme"
    : "Switch to Vault dark theme";

  function handleToggle(event: React.MouseEvent<HTMLButtonElement>) {
    const nextTheme = isDark ? "light" : "dark";
    triggerAnimatedThemeChange({ nextTheme, setTheme, event });
  }

  return (
    <Button
      type="button"
      variant="outline"
      size={showLabel ? "sm" : "icon"}
      onClick={handleToggle}
      aria-label={label}
      title={label}
      className={cn(
        "group relative overflow-hidden rounded-full border-border bg-card/80 text-foreground transition-all duration-300 hover:border-[var(--border-gold)] hover:bg-primary/10 hover:text-primary active:scale-90",
        !showLabel && "h-9 w-9",
        className
      )}
    >
      <span className="relative flex h-4 w-4 items-center justify-center">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={isDark ? "sun" : "moon"}
            initial={
              prefersReducedMotion
                ? false
                : { opacity: 0, rotate: -90, scale: 0.45 }
            }
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, rotate: 90, scale: 0.45 }
            }
            transition={{
              duration: 0.24,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="flex items-center justify-center"
          >
            {isDark ? (
              <Sun
                className="h-4 w-4 text-primary transition-transform duration-300 group-hover:rotate-45"
                aria-hidden="true"
              />
            ) : (
              <Moon
                className="h-4 w-4 text-primary transition-transform duration-300 group-hover:-rotate-12"
                aria-hidden="true"
              />
            )}
          </motion.span>
        </AnimatePresence>
      </span>
      {showLabel && (
        <span className="font-mono text-[11px] uppercase tracking-[0.14em]">
          {isDark ? "Royal Beige" : "Vault Dark"}
        </span>
      )}
    </Button>
  );
}
