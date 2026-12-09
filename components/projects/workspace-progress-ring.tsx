"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

const RADIUS = 42;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function WorkspaceProgressRing({
  progress,
  doneCount,
  totalCount,
  className,
}: {
  progress: number;
  doneCount: number;
  totalCount: number;
  className?: string;
}) {
  const prefersReducedMotion = useReducedMotion();
  const safeProgress = Math.max(0, Math.min(100, Math.round(progress)));
  const dashOffset = CIRCUMFERENCE * (1 - safeProgress / 100);

  return (
    <div
      className={cn(
        "relative flex h-[176px] w-[176px] shrink-0 items-center justify-center sm:h-[190px] sm:w-[190px]",
        className
      )}
    >
      {/* Orbital rings matching 03_Project_workspace.html */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ perspective: "900px" }}
      >
        <div
          className="absolute inset-0"
          style={{ transform: "rotateX(74deg)" }}
        >
          <div
            className={cn(
              "h-full w-full rounded-full border border-dashed border-primary/50",
              !prefersReducedMotion && "animate-[spin_14s_linear_infinite]"
            )}
          />
        </div>
        <div
          className="absolute inset-3.5"
          style={{ transform: "rotateX(60deg) rotateY(-20deg)" }}
        >
          <div
            className={cn(
              "h-full w-full rounded-full border border-foreground/20",
              !prefersReducedMotion && "animate-[spin_20s_linear_infinite]"
            )}
          />
        </div>
      </div>

      {/* Central SVG Ring */}
      <div className="relative flex h-[120px] w-[120px] items-center justify-center">
        <svg
          width="120"
          height="120"
          viewBox="0 0 96 96"
          role="img"
          aria-label={`${safeProgress} percent complete`}
          className="-rotate-90"
        >
          <circle
            cx="48"
            cy="48"
            r={RADIUS}
            fill="none"
            stroke="var(--border)"
            strokeWidth="5"
          />
          <motion.circle
            cx="48"
            cy="48"
            r={RADIUS}
            fill="none"
            stroke="var(--primary)"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            initial={
              prefersReducedMotion
                ? false
                : { strokeDashoffset: CIRCUMFERENCE }
            }
            animate={{ strokeDashoffset: dashOffset }}
            transition={{ duration: 0.85, ease: [0.2, 0.7, 0.2, 1] }}
          />
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-display text-[32px] font-light leading-none tabular-nums text-foreground">
            {safeProgress}%
          </span>
          <span className="mt-1 font-mono text-[10px] font-medium uppercase tracking-[0.14em] tabular-nums text-muted-foreground">
            {doneCount} of {totalCount}
          </span>
        </div>
      </div>
    </div>
  );
}
