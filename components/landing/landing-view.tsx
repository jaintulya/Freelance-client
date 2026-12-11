"use client";

import * as React from "react";
import Link from "next/link";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Bot, Check, ChevronDown, FileText, FolderKanban, ShieldCheck, Sparkles, Wallet } from "lucide-react";
import { useTheme } from "next-themes";
import { OdometerNumber } from "@/components/dashboard/odometer-number";
import { BrandLogo } from "@/components/layout/brand-logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { GoldSealStamp } from "@/components/projects/gold-seal-stamp";
import { Shuffle } from "@/components/react-bits/shuffle";
import { TextLoop } from "@/components/react-bits/text-loop";
import { GoldCoinHero } from "@/components/three/gold-coin-hero";
import { cn } from "@/lib/utils";

gsap.registerPlugin(useGSAP, ScrollTrigger);

type ShowcaseTabKey = "ledger" | "tasks" | "seal" | "vaulta";

const SHOWCASE_TABS: Array<{
  key: ShowcaseTabKey;
  eyebrow: string;
  label: string;
  title: string;
  summary: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    key: "ledger",
    eyebrow: "01 · Treasury",
    label: "Vault Ledger",
    title: "Track agreed budgets, advances, and what clients still owe.",
    summary:
      "Record manual bank transfers, UPI, or wire settlements cleanly with instant balance math and polite overpayment warnings.",
    icon: Wallet,
  },
  {
    key: "tasks",
    eyebrow: "02 · Execution",
    label: "Milestones & Deliverables",
    title: "Drag tasks forward and log every client revision cycle.",
    summary:
      "Move tasks from To Do to Completed, watch completion rings fill live, and track deliverables from Pending to Approved.",
    icon: FolderKanban,
  },
  {
    key: "seal",
    eyebrow: "03 · Closure",
    label: "Gold Seal & Invoices",
    title: "Stamp completed builds and export gold-styled PDF invoices.",
    summary:
      "Generate clean itemized PDF invoices pulled straight from your studio profile, or export filtered CSV ledgers in one click.",
    icon: FileText,
  },
  {
    key: "vaulta",
    eyebrow: "04 · Intelligence",
    label: "Vaulta AI Copilot",
    title: "Ask, add, or update your live ledger — zero guesswork.",
    summary:
      "Search pending payouts, create clients or projects, record payments, and summarize progress right from Vaulta.",
    icon: Bot,
  },
];

const THREE_ACTS = [
  {
    step: "Act 01",
    title: "Register the client & scope",
    body: "Link every project to one client record with agreed budget, start date, deadline, priority, and deliverables up front.",
  },
  {
    step: "Act 02",
    title: "Ship milestones & drop coins",
    body: "Reorder kanban tasks cleanly, move deliverables through client sign-off, and log advances or final payments into the Vault.",
  },
  {
    step: "Act 03",
    title: "Seal the project & invoice",
    body: "Mark work Completed to stamp the gold Vault seal, download a studio-branded invoice PDF, and keep year-round clarity.",
  },
];

const CAPABILITY_PILLARS = [
  {
    index: "01",
    title: "Client Dossiers",
    detail:
      "Every client profile aggregates active projects, total billed, settled payments, and outstanding balances in one timeline.",
  },
  {
    index: "02",
    title: "Board & Calendar Discipline",
    detail:
      "Drag-and-drop task columns paired with upcoming and overdue queues keep solo deadlines visible without sprint-tool bloat.",
  },
  {
    index: "03",
    title: "Deliverable Audit Trail",
    detail:
      "Store Figma, staging, or drive links alongside Pending, Submitted, Approved, and Revision Required status history.",
  },
  {
    index: "04",
    title: "Manual Payment Integrity",
    detail:
      "Log advances, milestone payouts, and retainers freely—with clear overpayment alerts that warn without blocking edge cases.",
  },
  {
    index: "05",
    title: "PDF Invoices & CSV Exports",
    detail:
      "Export filtered earnings reports by client, date, or status to CSV, and download gold-accented PDF invoices on demand.",
  },
  {
    index: "06",
    title: "Vault Dark & Daylight Light",
    detail:
      "Switch smoothly in Settings between deep charcoal-and-gold and crisp Daylight Sapphire, backed by Cmd+K keyboard navigation.",
  },
];

const FAQ_ITEMS = [
  {
    q: "Does FreelanceFlow process live Stripe or gateway payments?",
    a: "No—by design. Payments are recorded manually after your client pays you via bank transfer, UPI, wire, or card, so FreelanceFlow takes zero transaction fees and never locks your workflow to a payment gateway.",
  },
  {
    q: "Can I sign in with both Email+Password and Google on the same account?",
    a: "Yes. Register once via 6-digit email verification (5-minute validity) or Continue with Google. Using either method with the same email merges seamlessly into the same Vault account and preserves all clients, projects, and payouts.",
  },
  {
    q: "Is this built for agencies and teams, or strictly solo freelancers?",
    a: "Strictly for ONE independent freelancer. There are no seat limits, permission matrices, or noisy Slack-style feeds—just calm executive clarity over your own craft and revenue.",
  },
];

const VAULT_SPECIMEN_FRAMES = [
  {
    period: "Q2 Ledger",
    earned: "₹4,85,000",
    collectedPct: 84,
    pending: "₹92,000",
    status: "Settled",
  },
  {
    period: "Q3 Ledger",
    earned: "₹6,18,500",
    collectedPct: 91,
    pending: "₹61,500",
    status: "Active",
  },
  {
    period: "Q4 Ledger",
    earned: "₹8,94,000",
    collectedPct: 100,
    pending: "₹0",
    status: "Cleared",
  },
  {
    period: "Q1 Ledger",
    earned: "₹3,42,000",
    collectedPct: 76,
    pending: "₹1,08,000",
    status: "In Flow",
  },
] as const;

export function LandingView() {
  const rootRef = React.useRef<HTMLDivElement>(null);
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  const prefersReducedMotion = useReducedMotion();
  const [activeTab, setActiveTab] = React.useState<ShowcaseTabKey>("ledger");
  const [openFaqIdx, setOpenFaqIdx] = React.useState<number>(0);
  const [specimenIdx, setSpecimenIdx] = React.useState<number>(0);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const isLightTheme = mounted && resolvedTheme === "light";

  React.useEffect(() => {
    if (prefersReducedMotion) return;
    const interval = window.setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      setSpecimenIdx((prev) => (prev + 1) % VAULT_SPECIMEN_FRAMES.length);
    }, 3200);
    return () => window.clearInterval(interval);
  }, [prefersReducedMotion]);

  const specimen = VAULT_SPECIMEN_FRAMES[specimenIdx];

  useGSAP(
    () => {
      if (prefersReducedMotion) return;

      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from("[data-hero-stagger]", {
          y: 22,
          opacity: 0,
          duration: 0.72,
          stagger: 0.08,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });

        gsap.from("[data-reveal-block]", {
          y: 28,
          opacity: 0,
          duration: 0.7,
          stagger: 0.1,
          ease: "power3.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: "#craft",
            start: "top 82%",
            once: true,
          },
        });

        gsap.from("[data-pillar-card]", {
          y: 24,
          opacity: 0,
          duration: 0.62,
          stagger: 0.07,
          ease: "power2.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: "#capabilities",
            start: "top 82%",
            once: true,
          },
        });

        gsap.fromTo(
          "[data-craft-rule]",
          { scaleX: 0 },
          {
            scaleX: 1,
            ease: "none",
            scrollTrigger: {
              trigger: "#craft",
              start: "top 75%",
              end: "bottom 55%",
              scrub: 0.8,
            },
          }
        );
      });

      return () => mm.revert();
    },
    { scope: rootRef, dependencies: [prefersReducedMotion] }
  );

  const selectedTab =
    SHOWCASE_TABS.find((t) => t.key === activeTab) ?? SHOWCASE_TABS[0];

  return (
    <div
      ref={rootRef}
      className="relative min-h-screen overflow-x-clip bg-background text-foreground"
    >
      {/* Ambient radial gold backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_920px_560px_at_72%_6%,rgba(201,164,92,0.12),transparent_70%),radial-gradient(ellipse_620px_420px_at_18%_62%,rgba(30,63,122,0.07),transparent_70%)] dark:bg-[radial-gradient(ellipse_920px_580px_at_72%_6%,rgba(217,184,118,0.16),transparent_70%)]"
      />

      {/* Sticky Editorial Header */}
      <header className="sticky top-0 z-40 border-b border-border/75 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-[74px] max-w-[1320px] items-center justify-between gap-4 px-5 sm:px-8 lg:px-12">
          <Link
            href="/"
            className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BrandLogo />
          </Link>

          <nav
            aria-label="Primary sections"
            className="hidden items-center gap-7 md:flex"
          >
            <a
              href="#vault-preview"
              className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:text-foreground"
            >
              The Vault
            </a>
            <a
              href="#craft"
              className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:text-foreground"
            >
              Workflow
            </a>
            <a
              href="#capabilities"
              className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:text-foreground"
            >
              Capabilities
            </a>
            <a
              href="#faq"
              className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:text-foreground"
            >
              Clarity
            </a>
          </nav>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <ThemeToggle />
            <Link
              href="/login"
              className="inline-flex h-10 items-center rounded-full px-3.5 font-sans text-[13px] font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              data-cursor-label="Start"
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[var(--border-gold)] bg-background/70 px-4 font-sans text-[13px] font-semibold text-primary transition-all hover:border-primary hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>Start Vault</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="relative">
        {/* HERO SECTION */}
        <section className="mx-auto max-w-[1320px] px-5 pt-12 pb-12 sm:px-8 sm:pt-16 sm:pb-14 lg:px-12 lg:pt-20 lg:pb-16">
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
            {/* Editorial Copy Column */}
            <div className="space-y-8 lg:col-span-7">
              <div
                data-hero-stagger
                className="inline-flex items-center gap-2.5 rounded-full border border-[var(--border-gold-soft)] bg-card/70 px-3.5 py-1.5"
              >
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-primary"
                />
                <span className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-primary">
                  The Vault · Solo Freelance Studio OS
                </span>
              </div>

              <h1
                data-hero-stagger
                className="font-display text-[clamp(2.65rem,5.4vw,4.75rem)] font-light leading-[1.03] tracking-[-0.032em] text-foreground"
              >
                Every client, milestone, and payout kept in{" "}
                <Shuffle
                  tag="em"
                  text="vaulted order."
                  effect="flip"
                  shuffleDirection="up"
                  duration={0.44}
                  shuffleTimes={2}
                  scrambleCharset="VAULTFLOW01"
                  animationMode="evenodd"
                  stagger={0.032}
                  threshold={0}
                  rootMargin="0px"
                  triggerOnHover
                  hoverRadius={70}
                  textAlign="left"
                  accentColor="#FFF0C2"
                  className="font-normal italic text-primary"
                />
              </h1>

              <p
                data-hero-stagger
                className="max-w-[560px] text-[16px] leading-[1.65] text-muted-foreground sm:text-[17px]"
              >
                FreelanceFlow replaces scattered spreadsheets and noisy team
                trackers with one tactile ledger built exclusively for one
                freelancer—turning briefs into approved deliverables, gold-sealed
                completions, and crystal-clear earnings.
              </p>

              {/* Single Gold CTA Block + Crisp Hairline Secondary */}
              <div
                data-hero-stagger
                className="flex flex-wrap items-center gap-3.5 pt-1"
              >
                <Link
                  href="/register"
                  data-cursor-label="Open"
                  className="vault-gold-sheen inline-flex min-h-[54px] items-center justify-center gap-2.5 rounded-full bg-[image:var(--surface-gold)] px-8 font-sans text-[15px] font-bold text-primary-foreground shadow-[0_18px_36px_-14px_var(--accent-shadow)] transition-all hover:-translate-y-0.5 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span>Create your Vault</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex min-h-[54px] items-center justify-center gap-2 rounded-full border border-border bg-card/60 px-6 font-sans text-[15px] font-semibold text-foreground transition-colors hover:border-[var(--border-gold-soft)] hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Sign in
                </Link>
                <a
                  href="#vault-preview"
                  className="inline-flex min-h-[54px] items-center gap-1.5 px-3 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:text-primary"
                >
                  Inspect inside ↓
                </a>
              </div>

              {/* Micro Proof Hairline Strip */}
              <div
                data-hero-stagger
                className="flex flex-wrap items-center gap-x-6 gap-y-2.5 border-t border-border/80 pt-6 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground"
              >
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                  100% Scoped Private Ledger
                </span>
                <span>0% Payment Gateway Cut</span>
                <span>INR · USD · EUR · GBP</span>
              </div>
            </div>

            {/* Right Interactive 3D Coin + Live Ledger Door */}
            <div
              data-hero-stagger
              className="relative flex flex-col items-center lg:col-span-5"
            >
              <div className="vault-hero-surface relative w-full max-w-[460px] overflow-hidden rounded-[26px] border border-[var(--border-gold-soft)] p-6 shadow-[0_32px_90px_-24px_rgba(0,0,0,0.55)] sm:p-8">
                {/* Ambient top corner dial */}
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-primary">
                    Vault Door · Live Specimen
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[color:var(--positive)]/35 bg-[color:var(--positive)]/10 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[color:var(--positive)] transition-colors duration-300">
                    {specimen.status}
                  </span>
                </div>

                {/* 3D PBR Coin */}
                <div className="my-2 flex items-center justify-center">
                  <GoldCoinHero size="lg" interactive showOrbitRings />
                </div>

                {/* Anchored Odometer Specimen Card */}
                <div className="rounded-[18px] border border-border bg-background/75 p-4 backdrop-blur-md">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                      Total Earned In Vault
                    </span>
                    <span className="font-mono text-[10px] text-primary transition-opacity duration-300">
                      {specimen.period}
                    </span>
                  </div>
                  <div className="mt-1.5 font-display text-[34px] font-light leading-none tracking-[-0.025em] text-foreground sm:text-[38px]">
                    <OdometerNumber formatted={specimen.earned} />
                  </div>
                  <div className="mt-3.5 space-y-1.5">
                    <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.1em]">
                      <span className="text-[color:var(--positive)] tabular-nums">
                        Collected · {specimen.collectedPct}%
                      </span>
                      <span className="text-[color:var(--negative)] tabular-nums">
                        Pending · {specimen.pending}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full rounded-full bg-[image:var(--surface-progress)] transition-[width] duration-700 ease-out"
                        style={{ width: `${specimen.collectedPct}%` }}
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* KINETIC VAULT TICKER RIBBON */}
        <section
          aria-label="FreelanceFlow Kinetic Studio Ribbon"
          className="relative flex h-[200px] w-full items-center justify-center overflow-hidden sm:h-[250px] lg:h-[290px]"
        >
          <TextLoop
            text="MANAGE CLIENTS · TRACK PROJECTS · DELIVERABLES · INVOICES · PAYMENTS"
            shape="wave"
            speed={84}
            direction="forward"
            separator="✦"
            curviness={26}
            tilt={-1.5}
            cross
            crossColor={isLightTheme ? "#E7CF98" : "#18181B"}
            crossAngle={9}
            fontSize={28}
            fontWeight={700}
            letterSpacing={2.2}
            uppercase
            ribbon
            ribbonColor={isLightTheme ? "#1E3F7A" : "#D9B876"}
            ribbonWidth={58}
            color={isLightTheme ? "#FFFDF8" : "#17140D"}
            edgeFade={0.42}
            scrollBoost={0.9}
            draggable
            pauseOnHover
            className="min-w-full shrink-0 font-sans"
          />
        </section>

        {/* SECTION 2: INTERACTIVE VAULT PREVIEW */}
        <section
          id="vault-preview"
          className="border-y border-border/80 bg-card/35 py-20 lg:py-28"
        >
          <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-12">
            <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
              <div className="max-w-[620px] space-y-3">
                <p className="vault-eyebrow text-primary">Inside FreelanceFlow</p>
                <h2 className="font-display text-[32px] font-light leading-[1.08] tracking-[-0.025em] text-foreground sm:text-[44px]">
                  Four quiet surfaces, zero{" "}
                  <em className="font-normal italic text-primary">
                    dashboard clutter.
                  </em>
                </h2>
              </div>
              <p className="max-w-[380px] text-[14px] leading-relaxed text-muted-foreground">
                Every workflow honors restraint: clean hairline borders, tactile
                gold feedback when money lands, and keyboard speed everywhere.
              </p>
            </div>

            {/* Interactive Tab Rail + Morphing Stage */}
            <div className="mt-10 grid gap-6 lg:grid-cols-12">
              <div className="flex flex-col gap-2.5 lg:col-span-5">
                {SHOWCASE_TABS.map((tab) => {
                  const active = activeTab === tab.key;
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setActiveTab(tab.key)}
                      aria-pressed={active}
                      className={cn(
                        "group relative w-full cursor-pointer rounded-[18px] border p-4 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5",
                        active
                          ? "border-[var(--border-gold)] bg-card shadow-[0_14px_34px_-18px_var(--accent-shadow)]"
                          : "border-border/80 bg-background/45 hover:border-[var(--border-gold-soft)] hover:bg-card/60"
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1.5">
                          <span
                            className={cn(
                              "block font-mono text-[10px] uppercase tracking-[0.14em]",
                              active ? "text-primary" : "text-muted-foreground"
                            )}
                          >
                            {tab.eyebrow}
                          </span>
                          <p className="font-display text-[21px] font-light leading-snug text-foreground">
                            {tab.label}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors",
                            active
                              ? "border-[var(--border-gold)] bg-primary/15 text-primary"
                              : "border-border bg-background/60 text-muted-foreground"
                          )}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                      </div>
                      <p className="mt-2 text-[13.5px] leading-relaxed text-muted-foreground">
                        {tab.summary}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="lg:col-span-7">
                <div className="vault-surface flex h-full flex-col justify-between rounded-[24px] border border-[var(--border-gold-soft)] p-6 sm:p-8">
                  <div className="space-y-2 border-b border-border pb-5">
                    <span className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-primary">
                      {selectedTab.eyebrow} · Live Capability
                    </span>
                    <h3 className="font-display text-[26px] font-light leading-[1.15] text-foreground sm:text-[30px]">
                      {selectedTab.title}
                    </h3>
                  </div>

                  <div className="my-6 flex-1">
                    <AnimatePresence mode="wait">
                      {activeTab === "ledger" && (
                        <motion.div
                          key="stage-ledger"
                          initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
                          transition={{ duration: 0.24 }}
                          className="space-y-4"
                        >
                          <div className="grid gap-3 sm:grid-cols-3">
                            <div className="rounded-[16px] border border-border bg-background/65 p-4">
                              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                                Agreed Value
                              </span>
                              <p className="mt-1.5 font-display text-2xl text-foreground">
                                ₹2,40,000
                              </p>
                            </div>
                            <div className="rounded-[16px] border border-[color:var(--positive)]/30 bg-[color:var(--positive)]/[0.06] p-4">
                              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[color:var(--positive)]">
                                Advance + Final
                              </span>
                              <p className="mt-1.5 font-display text-2xl text-[color:var(--positive)]">
                                ₹1,80,000
                              </p>
                            </div>
                            <div className="rounded-[16px] border border-[color:var(--negative)]/35 bg-[color:var(--negative)]/[0.06] p-4">
                              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[color:var(--negative)]">
                                Balance Due
                              </span>
                              <p className="mt-1.5 font-display text-2xl text-[color:var(--negative)]">
                                ₹60,000
                              </p>
                            </div>
                          </div>

                          <div className="rounded-[16px] border border-border bg-background/55 p-4">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-foreground">
                                Northstar Design System Retainer
                              </span>
                              <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-primary">
                                Bank Wire · Verified
                              </span>
                            </div>
                            <p className="mt-1.5 text-xs text-muted-foreground">
                              Milestone 2 settled · coin sound + odometer increment
                              on save, plus instant overpayment protection.
                            </p>
                          </div>
                        </motion.div>
                      )}

                      {activeTab === "tasks" && (
                        <motion.div
                          key="stage-tasks"
                          initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
                          transition={{ duration: 0.24 }}
                          className="space-y-4"
                        >
                          <div className="grid gap-3 sm:grid-cols-3">
                            {[
                              {
                                col: "To Do",
                                task: "Final responsive QA pass",
                                meta: "Due Friday",
                              },
                              {
                                col: "In Progress",
                                task: "Interactive pricing calculator",
                                meta: "High Priority",
                              },
                              {
                                col: "Completed",
                                task: "Brand tokens & type scale",
                                meta: "Signed off",
                              },
                            ].map((item, i) => (
                              <div
                                key={item.col}
                                className="rounded-[16px] border border-border bg-background/65 p-4"
                              >
                                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-primary">
                                  {item.col}
                                </span>
                                <p className="mt-2 text-sm font-semibold text-foreground">
                                  {item.task}
                                </p>
                                <span
                                  className={cn(
                                    "mt-2 inline-flex items-center gap-1 font-mono text-[10px]",
                                    i === 2
                                      ? "text-[color:var(--positive)]"
                                      : "text-muted-foreground"
                                  )}
                                >
                                  {i === 2 && <Check className="h-3 w-3" />}
                                  {item.meta}
                                </span>
                              </div>
                            ))}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-border bg-background/55 p-4">
                            <div>
                              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                                Deliverable Status Audit
                              </span>
                              <p className="mt-1 text-sm font-medium text-foreground">
                                Figma System v2 → Submitted → Approved
                              </p>
                            </div>
                            <span className="rounded-full border border-[color:var(--positive)]/40 bg-[color:var(--positive)]/10 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[color:var(--positive)]">
                              Approved
                            </span>
                          </div>
                        </motion.div>
                      )}

                      {activeTab === "seal" && (
                        <motion.div
                          key="stage-seal"
                          initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
                          transition={{ duration: 0.24 }}
                          className="flex flex-col items-center justify-between gap-6 rounded-[18px] border border-[var(--border-gold-soft)] bg-background/60 p-6 sm:flex-row"
                        >
                          <div className="space-y-2.5">
                            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-primary">
                              Completion Ritual
                            </span>
                            <h4 className="font-display text-2xl text-foreground">
                              Every finished build earns the Vault Seal.
                            </h4>
                            <p className="max-w-[340px] text-sm text-muted-foreground">
                              Download an itemized, gold-accented PDF invoice
                              matching your Studio Profile rates, or export full
                              annual ledgers to CSV.
                            </p>
                          </div>
                          <GoldSealStamp visible justStamped />
                        </motion.div>
                      )}

                      {activeTab === "vaulta" && (
                        <motion.div
                          key="stage-vaulta"
                          initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
                          transition={{ duration: 0.24 }}
                          className="space-y-3"
                        >
                          <div className="rounded-[16px] border border-border bg-background/70 p-4">
                            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                              You asked Vaulta
                            </span>
                            <p className="mt-1 text-sm font-semibold text-foreground">
                              &ldquo;How many active projects do I have and how much
                              payout is pending?&rdquo;
                            </p>
                          </div>
                          <div className="rounded-[16px] border border-[var(--border-gold-soft)] bg-primary/[0.06] p-4">
                            <div className="flex items-center gap-2">
                              <Sparkles className="h-3.5 w-3.5 text-primary" />
                              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-primary">
                                Vaulta · Live Scoped Ledger Answer
                              </span>
                            </div>
                            <p className="mt-2 text-sm leading-relaxed text-foreground">
                              You have 4 active client projects totaling
                              ₹6,40,000 in agreed scope, with ₹1,45,000 pending
                              collection across 2 upcoming milestones due this
                              week.
                            </p>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                    <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                      Cmd+K quick actions · Daylight &amp; Dark Vault themes
                    </span>
                    <Link
                      href="/register"
                      className="inline-flex items-center gap-1.5 font-sans text-xs font-semibold text-primary underline underline-offset-4 hover:opacity-80"
                    >
                      Try inside your account →
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: 3-ACT SCROLL NARRATIVE */}
        <section
          id="craft"
          className="mx-auto max-w-[1320px] px-5 py-20 sm:px-8 lg:px-12 lg:py-28"
        >
          <div className="max-w-[660px] space-y-3">
            <p className="vault-eyebrow text-primary">The Rhythm</p>
            <h2 className="font-display text-[32px] font-light leading-[1.08] tracking-[-0.025em] text-foreground sm:text-[44px]">
              From discovery brief to{" "}
              <em className="font-normal italic text-primary">
                final seal in three acts.
              </em>
            </h2>
          </div>

          <div className="mt-12">
            {/* Scroll-linked gold line */}
            <div className="hidden h-px w-full overflow-hidden bg-border md:block">
              <div
                data-craft-rule
                className="h-full w-full origin-left bg-[image:var(--surface-progress)]"
              />
            </div>

            <div className="mt-8 grid gap-8 md:grid-cols-3">
              {THREE_ACTS.map((act) => (
                <article
                  key={act.step}
                  data-reveal-block
                  className="space-y-3 border-l border-border pl-5 md:border-l-0 md:pl-0"
                >
                  <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-primary">
                    {act.step}
                  </span>
                  <h3 className="font-display text-[25px] font-light leading-snug text-foreground">
                    {act.title}
                  </h3>
                  <p className="text-[14.5px] leading-relaxed text-muted-foreground">
                    {act.body}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 4: CAPABILITY ARCHITECTURE GRID */}
        <section
          id="capabilities"
          className="border-t border-border/80 bg-card/30 py-20 lg:py-28"
        >
          <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-12">
            <div className="max-w-[620px] space-y-3">
              <p className="vault-eyebrow text-primary">Architectural Scope</p>
              <h2 className="font-display text-[32px] font-light leading-[1.08] tracking-[-0.025em] text-foreground sm:text-[42px]">
                Everything a solo practice{" "}
                <em className="font-normal italic text-primary">
                  actually needs.
                </em>
              </h2>
            </div>

            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {CAPABILITY_PILLARS.map((item) => (
                <div
                  key={item.index}
                  data-pillar-card
                  className="vault-surface flex flex-col justify-between rounded-[20px] border border-border p-6 transition-colors hover:border-[var(--border-gold-soft)]"
                >
                  <div className="space-y-3">
                    <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-primary">
                      {item.index}
                    </span>
                    <h3 className="font-display text-[22px] font-light text-foreground">
                      {item.title}
                    </h3>
                    <p className="text-[14px] leading-relaxed text-muted-foreground">
                      {item.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 5: CLARITY FAQ + CLOSING CTA */}
        <section
          id="faq"
          className="mx-auto max-w-[1320px] px-5 py-20 sm:px-8 lg:px-12 lg:py-28"
        >
          <div className="grid gap-12 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-5">
              <p className="vault-eyebrow text-primary">Questions &amp; Trust</p>
              <h2 className="font-display text-[32px] font-light leading-[1.08] tracking-[-0.025em] text-foreground sm:text-[40px]">
                Built calm,{" "}
                <em className="font-normal italic text-primary">
                  private by default.
                </em>
              </h2>
              <p className="max-w-[420px] text-[14.5px] leading-relaxed text-muted-foreground">
                Every database query is strictly filtered by your authenticated
                session ID. No shared team noise, no hidden paywalls.
              </p>
            </div>

            <div className="space-y-3 lg:col-span-7">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div
                    key={item.q}
                    className="rounded-[18px] border border-border bg-card/60 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? -1 : idx)}
                      aria-expanded={isOpen}
                      className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="font-display text-[19px] font-normal text-foreground">
                        {item.q}
                      </span>
                      <ChevronDown
                        className={cn(
                          "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200",
                          isOpen && "rotate-180 text-primary"
                        )}
                      />
                    </button>
                    {isOpen && (
                      <div className="border-t border-border/70 px-5 py-4 text-[14px] leading-relaxed text-muted-foreground">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Closing Invitation Banner */}
          <div className="vault-hero-surface mt-20 flex flex-col items-start justify-between gap-6 rounded-[24px] border border-[var(--border-gold-soft)] p-8 sm:p-10 lg:flex-row lg:items-center">
            <div className="space-y-2">
              <p className="vault-eyebrow text-primary">Enter The Vault</p>
              <h2 className="font-display text-[30px] font-light leading-[1.08] tracking-[-0.02em] text-foreground sm:text-[38px]">
                Lock your next client season in{" "}
                <Shuffle
                  tag="span"
                  text="one place."
                  effect="slide"
                  shuffleDirection="up"
                  motionBlur
                  duration={0.45}
                  shuffleTimes={2}
                  scrambleCharset="VAULT10"
                  animationMode="sequence"
                  stagger={0.035}
                  rootMargin="-40px"
                  triggerOnHover
                  textAlign="left"
                  accentColor="#FFF0C2"
                  className="font-normal text-primary"
                />
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/login"
                className="inline-flex min-h-[52px] items-center justify-center rounded-full border border-border bg-background/60 px-6 font-sans text-[14px] font-semibold text-foreground transition-colors hover:border-[var(--border-gold-soft)]"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="vault-gold-sheen inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-[image:var(--surface-gold)] px-7 font-sans text-[15px] font-bold text-primary-foreground shadow-[0_14px_30px_-14px_var(--accent-shadow)] transition-all hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Create free account
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Editorial Footer */}
      <footer className="border-t border-border/80 py-8">
        <div className="mx-auto flex max-w-[1320px] flex-col items-start justify-between gap-4 px-5 sm:flex-row sm:items-center sm:px-8 lg:px-12">
          <div className="flex items-center gap-4">
            <BrandLogo />
            <span className="hidden font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground sm:inline">
              · Private Freelance Ledger
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-5 font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
            <a
              href="#vault-preview"
              className="transition-colors hover:text-foreground"
            >
              The Vault
            </a>
            <Link href="/login" className="transition-colors hover:text-foreground">
              Sign in
            </Link>
            <Link
              href="/register"
              className="transition-colors hover:text-foreground"
            >
              Create account
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
