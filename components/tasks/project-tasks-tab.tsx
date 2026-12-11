"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  CheckSquare,
  Columns3,
  Flag,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import { reorderTasksAction, updateTaskAction } from "@/actions/task";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { KanbanBoard } from "@/components/tasks/kanban-board";
import { UpcomingOverdueView } from "@/components/tasks/upcoming-overdue-view";
import { TaskFormDialog } from "@/components/tasks/task-form-dialog";
import { DeleteTaskDialog } from "@/components/tasks/delete-task-dialog";
import { cn, getDaysRemaining, toDateInputValue } from "@/lib/utils";
import type { TaskItemDTO, TaskStatus } from "@/types";

interface ProjectTasksTabProps {
  projectId: string;
  initialTasks: TaskItemDTO[];
  onProgressSync?: (nextProgress: number) => void;
  onStatsSync?: (doneCount: number, totalCount: number) => void;
}

export function ProjectTasksTab({
  projectId,
  initialTasks,
  onProgressSync,
  onStatsSync,
}: ProjectTasksTabProps) {
  const router = useRouter();
  const [tasks, setTasks] = React.useState<TaskItemDTO[]>(initialTasks);
  const [view, setView] = React.useState<"kanban" | "schedule">("kanban");

  const [formOpen, setFormOpen] = React.useState(false);
  const [defaultStatus, setDefaultStatus] = React.useState<TaskStatus>("To Do");
  const [editingTask, setEditingTask] = React.useState<TaskItemDTO | null>(null);
  const [deletingTask, setDeletingTask] = React.useState<TaskItemDTO | null>(
    null
  );

  React.useEffect(() => {
    setTasks(initialTasks);
  }, [initialTasks]);

  const totalCount = tasks.length;
  const completedCount = tasks.filter((t) => t.status === "Completed").length;
  const computedProgress =
    totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);

  const milestones = tasks.filter((t) => t.type === "milestone");
  const milestonesCompleted = milestones.filter(
    (t) => t.status === "Completed"
  ).length;
  const overdueCount = tasks.filter((t) => {
    if (t.status === "Completed") return false;
    const d = getDaysRemaining(t.deadline);
    return d !== null && d < 0;
  }).length;

  const onProgressSyncRef = React.useRef(onProgressSync);
  const onStatsSyncRef = React.useRef(onStatsSync);

  React.useEffect(() => {
    onProgressSyncRef.current = onProgressSync;
    onStatsSyncRef.current = onStatsSync;
  }, [onProgressSync, onStatsSync]);

  React.useEffect(() => {
    onProgressSyncRef.current?.(computedProgress);
    onStatsSyncRef.current?.(completedCount, totalCount);
  }, [computedProgress, completedCount, totalCount]);

  async function handleQuickAdvance(task: TaskItemDTO) {
    const previous = tasks;
    const nextStatus: TaskStatus =
      task.status === "To Do"
        ? "In Progress"
        : task.status === "In Progress"
          ? "Completed"
          : "In Progress";

    const optimistic = tasks.map((t) =>
      t.id === task.id
        ? {
            ...t,
            status: nextStatus,
            completedAt:
              nextStatus === "Completed" ? new Date().toISOString() : null,
          }
        : t
    );
    setTasks(optimistic);

    const res = await updateTaskAction(task.id, {
      title: task.title,
      description: task.description,
      type: task.type,
      deadline: toDateInputValue(task.deadline),
      priority: task.priority,
      status: nextStatus,
    });

    if (!res.success) {
      setTasks(previous);
      toast.error(res.error);
      return;
    }

    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? res.data.task : t))
    );
    onProgressSync?.(res.data.progress);
    toast.success(`Moved "${task.title}" to ${nextStatus}`);
    router.refresh();
  }

  async function handlePersistReorder(
    nextTasks: TaskItemDTO[],
    previousTasks: TaskItemDTO[]
  ) {
    const res = await reorderTasksAction({
      projectId,
      items: nextTasks.map((t) => ({
        id: t.id,
        status: t.status,
        order: t.order,
      })),
    });

    if (!res.success) {
      setTasks(previousTasks);
      toast.error(res.error);
      return;
    }

    onProgressSync?.(res.data.progress);
    router.refresh();
  }

  async function handleToggleComplete(task: TaskItemDTO) {
    const previous = tasks;
    const nextStatus: TaskStatus =
      task.status === "Completed" ? "To Do" : "Completed";

    const optimistic = tasks.map((t) =>
      t.id === task.id
        ? {
            ...t,
            status: nextStatus,
            completedAt:
              nextStatus === "Completed" ? new Date().toISOString() : null,
          }
        : t
    );
    setTasks(optimistic);

    const res = await updateTaskAction(task.id, {
      title: task.title,
      description: task.description,
      type: task.type,
      deadline: toDateInputValue(task.deadline),
      priority: task.priority,
      status: nextStatus,
    });

    if (!res.success) {
      setTasks(previous);
      toast.error(res.error);
      return;
    }

    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? res.data.task : t))
    );
    onProgressSync?.(res.data.progress);
    toast.success(
      nextStatus === "Completed" ? "Marked completed" : "Reopened task"
    );
    router.refresh();
  }

  function handleSavedTask(saved: TaskItemDTO, progress: number) {
    setTasks((prev) => {
      const exists = prev.some((t) => t.id === saved.id);
      if (exists) {
        return prev.map((t) => (t.id === saved.id ? saved : t));
      }
      return [...prev, saved];
    });
    onProgressSync?.(progress);
  }

  function handleDeletedTask(taskId: string, progress: number) {
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    onProgressSync?.(progress);
  }

  return (
    <div className="space-y-5">
      {/* Progress & Toolbar Header */}
      <Card>
        <CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.09em] text-muted-foreground">
                Task Progress
              </span>
              <span className="tabular-nums font-display text-lg font-bold text-foreground">
                {computedProgress}% ({completedCount}/{totalCount})
              </span>
              {milestones.length > 0 && (
                <Badge variant="outline" className="gap-1 font-mono text-[11px]">
                  <Flag className="h-3 w-3 text-primary" />
                  {milestonesCompleted}/{milestones.length} milestones
                </Badge>
              )}
              {overdueCount > 0 && (
                <Badge variant="destructive" className="font-mono text-[11px]">
                  {overdueCount} overdue
                </Badge>
              )}
            </div>

            <div className="h-2 w-full max-w-xl overflow-hidden rounded-full bg-border">
              <div
                className="h-full rounded-full bg-[image:var(--surface-progress)] transition-all duration-300"
                style={{ width: `${computedProgress}%` }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="group"
              aria-label="Tasks view switch"
              className="inline-flex min-h-10 items-center gap-1 rounded-full border border-[color:var(--border-gold-soft)] bg-background/60 p-1"
            >
              <button
                type="button"
                onClick={() => setView("kanban")}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors",
                  view === "kanban"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Columns3 className="h-3.5 w-3.5" />
                Kanban
              </button>
              <button
                type="button"
                onClick={() => setView("schedule")}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors",
                  view === "schedule"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <CalendarClock className="h-3.5 w-3.5" />
                Upcoming &amp; Overdue
                {overdueCount > 0 && (
                  <span
                    className={cn(
                      "ml-1 rounded-full px-1.5 py-0.5 font-mono text-[10px]",
                      view === "schedule"
                        ? "bg-primary-foreground text-primary"
                        : "bg-destructive text-destructive-foreground"
                    )}
                  >
                    {overdueCount}
                  </span>
                )}
              </button>
            </div>

            <Button
              type="button"
              onClick={() => {
                setEditingTask(null);
                setDefaultStatus("To Do");
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Add task
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Main View */}
      {tasks.length === 0 ? (
        <Card className="border-dashed py-12 text-center">
          <CardContent className="mx-auto flex max-w-md flex-col items-center gap-3 pt-2">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-foreground">
              <CheckSquare className="h-5 w-5" />
            </div>
            <h3 className="font-display text-xl font-bold">
              No tasks or milestones yet
            </h3>
            <p className="text-sm text-muted-foreground">
              Break this project into actionable tasks and key milestones to
              drive the Kanban board and completion percentage.
            </p>
            <Button
              type="button"
              className="mt-2"
              onClick={() => {
                setEditingTask(null);
                setDefaultStatus("To Do");
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Create first task
            </Button>
          </CardContent>
        </Card>
      ) : view === "kanban" ? (
        <KanbanBoard
          tasks={tasks}
          onTasksOptimisticChange={setTasks}
          onPersistReorder={handlePersistReorder}
          onAddInColumn={(colStatus) => {
            setEditingTask(null);
            setDefaultStatus(colStatus);
            setFormOpen(true);
          }}
          onEditTask={(task) => {
            setEditingTask(task);
            setFormOpen(true);
          }}
          onDeleteTask={(task) => setDeletingTask(task)}
          onQuickAdvance={handleQuickAdvance}
        />
      ) : (
        <UpcomingOverdueView
          tasks={tasks}
          onToggleComplete={handleToggleComplete}
          onEdit={(task) => {
            setEditingTask(task);
            setFormOpen(true);
          }}
          onDelete={(task) => setDeletingTask(task)}
        />
      )}

      <TaskFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        projectId={projectId}
        task={editingTask}
        defaultStatus={defaultStatus}
        onSaved={handleSavedTask}
      />

      <DeleteTaskDialog
        task={deletingTask}
        open={Boolean(deletingTask)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setDeletingTask(null);
        }}
        onDeleted={handleDeletedTask}
      />
    </div>
  );
}
