"use client";

import * as React from "react";
import { motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { cn } from "@/lib/utils";

type CursorMode = "default" | "open" | "interactive" | "text" | "hidden";

export function CustomVaultCursor() {
  const prefersReducedMotion = useReducedMotion();
  const [enabled, setEnabled] = React.useState(false);
  const [mode, setMode] = React.useState<CursorMode>("hidden");
  const [label, setLabel] = React.useState("Open");

  const mouseX = useMotionValue(-100);
  const mouseY = useMotionValue(-100);
  const smoothX = useSpring(mouseX, { stiffness: 520, damping: 36, mass: 0.35 });
  const smoothY = useSpring(mouseY, { stiffness: 520, damping: 36, mass: 0.35 });

  React.useEffect(() => {
    if (typeof window === "undefined" || prefersReducedMotion) {
      setEnabled(false);
      return;
    }

    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const sync = () => setEnabled(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, [prefersReducedMotion]);

  React.useEffect(() => {
    if (!enabled) return;

    const handleMove = (e: PointerEvent) => {
      mouseX.set(e.clientX);
      mouseY.set(e.clientY);

      const target = e.target as HTMLElement | null;
      if (!target) {
        setMode("default");
        return;
      }

      if (target.closest("input, textarea, select, [contenteditable='true']")) {
        setMode("text");
        return;
      }

      if (target.closest("[data-cursor='default']")) {
        setMode("default");
        return;
      }

      const customLabeled = target.closest<HTMLElement>("[data-cursor-label]");
      if (customLabeled?.dataset.cursorLabel) {
        setLabel(customLabeled.dataset.cursorLabel);
        setMode("open");
        return;
      }

      const openTarget = target.closest<HTMLElement>(
        "a[href], [data-cursor='open']"
      );
      if (openTarget) {
        setLabel("Open");
        setMode("open");
        return;
      }

      if (
        target.closest(
          "button:not([disabled]), [role='button'], [role='tab'], [role='menuitem']"
        )
      ) {
        setMode("interactive");
        return;
      }

      setMode("default");
    };

    const handleLeave = () => {
      setMode("hidden");
    };

    window.addEventListener("pointermove", handleMove, { passive: true });
    document.addEventListener("mouseleave", handleLeave);

    return () => {
      window.removeEventListener("pointermove", handleMove);
      document.removeEventListener("mouseleave", handleLeave);
    };
  }, [enabled, mouseX, mouseY]);

  if (!enabled || mode === "hidden" || mode === "text") {
    return null;
  }

  return (
    <motion.div
      aria-hidden="true"
      style={{
        x: smoothX,
        y: smoothY,
      }}
      className="pointer-events-none fixed left-0 top-0 z-[100] -translate-x-1/2 -translate-y-1/2"
    >
      {mode === "open" ? (
        <div className="flex h-7 items-center justify-center rounded-full border border-primary/80 bg-[#141416]/92 px-3 shadow-[0_10px_28px_rgba(0,0,0,0.45)] backdrop-blur-md">
          <span className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-primary">
            {label}
          </span>
        </div>
      ) : (
        <div
          className={cn(
            "flex items-center justify-center rounded-full border transition-all duration-150",
            mode === "interactive"
              ? "h-8 w-8 border-primary/70 bg-primary/15 shadow-[0_0_20px_rgba(217,184,118,0.28)]"
              : "h-4 w-4 border-primary/60 bg-primary/35"
          )}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
        </div>
      )}
    </motion.div>
  );
}
