import Link from "next/link";
import { redirect } from "next/navigation";
import mongoose from "mongoose";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { getCachedSession } from "@/lib/auth-helpers";
import { getDashboardData } from "@/lib/dashboard-data";
import { MonthlyEarningsChart } from "@/components/charts/monthly-earnings-chart";
import { StatusPieChart } from "@/components/charts/status-pie-chart";
import { ComingUpCard } from "@/components/dashboard/coming-up-card";
import { DashboardActions } from "@/components/dashboard/dashboard-actions";
import { OdometerNumber } from "@/components/dashboard/odometer-number";
import { GoldCoinStaticFallback } from "@/components/three/gold-coin-fallback";
import { GoldCoinHero } from "@/components/three/gold-coin-hero";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  cn,
  formatCurrency,
  formatEditorialHeaderDate,
} from "@/lib/utils";

export default async function DashboardPage() {
  const session = await getCachedSession();
  const rawUserId = session?.user?.id;
  if (!rawUserId || !mongoose.Types.ObjectId.isValid(rawUserId)) {
    redirect("/login");
  }

  const data = await getDashboardData(new mongoose.Types.ObjectId(rawUserId));
  const {
    stats,
    monthlyEarnings,
    bestMonthLabel,
    statusBreakdown,
    upcomingDeadlines,
    nudges,
    clients,
    projectsForPayment,
  } = data;

  const firstName =
    (session.user.name || "Freelancer").trim().split(/\s+/)[0] ||
    "Freelancer";

  const totalBilledPool = stats.totalEarnings + stats.outstandingAmount;
  const collectedRatio =
    totalBilledPool > 0
      ? Math.min(100, Math.round((stats.totalEarnings / totalBilledPool) * 100))
      : 100;

  return (
    <div className="relative space-y-7">
      {/* Subtle Vault gold atmospheric glows from 01_Dashboard.html */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_900px_520px_at_78%_12%,rgba(37,99,235,0.08),transparent_70%),radial-gradient(ellipse_700px_500px_at_5%_95%,rgba(30,64,175,0.05),transparent_70%)] dark:bg-[radial-gradient(ellipse_900px_520px_at_78%_12%,rgba(217,184,118,0.14),transparent_70%),radial-gradient(ellipse_700px_500px_at_5%_95%,rgba(217,184,118,0.07),transparent_70%)]"
      />

      {/* Editorial Header */}
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="vault-eyebrow text-primary">
            {formatEditorialHeaderDate()}
          </p>
          <h1 className="mt-3 max-w-[700px] font-display text-[32px] font-light leading-[1.06] tracking-[-0.025em] text-foreground sm:text-[42px] xl:text-[50px]">
            {stats.totalProjectsCount === 0 ? (
              <>
                Welcome, {firstName}. Ready to vault your{" "}
                <em className="font-normal italic text-primary">
                  first client.
                </em>
              </>
            ) : stats.overdueAmount > 0 ? (
              <>
                {stats.dueNext7DaysCount} deadline
                {stats.dueNext7DaysCount === 1 ? "" : "s"} this week, and{" "}
                <em className="font-normal italic text-primary">
                  {formatCurrency(stats.overdueAmount)}
                </em>{" "}
                overdue.
              </>
            ) : (
              <>
                {stats.dueNext7DaysCount} deadline
                {stats.dueNext7DaysCount === 1 ? "" : "s"} this week, and{" "}
                <em className="font-normal italic text-primary">
                  {stats.activeProjectsCount} active
                </em>{" "}
                project{stats.activeProjectsCount === 1 ? "" : "s"} running.
              </>
            )}
          </h1>
        </div>

        <DashboardActions
          clients={clients}
          projectsForPayment={projectsForPayment}
        />
      </header>

      {/* Vault Earnings Hero with Odometer + Floating 3D Gold Coin */}
      <Card
        variant="hero"
        aria-label="Earnings summary"
        className="relative overflow-hidden rounded-[24px] p-6 sm:px-10 sm:py-9"
      >
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1 pr-20 sm:pr-0">
            <p className="vault-eyebrow text-primary">Total Earned in Vault</p>
            <div className="mt-3">
              <OdometerNumber
                formatted={formatCurrency(stats.totalEarnings)}
                className="font-display text-[46px] font-light leading-none tracking-[-0.04em] text-foreground sm:text-[68px] xl:text-[82px]"
              />
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center rounded-full bg-[color:var(--positive)]/15 px-3.5 py-1 font-sans text-[13px] font-semibold tabular-nums text-[color:var(--positive)]">
                +{formatCurrency(stats.thisMonthEarnings)} this month
              </span>
              <span className="text-[14px] text-muted-foreground">
                {bestMonthLabel}
              </span>
            </div>

            {/* Collection Meter from 05_Mobile.html */}
            {totalBilledPool > 0 && (
              <div className="mt-6 max-w-md space-y-2">
                <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                  <span className="text-[color:var(--positive)]">
                    Paid {formatCurrency(stats.totalEarnings)}
                  </span>
                  <span className="text-destructive">
                    Due {formatCurrency(stats.outstandingAmount)}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-border">
                  <div
                    className="h-full rounded-full bg-[linear-gradient(90deg,#B8964F,#E7CF98)] transition-[width] duration-700"
                    style={{ width: `${collectedRatio}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="pointer-events-none absolute right-4 top-4 sm:hidden">
            <GoldCoinStaticFallback size="sm" className="h-20 w-20 text-3xl" />
          </div>

          <div className="hidden shrink-0 items-center justify-center sm:flex">
            <GoldCoinHero
              size="md"
              showOrbitRings
              spinSpeed={0.55}
              interactive={false}
            />
          </div>
        </div>
      </Card>

      {/* 3 Key Metric Cards matching 01_Dashboard.html */}
      <section
        aria-label="Key numbers"
        className="grid gap-4 sm:grid-cols-3"
      >
        <Card className="p-6 sm:px-7 sm:py-6">
          <p className="vault-eyebrow">Waiting to be paid</p>
          <p className="mt-3 font-display text-[38px] font-light leading-none tracking-[-0.03em] tabular-nums text-primary sm:text-[44px]">
            {formatCurrency(stats.outstandingAmount)}
          </p>
          <p
            className={cn(
              "mt-2.5 text-[13.5px] tabular-nums",
              stats.overdueAmount > 0
                ? "text-destructive"
                : "text-muted-foreground"
            )}
          >
            {stats.overdueAmount > 0
              ? `${formatCurrency(stats.overdueAmount)} of it is overdue`
              : `across ${stats.pendingProjectsCount} project${
                  stats.pendingProjectsCount === 1 ? "" : "s"
                }`}
          </p>
        </Card>

        <Card className="p-6 sm:px-7 sm:py-6">
          <p className="vault-eyebrow">Active projects</p>
          <p className="mt-3 font-display text-[38px] font-light leading-none tracking-[-0.03em] tabular-nums text-foreground sm:text-[44px]">
            {String(stats.activeProjectsCount).padStart(2, "0")}
          </p>
          <p className="mt-2.5 text-[13.5px] tabular-nums text-muted-foreground">
            {stats.inProgressCount} running, {stats.planningCount} planning
            {stats.onHoldCount > 0 ? `, ${stats.onHoldCount} on hold` : ""}
          </p>
        </Card>

        <Card className="p-6 sm:px-7 sm:py-6">
          <p className="vault-eyebrow">Delivered, all time</p>
          <p className="mt-3 font-display text-[38px] font-light leading-none tracking-[-0.03em] tabular-nums text-foreground sm:text-[44px]">
            {String(stats.completedProjectsCount).padStart(2, "0")}
          </p>
          <p className="mt-2.5 text-[13.5px] tabular-nums text-muted-foreground">
            across {stats.clientsCount} client
            {stats.clientsCount === 1 ? "" : "s"}
          </p>
        </Card>
      </section>

      {/* Analytics Row: Sequential Bars & Donut Breakdown */}
      <div className="grid items-stretch gap-5 lg:grid-cols-12">
        <Card className="p-6 sm:p-7 lg:col-span-7 xl:col-span-8">
          <MonthlyEarningsChart
            data={monthlyEarnings}
            bestMonthLabel={bestMonthLabel}
          />
        </Card>

        <Card className="lg:col-span-5 xl:col-span-4">
          <CardHeader className="pb-4">
            <CardTitle className="font-display text-2xl font-normal tracking-[-0.015em]">
              All <em className="italic text-primary">{stats.totalProjectsCount}</em>{" "}
              project{stats.totalProjectsCount === 1 ? "" : "s"}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <StatusPieChart
              data={statusBreakdown}
              totalProjects={stats.totalProjectsCount}
            />
          </CardContent>
        </Card>
      </div>

      {/* Coming Up + Single Gold-Filled Signature "Needs a Nudge" Card */}
      <div className="grid items-start gap-5 lg:grid-cols-12">
        <ComingUpCard
          items={upcomingDeadlines}
          dueNext7DaysCount={stats.dueNext7DaysCount}
          overdueItemsCount={stats.overdueItemsCount}
        />

        <Card
          variant="gold"
          aria-label="Needs a nudge"
          className="relative p-7 text-primary-foreground lg:col-span-5 xl:col-span-4"
        >
          {nudges.length > 0 && (
            <span
              aria-hidden="true"
              className="absolute right-7 top-7 flex h-3 w-3 items-center justify-center"
            >
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary-foreground/45 motion-reduce:animate-none" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-primary-foreground" />
            </span>
          )}

          <h2 className="font-display text-[28px] font-normal leading-tight tracking-[-0.015em] text-primary-foreground">
            Needs a <em className="italic">nudge</em>
          </h2>

          {nudges.length === 0 ? (
            <div className="mt-5 border-t border-primary-foreground/20 pt-4 text-sm text-primary-foreground/85">
              <p className="flex items-center gap-2 font-semibold text-primary-foreground">
                <CheckCircle2 className="h-4 w-4" />
                Everything looks healthy
              </p>
              <p className="mt-2 text-[14px] leading-relaxed text-primary-foreground/80">
                No overdue balances, revision requests, or stalled projects need
                attention right now.
              </p>
            </div>
          ) : (
            <div className="mt-5 divide-y divide-primary-foreground/20">
              {nudges.map((nudge) => (
                <div
                  key={nudge.id}
                  className="space-y-2.5 py-4 first:pt-3 last:pb-0"
                >
                  <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-primary-foreground/75">
                    {nudge.eyebrow}
                  </p>
                  <p className="text-[15px] font-medium leading-snug text-primary-foreground">
                    {nudge.message}
                  </p>
                  {nudge.actionLabel ? (
                    <Button asChild variant="ink" size="sm" className="mt-1">
                      <Link href={nudge.href}>
                        {nudge.actionLabel}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  ) : (
                    <Link
                      href={nudge.href}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-primary-foreground underline underline-offset-4 hover:opacity-80"
                    >
                      Open project
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
