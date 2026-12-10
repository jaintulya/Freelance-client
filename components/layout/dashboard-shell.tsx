"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Menu } from "lucide-react";
import { VaultaChatbot } from "@/components/ai/vaulta-chatbot";
import { BrandLogo } from "@/components/layout/brand-logo";
import { CommandPalette } from "@/components/layout/command-palette";
import { MobileNav } from "@/components/layout/mobile-nav";
import { PageTransition } from "@/components/layout/page-transition";
import {
  SidebarNav,
  SidebarUserFooter,
} from "@/components/layout/sidebar-nav";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { UserMenu } from "@/components/layout/user-menu";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export interface DashboardShellUser {
  id: string;
  name: string;
  email: string;
  roleTitle?: string;
}

export function DashboardShell({
  user,
  children,
}: {
  user: DashboardShellUser;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground"
      >
        Skip to main content
      </a>

      <aside
        aria-label="Workspace sidebar"
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 flex-col justify-between border-r border-border bg-background/95 px-4 py-6 transition-[width] duration-200 md:flex",
          collapsed ? "w-[76px] items-center px-2.5" : "w-[240px]"
        )}
      >
        <div className="flex min-h-0 flex-1 flex-col gap-7 w-full">
          <div
            className={cn(
              "flex items-center",
              collapsed ? "flex-col gap-3" : "justify-between px-1"
            )}
          >
            <Link
              href="/dashboard"
              className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <BrandLogo collapsed={collapsed} />
            </Link>
            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="flex h-7 w-7 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:border-[var(--border-gold)] hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {collapsed ? (
                <ChevronRight className="h-3.5 w-3.5" />
              ) : (
                <ChevronLeft className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {!collapsed && (
              <p className="vault-eyebrow mb-3 px-3">The Vault</p>
            )}
            <SidebarNav collapsed={collapsed} />
          </div>
        </div>

        <div className="w-full pt-4">
          <SidebarUserFooter user={user} collapsed={collapsed} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-background/85 px-4 backdrop-blur-md sm:px-6 lg:px-10">
          <div className="flex items-center gap-3">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <button
                  type="button"
                  aria-label="Open navigation menu"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card/80 text-foreground transition-colors hover:border-[var(--border-gold)] hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"
                >
                  <Menu className="h-4 w-4" />
                </button>
              </SheetTrigger>
              <SheetContent
                side="left"
                className="flex w-[280px] flex-col justify-between border-r border-border bg-background p-5"
              >
                <SheetTitle className="sr-only">Navigation menu</SheetTitle>
                <div className="flex flex-col gap-7">
                  <BrandLogo />
                  <div>
                    <p className="vault-eyebrow mb-3 px-3">The Vault</p>
                    <SidebarNav onNavigate={() => setMobileOpen(false)} />
                  </div>
                </div>
                <SidebarUserFooter
                  user={user}
                  onNavigate={() => setMobileOpen(false)}
                />
              </SheetContent>
            </Sheet>

            <Link
              href="/dashboard"
              className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"
            >
              <BrandLogo />
            </Link>
            <span className="hidden font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground md:inline-flex items-center gap-2">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-primary"
              />
              Solo Ledger
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <CommandPalette />
            <ThemeToggle />
            <UserMenu
              user={{
                id: user.id,
                name: user.name,
                email: user.email,
                roleTitle: user.roleTitle || "Freelance developer",
              }}
            />
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 pb-28 outline-none sm:px-6 sm:py-7 md:pb-10 lg:px-10 lg:py-8"
        >
          <PageTransition>{children}</PageTransition>
        </main>
      </div>

      <MobileNav />
      <VaultaChatbot userName={user.name} />
    </div>
  );
}
