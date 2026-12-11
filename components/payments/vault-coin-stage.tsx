"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Volume2, VolumeX } from "lucide-react";
import { GoldCoinStaticFallback } from "@/components/three/gold-coin-fallback";
import { GoldCoinHero } from "@/components/three/gold-coin-hero";
import {
  isVaultSoundMuted,
  setVaultSoundMuted,
} from "@/lib/vault-sound";
import { cn } from "@/lib/utils";

const BURST_PARTICLES = Array.from({ length: 16 }, (_, idx) => {
  const angle = (idx / 16) * Math.PI * 2;
  const dist = 42 + (idx % 3) * 20;
  return {
    id: idx,
    dx: Math.round(Math.cos(angle) * dist),
    dy: Math.round(Math.sin(angle) * dist - 14),
    darkColor: idx % 4 === 0 ? "#F7E6B8" : idx % 3 === 0 ? "#86B79A" : "#D9B876",
    lightColor: idx % 4 === 0 ? "#E7CF98" : idx % 3 === 0 ? "#C9A45C" : "#1E3F7A",
    size: idx % 2 === 0 ? 6 : 4,
  };
});

export function VaultCoinStage({
  dropCount = 0,
  className,
}: {
  dropCount?: number;
  className?: string;
}) {
  const prefersReducedMotion = useReducedMotion();
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  const [muted, setMuted] = React.useState(false);
  const [animatingDropKey, setAnimatingDropKey] = React.useState<number | null>(
    null
  );

  React.useEffect(() => {
    setMounted(true);
    setMuted(isVaultSoundMuted());
  }, []);

  const isLight = mounted && resolvedTheme === "light";

  React.useEffect(() => {
    if (dropCount <= 0) return;
    setAnimatingDropKey(dropCount);
    const timer = window.setTimeout(() => {
      setAnimatingDropKey(null);
    }, 1050);
    return () => window.clearTimeout(timer);
  }, [dropCount]);

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    setVaultSoundMuted(next);
  }

  return (
    <div
      className={cn(
        "relative flex flex-col items-center justify-center",
        className
      )}
    >
      {/* Sound Mute Toggle */}
      <button
        type="button"
        onClick={toggleMute}
        aria-label={muted ? "Unmute Vault chime" : "Mute Vault chime"}
        title={muted ? "Unmute coin sound" : "Mute coin sound"}
        className="mb-1 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card/80 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:border-[color:var(--border-gold)] hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {muted ? (
          <>
            <VolumeX className="h-3 w-3" />
            Muted
          </>
        ) : (
          <>
            <Volume2 className="h-3 w-3 text-primary" />
            Sound on
          </>
        )}
      </button>

      {/* Hero PBR Coin Stage (static relative to mouse hover) */}
      <div className="relative flex h-[208px] w-[208px] items-center justify-center">
        <GoldCoinHero
          size="md"
          showOrbitRings
          spinSpeed={0.55}
          interactive={false}
        />

        {/* Coin Drop + Radial Gold Confetti Burst on Payment Saved */}
        <AnimatePresence>
          {animatingDropKey !== null && !prefersReducedMotion && (
            <div
              key={animatingDropKey}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
            >
              <motion.div
                initial={{ y: -85, scale: 0.95, opacity: 1, rotateY: 0 }}
                animate={{ y: 82, scale: 0.42, opacity: 0, rotateY: 540 }}
                exit={{ opacity: 0 }}
                transition={{
                  duration: 0.65,
                  ease: [0.35, 0, 0.25, 1],
                }}
              >
                <GoldCoinStaticFallback size="sm" className="h-16 w-16 text-2xl" />
              </motion.div>

              <div className="absolute bottom-4 flex items-center justify-center">
                {BURST_PARTICLES.map((p) => (
                  <motion.span
                    key={p.id}
                    initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
                    animate={{ x: p.dx, y: p.dy, scale: 0, opacity: 0 }}
                    transition={{
                      duration: 0.8,
                      delay: 0.35,
                      ease: [0.2, 0.8, 0.2, 1],
                    }}
                    style={{
                      width: p.size,
                      height: p.size,
                      backgroundColor: isLight ? p.lightColor : p.darkColor,
                    }}
                    className="absolute rounded-full shadow-[0_0_8px_var(--accent-shadow)]"
                  />
                ))}
              </div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
