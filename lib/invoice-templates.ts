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

export const INVOICE_FONT_IDS = [
  "sans",
  "serif",
  "mono",
  "manrope",
  "jakarta",
  "space",
  "poppins",
  "oswald",
  "bebas",
  "fraunces",
  "playfair",
  "cormorant",
  "cinzel",
  "dancing",
  "caveat",
] as const;

export type InvoiceFontFamily = (typeof INVOICE_FONT_IDS)[number];
export type InvoiceTextAlign = "left" | "center" | "right";
export type InvoiceTextTransform =
  | "none"
  | "uppercase"
  | "lowercase"
  | "capitalize";
export type InvoiceTextShadow = "none" | "soft" | "crisp" | "glow";

export interface InvoiceFontOption {
  id: InvoiceFontFamily;
  label: string;
  category: "Sans" | "Display" | "Serif" | "Script" | "Mono";
  cssFamily: string;
  sampleText: string;
}

export const INVOICE_FONT_CATALOG: readonly InvoiceFontOption[] = [
  {
    id: "manrope",
    label: "Manrope",
    category: "Sans",
    cssFamily: "var(--font-manrope), Manrope, Arial, sans-serif",
    sampleText: "Clean Geometric",
  },
  {
    id: "jakarta",
    label: "Plus Jakarta",
    category: "Sans",
    cssFamily: "var(--font-jakarta), 'Plus Jakarta Sans', sans-serif",
    sampleText: "Sharp Studio UI",
  },
  {
    id: "poppins",
    label: "Poppins",
    category: "Sans",
    cssFamily: "var(--font-poppins), Poppins, sans-serif",
    sampleText: "Modern Rounded",
  },
  {
    id: "space",
    label: "Space Grotesk",
    category: "Sans",
    cssFamily: "var(--font-space), 'Space Grotesk', sans-serif",
    sampleText: "Tech Agency",
  },
  {
    id: "oswald",
    label: "Oswald",
    category: "Display",
    cssFamily: "var(--font-oswald), Oswald, Impact, sans-serif",
    sampleText: "CONDENSED BOLD",
  },
  {
    id: "bebas",
    label: "Bebas Neue",
    category: "Display",
    cssFamily: "var(--font-bebas), 'Bebas Neue', Impact, sans-serif",
    sampleText: "POSTER HEADLINE",
  },
  {
    id: "fraunces",
    label: "Fraunces",
    category: "Serif",
    cssFamily: "var(--font-fraunces), Fraunces, Georgia, serif",
    sampleText: "Warm Editorial",
  },
  {
    id: "playfair",
    label: "Playfair Display",
    category: "Serif",
    cssFamily: "var(--font-playfair), 'Playfair Display', Georgia, serif",
    sampleText: "Luxury Atelier",
  },
  {
    id: "cormorant",
    label: "Cormorant",
    category: "Serif",
    cssFamily: "var(--font-cormorant), 'Cormorant Garamond', Georgia, serif",
    sampleText: "Refined Heritage",
  },
  {
    id: "cinzel",
    label: "Cinzel",
    category: "Serif",
    cssFamily: "var(--font-cinzel), Cinzel, Georgia, serif",
    sampleText: "ENGRAVED CREST",
  },
  {
    id: "dancing",
    label: "Dancing Script",
    category: "Script",
    cssFamily: "var(--font-dancing), 'Dancing Script', cursive",
    sampleText: "Signature Script",
  },
  {
    id: "caveat",
    label: "Caveat",
    category: "Script",
    cssFamily: "var(--font-caveat), Caveat, cursive",
    sampleText: "Handwritten Note",
  },
  {
    id: "mono",
    label: "DM Mono",
    category: "Mono",
    cssFamily: "var(--font-dm-mono), 'DM Mono', monospace",
    sampleText: "INV-2026 #001",
  },
] as const;

export function normalizeInvoiceFontId(
  family: InvoiceFontFamily | string | undefined
): InvoiceFontFamily {
  if (!family || family === "sans") return "manrope";
  if (family === "serif") return "fraunces";
  if ((INVOICE_FONT_IDS as readonly string[]).includes(family)) {
    return family as InvoiceFontFamily;
  }
  return "manrope";
}

export function resolveInvoiceFontCss(
  family: InvoiceFontFamily | string | undefined
): string {
  const normalized = normalizeInvoiceFontId(family);
  const found = INVOICE_FONT_CATALOG.find((f) => f.id === normalized);
  return (
    found?.cssFamily ?? "var(--font-manrope), Manrope, Arial, sans-serif"
  );
}

export function resolveInvoiceTextShadowCss(
  shadow: InvoiceTextShadow | undefined,
  accentColor: string
): string | undefined {
  if (shadow === "soft") return "0 2px 6px rgba(23, 20, 13, 0.18)";
  if (shadow === "crisp") return "2px 2px 0px rgba(23, 20, 13, 0.22)";
  if (shadow === "glow") return `0 0 12px ${normalizeHexColor(accentColor)}88`;
  return undefined;
}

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
  fontStyle?: "normal" | "italic";
  textDecoration?: "none" | "underline";
  textTransform?: InvoiceTextTransform;
  letterSpacing?: number;
  lineHeight?: number;
  textShadow?: InvoiceTextShadow;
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
  { label: "Your Role", token: "{{fromRole}}" },
  { label: "Your Info", token: "{{fromContactLines}}" },
  { label: "Client Name", token: "{{toName}}" },
  { label: "Client Info", token: "{{toContactLines}}" },
  { label: "Project Title", token: "{{projectTitle}}" },
  { label: "Project Dates", token: "{{projectDatesLine}}" },
  { label: "Agreed Fee", token: "{{agreedAmount}}" },
  { label: "Cash Paid", token: "{{paidAmount}}" },
  { label: "Discount", token: "{{discountAmount}}" },
  { label: "Due / Status", token: "{{outstandingAmount}}" },
  { label: "UPI Details", token: "{{upiContactLines}}" },
  { label: "Bank Details", token: "{{bankContactLines}}" },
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
