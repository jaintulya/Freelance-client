"use client";

import * as React from "react";
import {
  CheckCircle2,
  Circle,
  Clock,
  Flag,
  Pencil,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PriorityBadge } from "@/components/projects/project-badges";
import { cn, formatDate, getDaysRemaining } from "@/lib/utils";
import type { TaskItemDTO } from "@/types";

interface UpcomingOverdueViewProps {
  tasks: TaskItemDTO[];
  onToggleComplete: (task: TaskItemDTO) => void;
  onEdit: (task: TaskItemDTO) => void;
  onDelete: (task: TaskItemDTO) => void;
}

function CalendarDateTile({
  dateIso,
  overdue,
}: {
  dateIso: string;
  overdue: boolean;
}) {
  const date = new Date(dateIso);
  const month = Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("en-US", { month: "short" }).format(date);
  const day = Number.isNaN(date.getTime()) ? "—" : date.getDate();

  return (
    <div
      className={cn(
        "flex w-14 shrink-0 flex-col items-center justify-center rounded-[14px] border py-1 text-center",
        overdue
          ? "border-destructive/45 bg-destructive/[0.12] text-destructive"
          : "border-[color:var(--border-gold-soft)] bg-background/60 text-foreground"
      )}
    >
      <div className="font-mono text-[10px] font-medium uppercase tracking-[0.08em]">
        {month}
      </div>
      <div className="font-display text-xl font-normal leading-[1.1]">{day}</div>
    </div>
  );
}

export function UpcomingOverdueView({
  tasks,
  onToggleComplete,
  onEdit,
  onDelete,
}: UpcomingOverdueViewProps) {
  const openTasks = tasks
    .filter((t) => t.status !== "Completed")
    .sort(
      (a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime()
    );

  const overdueTasks = openTasks.filter((t) => {
    const days = getDaysRemaining(t.deadline);
    return days !== null && days < 0;
  });

  const upcomingTasks = openTasks.filter((t) => {
    const days = getDaysRemaining(t.deadline);
    return days === null || days >= 0;
  });

  const completedTasks = tasks
    .filter((t) => t.status === "Completed")
    .sort(
      (a, b) =>
        new Date(b.completedAt ?? b.updatedAt).getTime() -
        new Date(a.completedAt ?? a.updatedAt).getTime()
    );

  function renderTaskRow(task: TaskItemDTO, overdue: boolean) {
    const days = getDaysRemaining(task.deadline);
    const isMilestone = task.type === "milestone";

    return (
      <li
        key={task.id}
        className={cn(
          "flex flex-wrap items-center gap-3.5 border-t border-border/80 py-3.5 first:border-t-0",
          overdue && "rounded-[12px] bg-destructive/[0.05] px-2.5 -mx-2.5"
        )}
      >
        <button
          type="button"
          onClick={() => onToggleComplete(task)}
          aria-label={
            task.status === "Completed"
              ? `Reopen ${task.title}`
              : `Mark ${task.title} completed`
          }
          className="shrink-0 cursor-pointer text-muted-foreground transition-colors hover:text-[color:var(--positive)]"
        >
          {task.status === "Completed" ? (
            <CheckCircle2 className="h-5 w-5 text-[color:var(--positive)]" />
          ) : task.status === "In Progress" ? (
            <Clock className="h-5 w-5 text-primary" />
          ) : (
            <Circle className="h-5 w-5" />
          )}
        </button>

        <CalendarDateTile dateIso={task.deadline} overdue={overdue} />

        <div className="min-w-[180px] flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "font-semibold",
                overdue ? "text-destructive" : "text-foreground",
                task.status === "Completed" &&
                  "text-muted-foreground line-through"
              )}
            >
              {task.title}
            </span>
            {isMilestone && (
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/14 px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-primary">
                <Flag className="h-2.5 w-2.5" />
                Milestone
              </span>
            )}
          </div>
          {task.description && (
            <p className="mt-0.5 text-xs text-muted-foreground">
              {task.description}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <PriorityBadge priority={task.priority} />
          <Badge variant="muted">{task.status}</Badge>

          <span
            className={cn(
              "w-24 text-right font-mono text-xs tabular-nums",
              overdue ? "font-semibold text-destructive" : "text-muted-foreground"
            )}
          >
            {task.status === "Completed"
              ? `Done ${formatDate(task.completedAt)}`
              : days === null
              ? formatDate(task.deadline)
              : overdue
              ? `${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"} late`
              : days === 0
              ? "due today"
              : `in ${days} day${days === 1 ? "" : "s"}`}
          </span>

          <div className="flex items-center gap-0.5">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              aria-label={`Edit ${task.title}`}
              onClick={() => onEdit(task)}
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
              aria-label={`Delete ${task.title}`}
              onClick={() => onDelete(task)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </li>
    );
  }

  return (
    <div className="space-y-6">
      {/* Overdue Alert Section */}
      <Card
        className={cn(
          overdueTasks.length > 0 && "border-destructive/50"
        )}
      >
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
          <div>
            <CardTitle
              className={cn(
                overdueTasks.length > 0 && "text-destructive"
              )}
            >
              Overdue ({overdueTasks.length})
            </CardTitle>
            <CardDescription>
              Open tasks and milestones past their target deadline.
            </CardDescription>
          </div>
          {overdueTasks.length > 0 && (
            <Badge variant="destructive">Needs attention</Badge>
          )}
        </CardHeader>
        <CardContent>
          {overdueTasks.length === 0 ? (
            <p className="py-3 text-sm text-muted-foreground">
              No overdue tasks — all deadlines are on track.
            </p>
          ) : (
            <ul className="m-0 list-none p-0">
              {overdueTasks.map((task) => renderTaskRow(task, true))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Upcoming Section */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle>Coming up ({upcomingTasks.length})</CardTitle>
          <CardDescription>
            Scheduled tasks and milestones ordered by nearest deadline.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {upcomingTasks.length === 0 ? (
            <p className="py-3 text-sm text-muted-foreground">
              No upcoming open tasks.
            </p>
          ) : (
            <ul className="m-0 list-none p-0">
              {upcomingTasks.map((task) => renderTaskRow(task, false))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Completed Section */}
      {completedTasks.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Completed ({completedTasks.length})</CardTitle>
            <CardDescription>
              Finished tasks and milestones with recorded completion dates.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="m-0 list-none p-0">
              {completedTasks.map((task) => renderTaskRow(task, false))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
