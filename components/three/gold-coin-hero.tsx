"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useTheme } from "next-themes";
import { useReducedMotion } from "framer-motion";
import { GoldCoinStaticFallback } from "@/components/three/gold-coin-fallback";
import { cn } from "@/lib/utils";

const DynamicGoldCoinCanvas = dynamic(
  () => import("@/components/three/gold-coin-canvas"),
  { ssr: false }
);

interface CanvasErrorBoundaryState {
  hasError: boolean;
}

class CanvasErrorBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  CanvasErrorBoundaryState
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): CanvasErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function supportsWebGL(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") || canvas.getContext("webgl"))
    );
  } catch {
    return false;
  }
}

export function GoldCoinHero({
  size = "hero",
  emblem = "₹",
  spinSpeed = 0.52,
  showOrbitRings = true,
  interactive = true,
  className,
}: {
  size?: "sm" | "md" | "lg" | "hero";
  emblem?: string;
  spinSpeed?: number;
  showOrbitRings?: boolean;
  interactive?: boolean;
  className?: string;
}) {
  const prefersReducedMotion = useReducedMotion();
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const pointerRef = React.useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [inView, setInView] = React.useState(true);
  const [webglAvailable, setWebglAvailable] = React.useState(false);
  const [canvasReady, setCanvasReady] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
    setWebglAvailable(supportsWebGL());
  }, []);

  const coinVariant =
    mounted && resolvedTheme === "light" ? "sapphire" : "gold";

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setInView(entry.isIntersecting);
        }
      },
      { threshold: 0.05 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    if (!interactive || prefersReducedMotion || !inView) {
      pointerRef.current = { x: 0, y: 0 };
      return;
    }

    const handleWindowPointerMove = (e: PointerEvent) => {
      if (window.innerWidth === 0 || window.innerHeight === 0) return;
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = -((e.clientY / window.innerHeight) * 2 - 1);
      pointerRef.current = {
        x: Math.max(-1, Math.min(1, nx)),
        y: Math.max(-1, Math.min(1, ny)),
      };
    };

    const handlePointerLeaveWindow = () => {
      pointerRef.current = { x: 0, y: 0 };
    };

    window.addEventListener("pointermove", handleWindowPointerMove, {
      passive: true,
    });
    document.addEventListener("mouseleave", handlePointerLeaveWindow);

    return () => {
      window.removeEventListener("pointermove", handleWindowPointerMove);
      document.removeEventListener("mouseleave", handlePointerLeaveWindow);
    };
  }, [interactive, prefersReducedMotion, inView]);

  const stageSizeClass =
    size === "sm"
      ? "h-32 w-32"
      : size === "md"
        ? "h-48 w-48"
        : size === "lg"
          ? "h-64 w-64 sm:h-72 sm:w-72"
          : "h-[310px] w-[310px] sm:h-[380px] sm:w-[380px] lg:h-[420px] lg:w-[420px]";

  const shouldRenderCanvas = webglAvailable && !prefersReducedMotion;

  return (
    <div
      ref={containerRef}
      data-cursor="default"
      aria-hidden="true"
      className={cn(
        "relative flex items-center justify-center select-none",
        stageSizeClass,
        className
      )}
    >
      {/* Orbital Rings from 00_Sign_in.html (tilted wrapper prevents spin overriding rotateX) */}
      {showOrbitRings && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{ perspective: "960px" }}
        >
          <div
            className="absolute inset-2"
            style={{ transform: "rotateX(74deg)" }}
          >
            <div
              className={cn(
                "h-full w-full rounded-full border-[1.5px] border-dashed border-primary/50",
                !prefersReducedMotion &&
                  inView &&
                  "animate-[spin_18s_linear_infinite]"
              )}
            />
          </div>
          <div
            className="absolute inset-9"
            style={{ transform: "rotateX(62deg) rotateY(18deg)" }}
          >
            <div
              className={cn(
                "h-full w-full rounded-full border border-foreground/20",
                !prefersReducedMotion &&
                  inView &&
                  "animate-[spin_24s_linear_infinite_reverse]"
              )}
            />
          </div>
        </div>
      )}

      {/* Immediate static coin fallback (also retained under reduced motion or WebGL loss) */}
      <div
        className={cn(
          "pointer-events-none absolute inset-0 flex items-center justify-center transition-opacity duration-500",
          shouldRenderCanvas && canvasReady ? "opacity-0" : "opacity-100"
        )}
      >
        <GoldCoinStaticFallback
          emblem={emblem}
          size={size}
          variant={coinVariant}
        />
      </div>

      {/* Lazy code-split 3D PBR Coin */}
      {shouldRenderCanvas && (
        <div
          className={cn(
            "relative z-10 h-full w-full transition-opacity duration-500",
            !interactive && "pointer-events-none",
            canvasReady ? "opacity-100" : "opacity-0"
          )}
        >
          <CanvasErrorBoundary fallback={null}>
            <DynamicGoldCoinCanvas
              emblem={emblem}
              paused={!inView || Boolean(prefersReducedMotion)}
              spinSpeed={spinSpeed}
              variant={coinVariant}
              interactive={interactive}
              pointerRef={interactive ? pointerRef : undefined}
              onReady={() => setCanvasReady(true)}
            />
          </CanvasErrorBoundary>
        </div>
      )}
    </div>
  );
}
