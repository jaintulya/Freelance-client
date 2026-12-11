import type {
  InvoiceBankDetails,
  InvoicePartyFrom,
  InvoicePartyTo,
  InvoicePaymentMethodMode,
  InvoiceUpiDetails,
} from "@/lib/invoice-templates";
import { formatDate } from "@/lib/utils";
import type { PaymentItemDTO, ProjectStatus } from "@/types";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatInrPlain(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: safe % 1 === 0 ? 0 : 2,
  }).format(safe);
  return `INR ${formatted}`;
}

export interface InvoiceRenderContext {
  invoiceNumber: string;
  issuedDate: string;
  dueDate: string;
  from: InvoicePartyFrom;
  to: InvoicePartyTo;
  projectTitle: string;
  projectDescription: string;
  projectStatus: ProjectStatus;
  projectStartDate: string;
  projectDeadline: string;
  agreedAmount: number;
  totals: {
    paidAmount: number;
    discountAmount: number;
    outstandingAmount: number;
    overpaidAmount: number;
  };
  payments: PaymentItemDTO[];
  showPaymentTable: boolean;
  paymentMethodMode: InvoicePaymentMethodMode;
  upi: InvoiceUpiDetails;
  bank: InvoiceBankDetails;
  termsNote: string;
}

export function buildInvoiceTokenMap(
  ctx: InvoiceRenderContext
): Record<string, string> {
  const isSettled =
    ctx.totals.outstandingAmount === 0 &&
    ctx.totals.overpaidAmount === 0 &&
    ctx.agreedAmount > 0 &&
    ctx.projectStatus !== "Cancelled";

  const statusLabel = isSettled
    ? "PAYMENT DONE"
    : ctx.totals.overpaidAmount > 0
      ? `OVERPAID (+${formatInrPlain(ctx.totals.overpaidAmount)})`
      : ctx.projectStatus === "Cancelled"
        ? "CANCELLED"
        : "BALANCE DUE";

  const outstandingText = isSettled
    ? "PAYMENT DONE"
    : ctx.totals.overpaidAmount > 0
      ? `+${formatInrPlain(ctx.totals.overpaidAmount)}`
      : formatInrPlain(ctx.totals.outstandingAmount);

  const bankContactLines = [
    ctx.bank.accountHolder ? `A/C Name: ${ctx.bank.accountHolder}` : "",
    ctx.bank.bankName ? `Bank: ${ctx.bank.bankName}` : "",
    ctx.bank.accountNumber ? `A/C #: ${ctx.bank.accountNumber}` : "",
    ctx.bank.ifscCode ? `IFSC: ${ctx.bank.ifscCode}` : "",
    ctx.bank.branch ? `Branch: ${ctx.bank.branch}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const bankLines = bankContactLines.replace(/\n/g, " | ");

  const fromContactLines = [
    ctx.from.email,
    ctx.from.phone,
    ctx.from.address,
    ctx.from.taxId ? `Tax / GSTIN: ${ctx.from.taxId}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const toContactLines = [
    ctx.to.company,
    ctx.to.email,
    ctx.to.phone,
    ctx.to.address,
    ctx.to.taxId ? `Tax / GSTIN: ${ctx.to.taxId}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const upiContactLines = [
    ctx.upi.upiId ? `UPI ID: ${ctx.upi.upiId}` : "",
    ctx.upi.payeeName ? `Payee: ${ctx.upi.payeeName}` : "",
    ctx.upi.note ? `Ref: ${ctx.upi.note}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const projectDatesLine = `Status: ${ctx.projectStatus}  |  Start: ${
    ctx.projectStartDate ? formatDate(ctx.projectStartDate) : "-"
  }  |  Due: ${ctx.projectDeadline ? formatDate(ctx.projectDeadline) : "-"}`;

  return {
    invoiceNumber: ctx.invoiceNumber || "",
    issuedDate: ctx.issuedDate ? formatDate(ctx.issuedDate) : "",
    dueDate: ctx.dueDate ? formatDate(ctx.dueDate) : "",
    fromName: ctx.from.name || "",
    fromRole: ctx.from.roleTitle || "",
    fromEmail: ctx.from.email || "",
    fromPhone: ctx.from.phone || "",
    fromAddress: ctx.from.address || "",
    fromTaxId: ctx.from.taxId || "",
    fromContactLines,
    toName: ctx.to.name || "",
    clientName: ctx.to.name || "",
    toCompany: ctx.to.company || "",
    toEmail: ctx.to.email || "",
    toPhone: ctx.to.phone || "",
    toAddress: ctx.to.address || "",
    toTaxId: ctx.to.taxId || "",
    toContactLines,
    projectTitle: ctx.projectTitle || "",
    projectDescription: ctx.projectDescription || "",
    projectStatus: ctx.projectStatus || "",
    startDate: ctx.projectStartDate ? formatDate(ctx.projectStartDate) : "",
    deadline: ctx.projectDeadline ? formatDate(ctx.projectDeadline) : "",
    projectDatesLine,
    agreedAmount: formatInrPlain(ctx.agreedAmount),
    paidAmount: formatInrPlain(ctx.totals.paidAmount),
    discountAmount: formatInrPlain(ctx.totals.discountAmount),
    outstandingAmount: outstandingText,
    statusLabel,
    upiId: ctx.upi.upiId || "",
    upiPayee: ctx.upi.payeeName || "",
    upiNote: ctx.upi.note || "",
    upiContactLines,
    accountHolder: ctx.bank.accountHolder || "",
    bankName: ctx.bank.bankName || "",
    accountNumber: ctx.bank.accountNumber || "",
    ifscCode: ctx.bank.ifscCode || "",
    bankBranch: ctx.bank.branch || "",
    bankDetails: bankLines,
    bankContactLines,
    termsNote: ctx.termsNote || "",
  };
}

function buildPaymentHistoryRowsHtml(payments: PaymentItemDTO[]): string {
  if (payments.length === 0) {
    return `<tr><td colspan="5" style="padding:10px;text-align:center;color:#6E685C;font-size:12px;">No payments recorded yet.</td></tr>`;
  }
  return payments
    .map(
      (p) => `<tr>
        <td style="padding:8px 10px;border-bottom:1px solid #EAE4D6;font-size:12px;">${escapeHtml(formatDate(p.date))}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #EAE4D6;font-size:12px;text-transform:uppercase;">${escapeHtml(p.type)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #EAE4D6;font-size:12px;">${escapeHtml(p.method)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #EAE4D6;font-size:12px;text-align:right;">${p.discountAmount > 0 ? escapeHtml(formatInrPlain(p.discountAmount)) : "-"}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #EAE4D6;font-size:12px;text-align:right;font-weight:600;">${escapeHtml(formatInrPlain(p.amount))}</td>
      </tr>`
    )
    .join("");
}

function buildPaymentHistoryTableHtml(payments: PaymentItemDTO[]): string {
  return `<div style="margin:14px 0;">
    <div style="font-size:12px;font-weight:700;margin-bottom:6px;color:#17140D;">Payment History (${payments.length})</div>
    <table style="width:100%;border-collapse:collapse;border:1px solid #DFD5C0;">
      <thead>
        <tr style="background:#F3EDE0;text-align:left;font-size:10px;text-transform:uppercase;color:#5C564A;">
          <th style="padding:7px 10px;border-bottom:1px solid #DFD5C0;">Date</th>
          <th style="padding:7px 10px;border-bottom:1px solid #DFD5C0;">Type</th>
          <th style="padding:7px 10px;border-bottom:1px solid #DFD5C0;">Method</th>
          <th style="padding:7px 10px;border-bottom:1px solid #DFD5C0;text-align:right;">Discount</th>
          <th style="padding:7px 10px;border-bottom:1px solid #DFD5C0;text-align:right;">Amount</th>
        </tr>
      </thead>
      <tbody>${buildPaymentHistoryRowsHtml(payments)}</tbody>
    </table>
  </div>`;
}

function buildPaymentMethodHtml(ctx: InvoiceRenderContext): string {
  const showUpi =
    (ctx.paymentMethodMode === "upi" || ctx.paymentMethodMode === "both") &&
    Boolean(ctx.upi.upiId.trim() || ctx.upi.payeeName.trim());
  const showBank =
    (ctx.paymentMethodMode === "bank" || ctx.paymentMethodMode === "both") &&
    Boolean(
      ctx.bank.accountNumber.trim() ||
        ctx.bank.ifscCode.trim() ||
        ctx.bank.bankName.trim() ||
        ctx.bank.accountHolder.trim()
    );

  if (!showUpi && !showBank) return "";

  const cols = showUpi && showBank ? "display:grid;grid-template-columns:1fr 1fr;gap:12px;" : "";

  const upiHtml = showUpi
    ? `<div style="padding:12px;border:1px solid #DFD5C0;background:#FAF7F0;border-radius:6px;font-size:12px;line-height:1.5;">
        <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#B88E3D;margin-bottom:4px;">Pay via UPI</div>
        ${ctx.upi.upiId ? `<div>UPI ID: <strong>${escapeHtml(ctx.upi.upiId)}</strong></div>` : ""}
        ${ctx.upi.payeeName ? `<div>Payee: ${escapeHtml(ctx.upi.payeeName)}</div>` : ""}
        ${ctx.upi.note ? `<div>Remark: ${escapeHtml(ctx.upi.note)}</div>` : ""}
      </div>`
    : "";

  const bankHtml = showBank
    ? `<div style="padding:12px;border:1px solid #DFD5C0;background:#FAF7F0;border-radius:6px;font-size:12px;line-height:1.5;">
        <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#B88E3D;margin-bottom:4px;">Bank Transfer</div>
        ${ctx.bank.accountHolder ? `<div>A/C Name: <strong>${escapeHtml(ctx.bank.accountHolder)}</strong></div>` : ""}
        ${ctx.bank.bankName ? `<div>Bank: ${escapeHtml(ctx.bank.bankName)}</div>` : ""}
        ${ctx.bank.accountNumber ? `<div>A/C #: <strong>${escapeHtml(ctx.bank.accountNumber)}</strong></div>` : ""}
        ${ctx.bank.ifscCode ? `<div>IFSC: <strong>${escapeHtml(ctx.bank.ifscCode)}</strong></div>` : ""}
        ${ctx.bank.branch ? `<div>Branch: ${escapeHtml(ctx.bank.branch)}</div>` : ""}
      </div>`
    : "";

  return `<div style="margin:12px 0;${cols}">${upiHtml}${bankHtml}</div>`;
}

export function sanitizeInvoiceHtml(rawHtml: string): string {
  return rawHtml
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, "")
    .replace(/<object[\s\S]*?>[\s\S]*?<\/object>/gi, "")
    .replace(/<embed[\s\S]*?>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript\s*:/gi, "");
}

/**
 * Safely renders user-supplied HTML invoice templates with live token substitution
 * and explicit conditional blocks for Payment History & UPI/Bank methods.
 */
export function renderCustomInvoiceHtml(
  rawHtml: string,
  ctx: InvoiceRenderContext
): string {
  let html = sanitizeInvoiceHtml(rawHtml);

  // Conditional blocks
  html = html.replace(
    /\{\{#if showPaymentHistory\}\}([\s\S]*?)\{\{\/if\}\}/gi,
    (_m, inner) => (ctx.showPaymentTable ? inner : "")
  );

  const hasPayMethod =
    ctx.paymentMethodMode !== "none" &&
    Boolean(
      ctx.upi.upiId.trim() ||
        ctx.upi.payeeName.trim() ||
        ctx.bank.accountNumber.trim() ||
        ctx.bank.ifscCode.trim()
    );
  html = html.replace(
    /\{\{#if showPaymentMethod\}\}([\s\S]*?)\{\{\/if\}\}/gi,
    (_m, inner) => (hasPayMethod ? inner : "")
  );

  const plainMap = buildInvoiceTokenMap(ctx);
  const safeTokenMap: Record<string, string> = {};
  for (const [k, v] of Object.entries(plainMap)) {
    safeTokenMap[k] = escapeHtml(v).replace(/\n/g, "<br/>");
  }

  // Raw HTML structural tokens (escaped internally)
  safeTokenMap.paymentHistoryRows = ctx.showPaymentTable
    ? buildPaymentHistoryRowsHtml(ctx.payments)
    : "";
  safeTokenMap.paymentHistoryTable = ctx.showPaymentTable
    ? buildPaymentHistoryTableHtml(ctx.payments)
    : "";
  safeTokenMap.paymentMethodHtml = buildPaymentMethodHtml(ctx);

  return html.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_m, key) => {
    return safeTokenMap[key] ?? "";
  });
}
