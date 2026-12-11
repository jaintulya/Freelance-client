"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";

export function GoldCoinStaticFallback({
  emblem = "₹",
  size = "hero",
  variant,
  className,
}: {
  emblem?: string;
  size?: "sm" | "md" | "lg" | "hero";
  variant?: "gold" | "sapphire";
  className?: string;
}) {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const isSapphire =
    variant === "sapphire" ||
    (variant !== "gold" && mounted && resolvedTheme === "light");

  const dimensionClass =
    size === "sm"
      ? "h-24 w-24 text-4xl"
      : size === "md"
        ? "h-36 w-36 text-6xl"
        : size === "lg"
          ? "h-52 w-52 text-7xl"
          : "h-[240px] w-[240px] text-[108px] sm:h-[288px] sm:w-[288px] sm:text-[132px]";

  const insetShadow =
    size === "sm" || size === "md"
      ? isSapphire
        ? "inset 0 0 0 4px #C9A45C, inset 0 0 0 5px rgba(255,248,220,0.45), inset 0 0 0 12px #1E3F7A, inset 0 0 0 13px rgba(201,164,92,0.55)"
        : "inset 0 0 0 4px #C9A45C, inset 0 0 0 5px rgba(255,255,255,0.32), inset 0 0 0 12px #D9B876, inset 0 0 0 13px rgba(120,86,28,0.45)"
      : isSapphire
        ? "inset 0 0 0 8px #C9A45C, inset 0 0 0 10px rgba(255,248,220,0.45), inset 0 0 0 24px #1E3F7A, inset 0 0 0 25px rgba(201,164,92,0.58)"
        : "inset 0 0 0 8px #C9A45C, inset 0 0 0 10px rgba(255,255,255,0.34), inset 0 0 0 24px #D9B876, inset 0 0 0 25px rgba(120,86,28,0.48)";

  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative flex items-center justify-center rounded-full select-none transition-all duration-300",
        dimensionClass,
        className
      )}
      style={{
        background: isSapphire
          ? "radial-gradient(circle at 30% 24%, #4B79C7 0%, #1E3F7A 58%, #13274D 100%)"
          : "radial-gradient(circle at 30% 24%, #F7E6B8 0%, #D9B876 52%, #8F6F33 100%)",
        boxShadow: isSapphire
          ? `${insetShadow}, 0 24px 50px rgba(20,24,33,0.32)`
          : `${insetShadow}, 0 26px 55px rgba(0,0,0,0.48)`,
      }}
    >
      <span
        className={cn(
          "font-display font-normal leading-none",
          isSapphire
            ? "text-[#F7E6B8] drop-shadow-[0_1px_2px_rgba(15,23,42,0.55)]"
            : "text-[#6B4D18] drop-shadow-[0_1px_0_rgba(255,244,210,0.5)]"
        )}
      >
        {emblem}
      </span>
    </div>
  );
}
