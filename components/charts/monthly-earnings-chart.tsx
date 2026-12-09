"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn, formatCurrency } from "@/lib/utils";
import type { MonthlyEarningsPointDTO } from "@/types";

export function MonthlyEarningsChart({
  data,
  bestMonthLabel,
}: {
  data: MonthlyEarningsPointDTO[];
  bestMonthLabel?: string;
}) {
  const prefersReducedMotion = useReducedMotion();

  const initialIndex = React.useMemo(() => {
    const peakIndex = data.reduce(
      (bestIdx, cur, idx, arr) =>
        cur.earnings > (arr[bestIdx]?.earnings ?? -1) ? idx : bestIdx,
      -1
    );
    if (peakIndex >= 0 && data[peakIndex]?.earnings > 0) return peakIndex;
    const currentIdx = data.findIndex((d) => d.isCurrentMonth);
    return currentIdx >= 0 ? currentIdx : Math.max(0, data.length - 1);
  }, [data]);

  const [selectedIndex, setSelectedIndex] = React.useState(initialIndex);

  React.useEffect(() => {
    setSelectedIndex(initialIndex);
  }, [initialIndex]);

  const hasAnyEarnings = data.some((d) => d.earnings > 0);
  const maxEarnings = Math.max(1, ...data.map((d) => d.earnings));
  const selectedPoint = data[selectedIndex] ?? data[data.length - 1];

  return (
    <div
      role="region"
      aria-label="Bar chart of monthly earnings across the past 12 months"
      className="space-y-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-2xl font-normal tracking-[-0.015em] text-foreground">
          Money in, <em className="italic text-primary">month by month</em>
        </h2>
        {selectedPoint && (
          <span className="font-mono text-[13px] font-medium tabular-nums text-primary">
            {selectedPoint.label} &nbsp; {formatCurrency(selectedPoint.earnings)}
            {selectedPoint.count > 0 &&
              ` · ${selectedPoint.count} payment${
                selectedPoint.count === 1 ? "" : "s"
              }`}
          </span>
        )}
      </div>

      {!hasAnyEarnings ? (
        <div className="flex h-[220px] flex-col items-center justify-center rounded-[16px] border border-dashed border-border text-center">
          <p className="font-medium text-foreground">No monthly earnings yet</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Record client payments to chart month-by-month revenue.
          </p>
        </div>
      ) : (
        <div>
          <div className="flex h-[196px] items-end gap-1.5 border-b border-border pt-3 sm:gap-3">
            {data.map((point, idx) => {
              const isSelected = idx === selectedIndex;
              const pct =
                point.earnings > 0
                  ? Math.max(8, Math.round((point.earnings / maxEarnings) * 100))
                  : 2;

              return (
                <button
                  key={point.monthKey}
                  type="button"
                  aria-label={`${point.label}: ${formatCurrency(point.earnings)}`}
                  aria-pressed={isSelected}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onFocus={() => setSelectedIndex(idx)}
                  onClick={() => setSelectedIndex(idx)}
                  className="group flex h-full min-w-0 flex-1 cursor-pointer items-end focus-visible:outline-none"
                >
                  <motion.span
                    initial={prefersReducedMotion ? false : { scaleY: 0 }}
                    animate={{ scaleY: 1 }}
                    transition={{
                      duration: 0.72,
                      delay: idx * 0.045,
                      ease: [0.2, 0.7, 0.2, 1],
                    }}
                    style={{
                      height: `${pct}%`,
                      transformOrigin: "bottom",
                    }}
                    className={cn(
                      "block w-full rounded-t-[8px] transition-colors duration-200 group-focus-visible:ring-2 group-focus-visible:ring-ring",
                      isSelected
                        ? "bg-primary shadow-[0_-4px_20px_rgba(217,184,118,0.28)]"
                        : point.earnings > 0
                          ? "bg-foreground/[0.14] hover:bg-primary/65 dark:bg-[#2E2D31] dark:hover:bg-primary/65"
                          : "bg-border/60"
                    )}
                  />
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 flex gap-1.5 sm:gap-3">
            {data.map((point, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <span
                  key={point.monthKey}
                  className={cn(
                    "min-w-0 flex-1 text-center font-mono text-[10px] tracking-[0.04em] transition-colors sm:text-[11px]",
                    isSelected ? "font-medium text-primary" : "text-muted-foreground"
                  )}
                >
                  <span className="sm:hidden">{point.shortLabel.slice(0, 1)}</span>
                  <span className="hidden sm:inline">{point.shortLabel}</span>
                </span>
              );
            })}
          </div>

          {bestMonthLabel && (
            <p className="mt-3 font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
              {bestMonthLabel}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
