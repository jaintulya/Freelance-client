"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { deleteProjectAction } from "@/actions/project";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface DeleteProjectDialogProps {
  project: { id: string; title: string } | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  redirectOnDelete?: boolean;
}

export function DeleteProjectDialog({
  project,
  open,
  onOpenChange,
  redirectOnDelete = false,
}: DeleteProjectDialogProps) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);

  async function handleConfirmDelete() {
    if (!project) return;
    setBusy(true);
    try {
      const res = await deleteProjectAction(project.id);
      if (!res.success) {
        toast.error(res.error);
        return;
      }

      toast.success(`Deleted "${project.title}"`);
      onOpenChange(false);
      if (redirectOnDelete) {
        router.push("/projects");
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>Delete {project?.title ?? "Project"}?</DialogTitle>
          <DialogDescription>
            This action permanently removes the project record.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-start gap-3 rounded-md border border-destructive/30 bg-destructive/10 p-3.5 text-sm text-foreground">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
          <p className="leading-relaxed">
            Deleting this project will permanently remove its workspace and any
            linked payment records.
          </p>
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
            onClick={handleConfirmDelete}
          >
            {busy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Deleting...
              </>
            ) : (
              "Delete Project"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
