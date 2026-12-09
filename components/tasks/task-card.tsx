"use client";

import * as React from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Flag,
  GripVertical,
  Pencil,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { PriorityBadge } from "@/components/projects/project-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn, formatDate, getDaysRemaining } from "@/lib/utils";
import type { TaskItemDTO } from "@/types";

interface TaskCardProps {
  task: TaskItemDTO;
  onEdit?: (task: TaskItemDTO) => void;
  onDelete?: (task: TaskItemDTO) => void;
  onQuickAdvance?: (task: TaskItemDTO) => void;
  isOverlay?: boolean;
}

export function TaskCard({
  task,
  onEdit,
  onDelete,
  onQuickAdvance,
  isOverlay = false,
}: TaskCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: task.id,
    data: { type: "task", task },
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const isMilestone = task.type === "milestone";
  const daysLeft = getDaysRemaining(task.deadline);
  const isOverdue =
    task.status !== "Completed" && daysLeft !== null && daysLeft < 0;

  const advanceLabel =
    task.status === "To Do"
      ? "Start"
      : task.status === "In Progress"
        ? "Mark complete"
        : "Move back";

  return (
    <article
      ref={setNodeRef}
      style={style}
      className={cn(
        "group rounded-[16px] border p-4 text-card-foreground transition-all duration-200 hover:-translate-y-0.5",
        isMilestone
          ? "border-[color:var(--border-gold)] bg-[linear-gradient(160deg,rgba(217,184,118,0.12),transparent)] dark:bg-[linear-gradient(160deg,#241F14,#18181B)]"
          : "border-border bg-card hover:border-[color:var(--border-gold)]",
        isOverdue && "border-destructive/55",
        isDragging && "opacity-40",
        isOverlay && "rotate-1 shadow-2xl ring-1 ring-primary/40"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2">
          <button
            type="button"
            {...attributes}
            {...listeners}
            aria-label={`Drag ${task.title}`}
            className="mt-0.5 cursor-grab rounded-full p-1 text-muted-foreground hover:bg-primary/10 hover:text-primary active:cursor-grabbing"
          >
            <GripVertical className="h-4 w-4" />
          </button>

          <div className="min-w-0">
            <div className="mb-1 flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.12em]">
              {isMilestone ? (
                <span className="inline-flex items-center gap-1 text-primary">
                  <Flag className="h-2.5 w-2.5" />
                  Milestone
                </span>
              ) : (
                <span className="text-muted-foreground">Task</span>
              )}
            </div>

            <h4
              className={cn(
                "text-[15px] font-semibold leading-snug text-foreground",
                task.status === "Completed" &&
                  "text-muted-foreground line-through"
              )}
            >
              {task.title}
            </h4>
          </div>
        </div>

        {!isOverlay && (
          <div className="flex shrink-0 items-center gap-0.5 opacity-80 transition-opacity group-hover:opacity-100">
            {onEdit && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                aria-label={`Edit ${task.title}`}
                onClick={() => onEdit(task)}
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
            )}
            {onDelete && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-destructive hover:bg-destructive/10 hover:text-destructive"
                aria-label={`Delete ${task.title}`}
                onClick={() => onDelete(task)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        )}
      </div>

      {task.description && (
        <p className="mt-1.5 line-clamp-2 pl-7 text-xs leading-relaxed text-muted-foreground">
          {task.description}
        </p>
      )}

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 pl-7">
        <div className="flex items-center gap-1.5">
          <PriorityBadge priority={task.priority} />
          {isMilestone && task.status === "Completed" && (
            <Badge variant="success" className="gap-1 text-[10px]">
              <CheckCircle2 className="h-2.5 w-2.5" />
              Done
            </Badge>
          )}
        </div>

        <span
          className={cn(
            "inline-flex items-center gap-1 font-mono text-[11px] tabular-nums",
            isOverdue
              ? "font-semibold text-destructive"
              : "text-muted-foreground"
          )}
        >
          <Calendar className="h-3 w-3" />
          {task.status === "Completed" && task.completedAt
            ? formatDate(task.completedAt)
            : formatDate(task.deadline)}
          {isOverdue && daysLeft !== null && ` (${Math.abs(daysLeft)}d late)`}
        </span>
      </div>

      {!isOverlay && onQuickAdvance && (
        <div className="mt-3.5 pl-7">
          <button
            type="button"
            onClick={() => onQuickAdvance(task)}
            className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full border border-[color:var(--border-gold)] bg-transparent px-3.5 text-xs font-semibold text-foreground transition-colors hover:bg-primary/12 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {task.status === "Completed" ? (
              <RotateCcw className="h-3 w-3" />
            ) : (
              <ArrowRight className="h-3 w-3 text-primary" />
            )}
            {advanceLabel}
          </button>
        </div>
      )}
    </article>
  );
}
