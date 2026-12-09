"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { changeDeliverableStatusAction } from "@/actions/deliverable";
import {
  DELIVERABLE_STATUSES,
  deliverableStatusChangeSchema,
  type DeliverableStatusChangeValues,
} from "@/schemas/deliverable";
import { DeliverableStatusBadge } from "@/components/deliverables/deliverable-status-badge";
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
import type { DeliverableItemDTO } from "@/types";

interface StatusChangeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deliverable: DeliverableItemDTO | null;
  onUpdated?: (deliverable: DeliverableItemDTO) => void;
}

function StatusChangeBody({
  deliverable,
  onSuccess,
  onCancel,
}: {
  deliverable: DeliverableItemDTO;
  onSuccess: (saved: DeliverableItemDTO) => void;
  onCancel: () => void;
}) {
  const [serverError, setServerError] = React.useState<string | null>(null);

  const form = useForm<DeliverableStatusChangeValues>({
    resolver: zodResolver(deliverableStatusChangeSchema),
    defaultValues: {
      status: deliverable.status,
      submissionDate: deliverable.submissionDate
        ? toDateInputValue(deliverable.submissionDate)
        : "",
      note: "",
    },
  });

  async function onSubmit(values: DeliverableStatusChangeValues) {
    setServerError(null);
    const res = await changeDeliverableStatusAction(deliverable.id, values);
    if (!res.success) {
      setServerError(res.error);
      toast.error(res.error);
      return;
    }

    toast.success(`Deliverable status set to "${res.data.status}"`);
    onSuccess(res.data);
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        {serverError && (
          <div
            role="alert"
            className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {serverError}
          </div>
        )}

        <div className="flex items-center justify-between rounded-md border border-border bg-secondary/30 px-3 py-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
            Current Status
          </span>
          <DeliverableStatusBadge status={deliverable.status} />
        </div>

        <FormField
          control={form.control}
          name="status"
          render={({ field }) => (
            <FormItem>
              <FormLabel>New Status</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose status" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {DELIVERABLE_STATUSES.map((st) => (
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

        <FormField
          control={form.control}
          name="submissionDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Submission Date (Optional)</FormLabel>
              <FormControl>
                <Input type="date" {...field} value={field.value ?? ""} />
              </FormControl>
              <p className="text-[11px] text-muted-foreground">
                Leave blank to auto-timestamp today when marking as Submitted.
              </p>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="note"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Review or Status Note (Optional)</FormLabel>
              <FormControl>
                <Textarea
                  rows={3}
                  placeholder="e.g. Client requested larger typography on pricing cards before approval..."
                  {...field}
                  value={field.value ?? ""}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <DialogFooter className="pt-2">
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            Update status
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}

export function StatusChangeDialog({
  open,
  onOpenChange,
  deliverable,
  onUpdated,
}: StatusChangeDialogProps) {
  const router = useRouter();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle>Update Deliverable Status</DialogTitle>
          <DialogDescription>
            Every transition appends a timestamped entry to the review timeline.
          </DialogDescription>
        </DialogHeader>

        {open && deliverable ? (
          <StatusChangeBody
            key={deliverable.id}
            deliverable={deliverable}
            onSuccess={(saved) => {
              onOpenChange(false);
              onUpdated?.(saved);
              router.refresh();
            }}
            onCancel={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
