import {
  normalizeHexColor,
  type InvoiceCanvasBlock,
  type InvoiceCanvasBlockKind,
  type InvoiceFontFamily,
  type InvoiceTemplateStyleConfig,
} from "@/lib/invoice-templates";

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

function getLayoutFontProfile(layout: InvoiceTemplateStyleConfig["baseLayout"]): {
  display: InvoiceFontFamily;
  heading: InvoiceFontFamily;
  body: InvoiceFontFamily;
  mono: InvoiceFontFamily;
  signature: InvoiceFontFamily;
} {
  switch (layout) {
    case "banner":
      return {
        display: "oswald",
        heading: "jakarta",
        body: "manrope",
        mono: "mono",
        signature: "dancing",
      };
    case "minimal":
      return {
        display: "space",
        heading: "space",
        body: "manrope",
        mono: "mono",
        signature: "caveat",
      };
    case "framed":
      return {
        display: "cinzel",
        heading: "playfair",
        body: "cormorant",
        mono: "mono",
        signature: "dancing",
      };
    case "sidebar":
      return {
        display: "poppins",
        heading: "poppins",
        body: "jakarta",
        mono: "mono",
        signature: "caveat",
      };
    case "geometric":
      return {
        display: "bebas",
        heading: "space",
        body: "jakarta",
        mono: "mono",
        signature: "caveat",
      };
    case "classic":
      return {
        display: "playfair",
        heading: "playfair",
        body: "cormorant",
        mono: "mono",
        signature: "dancing",
      };
    case "compact":
      return {
        display: "poppins",
        heading: "poppins",
        body: "manrope",
        mono: "mono",
        signature: "caveat",
      };
    case "editorial":
    default:
      return {
        display: "fraunces",
        heading: "fraunces",
        body: "manrope",
        mono: "mono",
        signature: "dancing",
      };
  }
}

function makeTextBlock(
  overrides: Partial<InvoiceCanvasBlock> & {
    id: string;
    x: number;
    y: number;
    w: number;
    h: number;
    zIndex: number;
    content: string;
    accentColor: string;
  }
): InvoiceCanvasBlock {
  return {
    kind: "text",
    fontSize: 11.5,
    fontWeight: "normal",
    fontFamily: "manrope",
    fontStyle: "normal",
    textDecoration: "none",
    textTransform: "none",
    letterSpacing: 0,
    lineHeight: 1.38,
    textShadow: "none",
    textAlign: "left",
    textColor: "#17140D",
    bgColor: "transparent",
    borderColor: "transparent",
    borderWidth: 0,
    borderRadius: 0,
    padding: 2,
    opacity: 1,
    ...overrides,
  };
}

function makeShapeBlock(
  overrides: Partial<InvoiceCanvasBlock> & {
    id: string;
    x: number;
    y: number;
    w: number;
    h: number;
    zIndex: number;
    accentColor: string;
  }
): InvoiceCanvasBlock {
  return {
    kind: "shape",
    content: "",
    fontSize: 12,
    fontWeight: "normal",
    fontFamily: "manrope",
    fontStyle: "normal",
    textDecoration: "none",
    textTransform: "none",
    letterSpacing: 0,
    lineHeight: 1.38,
    textShadow: "none",
    textAlign: "left",
    textColor: "#17140D",
    bgColor: "transparent",
    borderColor: "transparent",
    borderWidth: 0,
    borderRadius: 0,
    padding: 0,
    opacity: 1,
    ...overrides,
  };
}

/**
 * Generates an atomic A4 (794 x 1123) Canva-style layout where EVERY label,
 * heading, value, and caption is an individually selectable & editable text box.
 */
export function buildCanvasBlocksFromStyle(
  style: InvoiceTemplateStyleConfig
): InvoiceCanvasBlock[] {
  const accent = normalizeHexColor(style.accentColor, "#B88E3D");
  const layout = style.baseLayout;
  const fonts = getLayoutFontProfile(layout);
  const isBanner = layout === "banner" || style.headerBg === "dark";
  const isMinimal = layout === "minimal";
  const isSidebar = layout === "sidebar";
  const isGeometric = layout === "geometric";
  const isClassic = layout === "classic";
  const isCompact = layout === "compact";
  const isIvory = (style.headerBg === "ivory" || isClassic) && !isBanner;

  const contentX = isSidebar ? 58 : 42;
  const contentW = isSidebar ? 694 : 710;
  const halfW = Math.floor((contentW - 20) / 2);
  const rightX = contentX + halfW + 20;

  const cardBg = isMinimal
    ? "transparent"
    : isCompact
      ? "#FFF9F7"
      : isGeometric
        ? "#F0FDFA"
        : isIvory
          ? "#FAF7F0"
          : "#F6F6F7";
  const cardBorder = isMinimal
    ? "#D4D4D8"
    : isCompact || isGeometric || isSidebar
      ? accent
      : "#DFD5C0";
  const radius = isMinimal || isClassic ? 0 : isGeometric || isCompact ? 12 : 8;
  const kpiDark = isGeometric;
  const kpiColW = Math.floor((contentW - 36) / 3);

  const blocks: InvoiceCanvasBlock[] = [
    ...(isSidebar
      ? [
          makeShapeBlock({
            id: "blk-left-ribbon",
            x: 0,
            y: 0,
            w: 22,
            h: 1123,
            zIndex: 0,
            bgColor: accent,
            accentColor: accent,
          }),
        ]
      : isCompact
        ? [
            makeShapeBlock({
              id: "blk-top-band",
              x: 0,
              y: 0,
              w: 794,
              h: 16,
              zIndex: 0,
              bgColor: accent,
              accentColor: accent,
            }),
          ]
        : []),

    // Header Card & Dividers
    makeShapeBlock({
      id: "blk-header-bg",
      x: contentX,
      y: 34,
      w: contentW,
      h: 112,
      zIndex: 1,
      bgColor: isBanner
        ? "#17140D"
        : isGeometric
          ? "#F8FAFC"
          : isIvory
            ? "#FAF7F0"
            : "transparent",
      accentColor: accent,
      borderColor: accent,
      borderWidth: isGeometric ? 1 : 0,
      borderRadius: radius,
    }),
    makeShapeBlock({
      id: "blk-header-rule",
      x: contentX,
      y: 146,
      w: contentW,
      h: isClassic ? 4 : 3,
      zIndex: 2,
      bgColor: accent,
      accentColor: accent,
    }),
    ...(isClassic
      ? [
          makeShapeBlock({
            id: "blk-header-rule-2",
            x: contentX,
            y: 152,
            w: contentW,
            h: 1,
            zIndex: 2,
            bgColor: accent,
            accentColor: accent,
            opacity: 0.65,
          }),
        ]
      : []),

    // Individual Header Text Elements
    makeTextBlock({
      id: "blk-brand-name",
      x: contentX + 16,
      y: 48,
      w: Math.floor(contentW * 0.56),
      h: 36,
      zIndex: 10,
      content: "{{fromName}}",
      fontSize: isClassic || layout === "framed" ? 24 : 22,
      fontWeight: "bold",
      fontFamily: fonts.heading,
      textColor: isBanner ? "#F2EEE6" : "#17140D",
      accentColor: accent,
    }),
    makeTextBlock({
      id: "blk-brand-role",
      x: contentX + 16,
      y: 86,
      w: Math.floor(contentW * 0.54),
      h: 26,
      zIndex: 10,
      content: "{{fromRole}}",
      fontSize: 12,
      fontWeight: "semibold",
      fontFamily: fonts.body,
      textColor: isBanner ? "#E7CF98" : accent,
      accentColor: accent,
    }),
    makeTextBlock({
      id: "blk-title-label",
      x: contentX + Math.floor(contentW * 0.58),
      y: 44,
      w: Math.floor(contentW * 0.4) - 10,
      h: 34,
      zIndex: 10,
      content: style.titleLabel || "INVOICE",
      fontSize: isGeometric ? 26 : 21,
      fontWeight: "bold",
      fontFamily: fonts.display,
      textTransform: "uppercase",
      letterSpacing: isGeometric ? 2 : 1.5,
      textAlign: "right",
      textColor: isBanner ? "#E7CF98" : accent,
      accentColor: accent,
    }),
    makeTextBlock({
      id: "blk-invoice-meta",
      x: contentX + Math.floor(contentW * 0.58),
      y: 80,
      w: Math.floor(contentW * 0.4) - 10,
      h: 58,
      zIndex: 10,
      content: "# {{invoiceNumber}}\nIssued: {{issuedDate}}\nDue: {{dueDate}}",
      fontSize: 11,
      fontWeight: "normal",
      fontFamily: fonts.mono,
      textAlign: "right",
      textColor: isBanner ? "#D6D0C4" : "#5C564A",
      accentColor: accent,
      lineHeight: 1.4,
    }),

    // FROM Card (Box shape + independent eyebrow, name, details texts)
    makeShapeBlock({
      id: "blk-from-bg",
      x: contentX,
      y: 170,
      w: halfW,
      h: 146,
      zIndex: 3,
      bgColor: cardBg,
      accentColor: accent,
      borderColor: cardBorder,
      borderWidth: isMinimal ? 1 : 1,
      borderRadius: radius,
    }),
    makeTextBlock({
      id: "blk-from-label",
      x: contentX + 14,
      y: 180,
      w: halfW - 28,
      h: 20,
      zIndex: 11,
      content: "FROM",
      fontSize: 9.5,
      fontWeight: "bold",
      fontFamily: fonts.mono,
      textTransform: "uppercase",
      letterSpacing: 1.5,
      textColor: accent,
      accentColor: accent,
    }),
    makeTextBlock({
      id: "blk-from-name",
      x: contentX + 14,
      y: 200,
      w: halfW - 28,
      h: 28,
      zIndex: 11,
      content: "{{fromName}}",
      fontSize: 14,
      fontWeight: "bold",
      fontFamily: fonts.heading,
      textColor: "#17140D",
      accentColor: accent,
    }),
    makeTextBlock({
      id: "blk-from-details",
      x: contentX + 14,
      y: 230,
      w: halfW - 28,
      h: 78,
      zIndex: 11,
      content: "{{fromContactLines}}",
      fontSize: 11,
      fontFamily: fonts.body,
      textColor: "#433E34",
      accentColor: accent,
      lineHeight: 1.45,
    }),

    // BILL TO Card (Box shape + independent eyebrow, name, details texts)
    makeShapeBlock({
      id: "blk-to-bg",
      x: rightX,
      y: 170,
      w: halfW,
      h: 146,
      zIndex: 3,
      bgColor: cardBg,
      accentColor: accent,
      borderColor: cardBorder,
      borderWidth: 1,
      borderRadius: radius,
    }),
    makeTextBlock({
      id: "blk-to-label",
      x: rightX + 14,
      y: 180,
      w: halfW - 28,
      h: 20,
      zIndex: 12,
      content: "BILL TO",
      fontSize: 9.5,
      fontWeight: "bold",
      fontFamily: fonts.mono,
      textTransform: "uppercase",
      letterSpacing: 1.5,
      textColor: accent,
      accentColor: accent,
    }),
    makeTextBlock({
      id: "blk-to-name",
      x: rightX + 14,
      y: 200,
      w: halfW - 28,
      h: 28,
      zIndex: 12,
      content: "{{toName}}",
      fontSize: 14,
      fontWeight: "bold",
      fontFamily: fonts.heading,
      textColor: "#17140D",
      accentColor: accent,
    }),
    makeTextBlock({
      id: "blk-to-details",
      x: rightX + 14,
      y: 230,
      w: halfW - 28,
      h: 78,
      zIndex: 12,
      content: "{{toContactLines}}",
      fontSize: 11,
      fontFamily: fonts.body,
      textColor: "#433E34",
      accentColor: accent,
      lineHeight: 1.45,
    }),

    // ENGAGEMENT / PROJECT SCOPE Card
    makeShapeBlock({
      id: "blk-scope-bg",
      x: contentX,
      y: 334,
      w: contentW,
      h: 108,
      zIndex: 4,
      bgColor: "#FFFFFF",
      accentColor: accent,
      borderColor: cardBorder,
      borderWidth: 1,
      borderRadius: radius,
    }),
    makeShapeBlock({
      id: "blk-scope-bar",
      x: contentX,
      y: 334,
      w: 5,
      h: 108,
      zIndex: 5,
      bgColor: accent,
      accentColor: accent,
    }),
    makeTextBlock({
      id: "blk-scope-label",
      x: contentX + 18,
      y: 344,
      w: contentW - 34,
      h: 20,
      zIndex: 13,
      content: "ENGAGEMENT",
      fontSize: 9.5,
      fontWeight: "bold",
      fontFamily: fonts.mono,
      textTransform: "uppercase",
      letterSpacing: 1.5,
      textColor: accent,
      accentColor: accent,
    }),
    makeTextBlock({
      id: "blk-scope-title",
      x: contentX + 18,
      y: 364,
      w: contentW - 34,
      h: 26,
      zIndex: 13,
      content: "{{projectTitle}}",
      fontSize: 15,
      fontWeight: "bold",
      fontFamily: fonts.heading,
      textColor: "#17140D",
      accentColor: accent,
    }),
    makeTextBlock({
      id: "blk-scope-desc",
      x: contentX + 18,
      y: 392,
      w: contentW - 34,
      h: 24,
      zIndex: 13,
      content: "{{projectDescription}}",
      fontSize: 11,
      fontFamily: fonts.body,
      textColor: "#433E34",
      accentColor: accent,
    }),
    makeTextBlock({
      id: "blk-scope-dates",
      x: contentX + 18,
      y: 416,
      w: contentW - 34,
      h: 22,
      zIndex: 13,
      content: "{{projectDatesLine}}",
      fontSize: 10,
      fontFamily: fonts.mono,
      textColor: "#6E685C",
      accentColor: accent,
    }),

    // FINANCIAL KPIs (Every single heading & value individually editable!)
    makeShapeBlock({
      id: "blk-kpis-bg",
      x: contentX,
      y: 460,
      w: contentW,
      h: 82,
      zIndex: 4,
      bgColor: kpiDark ? "#0F172A" : cardBg,
      accentColor: accent,
      borderColor: kpiDark ? "#0F172A" : cardBorder,
      borderWidth: isGeometric ? 2 : 1,
      borderRadius: radius,
    }),
    makeTextBlock({
      id: "blk-kpi-1-label",
      x: contentX + 16,
      y: 472,
      w: kpiColW,
      h: 20,
      zIndex: 14,
      content: "AGREED FEE",
      fontSize: 9.5,
      fontWeight: "bold",
      fontFamily: fonts.mono,
      textTransform: "uppercase",
      letterSpacing: 1.2,
      textColor: kpiDark ? "#94A3B8" : accent,
      accentColor: accent,
    }),
    makeTextBlock({
      id: "blk-kpi-1-val",
      x: contentX + 16,
      y: 494,
      w: kpiColW,
      h: 34,
      zIndex: 14,
      content: "{{agreedAmount}}",
      fontSize: 16,
      fontWeight: "bold",
      fontFamily: fonts.heading,
      textColor: kpiDark ? "#FFFFFF" : "#17140D",
      accentColor: accent,
    }),
    makeTextBlock({
      id: "blk-kpi-2-label",
      x: contentX + 18 + kpiColW,
      y: 472,
      w: kpiColW,
      h: 20,
      zIndex: 14,
      content: "CASH PAID",
      fontSize: 9.5,
      fontWeight: "bold",
      fontFamily: fonts.mono,
      textTransform: "uppercase",
      letterSpacing: 1.2,
      textColor: kpiDark ? "#94A3B8" : accent,
      accentColor: accent,
    }),
    makeTextBlock({
      id: "blk-kpi-2-val",
      x: contentX + 18 + kpiColW,
      y: 494,
      w: kpiColW,
      h: 34,
      zIndex: 14,
      content: "{{paidAmount}}",
      fontSize: 16,
      fontWeight: "bold",
      fontFamily: fonts.heading,
      textColor: kpiDark ? "#6EE7B7" : "#2D6A4F",
      accentColor: accent,
    }),
    makeTextBlock({
      id: "blk-kpi-3-label",
      x: contentX + 20 + kpiColW * 2,
      y: 472,
      w: kpiColW,
      h: 20,
      zIndex: 14,
      content: "BALANCE",
      fontSize: 9.5,
      fontWeight: "bold",
      fontFamily: fonts.mono,
      textTransform: "uppercase",
      letterSpacing: 1.2,
      textColor: kpiDark ? "#94A3B8" : accent,
      accentColor: accent,
    }),
    makeTextBlock({
      id: "blk-kpi-3-val",
      x: contentX + 20 + kpiColW * 2,
      y: 494,
      w: kpiColW,
      h: 34,
      zIndex: 14,
      content: "{{outstandingAmount}}",
      fontSize: 16,
      fontWeight: "bold",
      fontFamily: fonts.heading,
      textColor: kpiDark ? "#FCA5A5" : "#B84A32",
      accentColor: accent,
    }),

    // Payment History Table (auto-collapses cleanly when OFF)
    {
      id: "blk-pay-table",
      kind: "payment-table",
      x: contentX,
      y: 560,
      w: contentW,
      h: 192,
      zIndex: 9,
      content: "",
      fontSize: 11,
      fontWeight: "normal",
      fontFamily: fonts.body,
      fontStyle: "normal",
      textDecoration: "none",
      textTransform: "none",
      letterSpacing: 0,
      lineHeight: 1.38,
      textShadow: "none",
      textAlign: "left",
      textColor: "#17140D",
      bgColor: "#FFFFFF",
      accentColor: accent,
      borderColor: cardBorder,
      borderWidth: 1,
      borderRadius: radius,
      padding: 10,
      opacity: 1,
    },

    // Payment Methods (UPI / Bank individually editable texts over card)
    makeShapeBlock({
      id: "blk-pay-method-bg",
      x: contentX,
      y: 770,
      w: contentW,
      h: 122,
      zIndex: 4,
      bgColor: cardBg,
      accentColor: accent,
      borderColor: cardBorder,
      borderWidth: 1,
      borderRadius: radius,
    }),
    makeTextBlock({
      id: "blk-pay-method-upi-label",
      x: contentX + 16,
      y: 782,
      w: halfW - 12,
      h: 20,
      zIndex: 15,
      content: "PAY VIA UPI",
      fontSize: 9.5,
      fontWeight: "bold",
      fontFamily: fonts.mono,
      textTransform: "uppercase",
      letterSpacing: 1.3,
      textColor: accent,
      accentColor: accent,
    }),
    makeTextBlock({
      id: "blk-pay-method-upi-body",
      x: contentX + 16,
      y: 804,
      w: halfW - 12,
      h: 78,
      zIndex: 15,
      content: "{{upiContactLines}}",
      fontSize: 11,
      fontFamily: fonts.body,
      textColor: "#26231D",
      accentColor: accent,
      lineHeight: 1.48,
    }),
    makeTextBlock({
      id: "blk-pay-method-bank-label",
      x: rightX + 4,
      y: 782,
      w: halfW - 12,
      h: 20,
      zIndex: 15,
      content: "BANK TRANSFER DETAILS",
      fontSize: 9.5,
      fontWeight: "bold",
      fontFamily: fonts.mono,
      textTransform: "uppercase",
      letterSpacing: 1.3,
      textColor: accent,
      accentColor: accent,
    }),
    makeTextBlock({
      id: "blk-pay-method-bank-body",
      x: rightX + 4,
      y: 804,
      w: halfW - 12,
      h: 78,
      zIndex: 15,
      content: "{{bankContactLines}}",
      fontSize: 11,
      fontFamily: fonts.body,
      textColor: "#26231D",
      accentColor: accent,
      lineHeight: 1.48,
    }),

    // Notes & Signature
    makeTextBlock({
      id: "blk-terms-label",
      x: contentX,
      y: 916,
      w: Math.floor(contentW * 0.6),
      h: 20,
      zIndex: 16,
      content: "NOTES & TERMS",
      fontSize: 9.5,
      fontWeight: "bold",
      fontFamily: fonts.mono,
      textTransform: "uppercase",
      letterSpacing: 1.3,
      textColor: accent,
      accentColor: accent,
    }),
    makeTextBlock({
      id: "blk-terms-body",
      x: contentX,
      y: 938,
      w: Math.floor(contentW * 0.6),
      h: 82,
      zIndex: 16,
      content: "{{termsNote}}",
      fontSize: 10.5,
      fontFamily: fonts.body,
      textColor: "#5C564A",
      accentColor: accent,
      lineHeight: 1.45,
    }),
    makeShapeBlock({
      id: "blk-sig-line",
      x: contentX + contentW - 220,
      y: 966,
      w: 220,
      h: 2,
      zIndex: 16,
      bgColor: accent,
      accentColor: accent,
    }),
    makeTextBlock({
      id: "blk-sig-label",
      x: contentX + contentW - 220,
      y: 974,
      w: 220,
      h: 32,
      zIndex: 16,
      content: style.signatureLabel || "Authorized Signature",
      fontSize: 13,
      fontWeight: "semibold",
      fontFamily: fonts.signature,
      textAlign: "center",
      textColor: "#433E34",
      accentColor: accent,
    }),

    // Full-Page Anchored Footer
    makeShapeBlock({
      id: "blk-footer-rule",
      x: contentX,
      y: 1044,
      w: contentW,
      h: 1,
      zIndex: 8,
      bgColor: cardBorder,
      accentColor: accent,
    }),
    makeTextBlock({
      id: "blk-footer-left",
      x: contentX,
      y: 1054,
      w: halfW,
      h: 26,
      zIndex: 17,
      content: "{{fromName}}",
      fontSize: 10,
      fontFamily: fonts.body,
      textColor: "#6E685C",
      accentColor: accent,
    }),
    makeTextBlock({
      id: "blk-footer-right",
      x: rightX,
      y: 1054,
      w: halfW,
      h: 26,
      zIndex: 17,
      content: "{{statusLabel}}",
      fontSize: 10,
      fontWeight: "bold",
      fontFamily: fonts.mono,
      textAlign: "right",
      textColor: accent,
      accentColor: accent,
    }),
  ];

  return blocks;
}

/**
 * Splits any legacy composite block (party-from, party-to, scope, kpi-summary,
 * payment-method, signature) into separate editable text + card blocks in-place.
 */
export function ungroupCompositeCanvasBlock(
  block: InvoiceCanvasBlock
): InvoiceCanvasBlock[] | null {
  const accent = normalizeHexColor(block.accentColor, "#B88E3D");
  const baseZ = block.zIndex ?? 10;

  if (block.kind === "party-from" || block.kind === "party-to") {
    const isFrom = block.kind === "party-from";
    return [
      makeShapeBlock({
        id: makeId("box"),
        x: block.x,
        y: block.y,
        w: block.w,
        h: block.h,
        zIndex: Math.max(1, baseZ),
        bgColor: block.bgColor === "transparent" ? "#FAF7F0" : block.bgColor,
        borderColor: block.borderColor || "#DFD5C0",
        borderWidth: block.borderWidth || 1,
        borderRadius: block.borderRadius || 8,
        accentColor: accent,
      }),
      makeTextBlock({
        id: makeId("txt"),
        x: block.x + 14,
        y: block.y + 10,
        w: Math.max(80, block.w - 28),
        h: 20,
        zIndex: baseZ + 2,
        content: isFrom ? "FROM" : "BILL TO",
        fontSize: 9.5,
        fontWeight: "bold",
        fontFamily: "mono",
        textTransform: "uppercase",
        letterSpacing: 1.4,
        textColor: accent,
        accentColor: accent,
      }),
      makeTextBlock({
        id: makeId("txt"),
        x: block.x + 14,
        y: block.y + 30,
        w: Math.max(80, block.w - 28),
        h: 26,
        zIndex: baseZ + 2,
        content: isFrom ? "{{fromName}}" : "{{toName}}",
        fontSize: block.fontSize + 2,
        fontWeight: "bold",
        fontFamily: block.fontFamily,
        textColor: block.textColor || "#17140D",
        accentColor: accent,
      }),
      makeTextBlock({
        id: makeId("txt"),
        x: block.x + 14,
        y: block.y + 58,
        w: Math.max(80, block.w - 28),
        h: Math.max(36, block.h - 68),
        zIndex: baseZ + 2,
        content: isFrom ? "{{fromContactLines}}" : "{{toContactLines}}",
        fontSize: Math.max(10, block.fontSize - 1),
        fontFamily: block.fontFamily,
        textColor: "#433E34",
        accentColor: accent,
        lineHeight: 1.45,
      }),
    ];
  }

  if (block.kind === "scope") {
    return [
      makeShapeBlock({
        id: makeId("box"),
        x: block.x,
        y: block.y,
        w: block.w,
        h: block.h,
        zIndex: Math.max(1, baseZ),
        bgColor: block.bgColor === "transparent" ? "#FFFFFF" : block.bgColor,
        borderColor: block.borderColor || "#DFD5C0",
        borderWidth: block.borderWidth || 1,
        borderRadius: block.borderRadius || 8,
        accentColor: accent,
      }),
      makeTextBlock({
        id: makeId("txt"),
        x: block.x + 16,
        y: block.y + 10,
        w: Math.max(120, block.w - 32),
        h: 18,
        zIndex: baseZ + 2,
        content: "ENGAGEMENT",
        fontSize: 9.5,
        fontWeight: "bold",
        fontFamily: "mono",
        textTransform: "uppercase",
        letterSpacing: 1.4,
        textColor: accent,
        accentColor: accent,
      }),
      makeTextBlock({
        id: makeId("txt"),
        x: block.x + 16,
        y: block.y + 28,
        w: Math.max(120, block.w - 32),
        h: 26,
        zIndex: baseZ + 2,
        content: "{{projectTitle}}",
        fontSize: block.fontSize + 3,
        fontWeight: "bold",
        fontFamily: block.fontFamily,
        textColor: block.textColor || "#17140D",
        accentColor: accent,
      }),
      makeTextBlock({
        id: makeId("txt"),
        x: block.x + 16,
        y: block.y + 56,
        w: Math.max(120, block.w - 32),
        h: Math.max(24, block.h - 62),
        zIndex: baseZ + 2,
        content: "{{projectDescription}}\n{{projectDatesLine}}",
        fontSize: Math.max(10, block.fontSize - 1),
        fontFamily: block.fontFamily,
        textColor: "#433E34",
        accentColor: accent,
        lineHeight: 1.4,
      }),
    ];
  }

  if (block.kind === "kpi-summary") {
    const colW = Math.max(80, Math.floor((block.w - 32) / 3));
    return [
      makeShapeBlock({
        id: makeId("box"),
        x: block.x,
        y: block.y,
        w: block.w,
        h: block.h,
        zIndex: Math.max(1, baseZ),
        bgColor: block.bgColor === "transparent" ? "#FAF7F0" : block.bgColor,
        borderColor: block.borderColor || "#DFD5C0",
        borderWidth: block.borderWidth || 1,
        borderRadius: block.borderRadius || 8,
        accentColor: accent,
      }),
      makeTextBlock({
        id: makeId("txt"),
        x: block.x + 14,
        y: block.y + 10,
        w: colW,
        h: 18,
        zIndex: baseZ + 2,
        content: "AGREED FEE",
        fontSize: 9.5,
        fontWeight: "bold",
        fontFamily: "mono",
        textTransform: "uppercase",
        letterSpacing: 1.2,
        textColor: accent,
        accentColor: accent,
      }),
      makeTextBlock({
        id: makeId("txt"),
        x: block.x + 14,
        y: block.y + 30,
        w: colW,
        h: 32,
        zIndex: baseZ + 2,
        content: "{{agreedAmount}}",
        fontSize: Math.max(14, block.fontSize + 2),
        fontWeight: "bold",
        fontFamily: block.fontFamily,
        textColor: "#17140D",
        accentColor: accent,
      }),
      makeTextBlock({
        id: makeId("txt"),
        x: block.x + 16 + colW,
        y: block.y + 10,
        w: colW,
        h: 18,
        zIndex: baseZ + 2,
        content: "CASH PAID",
        fontSize: 9.5,
        fontWeight: "bold",
        fontFamily: "mono",
        textTransform: "uppercase",
        letterSpacing: 1.2,
        textColor: accent,
        accentColor: accent,
      }),
      makeTextBlock({
        id: makeId("txt"),
        x: block.x + 16 + colW,
        y: block.y + 30,
        w: colW,
        h: 32,
        zIndex: baseZ + 2,
        content: "{{paidAmount}}",
        fontSize: Math.max(14, block.fontSize + 2),
        fontWeight: "bold",
        fontFamily: block.fontFamily,
        textColor: "#2D6A4F",
        accentColor: accent,
      }),
      makeTextBlock({
        id: makeId("txt"),
        x: block.x + 18 + colW * 2,
        y: block.y + 10,
        w: colW,
        h: 18,
        zIndex: baseZ + 2,
        content: "BALANCE",
        fontSize: 9.5,
        fontWeight: "bold",
        fontFamily: "mono",
        textTransform: "uppercase",
        letterSpacing: 1.2,
        textColor: accent,
        accentColor: accent,
      }),
      makeTextBlock({
        id: makeId("txt"),
        x: block.x + 18 + colW * 2,
        y: block.y + 30,
        w: colW,
        h: 32,
        zIndex: baseZ + 2,
        content: "{{outstandingAmount}}",
        fontSize: Math.max(14, block.fontSize + 2),
        fontWeight: "bold",
        fontFamily: block.fontFamily,
        textColor: "#B84A32",
        accentColor: accent,
      }),
    ];
  }

  if (block.kind === "payment-method") {
    const half = Math.max(100, Math.floor((block.w - 36) / 2));
    return [
      makeShapeBlock({
        id: makeId("box"),
        x: block.x,
        y: block.y,
        w: block.w,
        h: block.h,
        zIndex: Math.max(1, baseZ),
        bgColor: block.bgColor === "transparent" ? "#FAF7F0" : block.bgColor,
        borderColor: block.borderColor || "#DFD5C0",
        borderWidth: block.borderWidth || 1,
        borderRadius: block.borderRadius || 8,
        accentColor: accent,
      }),
      makeTextBlock({
        id: makeId("txt"),
        x: block.x + 14,
        y: block.y + 12,
        w: half,
        h: 20,
        zIndex: baseZ + 2,
        content: "PAY VIA UPI",
        fontSize: 9.5,
        fontWeight: "bold",
        fontFamily: "mono",
        textTransform: "uppercase",
        letterSpacing: 1.2,
        textColor: accent,
        accentColor: accent,
      }),
      makeTextBlock({
        id: makeId("txt"),
        x: block.x + 14,
        y: block.y + 34,
        w: half,
        h: Math.max(40, block.h - 44),
        zIndex: baseZ + 2,
        content: "{{upiContactLines}}",
        fontSize: Math.max(10.5, block.fontSize - 1),
        fontFamily: block.fontFamily,
        textColor: "#26231D",
        accentColor: accent,
        lineHeight: 1.45,
      }),
      makeTextBlock({
        id: makeId("txt"),
        x: block.x + 22 + half,
        y: block.y + 12,
        w: half,
        h: 20,
        zIndex: baseZ + 2,
        content: "BANK TRANSFER DETAILS",
        fontSize: 9.5,
        fontWeight: "bold",
        fontFamily: "mono",
        textTransform: "uppercase",
        letterSpacing: 1.2,
        textColor: accent,
        accentColor: accent,
      }),
      makeTextBlock({
        id: makeId("txt"),
        x: block.x + 22 + half,
        y: block.y + 34,
        w: half,
        h: Math.max(40, block.h - 44),
        zIndex: baseZ + 2,
        content: "{{bankContactLines}}",
        fontSize: Math.max(10.5, block.fontSize - 1),
        fontFamily: block.fontFamily,
        textColor: "#26231D",
        accentColor: accent,
        lineHeight: 1.45,
      }),
    ];
  }

  if (block.kind === "signature") {
    return [
      makeShapeBlock({
        id: makeId("line"),
        x: block.x,
        y: Math.round(block.y + block.h * 0.52),
        w: block.w,
        h: 2,
        zIndex: baseZ + 1,
        bgColor: accent,
        accentColor: accent,
      }),
      makeTextBlock({
        id: makeId("txt"),
        x: block.x,
        y: Math.round(block.y + block.h * 0.58),
        w: block.w,
        h: 28,
        zIndex: baseZ + 2,
        content: block.content || "Authorized Signature",
        fontSize: 13,
        fontWeight: "semibold",
        fontFamily: "dancing",
        textAlign: "center",
        textColor: block.textColor || "#433E34",
        accentColor: accent,
      }),
    ];
  }

  return null;
}

export function createNewCanvasBlock(
  kind: InvoiceCanvasBlockKind,
  accentColor: string,
  maxZ: number
): InvoiceCanvasBlock {
  const accent = normalizeHexColor(accentColor, "#B88E3D");
  const base: InvoiceCanvasBlock = {
    id: makeId(kind),
    kind,
    x: 64,
    y: 120,
    w: 280,
    h: 76,
    zIndex: maxZ + 1,
    content: "",
    fontSize: 13,
    fontWeight: "normal",
    fontFamily: "sans",
    textAlign: "left",
    textColor: "#17140D",
    bgColor: "#FAF7F0",
    accentColor: accent,
    borderColor: "#DFD5C0",
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    opacity: 1,
  };

  if (kind === "text") {
    return {
      ...base,
      content: "Custom Text\nEdit me or insert {{clientName}}",
      bgColor: "transparent",
      borderWidth: 0,
      fontSize: 14,
      fontWeight: "semibold",
    };
  }
  if (kind === "shape") {
    return {
      ...base,
      w: 360,
      h: 6,
      y: 160,
      bgColor: accent,
      borderWidth: 0,
      borderRadius: 2,
      padding: 0,
    };
  }
  if (kind === "party-from" || kind === "party-to") {
    return { ...base, w: 340, h: 136 };
  }
  if (kind === "scope" || kind === "kpi-summary") {
    return { ...base, w: 680, h: 90 };
  }
  if (kind === "payment-table") {
    return { ...base, w: 680, h: 200, bgColor: "#FFFFFF" };
  }
  if (kind === "payment-method") {
    return { ...base, w: 680, h: 124 };
  }
  if (kind === "signature") {
    return {
      ...base,
      w: 220,
      h: 70,
      content: "Authorized Signature",
      bgColor: "transparent",
      textAlign: "center",
      borderColor: accent,
    };
  }
  return base;
}

export function buildLetterheadCanvasBlocks(
  accentColor: string
): InvoiceCanvasBlock[] {
  const accent = normalizeHexColor(accentColor, "#B88E3D");
  const makeOverlay = (
    id: string,
    x: number,
    y: number,
    w: number,
    h: number,
    content: string,
    fontSize = 13,
    fontWeight: "normal" | "semibold" | "bold" = "semibold",
    textAlign: "left" | "center" | "right" = "left"
  ): InvoiceCanvasBlock => ({
    id,
    kind: "text",
    x,
    y,
    w,
    h,
    zIndex: 10,
    content,
    fontSize,
    fontWeight,
    fontFamily: "sans",
    textAlign,
    textColor: "#17140D",
    bgColor: "transparent",
    accentColor: accent,
    borderColor: "transparent",
    borderWidth: 0,
    borderRadius: 0,
    padding: 4,
    opacity: 1,
  });

  return [
    makeOverlay("lh-inv-meta", 470, 110, 270, 74, "# {{invoiceNumber}}\nDate: {{issuedDate}}\nDue: {{dueDate}}", 12, "semibold", "right"),
    makeOverlay("lh-bill-to", 56, 220, 340, 108, "Bill To:\n{{toName}}\n{{toCompany}}\n{{toEmail}} {{toPhone}}\n{{toAddress}}", 12, "normal", "left"),
    makeOverlay("lh-from", 420, 220, 320, 108, "From:\n{{fromName}}\n{{fromEmail}} {{fromPhone}}\n{{fromAddress}}", 12, "normal", "right"),
    makeOverlay("lh-project", 56, 360, 684, 70, "{{projectTitle}}\n{{projectDescription}}", 13, "bold", "left"),
    makeOverlay("lh-totals", 56, 460, 684, 60, "Total Fee: {{agreedAmount}}   |   Paid: {{paidAmount}}   |   Due: {{outstandingAmount}}", 13, "bold", "left"),
    makeOverlay("lh-upi", 56, 860, 684, 72, "Pay via UPI: {{upiId}}   |   Bank: {{bankDetails}}", 11.5, "normal", "left"),
  ];
}

export function compactVisibleCanvasBlocks(
  blocks: InvoiceCanvasBlock[],
  options: {
    showPaymentTable: boolean;
    showPaymentMethod: boolean;
    showProjectScope?: boolean;
    showSignatureLine?: boolean;
    hasBgImage?: boolean;
  }
): InvoiceCanvasBlock[] {
  const hiddenIds = new Set<string>();
  const hiddenBands: Array<{ top: number; bottom: number }> = [];

  for (const b of blocks) {
    const isPayTable =
      b.kind === "payment-table" || b.id.startsWith("blk-pay-table");
    const isPayMethod =
      b.kind === "payment-method" || b.id.startsWith("blk-pay-method");
    const isScope = b.kind === "scope" || b.id.startsWith("blk-scope");
    const isSignature = b.kind === "signature" || b.id.startsWith("blk-sig");

    const isHidden =
      (isPayTable && !options.showPaymentTable) ||
      (isPayMethod && !options.showPaymentMethod) ||
      (isScope && options.showProjectScope === false) ||
      (isSignature && options.showSignatureLine === false);

    if (isHidden) {
      hiddenIds.add(b.id);
      hiddenBands.push({ top: b.y, bottom: b.y + b.h });
    }
  }

  const visibleBlocks = blocks.filter((b) => !hiddenIds.has(b.id));

  // If using a custom letterhead background image, preserve exact user placements
  if (options.hasBgImage || hiddenBands.length === 0) {
    return visibleBlocks;
  }

  // Filter out bands that share horizontal space with visible non-decorative blocks (e.g. signature beside terms)
  const sortedRawBands = hiddenBands
    .filter((band) => {
      const hasSideBySideSibling = visibleBlocks.some((vb) => {
        if (vb.h >= 600) return false;
        const vbBottom = vb.y + vb.h;
        return vb.y < band.bottom - 6 && vbBottom > band.top + 6;
      });
      return !hasSideBySideSibling;
    })
    .sort((a, b) => a.top - b.top);

  if (sortedRawBands.length === 0) {
    return visibleBlocks;
  }

  // Merge overlapping/nested vertical bands (e.g. blk-pay-method-bg + child label/body texts)
  const mergedBands: Array<{ top: number; bottom: number }> = [];
  for (const band of sortedRawBands) {
    const prev = mergedBands[mergedBands.length - 1];
    if (prev && band.top <= prev.bottom + 8) {
      prev.bottom = Math.max(prev.bottom, band.bottom);
    } else {
      mergedBands.push({ top: band.top, bottom: band.bottom });
    }
  }

  return visibleBlocks.map((block) => {
    if (block.h >= 600) return block;
    let totalShift = 0;
    for (const band of mergedBands) {
      if (block.y >= band.bottom - 6) {
        const belowYs = blocks
          .filter((b) => !hiddenIds.has(b.id) && b.h < 600 && b.y >= band.bottom - 6)
          .map((b) => b.y);
        const minBelowY =
          belowYs.length > 0 ? Math.min(...belowYs) : band.bottom + 16;
        const gap = Math.max(8, Math.min(26, minBelowY - band.bottom));
        totalShift += (band.bottom - band.top) + gap;
      }
    }
    return totalShift > 0
      ? { ...block, y: Math.max(16, block.y - totalShift) }
      : block;
  });
}

export function resolveInvoiceTokens(
  templateText: string,
  tokens: Record<string, string>
): string {
  return templateText.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_match, key) => {
    return tokens[key] ?? "";
  });
}

export const AI_TEMPLATE_CONVERTER_PROMPT = `Convert my attached/pasted invoice design into a single self-contained A4 HTML template for FreelanceFlow.
Requirements:
1. Root container: <div style="width:794px;min-height:1123px;box-sizing:border-box;background:#ffffff;color:#17140D;font-family:Arial,sans-serif;padding:38px;">...</div>
2. Use ONLY inline CSS or a single <style> block inside it (no external CSS frameworks like Tailwind, no JavaScript). Use exact hex colors matching my design.
3. Map dynamic fields using these exact placeholders:
   - Invoice Meta: {{invoiceNumber}}, {{issuedDate}}, {{dueDate}}
   - From (Seller): {{fromName}}, {{fromRole}}, {{fromEmail}}, {{fromPhone}}, {{fromAddress}}, {{fromTaxId}}
   - To (Client): {{toName}}, {{toCompany}}, {{toEmail}}, {{toPhone}}, {{toAddress}}, {{toTaxId}}
   - Project: {{projectTitle}}, {{projectDescription}}, {{projectStatus}}, {{startDate}}, {{deadline}}
   - Totals: {{agreedAmount}}, {{paidAmount}}, {{discountAmount}}, {{outstandingAmount}}, {{statusLabel}}
   - Payment Instructions: {{paymentMethodHtml}} (or individual {{upiId}}, {{upiPayee}}, {{accountHolder}}, {{bankName}}, {{accountNumber}}, {{ifscCode}}, {{bankBranch}})
   - Conditional Payment History (ONLY shown when toggled ON):
     {{#if showPaymentHistory}}{{paymentHistoryTable}}{{/if}}
   - Notes: {{termsNote}}
4. Output ONLY the clean HTML + CSS code block so I can paste it directly into FreelanceFlow -> Generate Invoice -> Import Template.`;

export const JSON_TEMPLATE_FORMAT_EXAMPLE = `{
  "name": "My Custom Studio Bill",
  "canvasPageBg": "#FFFFFF",
  "canvasBorderColor": "#B88E3D",
  "canvasBorderWidth": 0,
  "blocks": [
    {
      "id": "title-1",
      "kind": "text",
      "x": 42, "y": 40, "w": 400, "h": 80, "zIndex": 1,
      "content": "{{fromName}}\\n{{fromRole}}",
      "fontSize": 22, "fontWeight": "bold", "fontFamily": "serif",
      "textAlign": "left", "textColor": "#17140D", "bgColor": "transparent",
      "accentColor": "#B88E3D", "borderColor": "transparent",
      "borderWidth": 0, "borderRadius": 0, "padding": 4, "opacity": 1
    }
  ]
}`;
