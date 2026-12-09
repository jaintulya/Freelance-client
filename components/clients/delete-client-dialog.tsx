"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { deleteClientAction } from "@/actions/client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ClientListItemDTO } from "@/types";

interface DeleteClientDialogProps {
  client: ClientListItemDTO | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  redirectOnDelete?: boolean;
}

export function DeleteClientDialog({
  client,
  open,
  onOpenChange,
  redirectOnDelete = false,
}: DeleteClientDialogProps) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);

  async function handleConfirmDelete() {
    if (!client) return;
    setBusy(true);
    try {
      const res = await deleteClientAction(client.id, { cascade: true });
      if (!res.success) {
        toast.error(res.error);
        return;
      }

      toast.success(
        res.data.deletedProjects > 0
          ? `Deleted ${client.name} and ${res.data.deletedProjects} linked project(s).`
          : `Deleted ${client.name}.`
      );
      onOpenChange(false);
      if (redirectOnDelete) {
        router.push("/clients");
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
          <DialogTitle>Delete {client?.name ?? "Client"}?</DialogTitle>
          <DialogDescription>
            This action cannot be undone.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-start gap-3 rounded-md border border-destructive/30 bg-destructive/10 p-3.5 text-sm text-foreground">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
          <p className="leading-relaxed">
            {(client?.projectCount ?? 0) > 0
              ? `${client?.name} has ${client?.projectCount} linked project(s) and associated payment records. Confirming will permanently remove the client along with all linked records.`
              : `Are you sure you want to permanently remove ${client?.name} from your client directory?`}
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
              "Delete Client"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
