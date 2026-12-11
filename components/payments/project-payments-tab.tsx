"use client";

import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Pencil,
  Plus,
  ReceiptIndianRupee,
  Trash2,
} from "lucide-react";
import { computePaymentSummary } from "@/lib/payment-helpers";
import { InvoiceShareControl } from "@/components/invoices/invoice-share-control";
import { DeletePaymentDialog } from "@/components/payments/delete-payment-dialog";
import { PaymentFormDialog } from "@/components/payments/payment-form-dialog";
import { PaymentTypeBadge } from "@/components/payments/payment-type-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn, formatCurrency, formatDate } from "@/lib/utils";
import type {
  PaymentItemDTO,
  ProjectPaymentOptionDTO,
  ProjectWorkspaceDTO,
} from "@/types";

interface ProjectPaymentsTabProps {
  project: ProjectWorkspaceDTO["project"];
  initialPayments: PaymentItemDTO[];
  onPaymentsSync?: (payments: PaymentItemDTO[]) => void;
}

export function ProjectPaymentsTab({
  project,
  initialPayments,
  onPaymentsSync,
}: ProjectPaymentsTabProps) {
  const [payments, setPayments] =
    React.useState<PaymentItemDTO[]>(initialPayments);
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingPayment, setEditingPayment] =
    React.useState<PaymentItemDTO | null>(null);
  const [deleteTarget, setDeleteTarget] =
    React.useState<PaymentItemDTO | null>(null);

  React.useEffect(() => {
    setPayments(initialPayments);
  }, [initialPayments]);

  const paidAmount = React.useMemo(
    () => payments.reduce((sum, p) => sum + p.amount, 0),
    [payments]
  );

  const discountAmount = React.useMemo(
    () => payments.reduce((sum, p) => sum + p.discountAmount, 0),
    [payments]
  );

  const metrics = React.useMemo(
    () =>
      computePaymentSummary(
        project.agreedAmount,
        paidAmount,
        project.status,
        discountAmount
      ),
    [project.agreedAmount, paidAmount, project.status, discountAmount]
  );

  const projectOption: ProjectPaymentOptionDTO[] = React.useMemo(
    () => [
      {
        id: project.id,
        title: project.title,
        clientId: project.clientId,
        clientName: project.clientName,
        clientCompany: project.clientCompany,
        agreedAmount: project.agreedAmount,
        paidAmount,
        discountAmount,
        outstandingAmount: metrics.outstandingAmount,
        status: project.status,
      },
    ],
    [project, paidAmount, discountAmount, metrics.outstandingAmount]
  );

  function sortNewestFirst(items: PaymentItemDTO[]): PaymentItemDTO[] {
    return [...items].sort((a, b) => {
      const diff = new Date(b.date).getTime() - new Date(a.date).getTime();
      if (diff !== 0) return diff;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }

  function handleSaved(saved: PaymentItemDTO) {
    const exists = payments.some((item) => item.id === saved.id);
    const next = sortNewestFirst(
      exists
        ? payments.map((item) => (item.id === saved.id ? saved : item))
        : [saved, ...payments]
    );
    setPayments(next);
    onPaymentsSync?.(next);
  }

  function handleDeleted(deletedId: string) {
    const next = payments.filter((item) => item.id !== deletedId);
    setPayments(next);
    onPaymentsSync?.(next);
  }

  return (
    <div className="space-y-5">
      {/* Overpayment Warning / Settled Banner */}
      {metrics.isOverpaid ? (
        <div
          role="alert"
          className="flex flex-wrap items-start justify-between gap-3 rounded-[16px] border border-destructive/45 bg-destructive/10 p-4 text-sm text-destructive"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <div className="space-y-0.5">
              <p className="font-semibold">
                Overpayment Warning — Exceeds Agreed Amount by{" "}
                <span className="tabular-nums">
                  {formatCurrency(metrics.overpaidAmount)}
                </span>
              </p>
              <p className="text-xs opacity-90">
                Total collected ({formatCurrency(metrics.paidAmount)}) is higher
                than the contracted {formatCurrency(metrics.agreedAmount)}.
                Verify payment records or increase the project agreed amount if
                scope expanded.
              </p>
            </div>
          </div>
          <Badge variant="destructive">
            +{formatCurrency(metrics.overpaidAmount)} overpaid
          </Badge>
        </div>
      ) : metrics.isSettled ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-[color:var(--positive)]/40 bg-[color:var(--positive)]/12 px-4 py-3 text-sm text-[color:var(--positive)]">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span className="font-medium">
              Payment Done — Contract settled in full ({formatCurrency(metrics.agreedAmount)}
              {metrics.discountAmount > 0
                ? `, incl. ${formatCurrency(metrics.discountAmount)} discount`
                : ""}
              ).
            </span>
          </div>
          <Badge variant="success">Payment Done</Badge>
        </div>
      ) : null}

      {/* Summary & Collection Progress Card */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4 space-y-0">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
              Project Financial Summary
            </p>
            <CardTitle className="mt-1">
              Payment Collection &amp; Balance
            </CardTitle>
            <CardDescription className="mt-1">
              Agreed contract fee compared with manual payments recorded on this
              project.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <InvoiceShareControl
              projectId={project.id}
              projectTitle={project.title}
              clientName={project.clientName}
              clientCompany={project.clientCompany}
              clientEmail={project.clientEmail}
              clientPhone={project.clientPhone}
              agreedAmount={metrics.agreedAmount}
              paidAmount={metrics.paidAmount}
              discountAmount={metrics.discountAmount}
              outstandingAmount={metrics.outstandingAmount}
              overpaidAmount={metrics.overpaidAmount}
              buttonLabel="Generate Invoice"
            />
            <Button
              size="sm"
              onClick={() => {
                setEditingPayment(null);
                setFormOpen(true);
              }}
            >
              <Plus className="mr-1.5 h-4 w-4" />
              Record payment
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-[16px] border border-border bg-background/50 p-4">
              <p className="vault-eyebrow">Agreed Amount</p>
              <p className="tabular-nums mt-2 font-display text-3xl font-light text-foreground">
                {formatCurrency(metrics.agreedAmount)}
              </p>
            </div>

            <div className="rounded-[16px] border border-border bg-background/50 p-4">
              <p className="vault-eyebrow">Total Paid</p>
              <p className="tabular-nums mt-2 font-display text-3xl font-light text-primary">
                {formatCurrency(metrics.paidAmount)}
              </p>
              {metrics.discountAmount > 0 && (
                <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                  + {formatCurrency(metrics.discountAmount)} discount
                </p>
              )}
            </div>

            <div className="rounded-[16px] border border-border bg-background/50 p-4">
              <p className="vault-eyebrow">
                {metrics.isOverpaid ? "Overpaid Amount" : "Outstanding Balance"}
              </p>
              <p
                className={cn(
                  "tabular-nums mt-2 font-display text-3xl font-light",
                  metrics.isOverpaid || metrics.outstandingAmount > 0
                    ? "text-destructive"
                    : "text-[color:var(--positive)]"
                )}
              >
                {metrics.isOverpaid
                  ? `+${formatCurrency(metrics.overpaidAmount)}`
                  : formatCurrency(metrics.outstandingAmount)}
              </p>
            </div>
          </div>

          {/* Collection Progress Bar */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="vault-eyebrow">Payment Progress</span>
              <span className="tabular-nums font-semibold text-foreground">
                {metrics.agreedAmount > 0
                  ? `${metrics.progressPercent}% settled`
                  : metrics.settledAmount > 0
                    ? "Collected without agreed fee"
                    : "0% settled"}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-border">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-500",
                  metrics.isOverpaid
                    ? "bg-destructive"
                    : "bg-[linear-gradient(90deg,#B8964F,#E7CF98)]"
                )}
                style={{ width: `${metrics.progressPercent}%` }}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Payment History Table or Empty State */}
      {payments.length === 0 ? (
        <Card className="border-dashed py-12">
          <CardHeader className="items-center text-center">
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-secondary">
              <ReceiptIndianRupee className="h-5 w-5" />
            </div>
            <CardTitle>No payments recorded yet</CardTitle>
            <CardDescription className="max-w-md">
              Log advances, milestone payouts, or final settlements for{" "}
              {project.title} to track paid vs. outstanding totals.
            </CardDescription>
            <div className="pt-2">
              <Button
                onClick={() => {
                  setEditingPayment(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="mr-1.5 h-4 w-4" />
                Record first payment
              </Button>
            </div>
          </CardHeader>
        </Card>
      ) : (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-lg">Payment History</CardTitle>
                <CardDescription>
                  {payments.length} recorded entr
                  {payments.length === 1 ? "y" : "ies"} totaling{" "}
                  <span className="tabular-nums font-medium text-foreground">
                    {formatCurrency(metrics.paidAmount)}
                  </span>
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead className="min-w-[180px]">Note</TableHead>
                    <TableHead className="text-right">Discount</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead className="w-[96px] text-right">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="whitespace-nowrap font-mono text-xs text-muted-foreground">
                        {formatDate(item.date)}
                      </TableCell>
                      <TableCell>
                        <PaymentTypeBadge type={item.type} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm font-medium text-foreground">
                        {item.method}
                      </TableCell>
                      <TableCell className="max-w-[300px] text-sm text-muted-foreground">
                        {item.note.trim() !== "" ? (
                          <span className="line-clamp-2">{item.note}</span>
                        ) : (
                          <span>—</span>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right font-mono text-xs tabular-nums text-muted-foreground">
                        {item.discountAmount > 0
                          ? formatCurrency(item.discountAmount)
                          : "—"}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right font-mono text-sm font-semibold tabular-nums text-[color:var(--positive)]">
                        {formatCurrency(item.amount)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => {
                              setEditingPayment(item);
                              setFormOpen(true);
                            }}
                            aria-label="Edit payment"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            onClick={() => setDeleteTarget(item)}
                            aria-label="Delete payment"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Dialogs */}
      <PaymentFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditingPayment(null);
        }}
        projects={projectOption}
        lockedProjectId={project.id}
        payment={editingPayment}
        onSaved={handleSaved}
      />

      <DeletePaymentDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        payment={deleteTarget}
        onDeleted={handleDeleted}
      />
    </div>
  );
}
