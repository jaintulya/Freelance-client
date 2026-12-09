"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { PROJECT_PRIORITIES } from "@/schemas/project";
import {
  TASK_STATUSES,
  TASK_TYPES,
  taskFormSchema,
  type TaskFormInput,
} from "@/schemas/task";
import { createTaskAction, updateTaskAction } from "@/actions/task";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toDateInputValue } from "@/lib/utils";
import type { TaskItemDTO, TaskStatus } from "@/types";

interface TaskFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  task?: TaskItemDTO | null;
  defaultStatus?: TaskStatus;
  onSaved?: (task: TaskItemDTO, progress: number) => void;
}

function defaultTaskDeadline() {
  const d = new Date();
  d.setDate(d.getDate() + 5);
  return d.toISOString().slice(0, 10);
}

function TaskFormBody({
  projectId,
  task,
  defaultStatus,
  onSuccess,
  onCancel,
}: {
  projectId: string;
  task?: TaskItemDTO | null;
  defaultStatus: TaskStatus;
  onSuccess: (saved: TaskItemDTO, progress: number) => void;
  onCancel: () => void;
}) {
  const [serverError, setServerError] = React.useState<string | null>(null);

  const form = useForm<TaskFormInput>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: {
      title: task?.title ?? "",
      description: task?.description ?? "",
      type: task?.type ?? "task",
      deadline: task ? toDateInputValue(task.deadline) : defaultTaskDeadline(),
      priority: task?.priority ?? "Medium",
      status: task?.status ?? defaultStatus,
    },
  });

  async function onSubmit(values: TaskFormInput) {
    setServerError(null);
    const res = task
      ? await updateTaskAction(task.id, values)
      : await createTaskAction(projectId, values);

    if (!res.success) {
      setServerError(res.error);
      toast.error(res.error);
      return;
    }

    toast.success(
      task
        ? "Task updated"
        : values.type === "milestone"
        ? "Milestone added"
        : "Task added"
    );
    onSuccess(res.data.task, res.data.progress);
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        {serverError && (
          <div
            role="alert"
            className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive"
          >
            {serverError}
          </div>
        )}

        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Title *</FormLabel>
              <FormControl>
                <Input
                  placeholder="e.g. Milestone 2: admin panel sign-off"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Description</FormLabel>
              <FormControl>
                <Textarea
                  rows={2}
                  placeholder="Acceptance criteria, client handoff notes..."
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="type"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Type</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {TASK_TYPES.map((t) => (
                      <SelectItem key={t} value={t} className="capitalize">
                        {t === "milestone" ? "Milestone (Key Checkpoint)" : "Task"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="deadline"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Deadline *</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="priority"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Priority</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {PROJECT_PRIORITIES.map((pr) => (
                      <SelectItem key={pr} value={pr}>
                        {pr}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="status"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Column / Status</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {TASK_STATUSES.map((st) => (
                      <SelectItem key={st} value={st}>
                        {st}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <DialogFooter className="gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : task ? (
              "Save Changes"
            ) : (
              "Add to Board"
            )}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}

export function TaskFormDialog({
  open,
  onOpenChange,
  projectId,
  task,
  defaultStatus = "To Do",
  onSaved,
}: TaskFormDialogProps) {
  const router = useRouter();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>
            {task ? "Edit Task / Milestone" : "Add Task or Milestone"}
          </DialogTitle>
          <DialogDescription>
            Moving or completing items updates overall project progress
            automatically.
          </DialogDescription>
        </DialogHeader>

        {open ? (
          <TaskFormBody
            key={task?.id ?? `new-${defaultStatus}`}
            projectId={projectId}
            task={task}
            defaultStatus={defaultStatus}
            onCancel={() => onOpenChange(false)}
            onSuccess={(saved, progress) => {
              onOpenChange(false);
              onSaved?.(saved, progress);
              router.refresh();
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
