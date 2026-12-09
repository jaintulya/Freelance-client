"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

function DigitWheel({
  digit,
  index,
  rolledIn,
}: {
  digit: number;
  index: number;
  rolledIn: boolean;
}) {
  const targetY = rolledIn ? `-${digit * 10}%` : "0%";

  return (
    <span
      aria-hidden="true"
      className="relative inline-flex h-[1.08em] w-[0.62em] overflow-hidden align-baseline"
    >
      <motion.span
        initial={false}
        animate={{ y: targetY }}
        transition={{
          duration: 0.9,
          delay: Math.min(index * 0.045, 0.36),
          ease: [0.2, 0.85, 0.2, 1],
        }}
        className="flex flex-col will-change-transform"
      >
        {DIGITS.map((d) => (
          <span
            key={d}
            className="flex h-[1.08em] items-center justify-center leading-[1.08em]"
          >
            {d}
          </span>
        ))}
      </motion.span>
    </span>
  );
}

export function OdometerNumber({
  formatted,
  className,
}: {
  formatted: string;
  className?: string;
}) {
  const prefersReducedMotion = useReducedMotion();
  const [rolledIn, setRolledIn] = React.useState(false);

  React.useEffect(() => {
    const raf = requestAnimationFrame(() => {
      setRolledIn(true);
    });
    return () => cancelAnimationFrame(raf);
  }, [formatted]);

  if (prefersReducedMotion) {
    return (
      <span className={cn("tabular-nums", className)}>{formatted}</span>
    );
  }

  let digitCounter = 0;

  return (
    <span className={cn("inline-flex flex-wrap items-baseline tabular-nums", className)}>
      <span className="sr-only">{formatted}</span>
      {Array.from(formatted).map((ch, idx) => {
        if (ch >= "0" && ch <= "9") {
          const dIdx = digitCounter;
          digitCounter += 1;
          return (
            <DigitWheel
              key={`${idx}-${formatted.length}`}
              digit={Number(ch)}
              index={dIdx}
              rolledIn={rolledIn}
            />
          );
        }
        return (
          <span
            key={`${idx}-${ch}`}
            aria-hidden="true"
            className="inline-block leading-[1.08em]"
          >
            {ch === " " ? "\u00A0" : ch}
          </span>
        );
      })}
    </span>
  );
}
