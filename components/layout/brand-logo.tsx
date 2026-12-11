"use client";

import * as React from "react";
import Image from "next/image";
import { useTheme } from "next-themes";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import "./brand-logo.css";

const WORDS_CYCLE = [
  { text: "FreelanceFlow", holdMs: 3600 },
  { text: "Discover", holdMs: 2600 },
  { text: "Create", holdMs: 2600 },
  { text: "Grow", holdMs: 2600 },
] as const;

const FLAP_DURATION_SEC = 0.48;
const FLAP_STAGGER_SEC = 0.055;
const TAIL_STAGGER_SEC = 0.045;
const TAIL_COLLAPSE_DURATION_SEC = 0.28;

export function BrandLogo({
  collapsed = false,
  className,
}: {
  collapsed?: boolean;
  className?: string;
}) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  const [hovered, setHovered] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const isLight = mounted && resolvedTheme === "light";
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
  const measureRootRef = React.useRef<HTMLDivElement>(null);
  const [widthsByWord, setWidthsByWord] = React.useState<
    Record<string, number[]>
  >({});
  const [fontsVersion, setFontsVersion] = React.useState(0);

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

  // Ensure accurate Fraunces letter widths once custom fonts settle
  React.useEffect(() => {
    if (typeof document === "undefined" || !("fonts" in document)) return;
    let cancelled = false;
    document.fonts.ready.then(() => {
      if (!cancelled) setFontsVersion((v) => v + 1);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Pre-measure exact character widths for every word cleanly once fonts settle
  React.useLayoutEffect(() => {
    if (collapsed || prefersReducedMotion) return;
    const root = measureRootRef.current;
    if (!root) return;

    const measured: Record<string, number[]> = {};
    for (const row of Array.from(root.children)) {
      const el = row as HTMLElement;
      const word = el.dataset.word;
      if (!word) continue;
      measured[word] = Array.from(el.children).map(
        (child) => (child as HTMLElement).getBoundingClientRect().width
      );
    }
    setWidthsByWord(measured);
  }, [collapsed, prefersReducedMotion, fontsVersion]);

  // Once all staggered flips and any right-to-left tail collapses complete, settle cleanly
  React.useEffect(() => {
    if (!cycleState.isFlipping) return;
    const prevCount = cycleState.prevText.length;
    const activeCount = WORDS_CYCLE[cycleState.wordIdx].text.length;

    const replaceEndSec =
      Math.max(0, activeCount - 1) * FLAP_STAGGER_SEC + FLAP_DURATION_SEC;

    let tailEndSec = 0;
    if (prevCount > activeCount) {
      const tailCount = prevCount - activeCount;
      const tailStartSec =
        Math.max(0, activeCount - 1) * FLAP_STAGGER_SEC + 0.04;
      tailEndSec =
        tailStartSec +
        Math.max(0, tailCount - 1) * TAIL_STAGGER_SEC +
        Math.max(FLAP_DURATION_SEC, TAIL_COLLAPSE_DURATION_SEC + FLAP_DURATION_SEC * 0.42);
    }

    const totalMs = Math.ceil(Math.max(replaceEndSec, tailEndSec) * 1000 + 100);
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
              className={cn(
                "absolute inset-0 flex items-center justify-center overflow-hidden rounded-full border transition-all duration-300",
                isLight
                  ? "border-[#C9A45C] bg-[#0D1E3D] shadow-[0_0_18px_rgba(30,63,122,0.32),0_0_10px_rgba(201,164,92,0.28)]"
                  : "border-[var(--border-gold)] bg-[#0A0A0C] shadow-[0_0_22px_rgba(217,184,118,0.24)]"
              )}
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
                className={cn(
                  "h-full w-full scale-[1.11] object-cover transition-all duration-300",
                  isLight &&
                    "hue-rotate-[172deg] saturate-[1.32] contrast-[1.04] brightness-[1.08]"
                )}
              />
              {isLight && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle_at_30%_22%,rgba(231,207,152,0.22),transparent_60%)] ring-1 ring-inset ring-[#E7CF98]/45"
                />
              )}
            </span>

            {/* BACK FACE: Minted 3D Coin */}
            <span
              aria-hidden="true"
              className={cn(
                "absolute inset-0 flex items-center justify-center overflow-hidden rounded-full border-[1.5px] transition-all duration-300",
                isLight
                  ? "border-[#E7CF98] shadow-[0_0_24px_rgba(201,164,92,0.4),0_0_16px_rgba(30,63,122,0.32)]"
                  : "border-[#FCEAB8] shadow-[0_0_28px_rgba(217,184,118,0.52)]"
              )}
              style={{
                backfaceVisibility: "hidden",
                WebkitBackfaceVisibility: "hidden",
                transform: "rotateY(180deg) translateZ(1.5px)",
                background: isLight
                  ? "radial-gradient(circle at 30% 24%, #4B79C7 0%, #1E3F7A 58%, #13274D 100%)"
                  : "radial-gradient(circle at 30% 24%, #FFF6D6 0%, #E7CF98 34%, #D9B876 64%, #9A7126 100%)",
              }}
            >
              <span
                className={cn(
                  "pointer-events-none absolute inset-[2.5px] rounded-full border border-dashed",
                  isLight ? "border-[#E7CF98]/70" : "border-[#5A3F10]/50"
                )}
              />
              <span
                className={cn(
                  "pointer-events-none absolute inset-[5.5px] rounded-full border",
                  isLight
                    ? "border-[#E7CF98]/55 bg-[radial-gradient(circle_at_35%_30%,rgba(231,207,152,0.25),transparent_70%)]"
                    : "border-[#FFF4CE]/60 bg-[radial-gradient(circle_at_35%_30%,rgba(255,248,220,0.35),transparent_70%)]"
                )}
              />
              <span
                className={cn(
                  "relative z-10 font-display text-[17px] font-semibold leading-none",
                  isLight
                    ? "text-[#F7E6B8] drop-shadow-[0_1px_1px_rgba(15,23,42,0.6)]"
                    : "text-[#2B1D05] drop-shadow-[0_1px_0_rgba(255,244,200,0.75)]"
                )}
              >
                ₹
              </span>
            </span>
          </motion.div>
        </motion.div>
      </div>

      {/* Attractive Fraunces Two-Tone Wordmark with Consistent Slot Metrics & 3D Split-Flap */}
      {!collapsed && (
        <div
          aria-label="FreelanceFlow"
          className="flex min-w-0 flex-col justify-center"
        >
          {prefersReducedMotion ? (
            <div className="flex items-baseline whitespace-nowrap leading-none">
              <span className="font-display text-[19px] font-light tracking-[-0.02em] text-foreground">
                Freelance
              </span>
              <span className="ml-[0.5px] font-display text-[19px] font-medium italic tracking-[-0.02em] text-primary">
                Flow
              </span>
            </div>
          ) : (
            <div
              aria-hidden="true"
              className="relative flex min-w-[132px] items-center whitespace-nowrap"
            >
              {/* Hidden exact Fraunces letter-width probes calibrated for all cycle words */}
              <div
                ref={measureRootRef}
                aria-hidden="true"
                className="pointer-events-none invisible fixed left-[-9999px] top-[-9999px] whitespace-nowrap"
              >
                {WORDS_CYCLE.map(({ text: word }) => (
                  <span
                    key={word}
                    data-word={word}
                    className="inline-flex whitespace-nowrap"
                  >
                    {Array.from(word).map((ch, i) => (
                      <span
                        key={`${word}-${i}`}
                        className={cn(
                          "inline-block h-[28px] leading-[28px]",
                          word !== "FreelanceFlow" || i >= 9
                            ? "font-display text-[19px] font-medium italic"
                            : "font-display text-[19px] font-light"
                        )}
                      >
                        {ch}
                      </span>
                    ))}
                  </span>
                ))}
              </div>

              {(() => {
                const prevWord = cycleState.prevText;
                const prevWidths = widthsByWord[prevWord];
                const nextWidths = widthsByWord[activeWord];
                const slotCount = cycleState.isFlipping
                  ? Math.max(prevLetters.length, activeLetters.length)
                  : activeLetters.length;

                return Array.from({ length: slotCount }, (_, idx) => {
                  const prevChar = prevLetters[idx] ?? "";
                  const targetChar = activeLetters[idx] ?? "";
                  const isPrevBrand = prevWord === "FreelanceFlow";
                  const isTargetBrand = activeWord === "FreelanceFlow";
                  const prevIsGold = !isPrevBrand || idx >= 9;
                  const targetIsGold = !isTargetBrand || idx >= 9;
                  const isShrinkingOut =
                    cycleState.isFlipping && targetChar === "";
                  const isGrowingIn =
                    cycleState.isFlipping &&
                    prevChar === "" &&
                    targetChar !== "";

                  // Unified typography & colors across BOTH flipping and settled states (0px post-landing shift)
                  const letterClass = (gold: boolean) =>
                    gold
                      ? "font-display text-[19px] font-medium italic text-primary drop-shadow-[0_0_8px_var(--accent-shadow)]"
                      : "font-display text-[19px] font-light text-foreground";

                  // Forward left-to-right stagger for replacements & growing chars;
                  // Right-to-left stagger after target word begins completing for shrinking tail chars
                  const tailStartSec =
                    Math.max(0, activeLetters.length - 1) * FLAP_STAGGER_SEC +
                    0.04;
                  const reverseTailIdx = Math.max(
                    0,
                    prevLetters.length - 1 - idx
                  );
                  const flapDelaySec = isShrinkingOut
                    ? tailStartSec + reverseTailIdx * TAIL_STAGGER_SEC
                    : idx * FLAP_STAGGER_SEC;

                  const prevW = prevWidths?.[idx];
                  const nextW = nextWidths?.[idx];

                  const animatedWidth: number | "auto" = !cycleState.isFlipping
                    ? (nextW ?? "auto")
                    : isShrinkingOut
                      ? 0
                      : (nextW ?? "auto");

                  return (
                    <motion.span
                      key={`slot-${idx}`}
                      initial={
                        isGrowingIn
                          ? { width: 0, opacity: 0 }
                          : { width: prevW ?? nextW ?? "auto", opacity: 1 }
                      }
                      animate={{
                        width: animatedWidth,
                        opacity: isShrinkingOut ? 0 : 1,
                      }}
                      transition={{
                        width: isShrinkingOut
                          ? {
                              duration: TAIL_COLLAPSE_DURATION_SEC,
                              delay: flapDelaySec + FLAP_DURATION_SEC * 0.42,
                              ease: [0.22, 1, 0.36, 1],
                            }
                          : {
                              duration: FLAP_DURATION_SEC * 0.85,
                              delay: flapDelaySec,
                              ease: [0.22, 1, 0.36, 1],
                            },
                        opacity: isShrinkingOut
                          ? {
                              duration: TAIL_COLLAPSE_DURATION_SEC * 0.8,
                              delay: flapDelaySec + FLAP_DURATION_SEC * 0.45,
                              ease: "easeOut",
                            }
                          : isGrowingIn
                            ? {
                                duration: FLAP_DURATION_SEC * 0.65,
                                delay: flapDelaySec,
                                ease: "easeOut",
                              }
                            : { duration: 0.12 },
                      }}
                      style={
                        {
                          "--flap-dur": `${FLAP_DURATION_SEC}s`,
                          "--flap-delay": `${flapDelaySec}s`,
                        } as React.CSSProperties
                      }
                      className={cn(
                        "brand-flap-slot",
                        (isTargetBrand || (cycleState.isFlipping && isPrevBrand)) &&
                          idx === 9 &&
                          "ml-[1px]"
                      )}
                    >
                      <span
                        key={
                          cycleState.isFlipping
                            ? `tile-flip-${cycleState.tick}`
                            : "tile-static"
                        }
                        className={cn(
                          "brand-flap-tile",
                          cycleState.isFlipping && "is-flipping"
                        )}
                      >
                        {cycleState.isFlipping ? (
                          <>
                            <span className="brand-flap-half brand-flap-half--top">
                              <span
                                className={cn(
                                  "brand-flap-glyph",
                                  letterClass(targetIsGold)
                                )}
                              >
                                {targetChar || "\u00A0"}
                              </span>
                            </span>

                            <span className="brand-flap-half brand-flap-half--bottom">
                              <span
                                className={cn(
                                  "brand-flap-glyph",
                                  letterClass(prevIsGold)
                                )}
                              >
                                {prevChar || "\u00A0"}
                              </span>
                            </span>

                            <span className="brand-flap-leaf brand-flap-leaf--front">
                              <span
                                className={cn(
                                  "brand-flap-glyph",
                                  letterClass(prevIsGold)
                                )}
                              >
                                {prevChar || "\u00A0"}
                              </span>
                            </span>

                            <span className="brand-flap-leaf brand-flap-leaf--back">
                              <span
                                className={cn(
                                  "brand-flap-glyph",
                                  letterClass(targetIsGold)
                                )}
                              >
                                {targetChar || "\u00A0"}
                              </span>
                            </span>

                            <span
                              aria-hidden="true"
                              className="brand-flap-hinge"
                            />
                          </>
                        ) : (
                          <span
                            className={cn(
                              "brand-flap-static",
                              letterClass(targetIsGold)
                            )}
                          >
                            {targetChar || "\u00A0"}
                          </span>
                        )}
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
