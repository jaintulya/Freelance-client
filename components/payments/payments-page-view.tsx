"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  LayoutGrid,
  Loader2,
  Pencil,
  Plus,
  ReceiptIndianRupee,
  Search,
  Table2,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { createPaymentAction } from "@/actions/payment";
import { OdometerNumber } from "@/components/dashboard/odometer-number";
import { InvoiceShareControl } from "@/components/invoices/invoice-share-control";
import { MorphLink } from "@/components/layout/morph-link";
import { DeletePaymentDialog } from "@/components/payments/delete-payment-dialog";
import { PaymentFormDialog } from "@/components/payments/payment-form-dialog";
import { PaymentTypeBadge } from "@/components/payments/payment-type-badge";
import { VaultCoinStage } from "@/components/payments/vault-coin-stage";
import { ProjectStatusBadge } from "@/components/projects/project-badges";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  playVaultCoinChime,
  unlockVaultAudio,
} from "@/lib/vault-sound";
import { cn, formatCurrency, formatDate } from "@/lib/utils";
import { PAYMENT_METHOD_SUGGESTIONS, PAYMENT_TYPES } from "@/schemas/payment";
import { PROJECT_STATUSES } from "@/schemas/project";
import type {
  PaymentItemDTO,
  PaymentsPageDataDTO,
  PaymentType,
} from "@/types";

interface PaymentsFilters {
  search: string;
  clientId: string;
  status: string;
  balance: string;
  type: string;
  from: string;
  to: string;
}

interface PaymentsPageViewProps {
  data: PaymentsPageDataDTO;
  initialFilters: PaymentsFilters;
}

export function PaymentsPageView({
  data,
  initialFilters,
}: PaymentsPageViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const { summary, projectEarnings, payments, clients, projects } = data;

  const [viewMode, setViewMode] = React.useState<"vault" | "tables">("vault");
  const [selectedProjectId, setSelectedProjectId] = React.useState<string>(
    projectEarnings[0]?.projectId ?? projects[0]?.id ?? ""
  );
  const [projectDetailOpen, setProjectDetailOpen] = React.useState(false);
  const [coinDropCount, setCoinDropCount] = React.useState(0);

  // Top gold quick record card state
  const [quickProjectId, setQuickProjectId] = React.useState<string>(
    projects[0]?.id ?? ""
  );
  const [quickAmount, setQuickAmount] = React.useState<string>("");
  const [quickDiscount, setQuickDiscount] = React.useState<string>("");
  const [quickType, setQuickType] = React.useState<PaymentType>("milestone");
  const [quickMethod, setQuickMethod] = React.useState<string>("Bank Transfer");
  const [quickBusy, setQuickBusy] = React.useState(false);
  const [quickStatusMsg, setQuickStatusMsg] = React.useState<string>("");

  // Selected project inline settlement state
  const [settleAmount, setSettleAmount] = React.useState<string>("");
  const [settleDiscount, setSettleDiscount] = React.useState<string>("");
  const [settleType, setSettleType] = React.useState<PaymentType>("final");
  const [settleMethod, setSettleMethod] = React.useState<string>("Bank Transfer");
  const [settleDate, setSettleDate] = React.useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [settleNote, setSettleNote] = React.useState<string>("");
  const [settleBusy, setSettleBusy] = React.useState(false);
  const [settleMsg, setSettleMsg] = React.useState<string>("");

  // Filters
  const [searchValue, setSearchValue] = React.useState(initialFilters.search);
  const [clientFilter, setClientFilter] = React.useState(
    initialFilters.clientId
  );
  const [statusFilter, setStatusFilter] = React.useState(initialFilters.status);
  const [balanceFilter, setBalanceFilter] = React.useState(
    initialFilters.balance
  );
  const [typeFilter, setTypeFilter] = React.useState(initialFilters.type);
  const [fromFilter, setFromFilter] = React.useState(initialFilters.from);
  const [toFilter, setToFilter] = React.useState(initialFilters.to);

  // Dialogs
  const [formOpen, setFormOpen] = React.useState(false);
  const [defaultProjectId, setDefaultProjectId] = React.useState<
    string | undefined
  >(undefined);
  const [editingPayment, setEditingPayment] =
    React.useState<PaymentItemDTO | null>(null);
  const [deleteTarget, setDeleteTarget] =
    React.useState<PaymentItemDTO | null>(null);

  React.useEffect(() => {
    setSearchValue(initialFilters.search);
    setClientFilter(initialFilters.clientId);
    setStatusFilter(initialFilters.status);
    setBalanceFilter(initialFilters.balance);
    setTypeFilter(initialFilters.type);
    setFromFilter(initialFilters.from);
    setToFilter(initialFilters.to);
  }, [initialFilters]);

  React.useEffect(() => {
    if (
      projectEarnings.length > 0 &&
      !projectEarnings.some((p) => p.projectId === selectedProjectId)
    ) {
      setSelectedProjectId(projectEarnings[0].projectId);
    }
  }, [projectEarnings, selectedProjectId]);

  React.useEffect(() => {
    if (projects.length > 0 && !projects.some((p) => p.id === quickProjectId)) {
      setQuickProjectId(projects[0].id);
    }
  }, [projects, quickProjectId]);

  const pushFilters = React.useCallback(
    (next: PaymentsFilters) => {
      const params = new URLSearchParams(searchParams.toString());
      const entries: Array<[string, string, string]> = [
        ["search", next.search.trim(), ""],
        ["client", next.clientId, "all"],
        ["status", next.status, "all"],
        ["balance", next.balance, "all"],
        ["type", next.type, "all"],
        ["from", next.from.trim(), ""],
        ["to", next.to.trim(), ""],
      ];
      for (const [key, val, emptyVal] of entries) {
        if (!val || val === emptyVal) {
          params.delete(key);
        } else {
          params.set(key, val);
        }
      }
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  React.useEffect(() => {
    const trimmed = searchValue.trim();
    if (trimmed === initialFilters.search) return;
    const handle = window.setTimeout(() => {
      pushFilters({
        search: trimmed,
        clientId: clientFilter,
        status: statusFilter,
        balance: balanceFilter,
        type: typeFilter,
        from: fromFilter,
        to: toFilter,
      });
    }, 250);
    return () => window.clearTimeout(handle);
  }, [
    searchValue,
    initialFilters.search,
    clientFilter,
    statusFilter,
    balanceFilter,
    typeFilter,
    fromFilter,
    toFilter,
    pushFilters,
  ]);

  const hasActiveFilters = Boolean(
    searchValue.trim() ||
      clientFilter !== "all" ||
      statusFilter !== "all" ||
      balanceFilter !== "all" ||
      typeFilter !== "all" ||
      fromFilter.trim() ||
      toFilter.trim()
  );

  function resetFilters() {
    setSearchValue("");
    setClientFilter("all");
    setStatusFilter("all");
    setBalanceFilter("all");
    setTypeFilter("all");
    setFromFilter("");
    setToFilter("");
    router.replace(pathname, { scroll: false });
  }

  function applyFilterUpdate(partial: Partial<PaymentsFilters>) {
    const next: PaymentsFilters = {
      search: searchValue,
      clientId: clientFilter,
      status: statusFilter,
      balance: balanceFilter,
      type: typeFilter,
      from: fromFilter,
      to: toFilter,
      ...partial,
    };
    setClientFilter(next.clientId);
    setStatusFilter(next.status);
    setBalanceFilter(next.balance);
    setTypeFilter(next.type);
    setFromFilter(next.from);
    setToFilter(next.to);
    pushFilters(next);
  }

  function triggerVaultDepositFeedback() {
    setCoinDropCount((prev) => prev + 1);
    playVaultCoinChime();
  }

  function handleSelectVaultProject(projectId: string) {
    setSelectedProjectId(projectId);
    setQuickProjectId(projectId);
    setSettleAmount("");
    setSettleDiscount("");
    setSettleNote("");
    setSettleMsg("");
    setProjectDetailOpen(true);
  }

  async function handleQuickSave(e: React.FormEvent) {
    e.preventDefault();
    unlockVaultAudio();
    const numericAmount =
      quickAmount.trim() === "" ? 0 : Number(quickAmount);
    const numericDiscount =
      quickDiscount.trim() === "" ? 0 : Number(quickDiscount);
    if (!quickProjectId) {
      setQuickStatusMsg("Select a project first.");
      return;
    }
    if (
      !Number.isFinite(numericAmount) ||
      numericAmount < 0 ||
      !Number.isFinite(numericDiscount) ||
      numericDiscount < 0 ||
      (numericAmount <= 0 && numericDiscount <= 0)
    ) {
      setQuickStatusMsg("Enter a payment amount or discount greater than 0.");
      return;
    }

    setQuickBusy(true);
    setQuickStatusMsg("");
    try {
      const todayIso = new Date().toISOString().slice(0, 10);
      const res = await createPaymentAction({
        projectId: quickProjectId,
        amount: numericAmount,
        discountAmount: numericDiscount,
        type: quickType,
        date: todayIso,
        method: quickMethod.trim() || "Bank Transfer",
        note: "",
      });

      if (!res.success) {
        setQuickStatusMsg(res.error);
        toast.error(res.error);
        return;
      }

      triggerVaultDepositFeedback();
      setSelectedProjectId(quickProjectId);
      setQuickAmount("");
      setQuickDiscount("");

      const targetProj = projects.find((p) => p.id === quickProjectId);
      const nextSettled =
        (targetProj?.paidAmount ?? 0) +
        (targetProj?.discountAmount ?? 0) +
        numericAmount +
        numericDiscount;
      const doneNow =
        targetProj &&
        targetProj.agreedAmount > 0 &&
        nextSettled === targetProj.agreedAmount;

      if (res.data.overpaymentWarning) {
        setQuickStatusMsg(res.data.overpaymentWarning);
        toast.warning(res.data.overpaymentWarning, { duration: 6000 });
      } else {
        const savedLabel = doneNow
          ? `Payment Done! Settled ${res.data.payment.projectTitle} in full.`
          : `Saved ${formatCurrency(numericAmount)}${
              numericDiscount > 0
                ? ` + ${formatCurrency(numericDiscount)} discount`
                : ""
            } to ${res.data.payment.projectTitle}.`;
        setQuickStatusMsg(savedLabel);
        toast.success(
          doneNow ? "Payment Done — Project Settled" : "Coin deposited into Vault",
          { description: savedLabel }
        );
      }

      router.refresh();
    } finally {
      setQuickBusy(false);
    }
  }

  async function handleSettleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedProjectRow) return;
    unlockVaultAudio();

    const numericAmount =
      settleAmount.trim() === "" ? 0 : Number(settleAmount);
    const numericDiscount =
      settleDiscount.trim() === "" ? 0 : Number(settleDiscount);

    if (
      !Number.isFinite(numericAmount) ||
      numericAmount < 0 ||
      !Number.isFinite(numericDiscount) ||
      numericDiscount < 0 ||
      (numericAmount <= 0 && numericDiscount <= 0)
    ) {
      setSettleMsg("Enter an amount or discount greater than 0.");
      return;
    }

    setSettleBusy(true);
    setSettleMsg("");
    try {
      const res = await createPaymentAction({
        projectId: selectedProjectRow.projectId,
        amount: numericAmount,
        discountAmount: numericDiscount,
        type: settleType,
        date: settleDate || new Date().toISOString().slice(0, 10),
        method: settleMethod.trim() || "Bank Transfer",
        note: settleNote.trim(),
      });

      if (!res.success) {
        setSettleMsg(res.error);
        toast.error(res.error);
        return;
      }

      triggerVaultDepositFeedback();
      setSettleAmount("");
      setSettleDiscount("");
      setSettleNote("");

      const projectedAfter =
        selectedProjectRow.paidAmount +
        selectedProjectRow.discountAmount +
        numericAmount +
        numericDiscount;
      const doneNow =
        selectedProjectRow.agreedAmount > 0 &&
        projectedAfter === selectedProjectRow.agreedAmount;

      if (res.data.overpaymentWarning) {
        setSettleMsg(res.data.overpaymentWarning);
        toast.warning(res.data.overpaymentWarning, { duration: 6000 });
      } else {
        const msg = doneNow
          ? "Payment Done — Agreed balance is now ₹0."
          : `Settled ${formatCurrency(numericAmount + numericDiscount)} on ${selectedProjectRow.title}.`;
        setSettleMsg(msg);
        toast.success(doneNow ? "Payment Done" : "Settlement recorded", {
          description: msg,
        });
      }

      router.refresh();
    } finally {
      setSettleBusy(false);
    }
  }

  const projectTableTotals = React.useMemo(() => {
    return projectEarnings.reduce(
      (acc, row) => {
        if (row.status !== "Cancelled") {
          acc.agreed += row.agreedAmount;
        }
        acc.paid += row.paidAmount;
        acc.discount += row.discountAmount;
        acc.pending += row.outstandingAmount;
        return acc;
      },
      { agreed: 0, paid: 0, discount: 0, pending: 0 }
    );
  }, [projectEarnings]);

  const selectedProjectRow =
    projectEarnings.find((p) => p.projectId === selectedProjectId) ??
    projectEarnings[0] ??
    null;

  const selectedProjectPayments = React.useMemo(() => {
    if (!selectedProjectRow) return [];
    return payments.filter((p) => p.projectId === selectedProjectRow.projectId);
  }, [payments, selectedProjectRow]);

  const quickTargetOption = projects.find((p) => p.id === quickProjectId);
  const quickParsedAmount = quickAmount.trim() === "" ? 0 : Number(quickAmount);
  const quickParsedDiscount =
    quickDiscount.trim() === "" ? 0 : Number(quickDiscount);
  const quickProjectedTotal =
    (quickTargetOption?.paidAmount ?? 0) +
    (quickTargetOption?.discountAmount ?? 0) +
    (Number.isFinite(quickParsedAmount) && quickParsedAmount > 0
      ? quickParsedAmount
      : 0) +
    (Number.isFinite(quickParsedDiscount) && quickParsedDiscount > 0
      ? quickParsedDiscount
      : 0);
  const quickProjectedOver =
    quickTargetOption &&
    quickProjectedTotal > quickTargetOption.agreedAmount &&
    (quickParsedAmount > 0 || quickParsedDiscount > 0)
      ? quickProjectedTotal - quickTargetOption.agreedAmount
      : 0;
  const quickProjectedDone =
    quickTargetOption &&
    quickTargetOption.agreedAmount > 0 &&
    (quickParsedAmount > 0 || quickParsedDiscount > 0) &&
    quickProjectedTotal === quickTargetOption.agreedAmount;

  const settleNumericAmt = settleAmount.trim() === "" ? 0 : Number(settleAmount);
  const settleNumericDisc =
    settleDiscount.trim() === "" ? 0 : Number(settleDiscount);
  const settleDelta =
    (Number.isFinite(settleNumericAmt) && settleNumericAmt > 0
      ? settleNumericAmt
      : 0) +
    (Number.isFinite(settleNumericDisc) && settleNumericDisc > 0
      ? settleNumericDisc
      : 0);
  const settlePreviewRemaining = selectedProjectRow
    ? Math.max(0, selectedProjectRow.outstandingAmount - settleDelta)
    : 0;
  const settlePreviewOver =
    selectedProjectRow && settleDelta > selectedProjectRow.outstandingAmount
      ? settleDelta - selectedProjectRow.outstandingAmount
      : 0;
  const settlePreviewDone =
    selectedProjectRow &&
    selectedProjectRow.agreedAmount > 0 &&
    settleDelta > 0 &&
    settlePreviewRemaining === 0 &&
    settlePreviewOver === 0;

  return (
    <div className="relative space-y-7">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_820px_500px_at_85%_4%,rgba(37,99,235,0.08),transparent_70%)] dark:bg-[radial-gradient(ellipse_820px_500px_at_85%_4%,rgba(217,184,118,0.16),transparent_70%)]"
      />

      {/* Editorial Header + Vault Coin Drop Stage matching 04_Payments.html */}
      <header className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
        <div className="min-w-0 flex-1 space-y-5">
          <div>
            <p className="vault-eyebrow text-primary">
              Recorded by hand · No payment processing
            </p>
            <h1 className="mt-3 max-w-[660px] font-display text-[36px] font-light leading-[1.04] tracking-[-0.03em] text-foreground sm:text-[48px] xl:text-[54px]">
              Who has paid, and{" "}
              <em className="font-normal italic text-primary">
                who still owes.
              </em>
            </h1>
          </div>

          <div className="flex flex-wrap items-end gap-8 pt-1 sm:gap-11">
            <div>
              <p className="vault-eyebrow">Received</p>
              <OdometerNumber
                formatted={formatCurrency(summary.totalEarned)}
                className="mt-1.5 font-display text-[34px] font-light leading-none tracking-[-0.03em] text-primary sm:text-[42px]"
              />
              <p className="mt-1.5 text-xs text-muted-foreground">
                {summary.paymentCount} payment
                {summary.paymentCount === 1 ? "" : "s"}
                {summary.totalDiscount > 0
                  ? ` · ${formatCurrency(summary.totalDiscount)} disc.`
                  : ""}
              </p>
            </div>

            <div>
              <p className="vault-eyebrow">Outstanding</p>
              <OdometerNumber
                formatted={formatCurrency(summary.totalOutstanding)}
                className={cn(
                  "mt-1.5 font-display text-[34px] font-light leading-none tracking-[-0.03em] sm:text-[42px]",
                  summary.totalOutstanding > 0
                    ? "text-destructive"
                    : "text-[color:var(--positive)]"
                )}
              />
              <p className="mt-1.5 text-xs text-muted-foreground">
                {summary.pendingProjectsCount} open project
                {summary.pendingProjectsCount === 1 ? "" : "s"}
              </p>
            </div>

            <div>
              <p className="vault-eyebrow">Collection</p>
              <p className="mt-1.5 font-display text-[34px] font-light leading-none tracking-[-0.03em] tabular-nums text-foreground sm:text-[42px]">
                {summary.collectionRate}%
              </p>
              <p className="mt-1.5 text-xs text-muted-foreground">
                {summary.overpaidProjectsCount > 0 ? (
                  <span className="text-destructive">
                    {summary.overpaidProjectsCount} overpaid (+
                    {formatCurrency(summary.totalOverpaid)})
                  </span>
                ) : (
                  `of ${formatCurrency(summary.totalAgreed)} agreed`
                )}
              </p>
            </div>
          </div>
        </div>

        <VaultCoinStage
          dropCount={coinDropCount}
          className="mx-auto shrink-0 lg:mx-0"
        />
      </header>

      {/* Upper Workspace: Mode Toggle Bar + Equal-Height Filters & Quick Record Payment */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Payments layout view"
            className="inline-flex min-h-11 items-center gap-1 rounded-full border border-[color:var(--border-gold-soft)] bg-card/80 p-1"
          >
            <button
              type="button"
              onClick={() => setViewMode("vault")}
              aria-pressed={viewMode === "vault"}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors",
                viewMode === "vault"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Vault Ledger
            </button>
            <button
              type="button"
              onClick={() => setViewMode("tables")}
              aria-pressed={viewMode === "tables"}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors",
                viewMode === "tables"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Table2 className="h-3.5 w-3.5" />
              Full Tables
            </button>
          </div>

          <Button
            type="button"
            variant="outline"
            disabled={projects.length === 0}
            onClick={() => {
              setEditingPayment(null);
              setDefaultProjectId(
                selectedProjectRow?.projectId ?? projects[0]?.id
              );
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4 text-primary" />
            Detailed payment entry
          </Button>
        </div>

        <div className="grid items-stretch gap-4 lg:grid-cols-12">
          {/* Filters Toolbar */}
          <Card className="flex h-full flex-col justify-between space-y-3 p-4 sm:p-5 lg:col-span-7">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  placeholder="Search project, client, method, note..."
                  value={searchValue}
                  onChange={(e) => setSearchValue(e.target.value)}
                  className="rounded-full pl-11 pr-4"
                  aria-label="Search payments"
                />
              </div>

              <Select
                value={clientFilter}
                onValueChange={(val) => applyFilterUpdate({ clientId: val })}
              >
                <SelectTrigger aria-label="Filter by client">
                  <SelectValue placeholder="All clients" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All clients</SelectItem>
                  {clients.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.company ? `${c.name} (${c.company})` : c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <Select
                value={balanceFilter}
                onValueChange={(val) => applyFilterUpdate({ balance: val })}
              >
                <SelectTrigger aria-label="Filter by balance state">
                  <SelectValue placeholder="All balances" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All balances</SelectItem>
                  <SelectItem value="pending">Has pending balance</SelectItem>
                  <SelectItem value="settled">Payment done (settled)</SelectItem>
                  <SelectItem value="overpaid">Overpaid</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={statusFilter}
                onValueChange={(val) => applyFilterUpdate({ status: val })}
              >
                <SelectTrigger aria-label="Filter by project status">
                  <SelectValue placeholder="All project statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All project statuses</SelectItem>
                  {PROJECT_STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={typeFilter}
                onValueChange={(val) => applyFilterUpdate({ type: val })}
              >
                <SelectTrigger aria-label="Filter by payment type">
                  <SelectValue placeholder="All payment types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All payment types</SelectItem>
                  {PAYMENT_TYPES.map((t) => (
                    <SelectItem key={t} value={t} className="capitalize">
                      {t.charAt(0).toUpperCase() + t.slice(1)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
              <div className="space-y-1">
                <label htmlFor="payments-from" className="vault-eyebrow block">
                  From Date
                </label>
                <Input
                  id="payments-from"
                  type="date"
                  value={fromFilter}
                  onChange={(e) => applyFilterUpdate({ from: e.target.value })}
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="payments-to" className="vault-eyebrow block">
                  To Date
                </label>
                <Input
                  id="payments-to"
                  type="date"
                  value={toFilter}
                  onChange={(e) => applyFilterUpdate({ to: e.target.value })}
                />
              </div>

              {hasActiveFilters ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={resetFilters}
                  className="gap-1.5"
                >
                  <X className="h-4 w-4" />
                  Clear
                </Button>
              ) : null}
            </div>
          </Card>

          {/* Compact Accent Card Matching Filter Card Height: Quick Record a payment */}
          <Card
            variant="gold"
            className="flex h-full flex-col justify-between p-4 text-primary-foreground sm:p-5 lg:col-span-5"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-[22px] font-normal leading-tight tracking-[-0.015em] text-primary-foreground">
                  Record a <em className="italic">payment</em>
                </h2>
                <p className="text-[11.5px] font-medium text-primary-foreground/80">
                  Quick entry directly into your Vault ledger.
                </p>
              </div>
              {quickTargetOption && quickTargetOption.outstandingAmount > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setQuickAmount(String(quickTargetOption.outstandingAmount))
                  }
                  className="shrink-0 cursor-pointer rounded-full border border-white/40 bg-white/95 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#1E3A8A] transition-colors hover:bg-white dark:border-[#17140D]/30 dark:bg-[#FBF5E4]/85 dark:text-[#17140D] dark:hover:bg-[#FBF5E4]"
                >
                  Fill due ({formatCurrency(quickTargetOption.outstandingAmount)})
                </button>
              )}
            </div>

            {projects.length === 0 ? (
              <p className="mt-4 text-sm text-primary-foreground/85">
                Create a project first before logging payments.
              </p>
            ) : (
              <form
                onSubmit={handleQuickSave}
                className="mt-3 flex flex-1 flex-col justify-between gap-2.5"
              >
                <div className="space-y-2.5">
                  <div className="grid grid-cols-12 gap-2">
                    <div className="col-span-8 space-y-1">
                      <label
                        htmlFor="quick-pay-project"
                        className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-primary-foreground/85"
                      >
                        Project
                      </label>
                      <select
                        id="quick-pay-project"
                        value={quickProjectId}
                        onChange={(e) => setQuickProjectId(e.target.value)}
                        className="h-9 w-full rounded-[10px] border border-white/35 bg-white/95 px-2.5 text-[12.5px] font-medium text-[#0F172A] focus:border-white focus:outline-none dark:border-[#17140D]/30 dark:bg-[#FBF5E4] dark:text-[#17140D] dark:focus:border-[#17140D]"
                      >
                        {projects.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title} ({p.clientCompany || p.clientName}) —{" "}
                            {p.outstandingAmount > 0
                              ? `${formatCurrency(p.outstandingAmount)} due`
                              : "Done"}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-span-4 space-y-1">
                      <label
                        htmlFor="quick-pay-type"
                        className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-primary-foreground/85"
                      >
                        Type
                      </label>
                      <select
                        id="quick-pay-type"
                        value={quickType}
                        onChange={(e) =>
                          setQuickType(e.target.value as PaymentType)
                        }
                        className="h-9 w-full rounded-[10px] border border-white/35 bg-white/95 px-2 text-[12.5px] font-medium capitalize text-[#0F172A] focus:border-white focus:outline-none dark:border-[#17140D]/30 dark:bg-[#FBF5E4] dark:text-[#17140D] dark:focus:border-[#17140D]"
                      >
                        {PAYMENT_TYPES.map((t) => (
                          <option key={t} value={t} className="capitalize">
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-12 gap-2">
                    <div className="col-span-4 space-y-1">
                      <label
                        htmlFor="quick-pay-amount"
                        className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-primary-foreground/85"
                      >
                        Amount (₹)
                      </label>
                      <input
                        id="quick-pay-amount"
                        type="number"
                        min="0"
                        step="any"
                        placeholder="0"
                        value={quickAmount}
                        onChange={(e) => setQuickAmount(e.target.value)}
                        className="h-9 w-full rounded-[10px] border border-white/35 bg-white/95 px-2.5 font-mono text-[12.5px] font-medium tabular-nums text-[#0F172A] placeholder:text-[#475569] focus:border-white focus:outline-none dark:border-[#17140D]/30 dark:bg-[#FBF5E4] dark:text-[#17140D] dark:placeholder:text-[#17140D]/45 dark:focus:border-[#17140D]"
                      />
                    </div>

                    <div className="col-span-4 space-y-1">
                      <label
                        htmlFor="quick-pay-discount"
                        className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-primary-foreground/85"
                      >
                        Discount (₹)
                      </label>
                      <input
                        id="quick-pay-discount"
                        type="number"
                        min="0"
                        step="any"
                        placeholder="0"
                        value={quickDiscount}
                        onChange={(e) => setQuickDiscount(e.target.value)}
                        className="h-9 w-full rounded-[10px] border border-white/35 bg-white/95 px-2.5 font-mono text-[12.5px] font-medium tabular-nums text-[#0F172A] placeholder:text-[#475569] focus:border-white focus:outline-none dark:border-[#17140D]/30 dark:bg-[#FBF5E4] dark:text-[#17140D] dark:placeholder:text-[#17140D]/45 dark:focus:border-[#17140D]"
                      />
                    </div>

                    <div className="col-span-4 space-y-1">
                      <label
                        htmlFor="quick-pay-method"
                        className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-primary-foreground/85"
                      >
                        Method
                      </label>
                      <input
                        id="quick-pay-method"
                        type="text"
                        value={quickMethod}
                        onChange={(e) => setQuickMethod(e.target.value)}
                        placeholder="UPI, Bank..."
                        className="h-9 w-full rounded-[10px] border border-white/35 bg-white/95 px-2.5 text-[12.5px] font-medium text-[#0F172A] placeholder:text-[#475569] focus:border-white focus:outline-none dark:border-[#17140D]/30 dark:bg-[#FBF5E4] dark:text-[#17140D] dark:placeholder:text-[#17140D]/45 dark:focus:border-[#17140D]"
                      />
                    </div>
                  </div>
                </div>

                {quickProjectedOver > 0 ? (
                  <p className="flex items-center gap-1.5 text-[11px] font-medium text-primary-foreground">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    Exceeds agreed fee by {formatCurrency(quickProjectedOver)}.
                  </p>
                ) : quickProjectedDone ? (
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[#D1FAE5] dark:text-[#2D6A4F]">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    Total matches agreed fee — Payment Done!
                  </p>
                ) : quickStatusMsg ? (
                  <p role="status" className="text-[11px] font-semibold text-primary-foreground">
                    {quickStatusMsg}
                  </p>
                ) : null}

                <Button
                  type="submit"
                  variant="ink"
                  disabled={quickBusy}
                  className="h-10 w-full rounded-[10px] text-[13.5px]"
                >
                  {quickBusy ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Vaulting payment...
                    </>
                  ) : (
                    "Save payment"
                  )}
                </Button>
              </form>
            )}
          </Card>
        </div>
      </div>

      {viewMode === "vault" ? (
        <>
          {/* Clickable Project Balance Cards Grid matching 04_Payments.html */}
          <section aria-label="Project balances" className="space-y-3">
            <p className="text-[13.5px] text-muted-foreground">
              Click any project card below to inspect payment dates, add
              discounts, or settle remaining dues.
            </p>

            {projectEarnings.length === 0 ? (
              <Card className="border-dashed py-10">
                <CardHeader className="items-center text-center">
                  <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full border border-[color:var(--border-gold-soft)] bg-primary/10 text-primary">
                    <ReceiptIndianRupee className="h-5 w-5" />
                  </div>
                  <CardTitle>No matching projects found</CardTitle>
                  <CardDescription className="max-w-md">
                    {hasActiveFilters
                      ? "No projects or payments matched the current filters."
                      : "Create a project to begin tracking agreed amounts and recorded payments."}
                  </CardDescription>
                  {hasActiveFilters ? (
                    <div className="pt-2">
                      <Button variant="outline" size="sm" onClick={resetFilters}>
                        Clear filters
                      </Button>
                    </div>
                  ) : null}
                </CardHeader>
              </Card>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {projectEarnings.map((row) => {
                  const selected =
                    projectDetailOpen &&
                    row.projectId === selectedProjectRow?.projectId;
                  const isOverpaid = row.overpaidAmount > 0;
                  const isSettled =
                    row.outstandingAmount === 0 &&
                    !isOverpaid &&
                    row.agreedAmount > 0;

                  const pillLabel = isOverpaid
                    ? `+${formatCurrency(row.overpaidAmount)} over`
                    : row.status === "Cancelled"
                      ? "Cancelled"
                      : isSettled
                        ? "Payment Done"
                        : "Balance due";

                  return (
                    <button
                      key={row.projectId}
                      type="button"
                      onClick={() => handleSelectVaultProject(row.projectId)}
                      aria-pressed={selected}
                      aria-label={`${row.title}, ${formatCurrency(row.paidAmount)} paid of ${formatCurrency(row.agreedAmount)}`}
                      className={cn(
                        "flex min-h-[192px] cursor-pointer flex-col justify-between rounded-[20px] border p-6 text-left transition-all duration-200 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        selected
                          ? "vault-hero-surface border-primary shadow-[0_22px_32px_-22px_var(--accent-shadow)]"
                          : "vault-surface border-border hover:border-[color:var(--border-gold)]"
                      )}
                    >
                      <div className="flex w-full items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="vault-eyebrow truncate">
                            {row.clientCompany || row.clientName}
                          </p>
                          <h2 className="mt-2 font-display text-[21px] font-normal leading-snug text-foreground">
                            {row.title}
                          </h2>
                        </div>
                        <span
                          className={cn(
                            "shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                            isOverpaid || (!isSettled && row.status !== "Cancelled")
                              ? "border-destructive/45 text-destructive"
                              : isSettled
                                ? "border-[color:var(--positive)]/45 bg-[color:var(--positive)]/10 text-[color:var(--positive)]"
                                : "border-border text-muted-foreground"
                          )}
                        >
                          {pillLabel}
                        </span>
                      </div>

                      <div className="w-full pt-4">
                        <div className="flex justify-between font-mono text-[12px] tabular-nums text-muted-foreground">
                          <span className="text-foreground">
                            Paid {formatCurrency(row.paidAmount)}
                            {row.discountAmount > 0 && (
                              <span className="block text-[10px] text-primary">
                                +{formatCurrency(row.discountAmount)} disc.
                              </span>
                            )}
                          </span>
                          <span>of {formatCurrency(row.agreedAmount)}</span>
                        </div>
                        <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-border">
                          <div
                            className={cn(
                              "h-full rounded-full transition-[width] duration-500",
                              isOverpaid
                                ? "bg-destructive"
                                : isSettled
                                  ? "bg-[color:var(--positive)]"
                                  : "bg-primary"
                            )}
                            style={{ width: `${row.progressPercent}%` }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Latest Payments Log */}
          <Card className="p-6 sm:p-7">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-[26px] font-normal tracking-[-0.015em]">
                Latest <em className="italic text-primary">payments</em>
              </h2>
              {payments.length > 0 && (
                <button
                  type="button"
                  onClick={() => setViewMode("tables")}
                  className="cursor-pointer font-mono text-[11px] uppercase tracking-[0.12em] text-primary underline underline-offset-4 hover:text-primary/80"
                >
                  Full ledger ({payments.length})
                </button>
              )}
            </div>

            {payments.length === 0 ? (
              <div className="rounded-[16px] border border-dashed border-border py-10 text-center text-sm text-muted-foreground">
                No payment records match the active filters.
              </div>
            ) : (
              <ul className="divide-y divide-border/80">
                {payments.slice(0, 8).map((item) => (
                  <li
                    key={item.id}
                    className="group flex flex-wrap items-center gap-4 rounded-[14px] px-2 py-3.5 transition-colors hover:bg-primary/[0.06]"
                  >
                    <span
                      aria-hidden="true"
                      className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full border border-[color:var(--border-gold)] font-display text-[17px] text-primary"
                    >
                      ₹
                    </span>
                    <div className="min-w-[180px] flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/projects/${item.projectId}?tab=payments`}
                          className="font-semibold text-foreground hover:text-primary"
                        >
                          {item.projectTitle}:{" "}
                          <span className="capitalize">{item.type}</span>
                        </Link>
                        {item.discountAmount > 0 && (
                          <Badge variant="outline" className="text-[10px]">
                            +{formatCurrency(item.discountAmount)} disc.
                          </Badge>
                        )}
                      </div>
                      <p className="text-[13px] text-muted-foreground">
                        {item.clientCompany || item.clientName} · {item.method}{" "}
                        · {formatDate(item.date)}
                      </p>
                    </div>
                    <span className="font-display text-[24px] font-light tabular-nums text-foreground">
                      {formatCurrency(item.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      ) : (
        /* Detailed Accounting Tables Mode */
        <div className="space-y-7">
          <section className="space-y-3">
            <div>
              <h2 className="font-display text-2xl font-normal tracking-[-0.015em]">
                Project-Wise Earnings &amp; Pending Amounts
              </h2>
              <p className="text-sm text-muted-foreground">
                Agreed fee, collected earnings, pending balance, and collection
                progress per project.
              </p>
            </div>

            {projectEarnings.length === 0 ? (
              <Card className="border-dashed py-10 text-center">
                <CardHeader className="items-center">
                  <CardTitle>No matching projects found</CardTitle>
                  <CardDescription>
                    Adjust filters to inspect project earnings.
                  </CardDescription>
                </CardHeader>
              </Card>
            ) : (
              <Card className="overflow-hidden">
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="min-w-[220px]">
                            Project &amp; Client
                          </TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="text-right">Agreed</TableHead>
                          <TableHead className="text-right">Earned</TableHead>
                          <TableHead className="text-right">Discount</TableHead>
                          <TableHead className="text-right">
                            Pending / Balance
                          </TableHead>
                          <TableHead className="min-w-[150px]">
                            Progress
                          </TableHead>
                          <TableHead>Last Payment</TableHead>
                          <TableHead className="w-[100px] text-right">
                            Action
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {projectEarnings.map((row) => {
                          const isOverpaid = row.overpaidAmount > 0;
                          const isSettled =
                            row.outstandingAmount === 0 &&
                            !isOverpaid &&
                            row.agreedAmount > 0;

                          return (
                            <TableRow key={row.projectId}>
                              <TableCell>
                                <div className="space-y-0.5">
                                  <Link
                                    href={`/projects/${row.projectId}?tab=payments`}
                                    className="inline-flex items-center gap-1 font-semibold text-foreground hover:text-primary hover:underline"
                                  >
                                    <span>{row.title}</span>
                                    <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
                                  </Link>
                                  <div className="text-xs text-muted-foreground">
                                    <Link
                                      href={`/clients/${row.clientId}`}
                                      className="hover:underline"
                                    >
                                      {row.clientCompany || row.clientName}
                                    </Link>
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell>
                                <ProjectStatusBadge status={row.status} />
                              </TableCell>
                              <TableCell className="whitespace-nowrap text-right font-mono text-sm tabular-nums text-foreground">
                                {formatCurrency(row.agreedAmount)}
                              </TableCell>
                              <TableCell className="whitespace-nowrap text-right font-mono text-sm font-semibold tabular-nums text-[color:var(--positive)]">
                                {formatCurrency(row.paidAmount)}
                              </TableCell>
                              <TableCell className="whitespace-nowrap text-right font-mono text-xs tabular-nums text-muted-foreground">
                                {row.discountAmount > 0
                                  ? formatCurrency(row.discountAmount)
                                  : "—"}
                              </TableCell>
                              <TableCell className="whitespace-nowrap text-right">
                                {isOverpaid ? (
                                  <div className="inline-flex items-center gap-1 font-mono text-xs font-semibold tabular-nums text-destructive">
                                    <AlertTriangle className="h-3.5 w-3.5" />+
                                    {formatCurrency(row.overpaidAmount)} over
                                  </div>
                                ) : isSettled ? (
                                  <Badge variant="success">Payment Done</Badge>
                                ) : row.status === "Cancelled" ? (
                                  <span className="font-mono text-xs text-muted-foreground">
                                    Cancelled
                                  </span>
                                ) : (
                                  <span className="font-mono text-sm font-semibold tabular-nums text-destructive">
                                    {formatCurrency(row.outstandingAmount)}
                                  </span>
                                )}
                              </TableCell>
                              <TableCell>
                                <div className="space-y-1">
                                  <div className="flex items-center justify-between gap-2 text-[11px]">
                                    <span className="tabular-nums font-mono text-muted-foreground">
                                      {row.progressPercent}%
                                    </span>
                                    <span className="text-muted-foreground">
                                      {row.paymentCount} txn
                                      {row.paymentCount === 1 ? "" : "s"}
                                    </span>
                                  </div>
                                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-border">
                                    <div
                                      className={cn(
                                        "h-full rounded-full",
                                        isOverpaid
                                          ? "bg-destructive"
                                          : isSettled
                                            ? "bg-[color:var(--positive)]"
                                            : "bg-primary"
                                      )}
                                      style={{ width: `${row.progressPercent}%` }}
                                    />
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell className="whitespace-nowrap font-mono text-xs text-muted-foreground">
                                {formatDate(row.lastPaymentDate)}
                              </TableCell>
                              <TableCell className="text-right">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="h-8 gap-1 px-2.5 text-xs"
                                  onClick={() => {
                                    setEditingPayment(null);
                                    setDefaultProjectId(row.projectId);
                                    setFormOpen(true);
                                  }}
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                  Pay
                                </Button>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                      <TableFooter>
                        <TableRow>
                          <TableCell colSpan={2} className="font-semibold">
                            Filtered Totals ({projectEarnings.length} projects)
                          </TableCell>
                          <TableCell className="text-right font-mono font-semibold tabular-nums">
                            {formatCurrency(projectTableTotals.agreed)}
                          </TableCell>
                          <TableCell className="text-right font-mono font-semibold tabular-nums text-[color:var(--positive)]">
                            {formatCurrency(projectTableTotals.paid)}
                          </TableCell>
                          <TableCell className="text-right font-mono font-semibold tabular-nums text-primary">
                            {formatCurrency(projectTableTotals.discount)}
                          </TableCell>
                          <TableCell className="text-right font-mono font-semibold tabular-nums text-destructive">
                            {formatCurrency(projectTableTotals.pending)}
                          </TableCell>
                          <TableCell colSpan={3} />
                        </TableRow>
                      </TableFooter>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            )}
          </section>

          <section className="space-y-3">
            <div>
              <h2 className="font-display text-2xl font-normal tracking-[-0.015em]">
                Recorded Payment History ({payments.length})
              </h2>
              <p className="text-sm text-muted-foreground">
                Chronological log of all manual payment records matching active
                filters.
              </p>
            </div>

            {payments.length === 0 ? (
              <Card className="border-dashed py-10 text-center">
                <CardHeader className="items-center">
                  <CardTitle className="text-base">
                    No payment records match
                  </CardTitle>
                  <CardDescription>
                    Adjust or clear filters to inspect payment history.
                  </CardDescription>
                </CardHeader>
              </Card>
            ) : (
              <Card className="overflow-hidden">
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead className="min-w-[200px]">
                            Project / Client
                          </TableHead>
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
                              <div className="space-y-0.5">
                                <Link
                                  href={`/projects/${item.projectId}?tab=payments`}
                                  className="font-medium text-foreground hover:text-primary hover:underline"
                                >
                                  {item.projectTitle}
                                </Link>
                                <div className="text-xs text-muted-foreground">
                                  {item.clientCompany || item.clientName}
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <PaymentTypeBadge type={item.type} />
                            </TableCell>
                            <TableCell className="whitespace-nowrap text-sm text-foreground">
                              {item.method}
                            </TableCell>
                            <TableCell className="max-w-[280px] text-sm text-muted-foreground">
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
          </section>
        </div>
      )}

      {/* Separate Project Payment Detail & Settlement Screen (opened on card click) */}
      <Dialog
        open={projectDetailOpen && Boolean(selectedProjectRow)}
        onOpenChange={setProjectDetailOpen}
      >
        <DialogContent className="max-h-[92vh] w-[min(1040px,95vw)] max-w-[1040px] overflow-y-auto p-5 sm:p-7">
          {selectedProjectRow ? (
            <div className="space-y-6">
              <DialogHeader className="pr-8">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <p className="vault-eyebrow text-primary">
                        Payment Detail &amp; Settlement
                      </p>
                      {selectedProjectRow.outstandingAmount === 0 &&
                      selectedProjectRow.overpaidAmount === 0 &&
                      selectedProjectRow.agreedAmount > 0 &&
                      selectedProjectRow.status !== "Cancelled" ? (
                        <Badge variant="success">Payment Done</Badge>
                      ) : selectedProjectRow.overpaidAmount > 0 ? (
                        <Badge variant="destructive">Overpaid</Badge>
                      ) : (
                        <Badge variant="outline">Balance Due</Badge>
                      )}
                    </div>
                    <DialogTitle className="mt-2 font-display text-[26px] font-light leading-tight tracking-[-0.02em] text-foreground sm:text-[32px]">
                      {selectedProjectRow.title},{" "}
                      <span className="text-muted-foreground">
                        {selectedProjectRow.clientCompany ||
                          selectedProjectRow.clientName}
                      </span>
                    </DialogTitle>
                    <DialogDescription
                      className={cn(
                        "mt-1 font-mono text-[13px] tabular-nums",
                        selectedProjectRow.overpaidAmount > 0 ||
                          selectedProjectRow.outstandingAmount > 0
                          ? "text-destructive"
                          : "text-[color:var(--positive)]"
                      )}
                    >
                      {selectedProjectRow.overpaidAmount > 0
                        ? `+${formatCurrency(selectedProjectRow.overpaidAmount)} over agreed fee`
                        : selectedProjectRow.outstandingAmount > 0
                          ? `${formatCurrency(selectedProjectRow.outstandingAmount)} still pending to settle`
                          : "Payment Done — Agreed balance is ₹0"}
                    </DialogDescription>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <InvoiceShareControl
                      projectId={selectedProjectRow.projectId}
                      projectTitle={selectedProjectRow.title}
                      clientName={selectedProjectRow.clientName}
                      clientCompany={selectedProjectRow.clientCompany}
                      agreedAmount={selectedProjectRow.agreedAmount}
                      paidAmount={selectedProjectRow.paidAmount}
                      discountAmount={selectedProjectRow.discountAmount}
                      outstandingAmount={selectedProjectRow.outstandingAmount}
                      overpaidAmount={selectedProjectRow.overpaidAmount}
                      buttonLabel="Generate Invoice"
                    />
                    <Button asChild variant="outline" size="sm">
                      <MorphLink
                        href={`/projects/${selectedProjectRow.projectId}?tab=payments`}
                      >
                        Project ledger
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </MorphLink>
                    </Button>
                  </div>
                </div>
              </DialogHeader>

              {/* Summary Strip: Agreed / Cash Paid / Discount / Remaining */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-[14px] border border-border/80 bg-background/50 p-3.5">
                  <p className="vault-eyebrow">Agreed</p>
                  <p className="mt-1 font-display text-[22px] font-light tabular-nums text-foreground">
                    {formatCurrency(selectedProjectRow.agreedAmount)}
                  </p>
                </div>
                <div className="rounded-[14px] border border-border/80 bg-background/50 p-3.5">
                  <p className="vault-eyebrow">Cash Paid</p>
                  <p className="mt-1 font-display text-[22px] font-light tabular-nums text-[color:var(--positive)]">
                    {formatCurrency(selectedProjectRow.paidAmount)}
                  </p>
                </div>
                <div className="rounded-[14px] border border-border/80 bg-background/50 p-3.5">
                  <p className="vault-eyebrow">Discounts</p>
                  <p className="mt-1 font-display text-[22px] font-light tabular-nums text-primary">
                    {formatCurrency(selectedProjectRow.discountAmount)}
                  </p>
                </div>
                <div className="rounded-[14px] border border-border/80 bg-background/50 p-3.5">
                  <p className="vault-eyebrow">Remaining Due</p>
                  <p
                    className={cn(
                      "mt-1 font-display text-[22px] font-light tabular-nums",
                      selectedProjectRow.outstandingAmount > 0
                        ? "text-destructive"
                        : "text-[color:var(--positive)]"
                    )}
                  >
                    {formatCurrency(selectedProjectRow.outstandingAmount)}
                  </p>
                </div>
              </div>

              {/* Split: Chronological History vs Settle & Discount */}
              <div className="grid items-start gap-6 lg:grid-cols-12">
                <div className="space-y-3 lg:col-span-7">
                  <h3 className="vault-eyebrow text-foreground">
                    Payment Breakdown ({selectedProjectPayments.length})
                  </h3>

                  {selectedProjectPayments.length === 0 ? (
                    <p className="rounded-[14px] border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
                      No recorded payments for {selectedProjectRow.title} yet.
                      Use the settle form beside to log the first entry.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[color:var(--border-gold-soft)]/70 rounded-[16px] border border-border/80 bg-background/40 px-4">
                      {selectedProjectPayments.map((p) => (
                        <li
                          key={p.id}
                          className="flex flex-wrap items-center gap-3 py-3.5"
                        >
                          <span
                            aria-hidden="true"
                            className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-full border border-primary font-display text-[16px] text-primary"
                          >
                            ₹
                          </span>
                          <div className="min-w-[150px] flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold capitalize text-foreground">
                                {p.type} payment
                              </span>
                              <span className="text-xs text-muted-foreground">
                                · {p.method}
                              </span>
                              {p.discountAmount > 0 && (
                                <Badge variant="outline" className="text-[10px]">
                                  +{formatCurrency(p.discountAmount)} disc.
                                </Badge>
                              )}
                            </div>
                            <p className="text-[12.5px] text-muted-foreground">
                              {formatDate(p.date)}
                              {p.note ? ` · ${p.note}` : ""}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="font-display text-[22px] font-light tabular-nums text-foreground">
                              {formatCurrency(p.amount)}
                            </span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              aria-label="Edit payment"
                              onClick={() => {
                                setEditingPayment(p);
                                setFormOpen(true);
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-destructive"
                              aria-label="Delete payment"
                              onClick={() => setDeleteTarget(p)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Settle / Discount Form inside Modal */}
                <div className="rounded-[18px] border border-[color:var(--border-gold-soft)] bg-background/60 p-5 lg:col-span-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-xl font-normal text-foreground">
                        Settle Balance
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        Add cash amount and any discount / waiver.
                      </p>
                    </div>
                    {selectedProjectRow.outstandingAmount > 0 && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 px-2.5 text-[11px]"
                        onClick={() => {
                          setSettleAmount(
                            String(selectedProjectRow.outstandingAmount)
                          );
                          setSettleDiscount("0");
                          setSettleType("final");
                        }}
                      >
                        Fill due (
                        {formatCurrency(selectedProjectRow.outstandingAmount)})
                      </Button>
                    )}
                  </div>

                  <form
                    onSubmit={handleSettleSave}
                    className="mt-4 space-y-3"
                  >
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label
                          htmlFor="settle-amount"
                          className="vault-eyebrow block"
                        >
                          Amount (₹)
                        </label>
                        <Input
                          id="settle-amount"
                          type="number"
                          min="0"
                          step="any"
                          placeholder="0"
                          className="tabular-nums"
                          value={settleAmount}
                          onChange={(e) => setSettleAmount(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <label
                          htmlFor="settle-discount"
                          className="vault-eyebrow block"
                        >
                          Discount (₹)
                        </label>
                        <Input
                          id="settle-discount"
                          type="number"
                          min="0"
                          step="any"
                          placeholder="0"
                          className="tabular-nums"
                          value={settleDiscount}
                          onChange={(e) => setSettleDiscount(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label
                          htmlFor="settle-type"
                          className="vault-eyebrow block"
                        >
                          Type
                        </label>
                        <select
                          id="settle-type"
                          value={settleType}
                          onChange={(e) =>
                            setSettleType(e.target.value as PaymentType)
                          }
                          className="min-h-10 w-full rounded-[12px] border border-input bg-card px-3 text-sm text-foreground focus:border-ring focus:outline-none"
                        >
                          {PAYMENT_TYPES.map((t) => (
                            <option key={t} value={t} className="capitalize">
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label
                          htmlFor="settle-date"
                          className="vault-eyebrow block"
                        >
                          Date
                        </label>
                        <Input
                          id="settle-date"
                          type="date"
                          value={settleDate}
                          onChange={(e) => setSettleDate(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="settle-method"
                        className="vault-eyebrow block"
                      >
                        Method
                      </label>
                      <Input
                        id="settle-method"
                        type="text"
                        value={settleMethod}
                        onChange={(e) => setSettleMethod(e.target.value)}
                        placeholder="UPI, Bank Transfer, Cash..."
                      />
                      <div className="flex flex-wrap gap-1 pt-1">
                        {PAYMENT_METHOD_SUGGESTIONS.slice(0, 4).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setSettleMethod(m)}
                            className="cursor-pointer rounded-full border border-border px-2.5 py-0.5 text-[10px] text-muted-foreground hover:border-primary hover:text-primary"
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="settle-note"
                        className="vault-eyebrow block"
                      >
                        Note (Optional)
                      </label>
                      <Input
                        id="settle-note"
                        type="text"
                        value={settleNote}
                        onChange={(e) => setSettleNote(e.target.value)}
                        placeholder="e.g. Final settlement discount agreed"
                      />
                    </div>

                    {settleDelta > 0 && (
                      <div
                        className={cn(
                          "rounded-[12px] border px-3 py-2 text-xs",
                          settlePreviewDone
                            ? "border-[color:var(--positive)]/40 bg-[color:var(--positive)]/10 text-[color:var(--positive)]"
                            : settlePreviewOver > 0
                              ? "border-destructive/40 bg-destructive/10 text-destructive"
                              : "border-border bg-card text-muted-foreground"
                        )}
                      >
                        {settlePreviewDone ? (
                          <span className="flex items-center gap-1.5 font-semibold">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Remaining becomes ₹0 — Payment Done!
                          </span>
                        ) : settlePreviewOver > 0 ? (
                          <span>
                            Exceeds due by{" "}
                            {formatCurrency(settlePreviewOver)} (allowed).
                          </span>
                        ) : (
                          <span>
                            After settling:{" "}
                            <strong className="text-foreground">
                              {formatCurrency(settlePreviewRemaining)}
                            </strong>{" "}
                            remaining.
                          </span>
                        )}
                      </div>
                    )}

                    <Button
                      type="submit"
                      disabled={settleBusy}
                      className="w-full"
                    >
                      {settleBusy ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Settling...
                        </>
                      ) : settlePreviewDone ? (
                        "Confirm & Mark Payment Done"
                      ) : (
                        "Settle / Record Payment"
                      )}
                    </Button>

                    {settleMsg ? (
                      <p
                        role="status"
                        className="text-xs font-medium text-foreground"
                      >
                        {settleMsg}
                      </p>
                    ) : null}
                  </form>
                </div>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Dialogs */}
      <PaymentFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditingPayment(null);
        }}
        projects={projects}
        defaultProjectId={defaultProjectId}
        payment={editingPayment}
        onSaved={(saved, meta) => {
          setSelectedProjectId(saved.projectId);
          if (meta?.isNew) {
            setCoinDropCount((prev) => prev + 1);
          }
        }}
      />

      <DeletePaymentDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        payment={deleteTarget}
      />
    </div>
  );
}
