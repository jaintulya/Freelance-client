"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logoutSessionAction } from "@/actions/auth";
import {
  BarChart3,
  Coins,
  Folder,
  LayoutGrid,
  LogOut,
  Settings,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export const DASHBOARD_NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutGrid },
  { href: "/clients", label: "Clients", icon: Users },
  { href: "/projects", label: "Projects", icon: Folder },
  { href: "/payments", label: "Payments", icon: Coins },
  { href: "/reports", label: "Reports", icon: BarChart3 },
];

export function SidebarNav({
  collapsed = false,
  onNavigate,
  onPreviewSelect,
  activeHrefOverride,
  counts,
  previewOnly = false,
}: {
  collapsed?: boolean;
  onNavigate?: () => void;
  onPreviewSelect?: (href: string) => void;
  activeHrefOverride?: string;
  counts?: Partial<Record<string, string>>;
  previewOnly?: boolean;
}) {
  const pathname = usePathname();
  const currentPath = activeHrefOverride ?? pathname;

  return (
    <nav aria-label="Sidebar navigation" className="flex flex-col gap-1">
      {DASHBOARD_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active =
          currentPath === item.href ||
          (item.href !== "/dashboard" && currentPath.startsWith(`${item.href}/`));
        const countLabel = counts?.[item.href];

        const className = cn(
          "group flex items-center justify-between rounded-[12px] px-3 py-2.5 text-[14px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          collapsed && "justify-center px-2",
          active
            ? "bg-primary/[0.12] font-semibold text-primary"
            : "font-medium text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground"
        );

        const content = (
          <>
            <span className="flex min-w-0 items-center gap-3">
              <Icon
                aria-hidden="true"
                className={cn(
                  "h-[18px] w-[18px] shrink-0 transition-colors",
                  active
                    ? "text-primary"
                    : "text-muted-foreground group-hover:text-foreground"
                )}
              />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </span>
            {!collapsed && (
              <span className="flex items-center gap-2">
                {countLabel && (
                  <span
                    className={cn(
                      "font-mono text-[11px] tracking-[0.08em]",
                      active ? "text-primary" : "text-muted-foreground"
                    )}
                  >
                    {countLabel}
                  </span>
                )}
                {active && (
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                  />
                )}
              </span>
            )}
          </>
        );

        if (previewOnly) {
          return (
            <button
              key={item.href}
              type="button"
              onClick={() => {
                onPreviewSelect?.(item.href);
                onNavigate?.();
              }}
              aria-current={active ? "page" : undefined}
              className={cn(className, "w-full cursor-pointer text-left")}
            >
              {content}
            </button>
          );
        }

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            title={collapsed ? item.label : undefined}
            className={className}
          >
            {content}
          </Link>
        );
      })}
    </nav>
  );
}

function getInitials(name?: string | null, email?: string | null) {
  const source = (name || email || "FF").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function SidebarUserFooter({
  user,
  collapsed = false,
  previewOnly = false,
  onNavigate,
}: {
  user: {
    id?: string;
    name?: string | null;
    email?: string | null;
    roleTitle?: string | null;
  };
  collapsed?: boolean;
  previewOnly?: boolean;
  onNavigate?: () => void;
}) {
  const initials = getInitials(user.name, user.email);
  const [signingOut, setSigningOut] = React.useState(false);

  const handleSignOut = async () => {
    if (previewOnly) {
      toast("Sign out preview", {
        description: "In the live workspace this ends the Vault session cleanly.",
      });
      return;
    }
    if (signingOut) return;
    setSigningOut(true);
    try {
      await logoutSessionAction();
    } finally {
      window.location.assign("/");
    }
  };

  if (collapsed) {
    return (
      <div className="flex flex-col items-center gap-2 border-t border-border pt-3">
        {previewOnly ? (
          <div
            title={user.name || user.email || "Freelancer"}
            className="flex h-[38px] w-[38px] items-center justify-center rounded-full border border-primary/50 bg-primary/10 font-display text-[15px] text-primary"
          >
            {initials}
          </div>
        ) : (
          <Link
            href="/profile"
            onClick={onNavigate}
            title={`${user.name || "Freelancer"} · My Profile`}
            className="flex h-[38px] w-[38px] items-center justify-center rounded-full border border-primary/50 bg-primary/10 font-display text-[15px] text-primary transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {initials}
          </Link>
        )}
        {!previewOnly && (
          <Link
            href="/settings"
            onClick={onNavigate}
            aria-label="Settings & Theme"
            title="Settings & Theme"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Settings className="h-3.5 w-3.5" />
          </Link>
        )}
        <button
          type="button"
          disabled={signingOut}
          onClick={() => void handleSignOut()}
          aria-label="Sign out"
          title="Sign out"
          className="flex h-8 w-8 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
        >
          <LogOut className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-[16px] border border-border bg-card/80 p-3">
      <div className="flex items-center gap-3">
        {previewOnly ? (
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div
              aria-hidden="true"
              className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full border border-primary/50 bg-primary/10 font-display text-[15px] text-primary"
            >
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold text-foreground">
                {user.name || "Freelancer"}
              </p>
              <p className="truncate font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                {user.roleTitle || "Solo Studio"}
              </p>
            </div>
          </div>
        ) : (
          <Link
            href="/profile"
            onClick={onNavigate}
            title="My Profile"
            className="flex min-w-0 flex-1 items-center gap-3 rounded-[10px] transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div
              aria-hidden="true"
              className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full border border-primary/50 bg-primary/10 font-display text-[15px] text-primary"
            >
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold text-foreground">
                {user.name || "Freelancer"}
              </p>
              <p className="truncate font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                {user.roleTitle || "Solo Studio"}
              </p>
            </div>
          </Link>
        )}
        <div className="flex shrink-0 items-center gap-1">
          {!previewOnly && (
            <Link
              href="/settings"
              onClick={onNavigate}
              aria-label="Settings & Theme"
              title="Settings & Theme"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Settings className="h-3.5 w-3.5" />
            </Link>
          )}
          <button
            type="button"
            disabled={signingOut}
            onClick={() => void handleSignOut()}
            aria-label="Sign out"
            title="Sign out"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
