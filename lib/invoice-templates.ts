export type InvoiceBaseLayout =
  | "editorial"
  | "banner"
  | "minimal"
  | "framed"
  | "sidebar"
  | "geometric"
  | "classic"
  | "compact";
export type InvoiceHeaderBg = "light" | "dark" | "ivory";
export type InvoicePaymentMethodMode = "none" | "upi" | "bank" | "both";
export type InvoiceRenderMode = "structured" | "canvas" | "html";

export const A4_CANVAS_WIDTH = 794;
export const A4_CANVAS_HEIGHT = 1123;

export type InvoiceCanvasBlockKind =
  | "text"
  | "shape"
  | "image"
  | "party-from"
  | "party-to"
  | "scope"
  | "kpi-summary"
  | "payment-table"
  | "payment-method"
  | "signature";

export type InvoiceFontFamily = "sans" | "serif" | "mono";
export type InvoiceTextAlign = "left" | "center" | "right";

export interface InvoiceCanvasBlock {
  id: string;
  kind: InvoiceCanvasBlockKind;
  x: number;
  y: number;
  w: number;
  h: number;
  zIndex: number;
  content: string;
  imageData?: string;
  fontSize: number;
  fontWeight: "normal" | "semibold" | "bold";
  fontFamily: InvoiceFontFamily;
  textAlign: InvoiceTextAlign;
  textColor: string;
  bgColor: string;
  accentColor: string;
  borderColor: string;
  borderWidth: number;
  borderRadius: number;
  padding: number;
  opacity: number;
}

export interface InvoiceTemplateStyleConfig {
  mode: InvoiceRenderMode;
  baseLayout: InvoiceBaseLayout;
  accentColor: string;
  headerBg: InvoiceHeaderBg;
  titleLabel: string;
  brandBadgeText: string;
  showProjectScope: boolean;
  showPaymentTable: boolean;
  showSignatureLine: boolean;
  signatureLabel: string;
  canvasPageBg: string;
  canvasBorderColor: string;
  canvasBorderWidth: number;
  canvasBgImage?: string;
  canvasBlocks: InvoiceCanvasBlock[];
  customHtml: string;
}

export interface InvoicePartyFrom {
  name: string;
  roleTitle: string;
  email: string;
  phone: string;
  address: string;
  taxId: string;
}

export interface InvoicePartyTo {
  name: string;
  company: string;
  email: string;
  phone: string;
  address: string;
  taxId: string;
}

export interface InvoiceUpiDetails {
  upiId: string;
  payeeName: string;
  note: string;
}

export interface InvoiceBankDetails {
  accountHolder: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  branch: string;
}

export interface BuiltinInvoiceTemplate {
  id:
    | "vault-gold"
    | "modern-split"
    | "minimal-mono"
    | "royal-bordered"
    | "exec-ribbon"
    | "duo-contrast"
    | "heritage-serif"
    | "terracotta-bento";
  name: string;
  subtitle: string;
  style: InvoiceTemplateStyleConfig;
}

export const BUILTIN_INVOICE_TEMPLATES: readonly BuiltinInvoiceTemplate[] = [
  {
    id: "vault-gold",
    name: "Vault Gold",
    subtitle: "Warm ivory header with refined gold accents",
    style: {
      mode: "structured",
      baseLayout: "editorial",
      accentColor: "#B88E3D",
      headerBg: "ivory",
      titleLabel: "INVOICE",
      brandBadgeText: "",
      showProjectScope: true,
      showPaymentTable: false,
      showSignatureLine: true,
      signatureLabel: "Authorized Signature",
      canvasPageBg: "#FFFFFF",
      canvasBorderColor: "#B88E3D",
      canvasBorderWidth: 0,
      canvasBgImage: "",
      canvasBlocks: [],
      customHtml: "",
    },
  },
  {
    id: "modern-split",
    name: "Obsidian Banner",
    subtitle: "Bold dark charcoal header with crisp contrast",
    style: {
      mode: "structured",
      baseLayout: "banner",
      accentColor: "#C9A45C",
      headerBg: "dark",
      titleLabel: "INVOICE",
      brandBadgeText: "",
      showProjectScope: true,
      showPaymentTable: false,
      showSignatureLine: false,
      signatureLabel: "Authorized Signature",
      canvasPageBg: "#FFFFFF",
      canvasBorderColor: "#C9A45C",
      canvasBorderWidth: 0,
      canvasBgImage: "",
      canvasBlocks: [],
      customHtml: "",
    },
  },
  {
    id: "minimal-mono",
    name: "Swiss Minimal",
    subtitle: "Clean hairline monochrome layout on pure white",
    style: {
      mode: "structured",
      baseLayout: "minimal",
      accentColor: "#17140D",
      headerBg: "light",
      titleLabel: "INVOICE",
      brandBadgeText: "",
      showProjectScope: true,
      showPaymentTable: false,
      showSignatureLine: false,
      signatureLabel: "Authorized Signature",
      canvasPageBg: "#FFFFFF",
      canvasBorderColor: "#17140D",
      canvasBorderWidth: 0,
      canvasBgImage: "",
      canvasBlocks: [],
      customHtml: "",
    },
  },
  {
    id: "royal-bordered",
    name: "Formal Framed",
    subtitle: "Double certificate border frame with signatory",
    style: {
      mode: "structured",
      baseLayout: "framed",
      accentColor: "#9A742B",
      headerBg: "ivory",
      titleLabel: "TAX INVOICE",
      brandBadgeText: "",
      showProjectScope: true,
      showPaymentTable: false,
      showSignatureLine: true,
      signatureLabel: "Authorized Signatory",
      canvasPageBg: "#FFFFFF",
      canvasBorderColor: "#9A742B",
      canvasBorderWidth: 2,
      canvasBgImage: "",
      canvasBlocks: [],
      customHtml: "",
    },
  },
  {
    id: "exec-ribbon",
    name: "Executive Ribbon",
    subtitle: "Signature left vertical accent bar with airy rows",
    style: {
      mode: "structured",
      baseLayout: "sidebar",
      accentColor: "#1E3A8A",
      headerBg: "light",
      titleLabel: "STATEMENT",
      brandBadgeText: "STUDIO",
      showProjectScope: true,
      showPaymentTable: false,
      showSignatureLine: true,
      signatureLabel: "Approved By",
      canvasPageBg: "#FFFFFF",
      canvasBorderColor: "#1E3A8A",
      canvasBorderWidth: 0,
      canvasBgImage: "",
      canvasBlocks: [],
      customHtml: "",
    },
  },
  {
    id: "duo-contrast",
    name: "Duo Contrast",
    subtitle: "Dark total strip with vibrant teal highlights",
    style: {
      mode: "structured",
      baseLayout: "geometric",
      accentColor: "#0F766E",
      headerBg: "light",
      titleLabel: "INVOICE",
      brandBadgeText: "",
      showProjectScope: true,
      showPaymentTable: false,
      showSignatureLine: false,
      signatureLabel: "Authorized Signature",
      canvasPageBg: "#FFFFFF",
      canvasBorderColor: "#0F766E",
      canvasBorderWidth: 0,
      canvasBgImage: "",
      canvasBlocks: [],
      customHtml: "",
    },
  },
  {
    id: "heritage-serif",
    name: "Heritage Ledger",
    subtitle: "Centered classic masthead with double rule lines",
    style: {
      mode: "structured",
      baseLayout: "classic",
      accentColor: "#7C2D12",
      headerBg: "ivory",
      titleLabel: "INVOICE",
      brandBadgeText: "",
      showProjectScope: true,
      showPaymentTable: false,
      showSignatureLine: true,
      signatureLabel: "For Studio",
      canvasPageBg: "#FFFFFF",
      canvasBorderColor: "#7C2D12",
      canvasBorderWidth: 0,
      canvasBgImage: "",
      canvasBlocks: [],
      customHtml: "",
    },
  },
  {
    id: "terracotta-bento",
    name: "Crisp Bento",
    subtitle: "Top accent band with unified modular boxes",
    style: {
      mode: "structured",
      baseLayout: "compact",
      accentColor: "#B84A32",
      headerBg: "light",
      titleLabel: "BILL",
      brandBadgeText: "VERIFIED",
      showProjectScope: true,
      showPaymentTable: false,
      showSignatureLine: false,
      signatureLabel: "Authorized Signature",
      canvasPageBg: "#FFFFFF",
      canvasBorderColor: "#B84A32",
      canvasBorderWidth: 0,
      canvasBgImage: "",
      canvasBlocks: [],
      customHtml: "",
    },
  },
] as const;

export const CURATED_INVOICE_ACCENTS = [
  { label: "Vault Gold", hex: "#B88E3D" },
  { label: "Deep Charcoal", hex: "#17140D" },
  { label: "Forest Sage", hex: "#2D6A4F" },
  { label: "Classic Navy", hex: "#1E3A8A" },
  { label: "Terracotta", hex: "#B84A32" },
  { label: "Slate Teal", hex: "#0F766E" },
  { label: "Mahogany", hex: "#7C2D12" },
  { label: "Royal Indigo", hex: "#4F46E5" },
] as const;

export const TEMPLATE_VARIABLE_CHIPS = [
  { label: "Invoice #", token: "{{invoiceNumber}}" },
  { label: "Issued Date", token: "{{issuedDate}}" },
  { label: "Due Date", token: "{{dueDate}}" },
  { label: "Your Name", token: "{{fromName}}" },
  { label: "Client Name", token: "{{toName}}" },
  { label: "Project Title", token: "{{projectTitle}}" },
  { label: "Agreed Fee", token: "{{agreedAmount}}" },
  { label: "Cash Paid", token: "{{paidAmount}}" },
  { label: "Discount", token: "{{discountAmount}}" },
  { label: "Due / Status", token: "{{outstandingAmount}}" },
  { label: "UPI ID", token: "{{upiId}}" },
] as const;

export function getBuiltinTemplateById(
  id: string
): BuiltinInvoiceTemplate | undefined {
  return BUILTIN_INVOICE_TEMPLATES.find((t) => t.id === id);
}

export function normalizeHexColor(
  raw: string | undefined,
  fallback = "#B88E3D"
): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  return fallback;
}
