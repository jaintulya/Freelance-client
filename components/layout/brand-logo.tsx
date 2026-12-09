import { cn } from "@/lib/utils";

export function BrandLogo({
  collapsed = false,
  className,
}: {
  collapsed?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <span
        aria-hidden="true"
        className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full border-[1.5px] border-primary/90 bg-primary/[0.06] font-display text-[19px] font-normal italic leading-none text-primary shadow-[0_0_24px_rgba(217,184,118,0.14)]"
      >
        <span className="-mt-0.5 pr-[1px]">f</span>
      </span>
      {!collapsed && (
        <span className="font-display text-[21px] font-normal tracking-[-0.015em] text-foreground">
          FreelanceFlow
        </span>
      )}
    </div>
  );
}
