import { cn } from "@/lib/utils";

export function GoldCoinStaticFallback({
  emblem = "₹",
  size = "hero",
  className,
}: {
  emblem?: string;
  size?: "sm" | "md" | "lg" | "hero";
  className?: string;
}) {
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
      ? "inset 0 0 0 4px #C9A45C, inset 0 0 0 5px rgba(255,255,255,0.32), inset 0 0 0 12px #D9B876, inset 0 0 0 13px rgba(120,86,28,0.45)"
      : "inset 0 0 0 8px #C9A45C, inset 0 0 0 10px rgba(255,255,255,0.34), inset 0 0 0 24px #D9B876, inset 0 0 0 25px rgba(120,86,28,0.48)";

  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative flex items-center justify-center rounded-full select-none",
        dimensionClass,
        className
      )}
      style={{
        background:
          "radial-gradient(circle at 30% 24%, #F7E6B8 0%, #D9B876 52%, #8F6F33 100%)",
        boxShadow: `${insetShadow}, 0 26px 55px rgba(0,0,0,0.48)`,
      }}
    >
      <span className="font-display font-normal leading-none text-[#6B4D18] drop-shadow-[0_1px_0_rgba(255,244,210,0.5)]">
        {emblem}
      </span>
    </div>
  );
}
