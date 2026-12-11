"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Coins,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { BrandLogo } from "@/components/layout/brand-logo";
import { MobileNav } from "@/components/layout/mobile-nav";
import {
  SidebarNav,
  SidebarUserFooter,
} from "@/components/layout/sidebar-nav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

const COLOR_SWATCHES = [
  {
    name: "Vault Canvas",
    token: "--background",
    hex: "#0E0E10",
    sampleStyle: { backgroundColor: "#0E0E10" },
    note: "Deep charcoal ground",
  },
  {
    name: "Vault Surface",
    token: "--surface-gradient",
    hex: "#1A1A1D -> #141416",
    sampleStyle: {
      background: "linear-gradient(180deg, #1A1A1D, #141416)",
    },
    note: "Hairline cards & sheets",
  },
  {
    name: "Vault Hero",
    token: "--surface-hero",
    hex: "#211D14 -> #141416",
    sampleStyle: {
      background: "linear-gradient(135deg, #211D14, #141416)",
    },
    note: "Primary earnings highlight",
  },
  {
    name: "Burnished Gold",
    token: "--primary",
    hex: "#D9B876",
    sampleStyle: {
      background: "linear-gradient(160deg, #E7CF98, #C9A45C)",
    },
    note: "Single accent & CTA pills",
  },
  {
    name: "Ivory Ink",
    token: "--foreground",
    hex: "#F2EEE6",
    sampleStyle: { backgroundColor: "#F2EEE6" },
    note: "Primary dark-mode type",
  },
  {
    name: "Muted Ledger",
    token: "--muted-foreground",
    hex: "#8E8A83",
    sampleStyle: { backgroundColor: "#8E8A83" },
    note: "Metadata & captions",
  },
  {
    name: "Sage Positive",
    token: "--positive",
    hex: "#86B79A",
    sampleStyle: { backgroundColor: "#86B79A" },
    note: "Approved & settled",
  },
  {
    name: "Clay Alert",
    token: "--destructive",
    hex: "#D98A73",
    sampleStyle: { backgroundColor: "#D98A73" },
    note: "Overdue & validation",
  },
];

const SAMPLE_ENTRIES = [
  {
    id: "all",
    title: "Kestrel Architecture Rebrand",
    client: "Studio Kestrel",
    amount: "$12,500",
    status: "In Progress",
    badgeVariant: "default" as const,
  },
  {
    id: "active",
    title: "Saffron Ledger Checkout Flow",
    client: "Northstar Labs",
    amount: "$8,400",
    status: "Submitted",
    badgeVariant: "info" as const,
  },
  {
    id: "completed",
    title: "Aurelia Watch Editorial Site",
    client: "Aurelia Geneva",
    amount: "$14,200",
    status: "Settled",
    badgeVariant: "success" as const,
  },
  {
    id: "overdue",
    title: "Q3 Retainer Milestone #2",
    client: "Solstice Roasters",
    amount: "$3,200",
    status: "Overdue",
    badgeVariant: "destructive" as const,
  },
];

export function DesignSystemShowcase() {
  const [sidebarPreviewHref, setSidebarPreviewHref] =
    React.useState("/dashboard");
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [mobilePreviewHref, setMobilePreviewHref] =
    React.useState("/dashboard");
  const [selectStatus, setSelectStatus] = React.useState("in_progress");
  const [dialogOpen, setDialogOpen] = React.useState(false);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[460px] bg-[radial-gradient(ellipse_65%_50%_at_50%_-10%,rgba(37,99,235,0.08),transparent_70%)] dark:bg-[radial-gradient(ellipse_65%_50%_at_50%_-10%,rgba(217,184,118,0.12),transparent_70%)]"
      />

      <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-10">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <BrandLogo />
            </Link>
            <span className="hidden h-4 w-px bg-border sm:block" />
            <span className="vault-eyebrow hidden sm:inline">
              Phase 01 · Design System
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <Button asChild variant="outline" size="sm">
              <Link href="/settings">Theme Settings</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/login">
                Open Sign In
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="relative mx-auto max-w-[1280px] space-y-14 px-4 py-10 sm:px-6 lg:px-10 lg:py-14">
        {/* Hero */}
        <section className="flex flex-col gap-6 border-b border-border pb-10 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-gold-soft)] bg-primary/[0.08] px-3.5 py-1">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-primary">
                The Vault · UI Foundation
              </span>
            </div>
            <h1 className="font-display text-4xl font-light leading-[1.06] tracking-[-0.025em] sm:text-5xl lg:text-[54px]">
              Quiet charcoal restraint,{" "}
              <em className="font-normal italic text-primary">
                forged in gold.
              </em>
            </h1>
            <p className="max-w-xl text-[15px] leading-relaxed text-muted-foreground">
              Every token, typographic proportion, hairline card, and pill
              control behind FreelanceFlow—calibrated for Vault Dark (#0E0E10)
              and Ivory Light (#F6F2EA). Toggle the theme above to verify
              contrast across both surfaces.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              onClick={() =>
                toast.success("Vault ledger calibrated", {
                  description: "Fraunces, Manrope & DM Mono tokens active.",
                })
              }
            >
              <Sparkles className="h-4 w-4" />
              Test Vault Toast
            </Button>
            <Button asChild variant="outline">
              <a href="#navigation-primitives">Inspect Shell & MobileNav</a>
            </Button>
          </div>
        </section>

        {/* 1. Color Tokens */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="vault-eyebrow">01 · Color Architecture</p>
              <h2 className="mt-1 font-display text-2xl font-normal tracking-[-0.015em]">
                Vault Tokens & Hairline Surfaces
              </h2>
            </div>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
              Rule: Max 1 gold-filled card per screen
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {COLOR_SWATCHES.map((swatch) => (
              <Card key={swatch.token} className="overflow-hidden p-4">
                <div
                  className="h-20 w-full rounded-[14px] border border-border/80"
                  style={swatch.sampleStyle}
                />
                <div className="mt-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[14px] font-semibold text-foreground">
                      {swatch.name}
                    </span>
                    <span className="font-mono text-[11px] text-primary">
                      {swatch.hex}
                    </span>
                  </div>
                  <p className="font-mono text-[10px] tracking-[0.06em] text-muted-foreground">
                    {swatch.token} · {swatch.note}
                  </p>
                </div>
              </Card>
            ))}
          </div>
        </section>

        {/* 2. Typography */}
        <section className="space-y-5">
          <div>
            <p className="vault-eyebrow">02 · Typographic Voice</p>
            <h2 className="mt-1 font-display text-2xl font-normal tracking-[-0.015em]">
              Fraunces, Manrope & DM Mono
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <Card variant="hero" className="lg:col-span-7">
              <CardHeader>
                <span className="vault-eyebrow text-primary">
                  Display · Fraunces 300 / 400
                </span>
                <CardTitle className="mt-2 font-display text-4xl font-light leading-[1.08] tracking-[-0.025em] sm:text-5xl">
                  Vault balance{" "}
                  <em className="font-normal italic text-primary">
                    $48,920.00
                  </em>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="font-display text-xl font-normal text-foreground/90">
                  Editorial serif headlines use optical weights 300–400 with
                  tabular lining numerals (tabular-nums) for calm financial
                  authority.
                </p>
                <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-muted-foreground">
                  var(--font-display) · weights 300, 400, italic 400
                </p>
              </CardContent>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader>
                <span className="vault-eyebrow">UI & Ledger Labels</span>
                <CardTitle className="mt-1 text-xl">
                  Manrope Body · DM Mono Metadata
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1">
                  <p className="text-[15px] font-medium text-foreground">
                    Manrope 500 — Primary UI labels & concise project scope
                    copy remain crisp at 14px–16px.
                  </p>
                  <p className="text-[13px] text-muted-foreground">
                    Manrope 400 — Secondary descriptions stay restrained in warm
                    slate #8E8A83.
                  </p>
                </div>
                <div className="rounded-[14px] border border-border bg-background/50 p-3.5">
                  <p className="vault-eyebrow text-primary">
                    DM Mono · Tracking 0.16em
                  </p>
                  <p className="mt-1.5 font-mono text-[13px] tabular-nums text-foreground">
                    INV-2026-014 · DUE 14 OCT · $6,400.00
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* 3. Buttons & Cards */}
        <section className="space-y-5">
          <div>
            <p className="vault-eyebrow">03 · Actions & Card Surfaces</p>
            <h2 className="mt-1 font-display text-2xl font-normal tracking-[-0.015em]">
              Pill Buttons & Three-Tier Cards
            </h2>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Button Variants & Sizes</CardTitle>
              <CardDescription>
                99px pill geometry, gradient gold primary actions with #17140D
                high-contrast ink, and subtle gold hairline outlines.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="default" className="vault-gold-sheen">
                  <Plus className="h-4 w-4" />
                  Gold Gradient Pill
                </Button>
                <Button variant="accent">Solid Gold</Button>
                <Button variant="outline">Outline Gold Pill</Button>
                <Button variant="ink">Dark Ink Pill</Button>
                <Button variant="secondary">Secondary Surface</Button>
                <Button variant="ghost">Ghost</Button>
                <Button variant="destructive">Overdue Clay</Button>
                <Button variant="link">Text Link</Button>
              </div>
              <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
                <Button size="sm">Small Pill</Button>
                <Button size="default">Default Pill</Button>
                <Button size="lg">
                  Large Vault CTA
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <Button size="icon" variant="outline" aria-label="Vault coin">
                  <Coins className="h-4 w-4 text-primary" />
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <Card variant="default">
              <CardHeader>
                <span className="vault-eyebrow">Default Card</span>
                <CardTitle>Hairline Ledger Surface</CardTitle>
                <CardDescription>
                  linear-gradient(180deg, #1A1A1D, #141416) with #2A2A2E
                  hairline border and 20px radius.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="font-mono text-2xl tabular-nums text-foreground">
                  $18,400
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  3 active retainers tracked cleanly
                </p>
              </CardContent>
            </Card>

            <Card variant="hero">
              <CardHeader>
                <span className="vault-eyebrow text-primary">Hero Surface</span>
                <CardTitle>Warm Gold-Tinted Hero</CardTitle>
                <CardDescription>
                  #211D14 -&gt; #141416 with #3A3326 border for total balance &
                  selected client summaries.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="font-display text-3xl font-light tabular-nums text-primary">
                  $48,920
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Settled across Q1–Q4 contracts
                </p>
              </CardContent>
            </Card>

            <Card variant="gold">
              <CardHeader>
                <span className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-primary-foreground/75">
                  Single Signature Accent Block
                </span>
                <CardTitle className="text-primary-foreground">Needs a nudge</CardTitle>
                <CardDescription className="text-primary-foreground/80">
                  Solid theme accent fill reserved for one decisive action block
                  per screen.
                </CardDescription>
              </CardHeader>
              <CardFooter>
                <Button
                  type="button"
                  variant="ink"
                  size="sm"
                  onClick={() =>
                    toast.success("Payment reminder queued", {
                      description: "Preview action from gold card.",
                    })
                  }
                >
                  Record a payment
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </CardFooter>
            </Card>
          </div>
        </section>

        {/* 4. Inputs, Select, Badges & Tabs */}
        <section className="space-y-5">
          <div>
            <p className="vault-eyebrow">04 · Forms, Badges & Filters</p>
            <h2 className="mt-1 font-display text-2xl font-normal tracking-[-0.015em]">
              Inputs, Select, Badges & Tabs
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <Card className="lg:col-span-6">
              <CardHeader>
                <CardTitle>Form Fields</CardTitle>
                <CardDescription>
                  14px rounded dark wells with gold focus ring (#D9B876) and
                  clay validation styling.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <label
                      htmlFor="ds-client"
                      className="vault-eyebrow block"
                    >
                      Client Name
                    </label>
                    <Input
                      id="ds-client"
                      defaultValue="Studio Kestrel"
                      placeholder="Client or studio name"
                    />
                  </div>
                  <div className="space-y-2">
                    <label
                      htmlFor="ds-status"
                      className="vault-eyebrow block"
                    >
                      Milestone Status
                    </label>
                    <Select
                      value={selectStatus}
                      onValueChange={setSelectStatus}
                    >
                      <SelectTrigger id="ds-status">
                        <SelectValue placeholder="Choose status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="planning">Planning</SelectItem>
                        <SelectItem value="in_progress">In Progress</SelectItem>
                        <SelectItem value="on_hold">On Hold</SelectItem>
                        <SelectItem value="completed">Completed</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label htmlFor="ds-invalid" className="vault-eyebrow block">
                    Validation Example
                  </label>
                  <Input
                    id="ds-invalid"
                    aria-invalid="true"
                    defaultValue="-250"
                  />
                  <p className="text-xs text-destructive">
                    Agreed amount must be greater than zero.
                  </p>
                </div>

                <div className="space-y-2">
                  <label htmlFor="ds-scope" className="vault-eyebrow block">
                    Project Scope
                  </label>
                  <Textarea
                    id="ds-scope"
                    rows={3}
                    defaultValue="Design system token architecture, editorial type hierarchy, and 3D vault hero integration."
                  />
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-6">
              <CardHeader>
                <CardTitle>Badges & Ledger Tabs</CardTitle>
                <CardDescription>
                  Semantic pill badges and interactive tab switching.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex flex-wrap gap-2">
                  <Badge variant="default">In Progress</Badge>
                  <Badge variant="success">
                    <Check className="mr-1 h-3 w-3" />
                    Approved
                  </Badge>
                  <Badge variant="info">Submitted</Badge>
                  <Badge variant="warning">Revision Required</Badge>
                  <Badge variant="destructive">Overdue</Badge>
                  <Badge variant="secondary">Planning</Badge>
                  <Badge variant="outline">Retainer</Badge>
                  <Badge variant="muted">Archived</Badge>
                </div>

                <Tabs defaultValue="all" className="w-full">
                  <TabsList className="w-full justify-start overflow-x-auto">
                    <TabsTrigger value="all">All</TabsTrigger>
                    <TabsTrigger value="active">Active</TabsTrigger>
                    <TabsTrigger value="completed">Settled</TabsTrigger>
                    <TabsTrigger value="overdue">Late</TabsTrigger>
                  </TabsList>
                  {SAMPLE_ENTRIES.map((entry) => (
                    <TabsContent key={entry.id} value={entry.id}>
                      <div className="flex items-center justify-between gap-4 rounded-[16px] border border-border bg-background/50 p-4">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-foreground">
                            {entry.title}
                          </p>
                          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                            {entry.client}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-3">
                          <span className="font-mono text-sm font-medium tabular-nums text-foreground">
                            {entry.amount}
                          </span>
                          <Badge variant={entry.badgeVariant}>
                            {entry.status}
                          </Badge>
                        </div>
                      </div>
                    </TabsContent>
                  ))}
                </Tabs>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* 5. Dialog, Toast & Skeleton */}
        <section className="space-y-5">
          <div>
            <p className="vault-eyebrow">05 · Overlays, Feedback & Loading</p>
            <h2 className="mt-1 font-display text-2xl font-normal tracking-[-0.015em]">
              Dialog, Toasts & Skeleton States
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <Card className="lg:col-span-6">
              <CardHeader>
                <CardTitle>Dialog & Sonner Toasts</CardTitle>
                <CardDescription>
                  Test the blurred Vault modal sheet and notification states.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-3">
                <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                  <DialogTrigger asChild>
                    <Button variant="outline">Open Vault Dialog</Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <span className="vault-eyebrow text-primary">
                        New Deposit
                      </span>
                      <DialogTitle className="mt-1">
                        Record milestone payment
                      </DialogTitle>
                      <DialogDescription>
                        Vault overlays use 24px corners, hairline borders, and
                        backdrop blur.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-3 py-2">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="dialog-amount"
                          className="vault-eyebrow block"
                        >
                          Amount Received (USD)
                        </label>
                        <Input id="dialog-amount" defaultValue="4200" />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setDialogOpen(false)}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        onClick={() => {
                          setDialogOpen(false);
                          toast.success("Payment saved to Vault", {
                            description: "$4,200 recorded for Studio Kestrel.",
                          });
                        }}
                      >
                        Save Payment
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>

                <Button
                  type="button"
                  variant="secondary"
                  onClick={() =>
                    toast.success("Coin dropped in Vault", {
                      description: "Client ledger totals recalculated.",
                    })
                  }
                >
                  Success Toast
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() =>
                    toast.warning("Overpayment notice", {
                      description:
                        "Paid total exceeds agreed fee by $300 — saved without blocking.",
                    })
                  }
                >
                  Overpayment Toast
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() =>
                    toast.error("Overdue reminder failed", {
                      description: "Check recipient email address in client profile.",
                    })
                  }
                >
                  Error Toast
                </Button>
              </CardContent>
            </Card>

            <Card className="lg:col-span-6">
              <CardHeader>
                <CardTitle>Skeleton Loaders</CardTitle>
                <CardDescription>
                  Restrained shimmer placeholders matching card & pill radii.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between gap-4 rounded-[16px] border border-border p-4">
                  <div className="flex items-center gap-3.5">
                    <Skeleton className="h-12 w-12 rounded-full" />
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-40 rounded-full" />
                      <Skeleton className="h-3 w-24 rounded-full" />
                    </div>
                  </div>
                  <Skeleton className="h-8 w-20 rounded-full" />
                </div>
                <Skeleton className="h-16 w-full rounded-[16px]" />
              </CardContent>
            </Card>
          </div>
        </section>

        {/* 6. Sidebar & MobileNav */}
        <section id="navigation-primitives" className="space-y-5 pb-6">
          <div>
            <p className="vault-eyebrow">06 · Navigation Chrome</p>
            <h2 className="mt-1 font-display text-2xl font-normal tracking-[-0.015em]">
              Desktop Sidebar & Mobile Pill Navigation
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Sidebar Preview */}
            <Card className="lg:col-span-7">
              <CardHeader className="flex-row items-center justify-between gap-3">
                <div>
                  <CardTitle>Vault Sidebar (240px / 76px)</CardTitle>
                  <CardDescription>
                    Circular italic monogram, active gold dot + mono count, and
                    user ledger footer.
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setSidebarCollapsed((c) => !c)}
                >
                  {sidebarCollapsed ? (
                    <>
                      <PanelLeftOpen className="h-3.5 w-3.5" />
                      Expand
                    </>
                  ) : (
                    <>
                      <PanelLeftClose className="h-3.5 w-3.5" />
                      Collapse
                    </>
                  )}
                </Button>
              </CardHeader>
              <CardContent>
                <div
                  className={
                    sidebarCollapsed
                      ? "flex w-[76px] flex-col justify-between gap-8 rounded-[20px] border border-border bg-background p-3 transition-all"
                      : "flex w-full max-w-[260px] flex-col justify-between gap-8 rounded-[20px] border border-border bg-background p-4 transition-all"
                  }
                >
                  <div className="space-y-6">
                    <BrandLogo collapsed={sidebarCollapsed} />
                    <SidebarNav
                      previewOnly
                      collapsed={sidebarCollapsed}
                      activeHrefOverride={sidebarPreviewHref}
                      counts={{
                        "/dashboard": "07",
                        "/clients": "05",
                        "/projects": "10",
                      }}
                      onPreviewSelect={setSidebarPreviewHref}
                    />
                  </div>
                  <div className="space-y-3">
                    <SidebarUserFooter
                      previewOnly
                      collapsed={sidebarCollapsed}
                      user={{
                        name: "Alex Morgan",
                        email: "alex@example.com",
                        roleTitle: "Brand & Product",
                      }}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* MobileNav Preview */}
            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle>Mobile Bottom Pill (390px)</CardTitle>
                <CardDescription>
                  Interactive preview of MobileNav from 05_Mobile.html. Tap any
                  tab below.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex justify-center">
                <div className="flex w-full max-w-[360px] flex-col justify-between rounded-[28px] border border-[var(--border-gold-soft)] bg-background p-4 shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
                  <div className="space-y-4 pb-8">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="vault-eyebrow">Active Route</p>
                        <p className="mt-1 font-display text-xl text-foreground">
                          {mobilePreviewHref}
                        </p>
                      </div>
                      <div className="relative flex h-11 w-11 items-center justify-center rounded-full border border-primary/50 bg-primary/10 font-display text-sm text-primary">
                        RS
                        <span className="absolute right-0.5 top-0.5 h-2.5 w-2.5 rounded-full border-2 border-background bg-primary" />
                      </div>
                    </div>

                    <div className="vault-hero-surface rounded-[18px] p-4">
                      <p className="vault-eyebrow text-primary">Vault Total</p>
                      <p className="mt-1 font-display text-3xl font-light tabular-nums text-foreground">
                        $48,920
                      </p>
                    </div>
                  </div>

                  <MobileNav
                    previewOnly
                    activeHrefOverride={mobilePreviewHref}
                    onPreviewSelect={setMobilePreviewHref}
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        </section>
      </main>
    </div>
  );
}
