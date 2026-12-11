"use client";

import * as React from "react";
import { motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { cn } from "@/lib/utils";

type CursorMode = "default" | "open" | "interactive" | "text" | "hidden";

const CURSOR_MATCH_SELECTOR =
  "input, textarea, select, [contenteditable='true'], [data-cursor], [data-cursor-label], a[href], button:not([disabled]), [role='button'], [role='tab'], [role='menuitem']";

export function CustomVaultCursor() {
  const prefersReducedMotion = useReducedMotion();
  const [enabled, setEnabled] = React.useState(false);
  const [mode, setMode] = React.useState<CursorMode>("hidden");
  const [label, setLabel] = React.useState("Open");
  const modeRef = React.useRef<CursorMode>("hidden");
  const labelRef = React.useRef<string>("Open");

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

    const commitMode = (nextMode: CursorMode, nextLabel?: string) => {
      if (modeRef.current !== nextMode) {
        modeRef.current = nextMode;
        setMode(nextMode);
      }
      if (nextLabel && labelRef.current !== nextLabel) {
        labelRef.current = nextLabel;
        setLabel(nextLabel);
      }
    };

    const handleMove = (e: PointerEvent) => {
      mouseX.set(e.clientX);
      mouseY.set(e.clientY);

      const target = e.target as HTMLElement | null;
      const matched = target?.closest<HTMLElement>(CURSOR_MATCH_SELECTOR);
      if (!matched) {
        commitMode("default");
        return;
      }

      if (
        matched.matches("input, textarea, select, [contenteditable='true']")
      ) {
        commitMode("text");
        return;
      }

      if (matched.dataset.cursor === "default") {
        commitMode("default");
        return;
      }

      if (matched.dataset.cursorLabel) {
        commitMode("open", matched.dataset.cursorLabel);
        return;
      }

      if (matched.matches("a[href]") || matched.dataset.cursor === "open") {
        commitMode("open", "Open");
        return;
      }

      commitMode("interactive");
    };

    const handleLeave = () => {
      commitMode("hidden");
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
        <div className="flex h-7 items-center justify-center rounded-full border border-primary/80 bg-card/95 px-3 shadow-[0_10px_28px_rgba(15,23,42,0.18)] backdrop-blur-md dark:bg-[#141416]/92 dark:shadow-[0_10px_28px_rgba(0,0,0,0.45)]">
          <span className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-primary">
            {label}
          </span>
        </div>
      ) : (
        <div
          className={cn(
            "flex items-center justify-center rounded-full border transition-all duration-150",
            mode === "interactive"
              ? "h-8 w-8 border-primary/70 bg-primary/15 shadow-[0_0_20px_var(--accent-shadow)]"
              : "h-4 w-4 border-primary/60 bg-primary/35"
          )}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
        </div>
      )}
    </motion.div>
  );
}
