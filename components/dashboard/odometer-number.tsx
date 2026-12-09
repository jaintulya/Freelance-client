"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
const SLOT_HEIGHT_EM = 1.16;

function DigitWheel({
  digit,
  index,
  rolledIn,
}: {
  digit: number;
  index: number;
  rolledIn: boolean;
}) {
  const safeDigit = Math.max(0, Math.min(9, Math.trunc(digit)));
  const targetY = rolledIn ? `-${safeDigit * SLOT_HEIGHT_EM}em` : "0em";

  return (
    <span
      aria-hidden="true"
      style={{ height: `${SLOT_HEIGHT_EM}em` }}
      className="relative inline-block w-[0.65em] shrink-0 overflow-hidden align-top"
    >
      <motion.span
        initial={false}
        animate={{ y: targetY }}
        transition={{
          duration: 0.78,
          delay: Math.min(index * 0.04, 0.32),
          ease: [0.2, 0.85, 0.2, 1],
        }}
        style={{ height: `${DIGITS.length * SLOT_HEIGHT_EM}em` }}
        className="flex w-full flex-col will-change-transform"
      >
        {DIGITS.map((d) => (
          <span
            key={d}
            style={{ height: `${SLOT_HEIGHT_EM}em` }}
            className="flex w-full shrink-0 items-center justify-center leading-none"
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
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setRolledIn(true);
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
    };
  }, [formatted]);

  if (prefersReducedMotion) {
    return (
      <span className={cn("tabular-nums", className)}>{formatted}</span>
    );
  }

  let digitCounter = 0;

  return (
    <span
      className={cn(
        "inline-flex flex-wrap items-center tabular-nums",
        className
      )}
    >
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
            style={{ height: `${SLOT_HEIGHT_EM}em` }}
            className="inline-flex items-center justify-center leading-none"
          >
            {ch === " " ? "\u00A0" : ch}
          </span>
        );
      })}
    </span>
  );
}
