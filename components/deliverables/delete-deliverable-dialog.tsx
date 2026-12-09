"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { deleteDeliverableAction } from "@/actions/deliverable";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { DeliverableItemDTO } from "@/types";

interface DeleteDeliverableDialogProps {
  deliverable: DeliverableItemDTO | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted?: (deliverableId: string) => void;
}

export function DeleteDeliverableDialog({
  deliverable,
  open,
  onOpenChange,
  onDeleted,
}: DeleteDeliverableDialogProps) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);

  async function handleConfirm() {
    if (!deliverable) return;
    setBusy(true);
    try {
      const res = await deleteDeliverableAction(deliverable.id);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Deliverable deleted.");
      onOpenChange(false);
      onDeleted?.(deliverable.id);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const label = deliverable?.title || "this deliverable";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle>Delete Deliverable?</DialogTitle>
          <DialogDescription>
            Removing {label} permanently erases its attachment links and status
            history timeline.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-start gap-3 rounded-md border border-destructive/30 bg-destructive/10 p-3.5 text-sm">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
          <p className="text-foreground">
            {deliverable?.title
              ? `"${deliverable.title}"`
              : deliverable?.description}{" "}
            ({deliverable?.statusHistory.length ?? 0} timeline entries).
          </p>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleConfirm}
            disabled={busy}
          >
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Delete deliverable
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
