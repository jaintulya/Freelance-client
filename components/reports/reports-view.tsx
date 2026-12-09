"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowUpRight, Download, FileBarChart2, X } from "lucide-react";
import { OdometerNumber } from "@/components/dashboard/odometer-number";
import { MorphLink } from "@/components/layout/morph-link";
import { ProjectStatusBadge } from "@/components/projects/project-badges";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn, formatCurrency, formatDate } from "@/lib/utils";
import { PROJECT_STATUSES } from "@/schemas/project";
import type { ReportsPageDataDTO } from "@/types";

gsap.registerPlugin(useGSAP, ScrollTrigger);

interface ReportsFilters {
  clientId: string;
  status: string;
  from: string;
  to: string;
}

export function ReportsView({
  data,
  initialFilters,
}: {
  data: ReportsPageDataDTO;
  initialFilters: ReportsFilters;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const reportScopeRef = React.useRef<HTMLDivElement>(null);

  const [clientFilter, setClientFilter] = React.useState(
    initialFilters.clientId
  );
  const [statusFilter, setStatusFilter] = React.useState(initialFilters.status);
  const [fromFilter, setFromFilter] = React.useState(initialFilters.from);
  const [toFilter, setToFilter] = React.useState(initialFilters.to);

  React.useEffect(() => {
    setClientFilter(initialFilters.clientId);
    setStatusFilter(initialFilters.status);
    setFromFilter(initialFilters.from);
    setToFilter(initialFilters.to);
  }, [initialFilters]);

  const { rows, totals, clients } = data;

  useGSAP(
    () => {
      if (
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        return;
      }

      const bars = gsap.utils.toArray<HTMLElement>("[data-report-bar]");
      if (bars.length > 0) {
        gsap.fromTo(
          bars,
          { scaleX: 0 },
          {
            scaleX: 1,
            duration: 0.75,
            stagger: 0.06,
            ease: "power3.out",
            scrollTrigger: {
              trigger: "[data-report-bars-section]",
              start: "top 88%",
              once: true,
            },
          }
        );
      }
    },
    { scope: reportScopeRef, dependencies: [rows.length], revertOnUpdate: true }
  );

  const pushFilters = React.useCallback(
    (next: ReportsFilters) => {
      const params = new URLSearchParams(searchParams.toString());
      const entries: Array<[string, string, string]> = [
        ["client", next.clientId, "all"],
        ["status", next.status, "all"],
        ["from", next.from.trim(), ""],
        ["to", next.to.trim(), ""],
      ];
      for (const [key, val, emptyVal] of entries) {
        if (!val || val === emptyVal) {
          params.delete(key);
        } else {
          params.set(key, val);
        }
      }
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  function applyUpdate(partial: Partial<ReportsFilters>) {
    const next: ReportsFilters = {
      clientId: clientFilter,
      status: statusFilter,
      from: fromFilter,
      to: toFilter,
      ...partial,
    };
    setClientFilter(next.clientId);
    setStatusFilter(next.status);
    setFromFilter(next.from);
    setToFilter(next.to);
    pushFilters(next);
  }

  function resetFilters() {
    setClientFilter("all");
    setStatusFilter("all");
    setFromFilter("");
    setToFilter("");
    router.replace(pathname, { scroll: false });
  }

  const hasActiveFilters = Boolean(
    clientFilter !== "all" ||
      statusFilter !== "all" ||
      fromFilter.trim() ||
      toFilter.trim()
  );

  const csvParams = new URLSearchParams();
  if (clientFilter !== "all") csvParams.set("client", clientFilter);
  if (statusFilter !== "all") csvParams.set("status", statusFilter);
  if (fromFilter.trim()) csvParams.set("from", fromFilter.trim());
  if (toFilter.trim()) csvParams.set("to", toFilter.trim());
  const csvHref = `/api/reports/csv${
    csvParams.toString() ? `?${csvParams.toString()}` : ""
  }`;

  return (
    <div ref={reportScopeRef} className="relative space-y-7">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_800px_500px_at_80%_6%,rgba(184,142,61,0.08),transparent_70%)] dark:bg-[radial-gradient(ellipse_800px_500px_at_80%_6%,rgba(217,184,118,0.13),transparent_70%)]"
      />

      {/* Editorial Header */}
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="vault-eyebrow text-primary">
            Analytics &amp; Exports · Project Ledger
          </p>
          <h1 className="mt-3 font-display text-[36px] font-light leading-[1.03] tracking-[-0.03em] text-foreground sm:text-[48px] xl:text-[54px]">
            Measured in{" "}
            <em className="font-normal italic text-primary">clarity.</em>
          </h1>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground">
            Filter engagements by client, status, and deadline window, then
            export the summary directly to CSV.
          </p>
        </div>

        <Button asChild variant="accent">
          <a href={csvHref} download>
            <Download className="h-4 w-4" />
            Export CSV ({rows.length})
          </a>
        </Button>
      </header>

      {/* Vault KPI Cards */}
      <section
        aria-label="Report summary metrics"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <Card className="p-5 sm:px-6">
          <p className="vault-eyebrow">Projects in Report</p>
          <p className="mt-2.5 font-display text-[34px] font-light leading-none tabular-nums text-foreground">
            {String(totals.projectCount).padStart(2, "0")}
          </p>
          <p className="mt-2 tabular-nums text-xs text-muted-foreground">
            Avg completion: {totals.avgProgress}%
          </p>
        </Card>

        <Card className="p-5 sm:px-6">
          <p className="vault-eyebrow">Agreed Fees</p>
          <OdometerNumber
            formatted={formatCurrency(totals.totalAgreed)}
            className="mt-2.5 font-display text-[32px] font-light leading-none tabular-nums text-foreground"
          />
          <p className="mt-2 tabular-nums text-xs text-muted-foreground">
            Budgeted: {formatCurrency(totals.totalBudget)}
          </p>
        </Card>

        <Card className="p-5 sm:px-6">
          <p className="vault-eyebrow">Total Paid</p>
          <OdometerNumber
            formatted={formatCurrency(totals.totalPaid)}
            className="mt-2.5 font-display text-[32px] font-light leading-none tabular-nums text-[color:var(--positive)]"
          />
          <p className="mt-2 tabular-nums text-xs text-muted-foreground">
            {totals.totalTasksCompleted}/{totals.totalTasks} tasks completed
          </p>
        </Card>

        <Card className="p-5 sm:px-6">
          <p className="vault-eyebrow">Outstanding</p>
          <OdometerNumber
            formatted={formatCurrency(totals.totalOutstanding)}
            className={cn(
              "mt-2.5 font-display text-[32px] font-light leading-none tabular-nums",
              totals.totalOutstanding > 0
                ? "text-destructive"
                : "text-[color:var(--positive)]"
            )}
          />
          <p className="mt-2 tabular-nums text-xs text-muted-foreground">
            {totals.totalDeliverablesApproved}/{totals.totalDeliverables}{" "}
            deliverables approved
          </p>
        </Card>
      </section>

      {/* URL Filters Card */}
      <Card className="p-4 sm:p-5">
        <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1fr_1fr_auto]">
          <div className="space-y-1.5">
            <span className="vault-eyebrow block">Client</span>
            <Select
              value={clientFilter}
              onValueChange={(val) => applyUpdate({ clientId: val })}
            >
              <SelectTrigger aria-label="Filter report by client">
                <SelectValue placeholder="All clients" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All clients</SelectItem>
                {clients.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.company ? `${c.name} (${c.company})` : c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <span className="vault-eyebrow block">Project Status</span>
            <Select
              value={statusFilter}
              onValueChange={(val) => applyUpdate({ status: val })}
            >
              <SelectTrigger aria-label="Filter report by status">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {PROJECT_STATUSES.map((st) => (
                  <SelectItem key={st} value={st}>
                    {st}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="report-from" className="vault-eyebrow block">
              Deadline From
            </label>
            <Input
              id="report-from"
              type="date"
              value={fromFilter}
              onChange={(e) => applyUpdate({ from: e.target.value })}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="report-to" className="vault-eyebrow block">
              Deadline To
            </label>
            <Input
              id="report-to"
              type="date"
              value={toFilter}
              onChange={(e) => applyUpdate({ to: e.target.value })}
            />
          </div>

          {hasActiveFilters ? (
            <Button
              type="button"
              variant="outline"
              onClick={resetFilters}
              className="gap-1.5"
            >
              <X className="h-4 w-4" />
              Clear
            </Button>
          ) : null}
        </div>
      </Card>

      {/* Collection Ratio Bar Breakdown (GSAP ScrollTrigger) */}
      {rows.length > 0 && (
        <Card
          variant="hero"
          data-report-bars-section
          className="p-6 sm:p-7"
        >
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="vault-eyebrow text-primary">Collection Progress</p>
              <h2 className="mt-1 font-display text-2xl font-normal tracking-[-0.015em]">
                Settled vs. agreed{" "}
                <em className="italic text-primary">by engagement</em>
              </h2>
            </div>
            <span className="font-mono text-xs text-muted-foreground">
              Showing top {Math.min(rows.length, 6)} engagements
            </span>
          </div>

          <div className="space-y-4">
            {rows.slice(0, 6).map((r) => {
              const collectedPct =
                r.agreedAmount > 0
                  ? Math.min(100, Math.round((r.paidAmount / r.agreedAmount) * 100))
                  : 0;
              return (
                <div key={r.projectId} className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <MorphLink
                      href={`/projects/${r.projectId}`}
                      className="font-semibold text-foreground hover:text-primary"
                    >
                      {r.title}{" "}
                      <span className="font-normal text-muted-foreground">
                        · {r.clientCompany || r.clientName}
                      </span>
                    </MorphLink>
                    <span className="font-mono tabular-nums text-muted-foreground">
                      <span className="font-medium text-primary">
                        {formatCurrency(r.paidAmount)}
                      </span>{" "}
                      / {formatCurrency(r.agreedAmount)} ({collectedPct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-border">
                    <div
                      data-report-bar
                      style={{
                        width: `${collectedPct}%`,
                        transformOrigin: "left",
                      }}
                      className="h-full rounded-full bg-[linear-gradient(90deg,#B8964F,#E7CF98)]"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Report Table + Totals Row */}
      {rows.length === 0 ? (
        <Card className="border-dashed py-12 text-center">
          <CardHeader className="items-center">
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full border border-[color:var(--border-gold-soft)] bg-primary/10 text-primary">
              <FileBarChart2 className="h-5 w-5" />
            </div>
            <CardTitle>No projects match these report filters</CardTitle>
            <CardDescription className="max-w-md">
              {hasActiveFilters
                ? "Widen the deadline range or reset the client/status filters to inspect your projects."
                : "Create a project to start generating financial and delivery reports."}
            </CardDescription>
            {hasActiveFilters ? (
              <div className="pt-2">
                <Button variant="outline" size="sm" onClick={resetFilters}>
                  Reset filters
                </Button>
              </div>
            ) : null}
          </CardHeader>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[220px]">
                      Project &amp; Client
                    </TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Deadline</TableHead>
                    <TableHead>Progress</TableHead>
                    <TableHead>Deliverables</TableHead>
                    <TableHead className="text-right">Agreed</TableHead>
                    <TableHead className="text-right">Paid</TableHead>
                    <TableHead className="text-right">Outstanding</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow key={r.projectId}>
                      <TableCell>
                        <div className="space-y-0.5">
                          <MorphLink
                            href={`/projects/${r.projectId}`}
                            className="inline-flex items-center gap-1 font-semibold text-foreground hover:text-primary hover:underline"
                          >
                            <span>{r.title}</span>
                            <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
                          </MorphLink>
                          <div className="text-xs text-muted-foreground">
                            <Link
                              href={`/clients/${r.clientId}`}
                              className="hover:text-foreground hover:underline"
                            >
                              {r.clientCompany || r.clientName}
                            </Link>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <ProjectStatusBadge status={r.status} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap font-mono text-xs text-muted-foreground">
                        {formatDate(r.deadline)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs">
                        <span className="font-mono font-semibold tabular-nums text-foreground">
                          {r.progress}%
                        </span>{" "}
                        <span className="text-muted-foreground">
                          ({r.tasksCompleted}/{r.tasksTotal} tasks)
                        </span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap font-mono text-xs tabular-nums text-muted-foreground">
                        {r.deliverablesApproved}/{r.deliverablesTotal} approved
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right font-mono text-sm tabular-nums text-foreground">
                        {formatCurrency(r.agreedAmount)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right font-mono text-sm font-semibold tabular-nums text-[color:var(--positive)]">
                        {formatCurrency(r.paidAmount)}
                      </TableCell>
                      <TableCell
                        className={cn(
                          "whitespace-nowrap text-right font-mono text-sm font-semibold tabular-nums",
                          r.outstandingAmount > 0
                            ? "text-destructive"
                            : "text-muted-foreground"
                        )}
                      >
                        {r.status === "Cancelled"
                          ? "—"
                          : formatCurrency(r.outstandingAmount)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell colSpan={3} className="font-semibold">
                      Totals ({totals.projectCount} project
                      {totals.projectCount === 1 ? "" : "s"})
                    </TableCell>
                    <TableCell className="whitespace-nowrap font-mono text-xs font-semibold tabular-nums">
                      {totals.avgProgress}% avg ({totals.totalTasksCompleted}/
                      {totals.totalTasks})
                    </TableCell>
                    <TableCell className="whitespace-nowrap font-mono text-xs font-semibold tabular-nums">
                      {totals.totalDeliverablesApproved}/
                      {totals.totalDeliverables} approved
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right font-mono text-sm font-semibold tabular-nums">
                      {formatCurrency(totals.totalAgreed)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right font-mono text-sm font-semibold tabular-nums text-[color:var(--positive)]">
                      {formatCurrency(totals.totalPaid)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right font-mono text-sm font-semibold tabular-nums text-destructive">
                      {formatCurrency(totals.totalOutstanding)}
                    </TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
