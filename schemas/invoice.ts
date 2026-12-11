import { z } from "zod";
import { INVOICE_FONT_IDS } from "@/lib/invoice-templates";

export const invoiceBaseLayoutSchema = z.enum([
  "editorial",
  "banner",
  "minimal",
  "framed",
  "sidebar",
  "geometric",
  "classic",
  "compact",
]);

export const invoiceHeaderBgSchema = z.enum(["light", "dark", "ivory"]);

export const invoicePaymentMethodModeSchema = z.enum([
  "none",
  "upi",
  "bank",
  "both",
]);

export const invoiceRenderModeSchema = z.enum([
  "structured",
  "canvas",
  "html",
]);

export const invoiceCanvasBlockSchema = z.object({
  id: z.string().trim().min(1).max(60),
  kind: z.enum([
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
  ]),
  x: z.number().min(-100).max(1000),
  y: z.number().min(-100).max(1400),
  w: z.number().min(4).max(1000),
  h: z.number().min(1).max(1400),
  zIndex: z.number().int().min(0).max(500).default(1),
  content: z.string().max(4000).optional().default(""),
  imageData: z.string().max(750000).optional(),
  fontSize: z.number().min(6).max(96).default(12),
  fontWeight: z.enum(["normal", "semibold", "bold"]).default("normal"),
  fontFamily: z.enum(INVOICE_FONT_IDS).default("sans"),
  fontStyle: z.enum(["normal", "italic"]).optional().default("normal"),
  textDecoration: z.enum(["none", "underline"]).optional().default("none"),
  textTransform: z
    .enum(["none", "uppercase", "lowercase", "capitalize"])
    .optional()
    .default("none"),
  letterSpacing: z.number().min(-4).max(20).optional().default(0),
  lineHeight: z.number().min(0.8).max(2.6).optional().default(1.38),
  textShadow: z
    .enum(["none", "soft", "crisp", "glow"])
    .optional()
    .default("none"),
  textAlign: z.enum(["left", "center", "right"]).default("left"),
  textColor: z.string().max(32).default("#17140D"),
  bgColor: z.string().max(32).default("transparent"),
  accentColor: z.string().max(32).default("#B88E3D"),
  borderColor: z.string().max(32).default("transparent"),
  borderWidth: z.number().min(0).max(20).default(0),
  borderRadius: z.number().min(0).max(99).default(0),
  padding: z.number().min(0).max(64).default(8),
  opacity: z.number().min(0.05).max(1).default(1),
});

export const invoiceTemplateStyleSchema = z.object({
  mode: invoiceRenderModeSchema.optional().default("structured"),
  baseLayout: invoiceBaseLayoutSchema.default("editorial"),
  accentColor: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Accent color must be a valid 6-digit hex code")
    .default("#B88E3D"),
  headerBg: invoiceHeaderBgSchema.default("ivory"),
  titleLabel: z.string().trim().min(1).max(40).default("INVOICE"),
  brandBadgeText: z.string().trim().max(12).optional().default(""),
  showProjectScope: z.boolean().default(true),
  showPaymentTable: z.boolean().default(false),
  showSignatureLine: z.boolean().default(true),
  signatureLabel: z
    .string()
    .trim()
    .max(60)
    .optional()
    .default("Authorized Signature"),
  canvasPageBg: z.string().trim().max(32).optional().default("#FFFFFF"),
  canvasBorderColor: z.string().trim().max(32).optional().default("#B88E3D"),
  canvasBorderWidth: z.number().min(0).max(20).optional().default(0),
  canvasBgImage: z.string().max(850000).optional().default(""),
  canvasBlocks: z
    .array(invoiceCanvasBlockSchema)
    .max(150)
    .optional()
    .default([]),
  customHtml: z.string().max(80000).optional().default(""),
});

export const invoicePartyFromSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Your name or studio name is required")
    .max(120),
  roleTitle: z.string().trim().max(100).optional().default(""),
  email: z.string().trim().max(160).optional().default(""),
  phone: z.string().trim().max(40).optional().default(""),
  address: z.string().trim().max(300).optional().default(""),
  taxId: z.string().trim().max(60).optional().default(""),
});

export const invoicePartyToSchema = z.object({
  name: z.string().trim().min(1, "Client name is required").max(120),
  company: z.string().trim().max(120).optional().default(""),
  email: z.string().trim().max(160).optional().default(""),
  phone: z.string().trim().max(40).optional().default(""),
  address: z.string().trim().max(300).optional().default(""),
  taxId: z.string().trim().max(60).optional().default(""),
});

export const invoiceUpiSchema = z.object({
  upiId: z.string().trim().max(100).optional().default(""),
  payeeName: z.string().trim().max(120).optional().default(""),
  note: z.string().trim().max(160).optional().default(""),
});

export const invoiceBankSchema = z.object({
  accountHolder: z.string().trim().max(120).optional().default(""),
  bankName: z.string().trim().max(120).optional().default(""),
  accountNumber: z.string().trim().max(60).optional().default(""),
  ifscCode: z.string().trim().max(40).optional().default(""),
  branch: z.string().trim().max(120).optional().default(""),
});

export const invoiceSaveScopesSchema = z.object({
  saveAsDefault: z.boolean().default(false),
  saveForClient: z.boolean().default(false),
  saveForProject: z.boolean().default(false),
});

export const invoiceConfigPayloadSchema = z.object({
  projectId: z
    .string()
    .trim()
    .regex(/^[0-9a-fA-F]{24}$/, "Invalid project ID"),
  templateId: z.string().trim().max(80).default("vault-gold"),
  templateStyle: invoiceTemplateStyleSchema,
  from: invoicePartyFromSchema,
  to: invoicePartyToSchema,
  paymentMethodMode: invoicePaymentMethodModeSchema.default("none"),
  upi: invoiceUpiSchema,
  bank: invoiceBankSchema,
  invoiceNumber: z.string().trim().min(1).max(60),
  issuedDate: z.string().trim().min(1).max(40),
  dueDate: z.string().trim().max(40).optional().default(""),
  termsNote: z.string().trim().max(500).optional().default(""),
  saveScopes: invoiceSaveScopesSchema.optional().default({
    saveAsDefault: false,
    saveForClient: false,
    saveForProject: false,
  }),
});

export const createCustomInvoiceTemplateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Template name must be at least 2 characters")
    .max(60, "Template name cannot exceed 60 characters"),
  style: invoiceTemplateStyleSchema,
});

export const convertInvoiceImageSchema = z.object({
  imageBase64: z.string().min(20).max(2_200_000),
  mimeType: z.enum(["image/png", "image/jpeg", "image/webp"]),
});

export type InvoiceConfigPayload = z.infer<typeof invoiceConfigPayloadSchema>;
export type CreateCustomInvoiceTemplateInput = z.infer<
  typeof createCustomInvoiceTemplateSchema
>;
