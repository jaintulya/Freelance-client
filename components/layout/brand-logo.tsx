"use client";

import * as React from "react";
import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

const WORDS_CYCLE = [
  { text: "FreelanceFlow", holdMs: 3200 },
  { text: "Discover", holdMs: 1850 },
  { text: "Create", holdMs: 1850 },
  { text: "Grow", holdMs: 1850 },
] as const;

const UPPER_POOL = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const NARROW_LOWER_POOL = "fijlrt";
const WIDE_LOWER_POOL = "abcdeghkmnopqsuvwxyz";
const REEL_ITEM_HEIGHT = 24;

function pickSpinGlyph(
  targetChar: string,
  cycleCount: number,
  charIdx: number,
  step: number
): string {
  const isUpper = targetChar >= "A" && targetChar <= "Z";
  const pool = isUpper
    ? UPPER_POOL
    : NARROW_LOWER_POOL.includes(targetChar)
      ? NARROW_LOWER_POOL
      : WIDE_LOWER_POOL;
  const idx = (cycleCount * 17 + charIdx * 11 + step * 7) % pool.length;
  const candidate = pool[idx];
  return candidate === targetChar
    ? pool[(idx + 2) % pool.length]
    : candidate;
}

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

  const [cycleState, setCycleState] = React.useState({
    wordIdx: 0,
    prevText: WORDS_CYCLE[0].text as string,
    tick: 0,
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

  // Automatic slot-machine lottery reel cycle: FreelanceFlow -> Discover -> Create -> Grow
  React.useEffect(() => {
    if (collapsed || prefersReducedMotion) return;

    const currentHold =
      cycleState.tick === 0 ? 1500 : WORDS_CYCLE[cycleState.wordIdx].holdMs;

    const timeout = window.setTimeout(() => {
      if (typeof document !== "undefined" && document.hidden) {
        setCycleState((s) => ({ ...s }));
        return;
      }
      setCycleState((prev) => {
        const nextIdx = (prev.wordIdx + 1) % WORDS_CYCLE.length;
        return {
          wordIdx: nextIdx,
          prevText: WORDS_CYCLE[prev.wordIdx].text,
          tick: prev.tick + 1,
        };
      });
    }, currentHold);

    return () => window.clearTimeout(timeout);
  }, [collapsed, prefersReducedMotion, cycleState]);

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
    }, 780);

    const settleTimer = window.setTimeout(() => {
      setTossAngle((prev) =>
        hoveredRef.current
          ? Math.floor(prev / 360) * 360
          : Math.ceil(prev / 360) * 360
      );
      setTossPhase("idle");
    }, 1550);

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
        "group relative inline-flex cursor-pointer items-center gap-2.5 select-none",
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
                  duration: 0.78,
                  times: [0, 0.3, 0.52, 0.78, 1],
                  ease: "easeInOut",
                }
              : {
                  type: "spring",
                  stiffness: 360,
                  damping: 24,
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
                    duration: 0.78,
                    ease: [0.22, 0.9, 0.32, 1],
                  }
                : {
                    type: "spring",
                    stiffness: 240,
                    damping: 22,
                    mass: 0.8,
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

      {/* Natural-Kerning Slot-Machine Wordmark */}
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
          ) : (
            <div
              aria-hidden="true"
              className="flex min-w-[122px] items-center whitespace-nowrap tracking-[-0.025em]"
            >
              {activeLetters.map((targetChar, idx) => {
                const isBrand = activeWord === "FreelanceFlow";
                const isGoldChar = !isBrand || idx >= 9;
                const isLast = idx === activeLetters.length - 1;
                const rawPrev = prevLetters[idx];
                const startChar =
                  rawPrev &&
                  NARROW_LOWER_POOL.includes(targetChar) ===
                    NARROW_LOWER_POOL.includes(rawPrev)
                    ? rawPrev
                    : pickSpinGlyph(targetChar, cycleState.tick, idx, 0);

                // 3 intermediate lottery glyphs rolling past before settling on targetChar
                const reelGlyphs = [
                  startChar,
                  pickSpinGlyph(targetChar, cycleState.tick, idx, 1),
                  pickSpinGlyph(targetChar, cycleState.tick, idx, 2),
                  pickSpinGlyph(targetChar, cycleState.tick, idx, 3),
                  targetChar,
                ];

                const isInitialStatic = cycleState.tick === 0;
                const settleY = -(reelGlyphs.length - 1) * REEL_ITEM_HEIGHT;

                return (
                  <span
                    key={`slot-${cycleState.tick}-${idx}`}
                    style={{ height: `${REEL_ITEM_HEIGHT}px` }}
                    className={cn(
                      "relative inline-block overflow-hidden align-top",
                      isGoldChar && isLast && "pr-[2.5px]",
                      isBrand && idx === 9 && "ml-[0.5px]"
                    )}
                  >
                    {/* Exact natural typographic width of targetChar — prevents wide spinning letters from stretching gaps */}
                    <span
                      style={{
                        height: `${REEL_ITEM_HEIGHT}px`,
                        lineHeight: `${REEL_ITEM_HEIGHT}px`,
                      }}
                      className={cn(
                        "invisible block font-display text-[19px] select-none",
                        isGoldChar
                          ? "font-medium italic tracking-[-0.02em]"
                          : "font-light tracking-[-0.025em]"
                      )}
                    >
                      {targetChar}
                    </span>

                    <motion.span
                      initial={{ y: isInitialStatic ? settleY : 0 }}
                      animate={{ y: settleY }}
                      transition={
                        isInitialStatic
                          ? { duration: 0 }
                          : {
                              duration: 0.6 + idx * 0.045,
                              delay: idx * 0.022,
                              ease: [0.16, 1, 0.3, 1],
                            }
                      }
                      className="absolute inset-x-0 top-0 flex flex-col items-center will-change-transform"
                    >
                      {reelGlyphs.map((g, stepIdx) => {
                        const isSpinningMid = stepIdx > 0 && stepIdx < 4;
                        return (
                          <span
                            key={stepIdx}
                            style={{
                              height: `${REEL_ITEM_HEIGHT}px`,
                              lineHeight: `${REEL_ITEM_HEIGHT}px`,
                            }}
                            className={cn(
                              "block font-display text-[19px]",
                              isGoldChar
                                ? cn(
                                    "font-medium italic tracking-[-0.02em]",
                                    isSpinningMid
                                      ? "text-primary/75"
                                      : "vault-flow-shimmer"
                                  )
                                : isSpinningMid
                                  ? "font-light text-primary/80"
                                  : "font-light tracking-[-0.025em] text-foreground"
                            )}
                          >
                            {g}
                          </span>
                        );
                      })}
                    </motion.span>
                  </span>
                );
              })}
            </div>
          )}

          <div className="mt-0.5 flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-[1px] w-4 bg-gradient-to-r from-primary to-primary/25 transition-all duration-300 group-hover:w-7"
            />
            <span className="font-mono text-[8px] font-medium uppercase tracking-[0.22em] text-muted-foreground transition-colors duration-300 group-hover:text-primary">
              Client Studio
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
