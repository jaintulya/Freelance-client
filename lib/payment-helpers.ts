import { formatCurrency } from "@/lib/utils";
import type {
  PaymentItemDTO,
  PaymentType,
  ProjectStatus,
} from "@/types";

export interface PaymentBalanceMetrics {
  agreedAmount: number;
  paidAmount: number;
  discountAmount: number;
  settledAmount: number;
  outstandingAmount: number;
  overpaidAmount: number;
  isOverpaid: boolean;
  isSettled: boolean;
  progressPercent: number;
}

/** Calculate agreed vs paid vs discount vs outstanding vs overpayment metrics uniformly. */
export function computePaymentSummary(
  agreedAmount: number,
  paidAmount: number,
  projectStatus?: ProjectStatus,
  discountAmount: number = 0
): PaymentBalanceMetrics {
  const safeAgreed = Math.max(0, Number.isFinite(agreedAmount) ? agreedAmount : 0);
  const safePaid = Math.max(0, Number.isFinite(paidAmount) ? paidAmount : 0);
  const safeDiscount = Math.max(
    0,
    Number.isFinite(discountAmount) ? discountAmount : 0
  );
  const settledAmount = safePaid + safeDiscount;

  const isOverpaid = settledAmount > safeAgreed;
  const overpaidAmount = isOverpaid ? settledAmount - safeAgreed : 0;
  const outstandingAmount =
    projectStatus === "Cancelled" ? 0 : Math.max(0, safeAgreed - settledAmount);
  const isSettled =
    projectStatus !== "Cancelled" &&
    safeAgreed > 0 &&
    outstandingAmount === 0 &&
    !isOverpaid;

  const progressPercent =
    safeAgreed <= 0
      ? settledAmount > 0
        ? 100
        : 0
      : Math.min(100, Math.round((settledAmount / safeAgreed) * 100));

  return {
    agreedAmount: safeAgreed,
    paidAmount: safePaid,
    discountAmount: safeDiscount,
    settledAmount,
    outstandingAmount,
    overpaidAmount,
    isOverpaid,
    isSettled,
    progressPercent,
  };
}

/** Build a human-readable overpayment warning string when paid + discount exceeds agreed amount. */
export function buildOverpaymentWarning(
  agreedAmount: number,
  totalPaid: number,
  totalDiscount: number = 0
): string | null {
  const settled = totalPaid + totalDiscount;
  if (settled <= agreedAmount) return null;
  const excess = settled - agreedAmount;
  return `Overpayment warning: recorded settlements (${formatCurrency(
    settled
  )}) exceed the agreed amount (${formatCurrency(agreedAmount)}) by ${formatCurrency(
    excess
  )}.`;
}

export interface RawPaymentDoc {
  _id: { toString(): string };
  projectId: { toString(): string } | { _id: { toString(): string }; title?: string };
  clientId:
    | { toString(): string }
    | { _id: { toString(): string }; name?: string; company?: string };
  amount: number;
  discountAmount?: number;
  type: PaymentType;
  date: Date;
  method: string;
  note?: string;
  createdAt: Date;
  updatedAt: Date;
}

export function serializePayment(
  doc: RawPaymentDoc,
  fallbackProjectTitle: string = "Project",
  fallbackClient?: { name: string; company: string }
): PaymentItemDTO {
  const projObj =
    typeof doc.projectId === "object" &&
    doc.projectId !== null &&
    "_id" in doc.projectId
      ? doc.projectId
      : null;
  const clientObj =
    typeof doc.clientId === "object" &&
    doc.clientId !== null &&
    "_id" in doc.clientId
      ? doc.clientId
      : null;

  return {
    id: doc._id.toString(),
    projectId: projObj ? projObj._id.toString() : doc.projectId.toString(),
    projectTitle: projObj?.title ?? fallbackProjectTitle,
    clientId: clientObj ? clientObj._id.toString() : doc.clientId.toString(),
    clientName: clientObj?.name ?? fallbackClient?.name ?? "Client",
    clientCompany: clientObj?.company ?? fallbackClient?.company ?? "",
    amount: doc.amount ?? 0,
    discountAmount: doc.discountAmount ?? 0,
    type: doc.type,
    date: doc.date.toISOString(),
    method: doc.method,
    note: doc.note ?? "",
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}
