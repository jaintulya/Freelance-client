import mongoose, { Schema, model, models, type Model } from "mongoose";
import {
  INVOICE_FONT_IDS,
  type InvoiceCanvasBlock,
  type InvoiceTemplateStyleConfig,
} from "@/lib/invoice-templates";

export interface IInvoiceTemplate {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  name: string;
  style: InvoiceTemplateStyleConfig;
  createdAt: Date;
  updatedAt: Date;
}

const CanvasBlockSchema = new Schema<InvoiceCanvasBlock>(
  {
    id: { type: String, required: true },
    kind: {
      type: String,
      enum: [
        "text",
        "shape",
        "image",
        "party-from",
        "party-to",
        "scope",
        "kpi-summary",
        "payment-table",
        "payment-method",
        "signature",
      ],
      required: true,
    },
    x: { type: Number, required: true },
    y: { type: Number, required: true },
    w: { type: Number, required: true },
    h: { type: Number, required: true },
    zIndex: { type: Number, default: 1 },
    content: { type: String, default: "" },
    imageData: { type: String, required: false },
    fontSize: { type: Number, default: 12 },
    fontWeight: {
      type: String,
      enum: ["normal", "semibold", "bold"],
      default: "normal",
    },
    fontFamily: {
      type: String,
      enum: INVOICE_FONT_IDS,
      default: "sans",
    },
    fontStyle: {
      type: String,
      enum: ["normal", "italic"],
      default: "normal",
    },
    textDecoration: {
      type: String,
      enum: ["none", "underline"],
      default: "none",
    },
    textTransform: {
      type: String,
      enum: ["none", "uppercase", "lowercase", "capitalize"],
      default: "none",
    },
    letterSpacing: { type: Number, default: 0 },
    lineHeight: { type: Number, default: 1.38 },
    textShadow: {
      type: String,
      enum: ["none", "soft", "crisp", "glow"],
      default: "none",
    },
    textAlign: {
      type: String,
      enum: ["left", "center", "right"],
      default: "left",
    },
    textColor: { type: String, default: "#17140D" },
    bgColor: { type: String, default: "transparent" },
    accentColor: { type: String, default: "#B88E3D" },
    borderColor: { type: String, default: "transparent" },
    borderWidth: { type: Number, default: 0 },
    borderRadius: { type: Number, default: 0 },
    padding: { type: Number, default: 8 },
    opacity: { type: Number, default: 1 },
  },
  { _id: false }
);

export const InvoiceTemplateStyleSchema =
  new Schema<InvoiceTemplateStyleConfig>(
    {
      mode: {
        type: String,
        enum: ["structured", "canvas", "html"],
        default: "structured",
      },
      baseLayout: {
        type: String,
        enum: [
          "editorial",
          "banner",
          "minimal",
          "framed",
          "sidebar",
          "geometric",
          "classic",
          "compact",
        ],
        default: "editorial",
      },
      accentColor: { type: String, default: "#B88E3D", trim: true },
      headerBg: {
        type: String,
        enum: ["light", "dark", "ivory"],
        default: "ivory",
      },
      titleLabel: { type: String, default: "INVOICE", trim: true },
      brandBadgeText: { type: String, default: "", trim: true },
      showProjectScope: { type: Boolean, default: true },
      showPaymentTable: { type: Boolean, default: false },
      showSignatureLine: { type: Boolean, default: true },
      signatureLabel: {
        type: String,
        default: "Authorized Signature",
        trim: true,
      },
      canvasPageBg: { type: String, default: "#FFFFFF", trim: true },
      canvasBorderColor: { type: String, default: "#B88E3D", trim: true },
      canvasBorderWidth: { type: Number, default: 0 },
      canvasBgImage: { type: String, default: "" },
      canvasBlocks: { type: [CanvasBlockSchema], default: [] },
      customHtml: { type: String, default: "" },
    },
    { _id: false }
  );

const InvoiceTemplateSchema = new Schema<IInvoiceTemplate>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 60,
    },
    style: {
      type: InvoiceTemplateStyleSchema,
      required: true,
    },
  },
  { timestamps: true }
);

InvoiceTemplateSchema.index({ userId: 1, createdAt: -1 });

export const InvoiceTemplate: Model<IInvoiceTemplate> =
  models.InvoiceTemplate ||
  model<IInvoiceTemplate>("InvoiceTemplate", InvoiceTemplateSchema);
