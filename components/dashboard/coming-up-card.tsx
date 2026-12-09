"use client";

import * as React from "react";
import Link from "next/link";
import { CalendarClock, Flag, FolderKanban } from "lucide-react";
import { PriorityBadge } from "@/components/projects/project-badges";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { UpcomingDeadlineItemDTO } from "@/types";

type DeadlineFilter = "all" | "urgent" | "week";

function formatDeadlinePill(iso: string): { month: string; day: string } {
  const d = new Date(iso);
  return {
    month: new Intl.DateTimeFormat("en-US", {
      month: "short",
      timeZone: "UTC",
    }).format(d),
    day: new Intl.DateTimeFormat("en-US", {
      day: "numeric",
      timeZone: "UTC",
    }).format(d),
  };
}

function formatCountdown(daysDelta: number): string {
  if (daysDelta < 0) {
    const abs = Math.abs(daysDelta);
    return `${abs} day${abs === 1 ? "" : "s"} late`;
  }
  if (daysDelta === 0) return "Today";
  if (daysDelta === 1) return "Tomorrow";
  return `in ${daysDelta} days`;
}

export function ComingUpCard({
  items,
  dueNext7DaysCount,
  overdueItemsCount,
}: {
  items: UpcomingDeadlineItemDTO[];
  dueNext7DaysCount: number;
  overdueItemsCount: number;
}) {
  const [filter, setFilter] = React.useState<DeadlineFilter>("all");

  const filteredItems = React.useMemo(() => {
    if (filter === "urgent") {
      return items.filter(
        (t) =>
          t.daysDelta < 0 ||
          t.priority === "Urgent" ||
          t.priority === "High"
      );
    }
    if (filter === "week") {
      return items.filter((t) => t.daysDelta >= 0 && t.daysDelta <= 7);
    }
    return items;
  }, [items, filter]);

  return (
    <Card className="lg:col-span-7 xl:col-span-8">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 pb-3">
        <div className="space-y-1">
          <CardTitle className="font-display text-2xl font-normal tracking-[-0.015em]">
            Coming <em className="italic text-primary">up</em>
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="font-mono text-[11px] uppercase tracking-[0.12em]">
              {dueNext7DaysCount} due within 7 days
            </span>
            {overdueItemsCount > 0 && (
              <Badge variant="destructive" className="px-2.5 py-0.5 text-[10px]">
                {overdueItemsCount} overdue
              </Badge>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Filter upcoming deadlines"
            className="flex flex-wrap items-center gap-1.5"
          >
            {(
              [
                { id: "all", label: "All" },
                { id: "urgent", label: "Urgent & Late" },
                { id: "week", label: "7 Days" },
              ] as const
            ).map((opt) => {
              const active = filter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(opt.id)}
                  className={cn(
                    "min-h-[38px] cursor-pointer rounded-full border px-3.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-[color:var(--border-gold)] bg-transparent text-muted-foreground hover:text-foreground"
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <Link
            href="/projects"
            className="ml-1 font-mono text-[11px] uppercase tracking-[0.12em] text-primary underline underline-offset-4 hover:text-primary/80"
          >
            All projects
          </Link>
        </div>
      </CardHeader>

      <CardContent className="pt-1">
        {filteredItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-[16px] border border-dashed border-border py-10 text-center">
            <CalendarClock className="mb-2 h-6 w-6 text-muted-foreground" />
            <p className="text-sm font-medium text-foreground">
              {items.length === 0
                ? "No deadlines in the next 7 days"
                : "No items match this filter"}
            </p>
            <p className="mt-1 max-w-sm text-xs text-muted-foreground">
              {items.length === 0
                ? "Upcoming project deadlines, tasks, and milestones appear here automatically."
                : "Switch to All to see the rest of your upcoming schedule."}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border/80">
            {filteredItems.map((item) => {
              const pill = formatDeadlinePill(item.deadline);
              const isOverdue = item.daysDelta < 0;
              const targetHref =
                item.kind === "project"
                  ? `/projects/${item.projectId}`
                  : `/projects/${item.projectId}?tab=tasks`;

              return (
                <li key={item.id}>
                  <Link
                    href={targetHref}
                    className="group flex flex-wrap items-center gap-3.5 rounded-[14px] px-2.5 py-3.5 transition-colors hover:bg-primary/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <div
                      className={cn(
                        "flex w-[56px] shrink-0 flex-col items-center justify-center rounded-[14px] border py-1.5 text-center",
                        isOverdue
                          ? "border-destructive/45 bg-destructive/[0.14] text-destructive"
                          : "border-border bg-background/60 text-foreground"
                      )}
                    >
                      <span className="font-mono text-[10px] uppercase tracking-[0.1em]">
                        {pill.month}
                      </span>
                      <span className="font-display text-[22px] font-normal leading-tight tabular-nums">
                        {pill.day}
                      </span>
                    </div>

                    <div className="min-w-[170px] flex-1">
                      <div className="flex items-center gap-1.5 font-semibold text-foreground group-hover:text-primary transition-colors">
                        {item.kind === "milestone" ? (
                          <Flag className="h-3.5 w-3.5 shrink-0 text-primary" />
                        ) : item.kind === "project" ? (
                          <FolderKanban className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                        ) : null}
                        <span className="truncate text-[15px]">
                          {item.title}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[13px] text-muted-foreground">
                        {item.kind === "project"
                          ? item.clientName
                          : `${item.clientName} / ${item.projectTitle}`}
                      </p>
                    </div>

                    <PriorityBadge priority={item.priority} />

                    <span
                      className={cn(
                        "w-24 shrink-0 text-right font-mono text-xs font-medium tabular-nums",
                        isOverdue ? "text-destructive" : "text-muted-foreground"
                      )}
                    >
                      {formatCountdown(item.daysDelta)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
