"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { deletePaymentAction } from "@/actions/payment";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { PaymentItemDTO } from "@/types";

interface DeletePaymentDialogProps {
  payment: PaymentItemDTO | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted?: (paymentId: string) => void;
}

export function DeletePaymentDialog({
  payment,
  open,
  onOpenChange,
  onDeleted,
}: DeletePaymentDialogProps) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);

  async function handleConfirm() {
    if (!payment) return;
    setBusy(true);
    try {
      const res = await deletePaymentAction(payment.id);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Payment record removed.");
      onOpenChange(false);
      onDeleted?.(payment.id);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle>Delete Payment Record?</DialogTitle>
          <DialogDescription>
            Removing this payment immediately recalculates total earnings and
            outstanding balance for the project and client.
          </DialogDescription>
        </DialogHeader>

        {payment ? (
          <div className="flex items-start gap-3 rounded-md border border-destructive/30 bg-destructive/10 p-3.5 text-sm">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
            <div className="space-y-0.5 text-foreground">
              <p className="font-semibold tabular-nums">
                {formatCurrency(payment.amount)} ({payment.type})
              </p>
              <p className="text-xs text-muted-foreground">
                {payment.projectTitle} · {formatDate(payment.date)} ·{" "}
                {payment.method}
              </p>
            </div>
          </div>
        ) : null}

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
            Delete payment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
