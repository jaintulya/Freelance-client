"use client";

import * as React from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TaskCard } from "@/components/tasks/task-card";
import { TASK_STATUSES } from "@/schemas/task";
import { cn } from "@/lib/utils";
import type { TaskItemDTO, TaskStatus } from "@/types";

const COLUMN_META: Record<
  TaskStatus,
  { accentColor: string; emptyLabel: string }
> = {
  "To Do": {
    accentColor: "#8E8A83",
    emptyLabel: "Drop tasks here or click + to add",
  },
  "In Progress": {
    accentColor: "var(--foreground)",
    emptyLabel: "Drag active work here",
  },
  Completed: {
    accentColor: "var(--primary)",
    emptyLabel: "Completed items appear here",
  },
};

function KanbanColumn({
  status,
  tasks,
  onAddInColumn,
  onEditTask,
  onDeleteTask,
  onQuickAdvance,
}: {
  status: TaskStatus;
  tasks: TaskItemDTO[];
  onAddInColumn: (status: TaskStatus) => void;
  onEditTask: (task: TaskItemDTO) => void;
  onDeleteTask: (task: TaskItemDTO) => void;
  onQuickAdvance?: (task: TaskItemDTO) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `column:${status}`,
    data: { type: "column", status },
  });

  const meta = COLUMN_META[status];

  return (
    <div
      className={cn(
        "flex min-h-[380px] flex-col rounded-[22px] border border-border bg-background/70 p-4 transition-colors dark:bg-[#121214]",
        isOver && "border-primary bg-primary/[0.04]"
      )}
    >
      <div className="mb-4 flex items-center justify-between gap-2 border-b border-border/80 pb-3">
        <div className="flex items-center gap-2.5">
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: meta.accentColor }}
          />
          <h3 className="font-sans text-[14px] font-semibold tracking-[0.01em] text-foreground">
            {status}
          </h3>
          <span className="tabular-nums rounded-full bg-secondary px-2 py-0.5 font-mono text-[11px] font-medium text-muted-foreground">
            {tasks.length}
          </span>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          aria-label={`Add task in ${status}`}
          onClick={() => onAddInColumn(status)}
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      <div ref={setNodeRef} className="flex flex-1 flex-col gap-3">
        <SortableContext
          items={tasks.map((t) => t.id)}
          strategy={verticalListSortingStrategy}
        >
          {tasks.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-[16px] border border-dashed border-border p-4 text-center font-mono text-[11px] text-muted-foreground">
              {meta.emptyLabel}
            </div>
          ) : (
            tasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                onEdit={onEditTask}
                onDelete={onDeleteTask}
                onQuickAdvance={onQuickAdvance}
              />
            ))
          )}
        </SortableContext>
      </div>
    </div>
  );
}

interface KanbanBoardProps {
  tasks: TaskItemDTO[];
  onTasksOptimisticChange: (nextTasks: TaskItemDTO[]) => void;
  onPersistReorder: (
    nextTasks: TaskItemDTO[],
    previousTasks: TaskItemDTO[]
  ) => void;
  onAddInColumn: (status: TaskStatus) => void;
  onEditTask: (task: TaskItemDTO) => void;
  onDeleteTask: (task: TaskItemDTO) => void;
  onQuickAdvance?: (task: TaskItemDTO) => void;
}

export function KanbanBoard({
  tasks,
  onTasksOptimisticChange,
  onPersistReorder,
  onAddInColumn,
  onEditTask,
  onDeleteTask,
  onQuickAdvance,
}: KanbanBoardProps) {
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const snapshotRef = React.useRef<TaskItemDTO[] | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const activeTask = React.useMemo(
    () => tasks.find((t) => t.id === activeId) ?? null,
    [tasks, activeId]
  );

  function resolveContainerStatus(overId: string): TaskStatus | null {
    if (overId.startsWith("column:")) {
      const col = overId.replace("column:", "") as TaskStatus;
      return TASK_STATUSES.includes(col) ? col : null;
    }
    const found = tasks.find((t) => t.id === overId);
    return found?.status ?? null;
  }

  function handleDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id));
    snapshotRef.current = tasks;
  }

  function handleDragOver(event: DragOverEvent) {
    const { active, over } = event;
    if (!over) return;

    const activeTaskId = String(active.id);
    const overId = String(over.id);
    if (activeTaskId === overId) return;

    const draggingTask = tasks.find((t) => t.id === activeTaskId);
    if (!draggingTask) return;

    const targetStatus = resolveContainerStatus(overId);
    if (!targetStatus || draggingTask.status === targetStatus) {
      return;
    }

    const updated = tasks.map((t) => {
      if (t.id !== activeTaskId) return t;
      return {
        ...t,
        status: targetStatus,
        completedAt:
          targetStatus === "Completed"
            ? t.completedAt ?? new Date().toISOString()
            : null,
      };
    });

    // Place dragged item near hovered item if hovering over a task in destination column
    const overIndex = updated.findIndex((t) => t.id === overId);
    const activeIndex = updated.findIndex((t) => t.id === activeTaskId);
    const reordered =
      overIndex >= 0 && activeIndex >= 0
        ? arrayMove(updated, activeIndex, overIndex)
        : updated;

    onTasksOptimisticChange(normalizeOrders(reordered));
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    const previousTasks = snapshotRef.current ?? tasks;
    snapshotRef.current = null;
    setActiveId(null);

    if (!over) {
      onTasksOptimisticChange(previousTasks);
      return;
    }

    const activeTaskId = String(active.id);
    const overId = String(over.id);

    let nextList = tasks;
    if (activeTaskId !== overId && !overId.startsWith("column:")) {
      const oldIdx = tasks.findIndex((t) => t.id === activeTaskId);
      const newIdx = tasks.findIndex((t) => t.id === overId);
      if (oldIdx !== -1 && newIdx !== -1) {
        const targetStatus = tasks[newIdx].status;
        const withStatus = tasks.map((t) =>
          t.id === activeTaskId
            ? {
                ...t,
                status: targetStatus,
                completedAt:
                  targetStatus === "Completed"
                    ? t.completedAt ?? new Date().toISOString()
                    : null,
              }
            : t
        );
        nextList = arrayMove(withStatus, oldIdx, newIdx);
      }
    }

    const normalized = normalizeOrders(nextList);
    onTasksOptimisticChange(normalized);

    const changed = normalized.some((item) => {
      const prev = previousTasks.find((p) => p.id === item.id);
      return !prev || prev.status !== item.status || prev.order !== item.order;
    });

    if (changed) {
      onPersistReorder(normalized, previousTasks);
    }
  }

  function handleDragCancel() {
    if (snapshotRef.current) {
      onTasksOptimisticChange(snapshotRef.current);
    }
    snapshotRef.current = null;
    setActiveId(null);
  }

  return (
    <DndContext
      id="kanban-dnd-context"
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <div className="grid gap-4 lg:grid-cols-3">
        {TASK_STATUSES.map((status) => {
          const columnTasks = tasks
            .filter((t) => t.status === status)
            .sort((a, b) => a.order - b.order);

          return (
            <KanbanColumn
              key={status}
              status={status}
              tasks={columnTasks}
              onAddInColumn={onAddInColumn}
              onEditTask={onEditTask}
              onDeleteTask={onDeleteTask}
              onQuickAdvance={onQuickAdvance}
            />
          );
        })}
      </div>

      <DragOverlay>
        {activeTask ? <TaskCard task={activeTask} isOverlay /> : null}
      </DragOverlay>
    </DndContext>
  );
}

function normalizeOrders(list: TaskItemDTO[]): TaskItemDTO[] {
  const counters: Record<TaskStatus, number> = {
    "To Do": 0,
    "In Progress": 0,
    Completed: 0,
  };

  return list.map((item) => {
    const order = counters[item.status];
    counters[item.status] += 1;
    return { ...item, order };
  });
}
