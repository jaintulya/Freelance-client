"use client";

import * as React from "react";
import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import "./brand-logo.css";

const WORDS_CYCLE = [
  { text: "FreelanceFlow", holdMs: 3600 },
  { text: "Discover", holdMs: 2500 },
  { text: "Create", holdMs: 2500 },
  { text: "Grow", holdMs: 2500 },
] as const;

const FLAP_DURATION_SEC = 0.68;
const FLAP_STAGGER_SEC = 0.068;

export function BrandLogo({
  collapsed = false,
  className,
}: {
  collapsed?: boolean;
  className?: string;
}) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [hovered, setHovered] = React.useState(false);
  const hoveredRef = React.useRef(false);
  const [tossPhase, setTossPhase] = React.useState<"idle" | "tossing" | "landed">(
    "idle"
  );
  const [tossAngle, setTossAngle] = React.useState(0);
  const [tossKey, setTossKey] = React.useState(0);

  const [resumeTick, setResumeTick] = React.useState(0);
  const [cycleState, setCycleState] = React.useState({
    wordIdx: 0,
    prevText: WORDS_CYCLE[0].text as string,
    tick: 0,
    isFlipping: false,
  });

  const timersRef = React.useRef<number[]>([]);

  const clearTossTimers = React.useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  React.useEffect(() => {
    return () => clearTossTimers();
  }, [clearTossTimers]);

  // Automatic 3D minimal split-flap cycle: FreelanceFlow -> Discover -> Create -> Grow
  React.useEffect(() => {
    if (collapsed || prefersReducedMotion) return;

    const currentHold =
      cycleState.tick === 0 ? 1500 : WORDS_CYCLE[cycleState.wordIdx].holdMs;

    const nextTimer = window.setTimeout(() => {
      if (typeof document !== "undefined" && document.hidden) {
        setResumeTick((t) => t + 1);
        return;
      }
      setCycleState((prev) => {
        const nextIdx = (prev.wordIdx + 1) % WORDS_CYCLE.length;
        return {
          wordIdx: nextIdx,
          prevText: WORDS_CYCLE[prev.wordIdx].text,
          tick: prev.tick + 1,
          isFlipping: true,
        };
      });
    }, currentHold);

    return () => window.clearTimeout(nextTimer);
  }, [
    collapsed,
    prefersReducedMotion,
    cycleState.wordIdx,
    cycleState.tick,
    resumeTick,
  ]);

  // Once all staggered flaps finish folding cleanly, settle back to crisp intact glyphs
  React.useEffect(() => {
    if (!cycleState.isFlipping) return;
    const activeWord = WORDS_CYCLE[cycleState.wordIdx].text;
    const maxCount = Math.max(cycleState.prevText.length, activeWord.length);
    const totalMs = Math.ceil(
      ((maxCount - 1) * FLAP_STAGGER_SEC + FLAP_DURATION_SEC) * 1000 + 120
    );
    const settleTimer = window.setTimeout(() => {
      setCycleState((prev) => ({ ...prev, isFlipping: false }));
    }, totalMs);
    return () => window.clearTimeout(settleTimer);
  }, [cycleState.isFlipping, cycleState.wordIdx, cycleState.prevText.length]);

  function handleTriggerToss() {
    if (prefersReducedMotion) return;

    clearTossTimers();

    const currentEffective =
      tossPhase !== "idle" ? tossAngle : hovered ? tossAngle + 180 : tossAngle;
    const nextCoinFaceBase = Math.floor(currentEffective / 360) * 360 + 180;
    const nextSpinTarget =
      nextCoinFaceBase <= currentEffective + 360
        ? nextCoinFaceBase + 720
        : nextCoinFaceBase + 360;

    setTossAngle(nextSpinTarget);
    setTossKey((k) => k + 1);
    setTossPhase("tossing");

    const landTimer = window.setTimeout(() => {
      setTossPhase("landed");
    }, 1150);

    const settleTimer = window.setTimeout(() => {
      setTossAngle((prev) =>
        hoveredRef.current
          ? Math.floor(prev / 360) * 360
          : Math.ceil(prev / 360) * 360
      );
      setTossPhase("idle");
    }, 1900);

    timersRef.current = [landTimer, settleTimer];
  }

  const targetRotateY =
    tossPhase !== "idle"
      ? tossAngle
      : hovered
        ? tossAngle + 180
        : tossAngle;

  const activeWord = WORDS_CYCLE[cycleState.wordIdx].text;
  const activeLetters = Array.from(activeWord);
  const prevLetters = Array.from(cycleState.prevText);
  const isSettled = !cycleState.isFlipping;

  return (
    <div
      data-cursor="default"
      onMouseEnter={() => {
        hoveredRef.current = true;
        setHovered(true);
      }}
      onMouseLeave={() => {
        hoveredRef.current = false;
        setHovered(false);
      }}
      onClick={handleTriggerToss}
      className={cn(
        "group relative inline-flex cursor-pointer items-center gap-2 select-none",
        className
      )}
    >
      {/* 3D Perspective Coin Stage */}
      <div
        className="relative h-[38px] w-[38px] shrink-0"
        style={{ perspective: "720px" }}
      >
        {tossPhase === "landed" && !prefersReducedMotion && (
          <motion.span
            key={`ring-${tossKey}`}
            aria-hidden="true"
            initial={{ scale: 0.72, opacity: 0.85 }}
            animate={{ scale: 1.58, opacity: 0 }}
            transition={{ duration: 0.55, ease: "easeOut" }}
            className="pointer-events-none absolute inset-0 rounded-full border border-primary"
          />
        )}

        <motion.div
          animate={
            prefersReducedMotion
              ? { y: 0, scale: 1 }
              : tossPhase === "tossing"
                ? {
                    y: [0, -22, -26, -12, 0],
                    scale: [1, 1.15, 1.2, 1.07, 1],
                  }
                : {
                    y: hovered ? -2 : 0,
                    scale: hovered ? 1.06 : 1,
                  }
          }
          transition={
            tossPhase === "tossing"
              ? {
                  duration: 1.15,
                  times: [0, 0.28, 0.52, 0.78, 1],
                  ease: [0.22, 1, 0.36, 1],
                }
              : {
                  type: "spring",
                  stiffness: 210,
                  damping: 22,
                }
          }
          className="h-full w-full"
          style={{ transformStyle: "preserve-3d" }}
        >
          <motion.div
            animate={{
              rotateY: prefersReducedMotion ? 0 : targetRotateY,
            }}
            transition={
              tossPhase === "tossing"
                ? {
                    duration: 1.15,
                    ease: [0.22, 1, 0.36, 1],
                  }
                : {
                    type: "spring",
                    stiffness: 150,
                    damping: 20,
                    mass: 1.05,
                  }
            }
            className="relative h-full w-full"
            style={{ transformStyle: "preserve-3d" }}
          >
            {/* Metallic Mid-Plane Rim */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full bg-[#B48A37]"
              style={{ transform: "translateZ(0px)" }}
            />

            {/* FRONT FACE: Sculpted 'F' Logo Medallion */}
            <span
              className="absolute inset-0 flex items-center justify-center overflow-hidden rounded-full border border-[var(--border-gold)] bg-[#0A0A0C] shadow-[0_0_22px_rgba(217,184,118,0.24)]"
              style={{
                backfaceVisibility: "hidden",
                WebkitBackfaceVisibility: "hidden",
                transform: "rotateY(0deg) translateZ(1.5px)",
              }}
            >
              <Image
                src="/brand/freelanceflow-mark.jpg"
                alt={collapsed ? "FreelanceFlow" : ""}
                width={76}
                height={76}
                priority
                className="h-full w-full scale-[1.11] object-cover"
              />
            </span>

            {/* BACK FACE: Minted 3D Gold Coin */}
            <span
              aria-hidden="true"
              className="absolute inset-0 flex items-center justify-center overflow-hidden rounded-full border-[1.5px] border-[#FCEAB8] shadow-[0_0_28px_rgba(217,184,118,0.52)]"
              style={{
                backfaceVisibility: "hidden",
                WebkitBackfaceVisibility: "hidden",
                transform: "rotateY(180deg) translateZ(1.5px)",
                background:
                  "radial-gradient(circle at 30% 24%, #FFF6D6 0%, #E7CF98 34%, #D9B876 64%, #9A7126 100%)",
              }}
            >
              <span className="pointer-events-none absolute inset-[2.5px] rounded-full border border-dashed border-[#5A3F10]/50" />
              <span className="pointer-events-none absolute inset-[5.5px] rounded-full border border-[#FFF4CE]/60 bg-[radial-gradient(circle_at_35%_30%,rgba(255,248,220,0.35),transparent_70%)]" />
              <span className="relative z-10 font-display text-[17px] font-semibold leading-none text-[#2B1D05] drop-shadow-[0_1px_0_rgba(255,244,200,0.75)]">
                ₹
              </span>
            </span>
          </motion.div>
        </motion.div>
      </div>

      {/* Attractive Fraunces Two-Tone Wordmark with Minimal 3D Split-Flap Animation */}
      {!collapsed && (
        <div
          aria-label="FreelanceFlow"
          className="flex min-w-0 flex-col justify-center"
        >
          {prefersReducedMotion ? (
            <div className="flex items-baseline whitespace-nowrap leading-none">
              <span className="font-display text-[19px] font-light tracking-[-0.025em] text-foreground">
                Freelance
              </span>
              <span className="vault-flow-shimmer ml-[0.5px] pr-[2px] font-display text-[19.5px] font-medium italic tracking-[-0.02em]">
                Flow
              </span>
            </div>
          ) : isSettled ? (
            <div
              aria-hidden="true"
              className="flex min-w-[122px] items-baseline whitespace-nowrap leading-none"
            >
              {activeWord === "FreelanceFlow" ? (
                <>
                  <span className="font-display text-[19px] font-light tracking-[-0.025em] text-foreground">
                    Freelance
                  </span>
                  <span className="vault-flow-shimmer ml-[0.5px] pr-[3px] font-display text-[19.5px] font-medium italic tracking-[-0.02em]">
                    Flow
                  </span>
                </>
              ) : (
                <span className="vault-flow-shimmer pr-[3px] font-display text-[19.5px] font-medium italic tracking-[-0.02em]">
                  {activeWord}
                </span>
              )}
            </div>
          ) : (
            <div
              aria-hidden="true"
              className="flex min-w-[122px] items-center whitespace-nowrap tracking-[-0.025em]"
            >
              {(() => {
                const prevWord = cycleState.prevText;
                const slotCount = Math.max(
                  prevLetters.length,
                  activeLetters.length
                );

                return Array.from({ length: slotCount }, (_, idx) => {
                  const prevChar = prevLetters[idx] ?? "";
                  const targetChar = activeLetters[idx] ?? "";
                  const isPrevBrand = prevWord === "FreelanceFlow";
                  const isTargetBrand = activeWord === "FreelanceFlow";
                  const prevIsGold = !isPrevBrand || idx >= 9;
                  const targetIsGold = !isTargetBrand || idx >= 9;
                  const isTargetLast = idx === activeLetters.length - 1;
                  const isShrinkingOut = targetChar === "";
                  const isGrowingIn = prevChar === "" && targetChar !== "";

                  // Solid high-contrast ink inside 3D flaps (gradient background-clip disappears on preserve-3d surfaces in some browsers)
                  const flapTextClass = (gold: boolean) =>
                    gold
                      ? "font-display text-[19.5px] font-medium italic tracking-[-0.02em] text-primary"
                      : "font-display text-[19px] font-light tracking-[-0.025em] text-foreground";

                  const delaySec = idx * FLAP_STAGGER_SEC;

                  return (
                    <motion.span
                      key={`flap-${cycleState.tick}-${idx}`}
                      initial={
                        isGrowingIn ? { width: 0, opacity: 0 } : undefined
                      }
                      animate={{
                        width: isShrinkingOut ? 0 : "auto",
                        opacity: isShrinkingOut ? 0 : 1,
                      }}
                      transition={{
                        duration: 0.42,
                        delay: isShrinkingOut
                          ? delaySec + FLAP_DURATION_SEC * 0.55
                          : delaySec,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      style={
                        {
                          "--flap-dur": `${FLAP_DURATION_SEC}s`,
                          "--flap-delay": `${delaySec}s`,
                        } as React.CSSProperties
                      }
                      className={cn(
                        "brand-flap-slot",
                        targetIsGold && isTargetLast && targetChar && "pr-[3px]",
                        isTargetBrand && idx === 9 && "ml-[0.5px]"
                      )}
                    >
                      <span className="brand-flap-tile is-flipping">
                        {/* Natural typographic width sizer */}
                        <span
                          className={cn(
                            "invisible block h-[28px] leading-[28px] select-none",
                            flapTextClass(targetChar ? targetIsGold : prevIsGold)
                          )}
                        >
                          {targetChar || prevChar}
                        </span>

                        {/* Bottom stationary top-half: reveals next glyph as front flap drops */}
                        <span className="brand-flap-half brand-flap-half--top">
                          <span
                            className={cn(
                              "brand-flap-glyph",
                              flapTextClass(targetIsGold)
                            )}
                          >
                            {targetChar || "\u00A0"}
                          </span>
                        </span>

                        {/* Bottom stationary bottom-half: covers old glyph until new back flap lands */}
                        <span className="brand-flap-half brand-flap-half--bottom">
                          <span
                            className={cn(
                              "brand-flap-glyph",
                              flapTextClass(prevIsGold)
                            )}
                          >
                            {prevChar || "\u00A0"}
                          </span>
                        </span>

                        {/* Falling front top flap (old char) */}
                        <span className="brand-flap-leaf brand-flap-leaf--front">
                          <span
                            className={cn(
                              "brand-flap-glyph",
                              flapTextClass(prevIsGold)
                            )}
                          >
                            {prevChar || "\u00A0"}
                          </span>
                        </span>

                        {/* Unfolding back bottom flap (new char) */}
                        <span className="brand-flap-leaf brand-flap-leaf--back">
                          <span
                            className={cn(
                              "brand-flap-glyph",
                              flapTextClass(targetIsGold)
                            )}
                          >
                            {targetChar || "\u00A0"}
                          </span>
                        </span>

                        {/* Subtle gold hinge glint during fold */}
                        <span aria-hidden="true" className="brand-flap-hinge" />
                      </span>
                    </motion.span>
                  );
                });
              })()}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
