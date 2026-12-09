"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { deleteTaskAction } from "@/actions/task";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { TaskItemDTO } from "@/types";

interface DeleteTaskDialogProps {
  task: TaskItemDTO | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted?: (taskId: string, progress: number) => void;
}

export function DeleteTaskDialog({
  task,
  open,
  onOpenChange,
  onDeleted,
}: DeleteTaskDialogProps) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);

  async function handleConfirm() {
    if (!task) return;
    setBusy(true);
    try {
      const res = await deleteTaskAction(task.id);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Removed "${task.title}"`);
      onOpenChange(false);
      onDeleted?.(task.id, res.data.progress);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle>Delete {task?.title ?? "Task"}?</DialogTitle>
          <DialogDescription>
            This item will be permanently removed and project progress will
            recalculate.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-start gap-3 rounded-md border border-destructive/30 bg-destructive/10 p-3.5 text-sm">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
          <p>Are you sure you want to delete this {task?.type ?? "task"}?</p>
        </div>

        <DialogFooter className="gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={busy}
            onClick={handleConfirm}
          >
            {busy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Deleting...
              </>
            ) : (
              "Delete"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
