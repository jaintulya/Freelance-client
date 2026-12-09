"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import type { StatusSplitItemDTO } from "@/types";

const RADIUS = 52;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function StatusPieChart({
  data,
  totalProjects,
}: {
  data: StatusSplitItemDTO[];
  totalProjects: number;
}) {
  const prefersReducedMotion = useReducedMotion();
  const [activeStatus, setActiveStatus] = React.useState<string | null>(null);

  const activeSlices = React.useMemo(
    () => data.filter((item) => item.count > 0),
    [data]
  );

  const sliceGeometry = React.useMemo(() => {
    let offset = 0;
    const gap = activeSlices.length > 1 ? 2.5 : 0;
    return activeSlices.map((item) => {
      const length =
        totalProjects > 0 ? (item.count / totalProjects) * CIRCUMFERENCE : 0;
      const startOffset = -offset;
      offset += length;
      return {
        ...item,
        dashArray: `${Math.max(0, length - gap)} ${CIRCUMFERENCE}`,
        dashOffset: startOffset,
      };
    });
  }, [activeSlices, totalProjects]);

  const focusedSlice = activeSlices.find((s) => s.status === activeStatus);

  if (totalProjects === 0 || activeSlices.length === 0) {
    return (
      <div className="flex h-[200px] flex-col items-center justify-center rounded-[16px] border border-dashed border-border text-center">
        <p className="text-sm font-medium text-foreground">No projects yet</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Create a project to see status distribution.
        </p>
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-label={`Project status distribution across ${totalProjects} projects`}
      className="flex flex-col gap-6 sm:flex-row sm:items-center lg:flex-col xl:flex-row"
    >
      {/* Donut Ring matching 01_Dashboard.html */}
      <div className="relative mx-auto h-[142px] w-[142px] shrink-0 sm:mx-0">
        <svg
          viewBox="0 0 140 140"
          className="h-full w-full -rotate-90 overflow-visible"
          role="img"
          aria-label={activeSlices
            .map((s) => `${s.count} ${s.status}`)
            .join(", ")}
        >
          <circle
            cx="70"
            cy="70"
            r={RADIUS}
            fill="none"
            stroke="var(--border)"
            strokeWidth="16"
            opacity="0.45"
          />
          {sliceGeometry.map((slice, idx) => {
            const isHighlighted = activeStatus === slice.status;
            const isDimmed = activeStatus !== null && !isHighlighted;
            return (
              <motion.circle
                key={slice.status}
                cx="70"
                cy="70"
                r={RADIUS}
                fill="none"
                stroke={slice.color}
                strokeWidth={isHighlighted ? 19 : 16}
                strokeLinecap="butt"
                strokeDasharray={slice.dashArray}
                strokeDashoffset={slice.dashOffset}
                initial={prefersReducedMotion ? false : { opacity: 0 }}
                animate={{ opacity: isDimmed ? 0.35 : 1 }}
                transition={{
                  duration: 0.45,
                  delay: idx * 0.08,
                  ease: [0.2, 0.7, 0.2, 1],
                }}
                onMouseEnter={() => setActiveStatus(slice.status)}
                onMouseLeave={() => setActiveStatus(null)}
                className="cursor-pointer transition-[stroke-width] duration-200"
              />
            );
          })}
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-display text-[32px] font-light leading-none tabular-nums text-foreground">
            {focusedSlice ? focusedSlice.count : totalProjects}
          </span>
          <span className="mt-1 max-w-[78px] truncate font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
            {focusedSlice ? focusedSlice.status : "projects"}
          </span>
        </div>
      </div>

      {/* Status Legend */}
      <ul className="min-w-0 flex-1 space-y-2 text-[14px]">
        {data.map((item) => {
          const isHighlighted = activeStatus === item.status;
          return (
            <li key={item.status}>
              <button
                type="button"
                onMouseEnter={() => setActiveStatus(item.status)}
                onMouseLeave={() => setActiveStatus(null)}
                onFocus={() => setActiveStatus(item.status)}
                onBlur={() => setActiveStatus(null)}
                className={cn(
                  "flex w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-2 py-1 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isHighlighted
                    ? "bg-primary/[0.08] text-foreground"
                    : "text-foreground/90 hover:bg-foreground/[0.04]"
                )}
              >
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                <span className="truncate">{item.status}</span>
                <span className="ml-auto font-mono text-[13px] font-medium tabular-nums text-muted-foreground">
                  {item.count}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
