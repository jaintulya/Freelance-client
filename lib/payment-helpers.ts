import { formatCurrency } from "@/lib/utils";
import type {
  PaymentItemDTO,
  PaymentType,
  ProjectStatus,
} from "@/types";

export interface PaymentBalanceMetrics {
  agreedAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  overpaidAmount: number;
  isOverpaid: boolean;
  isSettled: boolean;
  progressPercent: number;
}

/** Calculate agreed vs paid vs outstanding vs overpayment metrics uniformly. */
export function computePaymentSummary(
  agreedAmount: number,
  paidAmount: number,
  projectStatus?: ProjectStatus
): PaymentBalanceMetrics {
  const safeAgreed = Math.max(0, Number.isFinite(agreedAmount) ? agreedAmount : 0);
  const safePaid = Math.max(0, Number.isFinite(paidAmount) ? paidAmount : 0);
  const isOverpaid = safePaid > safeAgreed;
  const overpaidAmount = isOverpaid ? safePaid - safeAgreed : 0;
  const outstandingAmount =
    projectStatus === "Cancelled" ? 0 : Math.max(0, safeAgreed - safePaid);
  const isSettled = safeAgreed > 0 && safePaid === safeAgreed;

  const progressPercent =
    safeAgreed <= 0
      ? safePaid > 0
        ? 100
        : 0
      : Math.min(100, Math.round((safePaid / safeAgreed) * 100));

  return {
    agreedAmount: safeAgreed,
    paidAmount: safePaid,
    outstandingAmount,
    overpaidAmount,
    isOverpaid,
    isSettled,
    progressPercent,
  };
}

/** Build a human-readable overpayment warning string when paid exceeds agreed amount. */
export function buildOverpaymentWarning(
  agreedAmount: number,
  totalPaid: number
): string | null {
  if (totalPaid <= agreedAmount) return null;
  const excess = totalPaid - agreedAmount;
  return `Overpayment warning: total recorded payments (${formatCurrency(
    totalPaid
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
    amount: doc.amount,
    type: doc.type,
    date: doc.date.toISOString(),
    method: doc.method,
    note: doc.note ?? "",
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}
