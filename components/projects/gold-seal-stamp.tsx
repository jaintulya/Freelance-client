"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Award } from "lucide-react";
import { cn } from "@/lib/utils";

export function GoldSealStamp({
  visible,
  justStamped = false,
  className,
}: {
  visible: boolean;
  justStamped?: boolean;
  className?: string;
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="vault-gold-seal"
          initial={
            prefersReducedMotion
              ? { opacity: 1, scale: 1, rotate: -6 }
              : justStamped
                ? { opacity: 0, scale: 2.35, rotate: -18 }
                : { opacity: 0, scale: 0.85, rotate: -6 }
          }
          animate={{ opacity: 1, scale: 1, rotate: -6 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
          transition={
            prefersReducedMotion
              ? { duration: 0.01 }
              : {
                  type: "spring",
                  stiffness: justStamped ? 340 : 240,
                  damping: justStamped ? 19 : 22,
                }
          }
          aria-label="Project completed gold seal"
          className={cn(
            "relative flex h-[92px] w-[92px] shrink-0 flex-col items-center justify-center rounded-full border-2 border-[#E7CF98] p-1 text-[#17140D] shadow-[0_14px_30px_-10px_rgba(217,184,118,0.65)] select-none",
            className
          )}
          style={{
            background:
              "radial-gradient(circle at 30% 25%, #F7E6B8 0%, #D9B876 58%, #A6823D 100%)",
          }}
        >
          {/* Inner engraved ring */}
          <div className="flex h-full w-full flex-col items-center justify-center rounded-full border border-dashed border-[#17140D]/45 px-1 text-center">
            <Award className="h-4 w-4 text-[#17140D]" aria-hidden="true" />
            <span className="mt-0.5 font-mono text-[8.5px] font-medium uppercase leading-none tracking-[0.14em] text-[#17140D]">
              Vault Seal
            </span>
            <span className="mt-0.5 font-display text-[10px] font-semibold italic leading-none text-[#17140D]">
              Completed
            </span>
          </div>

          {/* Shockwave ring on fresh stamp */}
          {justStamped && !prefersReducedMotion && (
            <motion.span
              aria-hidden="true"
              initial={{ scale: 0.9, opacity: 0.8 }}
              animate={{ scale: 1.65, opacity: 0 }}
              transition={{ duration: 0.65, ease: "easeOut" }}
              className="pointer-events-none absolute inset-0 rounded-full border-2 border-primary"
            />
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
