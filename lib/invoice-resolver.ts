import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import {
  BUILTIN_INVOICE_TEMPLATES,
  type InvoiceBankDetails,
  type InvoicePartyFrom,
  type InvoicePartyTo,
  type InvoicePaymentMethodMode,
  type InvoiceTemplateStyleConfig,
  type InvoiceUpiDetails,
} from "@/lib/invoice-templates";
import { computePaymentSummary, serializePayment } from "@/lib/payment-helpers";
import {
  InvoicePreference,
  type IInvoicePreference,
} from "@/models/InvoicePreference";
import { InvoiceTemplate } from "@/models/InvoiceTemplate";
import { Payment } from "@/models/Payment";
import { Project } from "@/models/Project";
import { User } from "@/models/User";
import type { InvoiceConfigPayload } from "@/schemas/invoice";
import type { PaymentItemDTO, ProjectStatus } from "@/types";

export interface SavedCustomTemplateDTO {
  id: string;
  name: string;
  style: InvoiceTemplateStyleConfig;
}

export interface InvoiceStudioDataDTO {
  projectId: string;
  clientId: string;
  accountEmail: string;
  invoiceNumber: string;
  issuedDate: string;
  dueDate: string;
  projectTitle: string;
  projectDescription: string;
  projectStatus: ProjectStatus;
  projectStartDate: string;
  projectDeadline: string;
  agreedAmount: number;
  totals: {
    paidAmount: number;
    discountAmount: number;
    settledAmount: number;
    outstandingAmount: number;
    overpaidAmount: number;
  };
  payments: PaymentItemDTO[];
  config: {
    templateId: string;
    templateStyle: InvoiceTemplateStyleConfig;
    from: InvoicePartyFrom;
    to: InvoicePartyTo;
    paymentMethodMode: InvoicePaymentMethodMode;
    upi: InvoiceUpiDetails;
    bank: InvoiceBankDetails;
    termsNote: string;
  };
  customTemplates: SavedCustomTemplateDTO[];
  savedFlags: {
    hasDefault: boolean;
    hasClient: boolean;
    hasProject: boolean;
    activeSource: "default_base" | "account_default" | "client" | "project";
  };
}

function mergeStyle(
  base: InvoiceTemplateStyleConfig,
  override?: Partial<InvoiceTemplateStyleConfig> | null
): InvoiceTemplateStyleConfig {
  if (!override) return { ...base };
  return {
    mode: override.mode ?? base.mode ?? "structured",
    baseLayout: override.baseLayout ?? base.baseLayout,
    accentColor: override.accentColor || base.accentColor,
    headerBg: override.headerBg ?? base.headerBg,
    titleLabel: override.titleLabel || base.titleLabel,
    brandBadgeText: override.brandBadgeText ?? base.brandBadgeText,
    showProjectScope:
      override.showProjectScope !== undefined
        ? override.showProjectScope
        : base.showProjectScope,
    showPaymentTable:
      override.showPaymentTable !== undefined
        ? override.showPaymentTable
        : base.showPaymentTable,
    showSignatureLine:
      override.showSignatureLine !== undefined
        ? override.showSignatureLine
        : base.showSignatureLine,
    signatureLabel: override.signatureLabel ?? base.signatureLabel,
    canvasPageBg: override.canvasPageBg || base.canvasPageBg || "#FFFFFF",
    canvasBorderColor:
      override.canvasBorderColor || base.canvasBorderColor || "#B88E3D",
    canvasBorderWidth:
      override.canvasBorderWidth !== undefined
        ? override.canvasBorderWidth
        : base.canvasBorderWidth ?? 0,
    canvasBgImage:
      override.canvasBgImage !== undefined
        ? override.canvasBgImage
        : base.canvasBgImage ?? "",
    canvasBlocks: Array.isArray(override.canvasBlocks)
      ? override.canvasBlocks
      : base.canvasBlocks ?? [],
    customHtml:
      override.customHtml !== undefined
        ? override.customHtml
        : base.customHtml ?? "",
  };
}

function mergeFrom(
  base: InvoicePartyFrom,
  override?: Partial<InvoicePartyFrom> | null
): InvoicePartyFrom {
  if (!override) return { ...base };
  return {
    name: override.name || base.name,
    roleTitle:
      override.roleTitle !== undefined ? override.roleTitle : base.roleTitle,
    email: override.email !== undefined ? override.email : base.email,
    phone: override.phone !== undefined ? override.phone : base.phone,
    address: override.address !== undefined ? override.address : base.address,
    taxId: override.taxId !== undefined ? override.taxId : base.taxId,
  };
}

function mergeTo(
  base: InvoicePartyTo,
  override?: Partial<InvoicePartyTo> | null
): InvoicePartyTo {
  if (!override) return { ...base };
  return {
    name: override.name || base.name,
    company: override.company !== undefined ? override.company : base.company,
    email: override.email !== undefined ? override.email : base.email,
    phone: override.phone !== undefined ? override.phone : base.phone,
    address: override.address !== undefined ? override.address : base.address,
    taxId: override.taxId !== undefined ? override.taxId : base.taxId,
  };
}

function applyPrefLayer(
  current: InvoiceStudioDataDTO["config"],
  pref?: IInvoicePreference | null
): InvoiceStudioDataDTO["config"] {
  if (!pref) return current;
  return {
    templateId: pref.templateId || current.templateId,
    templateStyle: mergeStyle(current.templateStyle, pref.templateStyle),
    from: mergeFrom(current.from, pref.from),
    to: mergeTo(current.to, pref.to),
    paymentMethodMode: pref.paymentMethodMode ?? current.paymentMethodMode,
    upi: {
      upiId: pref.upi?.upiId ?? current.upi.upiId,
      payeeName: pref.upi?.payeeName ?? current.upi.payeeName,
      note: pref.upi?.note ?? current.upi.note,
    },
    bank: {
      accountHolder:
        pref.bank?.accountHolder ?? current.bank.accountHolder,
      bankName: pref.bank?.bankName ?? current.bank.bankName,
      accountNumber:
        pref.bank?.accountNumber ?? current.bank.accountNumber,
      ifscCode: pref.bank?.ifscCode ?? current.bank.ifscCode,
      branch: pref.bank?.branch ?? current.bank.branch,
    },
    termsNote: pref.termsNote ?? current.termsNote,
  };
}

export async function loadProjectInvoiceBundle(
  userId: mongoose.Types.ObjectId,
  projectId: string
): Promise<InvoiceStudioDataDTO | null> {
  if (!mongoose.Types.ObjectId.isValid(projectId)) {
    return null;
  }

  await connectDB();
  const projectObjectId = new mongoose.Types.ObjectId(projectId);

  const [userDoc, projectDoc, paymentDocs, templateDocs] = await Promise.all([
    User.findById(userId).select("name email roleTitle studioName").lean(),
    Project.findOne({ _id: projectObjectId, userId })
      .populate("clientId", "name company email phone")
      .lean(),
    Payment.find({ userId, projectId: projectObjectId })
      .sort({ date: 1, createdAt: 1 })
      .lean(),
    InvoiceTemplate.find({ userId }).sort({ createdAt: -1 }).lean(),
  ]);

  if (!projectDoc) {
    return null;
  }

  const clientObj =
    typeof projectDoc.clientId === "object" &&
    projectDoc.clientId !== null &&
    "name" in projectDoc.clientId
      ? (projectDoc.clientId as {
          _id: mongoose.Types.ObjectId;
          name: string;
          company?: string;
          email?: string;
          phone?: string;
        })
      : null;

  const clientId = clientObj
    ? clientObj._id.toString()
    : String(projectDoc.clientId);

  const prefs = await InvoicePreference.find({
    userId,
    $or: [
      { scopeType: "default", scopeId: "default" },
      { scopeType: "client", scopeId: clientId },
      { scopeType: "project", scopeId: projectId },
    ],
  }).lean();

  const defaultPref = prefs.find((p) => p.scopeType === "default") ?? null;
  const clientPref = prefs.find((p) => p.scopeType === "client") ?? null;
  const projectPref = prefs.find((p) => p.scopeType === "project") ?? null;

  const fallbackClient = {
    name: clientObj?.name ?? "Client",
    company: clientObj?.company ?? "",
  };
  const payments = paymentDocs.map((p) =>
    serializePayment(p, projectDoc.title, fallbackClient)
  );
  const paidAmount = payments.reduce((sum, p) => sum + p.amount, 0);
  const discountAmount = payments.reduce((sum, p) => sum + p.discountAmount, 0);
  const summary = computePaymentSummary(
    projectDoc.agreedAmount,
    paidAmount,
    projectDoc.status,
    discountAmount
  );

  // Zero preset phone/email unless explicitly entered on client or saved by user
  let config: InvoiceStudioDataDTO["config"] = {
    templateId: BUILTIN_INVOICE_TEMPLATES[0].id,
    templateStyle: { ...BUILTIN_INVOICE_TEMPLATES[0].style },
    from: {
      name: userDoc?.studioName
        ? `${userDoc.name} · ${userDoc.studioName}`
        : userDoc?.name || "Freelancer",
      roleTitle: userDoc?.roleTitle || "",
      email: "",
      phone: "",
      address: "",
      taxId: "",
    },
    to: {
      name: clientObj?.name ?? "Client",
      company: clientObj?.company ?? "",
      email: clientObj?.email ?? "",
      phone: clientObj?.phone ?? "",
      address: "",
      taxId: "",
    },
    paymentMethodMode: "none",
    upi: { upiId: "", payeeName: "", note: "" },
    bank: {
      accountHolder: "",
      bankName: "",
      accountNumber: "",
      ifscCode: "",
      branch: "",
    },
    termsNote: "",
  };

  config = applyPrefLayer(config, defaultPref);
  config = applyPrefLayer(config, clientPref);
  config = applyPrefLayer(config, projectPref);

  const activeSource: InvoiceStudioDataDTO["savedFlags"]["activeSource"] =
    projectPref
      ? "project"
      : clientPref
        ? "client"
        : defaultPref
          ? "account_default"
          : "default_base";

  const year = new Date(projectDoc.createdAt).getFullYear();
  const invoiceNumber = `INV-${year}-${projectId.slice(-6).toUpperCase()}`;

  return {
    projectId,
    clientId,
    accountEmail: userDoc?.email ?? "",
    invoiceNumber,
    issuedDate: new Date().toISOString().slice(0, 10),
    dueDate: projectDoc.deadline
      ? projectDoc.deadline.toISOString().slice(0, 10)
      : "",
    projectTitle: projectDoc.title,
    projectDescription: projectDoc.description ?? "",
    projectStatus: projectDoc.status,
    projectStartDate: projectDoc.startDate.toISOString(),
    projectDeadline: projectDoc.deadline.toISOString(),
    agreedAmount: projectDoc.agreedAmount,
    totals: {
      paidAmount: summary.paidAmount,
      discountAmount: summary.discountAmount,
      settledAmount: summary.settledAmount,
      outstandingAmount: summary.outstandingAmount,
      overpaidAmount: summary.overpaidAmount,
    },
    payments,
    config,
    customTemplates: templateDocs.map((t) => ({
      id: t._id.toString(),
      name: t.name,
      style: mergeStyle(BUILTIN_INVOICE_TEMPLATES[0].style, t.style),
    })),
    savedFlags: {
      hasDefault: Boolean(defaultPref),
      hasClient: Boolean(clientPref),
      hasProject: Boolean(projectPref),
      activeSource,
    },
  };
}

export async function persistInvoiceSaveScopes(params: {
  userId: mongoose.Types.ObjectId;
  clientId: string;
  payload: InvoiceConfigPayload;
}): Promise<void> {
  const { userId, clientId, payload } = params;
  const { saveScopes } = payload;
  if (
    !saveScopes?.saveAsDefault &&
    !saveScopes?.saveForClient &&
    !saveScopes?.saveForProject
  ) {
    return;
  }

  const sharedBody = {
    templateId: payload.templateId,
    templateStyle: payload.templateStyle,
    from: payload.from,
    paymentMethodMode: payload.paymentMethodMode,
    upi: payload.upi,
    bank: payload.bank,
    termsNote: payload.termsNote,
  };

  const ops: Promise<unknown>[] = [];

  if (saveScopes.saveAsDefault) {
    ops.push(
      InvoicePreference.findOneAndUpdate(
        { userId, scopeType: "default", scopeId: "default" },
        {
          $set: {
            userId,
            scopeType: "default",
            scopeId: "default",
            ...sharedBody,
          },
        },
        { upsert: true, new: true }
      )
    );
  }

  if (saveScopes.saveForClient && clientId) {
    ops.push(
      InvoicePreference.findOneAndUpdate(
        { userId, scopeType: "client", scopeId: clientId },
        {
          $set: {
            userId,
            scopeType: "client",
            scopeId: clientId,
            ...sharedBody,
            to: payload.to,
          },
        },
        { upsert: true, new: true }
      )
    );
  }

  if (saveScopes.saveForProject) {
    ops.push(
      InvoicePreference.findOneAndUpdate(
        { userId, scopeType: "project", scopeId: payload.projectId },
        {
          $set: {
            userId,
            scopeType: "project",
            scopeId: payload.projectId,
            ...sharedBody,
            to: payload.to,
          },
        },
        { upsert: true, new: true }
      )
    );
  }

  await Promise.all(ops);
}
