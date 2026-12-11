import mongoose, { Schema, model, models, type Model } from "mongoose";
import type {
  InvoiceBankDetails,
  InvoicePartyFrom,
  InvoicePartyTo,
  InvoicePaymentMethodMode,
  InvoiceTemplateStyleConfig,
  InvoiceUpiDetails,
} from "@/lib/invoice-templates";
import { InvoiceTemplateStyleSchema } from "@/models/InvoiceTemplate";

export type InvoicePreferenceScopeType = "default" | "client" | "project";

export interface IInvoicePreference {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  scopeType: InvoicePreferenceScopeType;
  scopeId: string;
  templateId: string;
  templateStyle: InvoiceTemplateStyleConfig;
  from: InvoicePartyFrom;
  to?: InvoicePartyTo;
  paymentMethodMode: InvoicePaymentMethodMode;
  upi: InvoiceUpiDetails;
  bank: InvoiceBankDetails;
  termsNote: string;
  createdAt: Date;
  updatedAt: Date;
}

const PartyFromSchema = new Schema<InvoicePartyFrom>(
  {
    name: { type: String, default: "", trim: true },
    roleTitle: { type: String, default: "", trim: true },
    email: { type: String, default: "", trim: true },
    phone: { type: String, default: "", trim: true },
    address: { type: String, default: "", trim: true },
    taxId: { type: String, default: "", trim: true },
  },
  { _id: false }
);

const PartyToSchema = new Schema<InvoicePartyTo>(
  {
    name: { type: String, default: "", trim: true },
    company: { type: String, default: "", trim: true },
    email: { type: String, default: "", trim: true },
    phone: { type: String, default: "", trim: true },
    address: { type: String, default: "", trim: true },
    taxId: { type: String, default: "", trim: true },
  },
  { _id: false }
);

const UpiSchema = new Schema<InvoiceUpiDetails>(
  {
    upiId: { type: String, default: "", trim: true },
    payeeName: { type: String, default: "", trim: true },
    note: { type: String, default: "", trim: true },
  },
  { _id: false }
);

const BankSchema = new Schema<InvoiceBankDetails>(
  {
    accountHolder: { type: String, default: "", trim: true },
    bankName: { type: String, default: "", trim: true },
    accountNumber: { type: String, default: "", trim: true },
    ifscCode: { type: String, default: "", trim: true },
    branch: { type: String, default: "", trim: true },
  },
  { _id: false }
);

const InvoicePreferenceSchema = new Schema<IInvoicePreference>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    scopeType: {
      type: String,
      enum: ["default", "client", "project"],
      required: true,
    },
    scopeId: {
      type: String,
      required: true,
      trim: true,
    },
    templateId: {
      type: String,
      default: "vault-gold",
      trim: true,
    },
    templateStyle: {
      type: InvoiceTemplateStyleSchema,
      required: true,
    },
    from: {
      type: PartyFromSchema,
      default: () => ({}),
    },
    to: {
      type: PartyToSchema,
      required: false,
    },
    paymentMethodMode: {
      type: String,
      enum: ["none", "upi", "bank", "both"],
      default: "none",
    },
    upi: {
      type: UpiSchema,
      default: () => ({}),
    },
    bank: {
      type: BankSchema,
      default: () => ({}),
    },
    termsNote: {
      type: String,
      default: "",
      trim: true,
    },
  },
  { timestamps: true }
);

InvoicePreferenceSchema.index(
  { userId: 1, scopeType: 1, scopeId: 1 },
  { unique: true }
);

export const InvoicePreference: Model<IInvoicePreference> =
  models.InvoicePreference ||
  model<IInvoicePreference>("InvoicePreference", InvoicePreferenceSchema);
