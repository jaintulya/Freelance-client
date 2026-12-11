"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createPaymentAction, updatePaymentAction } from "@/actions/payment";
import { computePaymentSummary } from "@/lib/payment-helpers";
import {
  playVaultCoinChime,
  unlockVaultAudio,
} from "@/lib/vault-sound";
import {
  PAYMENT_METHOD_SUGGESTIONS,
  PAYMENT_TYPES,
  paymentFormSchema,
  type PaymentFormValues,
} from "@/schemas/payment";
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
import { formatCurrency, toDateInputValue } from "@/lib/utils";
import type { PaymentItemDTO, ProjectPaymentOptionDTO } from "@/types";

interface PaymentFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projects: ProjectPaymentOptionDTO[];
  defaultProjectId?: string;
  lockedProjectId?: string;
  payment?: PaymentItemDTO | null;
  onSaved?: (saved: PaymentItemDTO, meta?: { isNew: boolean }) => void;
}

function todayDateInput(): string {
  return new Date().toISOString().slice(0, 10);
}

function PaymentFormBody({
  projects,
  defaultProjectId,
  lockedProjectId,
  payment,
  onSuccess,
  onCancel,
}: {
  projects: ProjectPaymentOptionDTO[];
  defaultProjectId?: string;
  lockedProjectId?: string;
  payment?: PaymentItemDTO | null;
  onSuccess: (saved: PaymentItemDTO) => void;
  onCancel: () => void;
}) {
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [amountInput, setAmountInput] = React.useState<string>(
    payment && payment.amount > 0 ? String(payment.amount) : ""
  );
  const [discountInput, setDiscountInput] = React.useState<string>(
    payment && payment.discountAmount > 0 ? String(payment.discountAmount) : ""
  );
  const isEditing = Boolean(payment);

  const initialProjectId =
    payment?.projectId ??
    lockedProjectId ??
    defaultProjectId ??
    projects[0]?.id ??
    "";

  const form = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentFormSchema),
    defaultValues: {
      projectId: initialProjectId,
      amount: payment?.amount ?? 0,
      discountAmount: payment?.discountAmount ?? 0,
      type: payment?.type ?? "milestone",
      date: payment ? toDateInputValue(payment.date) : todayDateInput(),
      method: payment?.method ?? "Bank Transfer",
      note: payment?.note ?? "",
    },
  });

  const watchedProjectId = form.watch("projectId");
  const watchedAmount = form.watch("amount");
  const watchedDiscount = form.watch("discountAmount");

  const selectedProject = projects.find((p) => p.id === watchedProjectId);

  // Exclude the original payment amount & discount when editing an entry on the same project
  const existingPaidExcludingThis = selectedProject
    ? Math.max(
        0,
        selectedProject.paidAmount -
          (payment && payment.projectId === selectedProject.id
            ? payment.amount
            : 0)
      )
    : 0;
  const existingDiscountExcludingThis = selectedProject
    ? Math.max(
        0,
        selectedProject.discountAmount -
          (payment && payment.projectId === selectedProject.id
            ? payment.discountAmount
            : 0)
      )
    : 0;

  const validEnteredAmount =
    Number.isFinite(watchedAmount) && watchedAmount > 0 ? watchedAmount : 0;
  const validEnteredDiscount =
    Number.isFinite(watchedDiscount) && watchedDiscount > 0
      ? watchedDiscount
      : 0;
  const projectedPaid = existingPaidExcludingThis + validEnteredAmount;
  const projectedDiscount =
    existingDiscountExcludingThis + validEnteredDiscount;
  const previewMetrics = selectedProject
    ? computePaymentSummary(
        selectedProject.agreedAmount,
        projectedPaid,
        selectedProject.status,
        projectedDiscount
      )
    : null;

  async function onSubmit(values: PaymentFormValues) {
    setServerError(null);
    unlockVaultAudio();
    const res = payment
      ? await updatePaymentAction(payment.id, values)
      : await createPaymentAction(values);

    if (!res.success) {
      setServerError(res.error);
      toast.error(res.error);
      return;
    }

    if (!isEditing) {
      playVaultCoinChime();
    }

    if (res.data.overpaymentWarning) {
      toast.warning(res.data.overpaymentWarning, { duration: 6000 });
    } else {
      toast.success(
        isEditing ? "Payment entry updated." : "Payment vaulted."
      );
    }

    onSuccess(res.data.payment);
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        {serverError && (
          <div
            role="alert"
            className="rounded-[14px] border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
          >
            {serverError}
          </div>
        )}

        <FormField
          control={form.control}
          name="projectId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Project *</FormLabel>
              <Select
                onValueChange={field.onChange}
                value={field.value}
                disabled={Boolean(lockedProjectId)}
              >
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose project" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {projects.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.title} ({p.clientCompany || p.clientName})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid gap-4 sm:grid-cols-3">
          <FormField
            control={form.control}
            name="amount"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Cash Amount (₹)</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="0"
                    className="tabular-nums"
                    value={amountInput}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setAmountInput(raw);
                      const num = Number(raw);
                      field.onChange(
                        raw.trim() === "" || !Number.isFinite(num) ? 0 : num
                      );
                    }}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="discountAmount"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Discount (₹)</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="0"
                    className="tabular-nums"
                    value={discountInput}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setDiscountInput(raw);
                      const num = Number(raw);
                      field.onChange(
                        raw.trim() === "" || !Number.isFinite(num) ? 0 : num
                      );
                    }}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="type"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Payment Type *</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {PAYMENT_TYPES.map((t) => (
                      <SelectItem key={t} value={t} className="capitalize">
                        {t.charAt(0).toUpperCase() + t.slice(1)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="date"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Payment Date *</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="method"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Payment Method *</FormLabel>
                <FormControl>
                  <Input
                    placeholder="e.g. UPI, Bank Transfer, Wire"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
            Quick methods:
          </span>
          {PAYMENT_METHOD_SUGGESTIONS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => form.setValue("method", m, { shouldValidate: true })}
              className="cursor-pointer rounded-full border border-[color:var(--border-gold-soft)] bg-background/50 px-3 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-primary hover:text-primary"
            >
              {m}
            </button>
          ))}
        </div>

        {/* Live Project Balance Preview & Overpayment Warning */}
        {selectedProject && previewMetrics ? (
          <div className="space-y-2.5 rounded-[16px] border border-border bg-background/50 p-4">
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  Agreed
                </p>
                <p className="tabular-nums mt-0.5 font-semibold text-foreground">
                  {formatCurrency(previewMetrics.agreedAmount)}
                </p>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  After Saving
                </p>
                <p className="tabular-nums mt-0.5 font-semibold text-[color:var(--positive)]">
                  {formatCurrency(previewMetrics.settledAmount)}
                  {previewMetrics.discountAmount > 0 && (
                    <span className="block text-[10px] font-normal text-muted-foreground">
                      (incl. {formatCurrency(previewMetrics.discountAmount)} disc.)
                    </span>
                  )}
                </p>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  {previewMetrics.isOverpaid ? "Overpaid By" : "Remaining"}
                </p>
                <p
                  className={
                    previewMetrics.isOverpaid
                      ? "tabular-nums mt-0.5 font-semibold text-destructive"
                      : "tabular-nums mt-0.5 font-semibold text-foreground"
                  }
                >
                  {previewMetrics.isOverpaid
                    ? `+${formatCurrency(previewMetrics.overpaidAmount)}`
                    : formatCurrency(previewMetrics.outstandingAmount)}
                </p>
              </div>
            </div>

            {previewMetrics.isOverpaid ? (
              <div className="flex items-start gap-2.5 rounded-[12px] border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <p>
                  <strong>Overpayment warning:</strong> total recorded payments (
                  <span className="tabular-nums font-semibold">
                    {formatCurrency(previewMetrics.paidAmount)}
                  </span>
                  ) will exceed the agreed project amount (
                  <span className="tabular-nums font-semibold">
                    {formatCurrency(previewMetrics.agreedAmount)}
                  </span>
                  ) by{" "}
                  <span className="tabular-nums font-semibold">
                    {formatCurrency(previewMetrics.overpaidAmount)}
                  </span>
                  . You can still save if this covers approved extras.
                </p>
              </div>
            ) : previewMetrics.isSettled ? (
              <div className="flex items-center gap-2 text-xs text-[color:var(--positive)]">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>
                  This entry settles the project in full — Payment Done!
                </span>
              </div>
            ) : null}
          </div>
        ) : null}

        <FormField
          control={form.control}
          name="note"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Reference / Note (Optional)</FormLabel>
              <FormControl>
                <Textarea
                  rows={2}
                  placeholder="e.g. Milestone 2 NEFT ref #INV-04 or UPI transaction ID"
                  {...field}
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
            {isEditing ? "Save changes" : "Record payment"}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}

export function PaymentFormDialog({
  open,
  onOpenChange,
  projects,
  defaultProjectId,
  lockedProjectId,
  payment,
  onSaved,
}: PaymentFormDialogProps) {
  const router = useRouter();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[540px]">
        <DialogHeader>
          <DialogTitle>
            {payment ? "Edit Payment Record" : "Record Payment"}
          </DialogTitle>
          <DialogDescription>
            {payment
              ? "Update payment amount, date, method, or reference note."
              : "Manually log an advance, milestone, or final payment received."}
          </DialogDescription>
        </DialogHeader>

        {open ? (
          projects.length === 0 ? (
            <div className="py-4 text-sm text-muted-foreground">
              Create a project first before recording payments.
            </div>
          ) : (
            <PaymentFormBody
              key={payment?.id ?? lockedProjectId ?? defaultProjectId ?? "new"}
              projects={projects}
              defaultProjectId={defaultProjectId}
              lockedProjectId={lockedProjectId}
              payment={payment}
              onSuccess={(saved) => {
                const isNew = !payment;
                onOpenChange(false);
                onSaved?.(saved, { isNew });
                router.refresh();
              }}
              onCancel={() => onOpenChange(false)}
            />
          )
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
