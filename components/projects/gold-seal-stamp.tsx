"use client";

import * as React from "react";
import { useTheme } from "next-themes";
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
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const isLight = mounted && resolvedTheme === "light";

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
          aria-label="Project completed vault seal"
          className={cn(
            "relative flex h-[92px] w-[92px] shrink-0 flex-col items-center justify-center rounded-full border-2 p-1 select-none",
            isLight
              ? "border-[#E7CF98] text-[#F7E6B8] shadow-[0_14px_30px_-10px_rgba(30,63,122,0.45),0_8px_20px_-8px_rgba(201,164,92,0.35)]"
              : "border-[#E7CF98] text-[#17140D] shadow-[0_14px_30px_-10px_rgba(217,184,118,0.65)]",
            className
          )}
          style={{
            background: isLight
              ? "radial-gradient(circle at 30% 25%, #3B68B8 0%, #1E3F7A 58%, #13274D 100%)"
              : "radial-gradient(circle at 30% 25%, #F7E6B8 0%, #D9B876 58%, #A6823D 100%)",
          }}
        >
          {/* Inner engraved ring */}
          <div
            className={cn(
              "flex h-full w-full flex-col items-center justify-center rounded-full border border-dashed px-1 text-center",
              isLight ? "border-[#E7CF98]/60" : "border-[#17140D]/45"
            )}
          >
            <Award
              className={cn("h-4 w-4", isLight ? "text-[#F7E6B8]" : "text-[#17140D]")}
              aria-hidden="true"
            />
            <span
              className={cn(
                "mt-0.5 font-mono text-[8.5px] font-medium uppercase leading-none tracking-[0.14em]",
                isLight ? "text-[#F7E6B8]" : "text-[#17140D]"
              )}
            >
              Vault Seal
            </span>
            <span
              className={cn(
                "mt-0.5 font-display text-[10px] font-semibold italic leading-none",
                isLight ? "text-[#F7E6B8]" : "text-[#17140D]"
              )}
            >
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
