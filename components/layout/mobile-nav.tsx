"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Coins, Folder, LayoutGrid, Users } from "lucide-react";
import { cn } from "@/lib/utils";

export const MOBILE_NAV_ITEMS = [
  { href: "/dashboard", label: "Home", icon: LayoutGrid },
  { href: "/clients", label: "Clients", icon: Users },
  { href: "/projects", label: "Projects", icon: Folder },
  { href: "/payments", label: "Money", icon: Coins },
];

export function MobileNav({
  previewOnly = false,
  activeHrefOverride,
  onPreviewSelect,
  className,
}: {
  previewOnly?: boolean;
  activeHrefOverride?: string;
  onPreviewSelect?: (href: string) => void;
  className?: string;
}) {
  const pathname = usePathname();
  const currentPath = activeHrefOverride ?? pathname;

  return (
    <nav
      aria-label="Mobile navigation"
      className={cn(
        previewOnly
          ? "w-full"
          : "fixed inset-x-4 bottom-3.5 z-40 mx-auto max-w-[410px] md:hidden",
        className
      )}
    >
      <div className="flex min-h-[58px] items-center justify-between gap-1 rounded-full border border-[var(--border-gold-soft)] bg-card/95 p-1.5 shadow-[0_18px_40px_rgba(0,0,0,0.45)] backdrop-blur-xl">
        {MOBILE_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            currentPath === item.href ||
            (item.href !== "/dashboard" && currentPath.startsWith(`${item.href}/`));

          const itemClassName = cn(
            "flex min-h-[46px] flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-2 py-1 text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            active
              ? "bg-primary/15 font-semibold text-primary"
              : "font-medium text-muted-foreground hover:text-foreground"
          );

          const body = (
            <>
              <Icon
                aria-hidden="true"
                className={cn(
                  "h-[17px] w-[17px]",
                  active ? "text-primary" : "text-muted-foreground"
                )}
              />
              <span className="leading-none">{item.label}</span>
            </>
          );

          if (previewOnly) {
            return (
              <button
                key={item.href}
                type="button"
                onClick={() => onPreviewSelect?.(item.href)}
                aria-current={active ? "page" : undefined}
                className={cn(itemClassName, "cursor-pointer")}
              >
                {body}
              </button>
            );
          }

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={itemClassName}
            >
              {body}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
