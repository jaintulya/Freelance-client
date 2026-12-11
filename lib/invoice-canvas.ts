import {
  normalizeHexColor,
  type InvoiceCanvasBlock,
  type InvoiceCanvasBlockKind,
  type InvoiceTemplateStyleConfig,
} from "@/lib/invoice-templates";

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Generates an editable A4 (794 x 1123) Canva-style block layout derived from the active template style.
 */
export function buildCanvasBlocksFromStyle(
  style: InvoiceTemplateStyleConfig
): InvoiceCanvasBlock[] {
  const accent = normalizeHexColor(style.accentColor, "#B88E3D");
  const layout = style.baseLayout;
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

  const blocks: InvoiceCanvasBlock[] = [
    // Sidebar ribbon OR top accent bar for compact
    ...(isSidebar
      ? [
          {
            id: "blk-left-ribbon",
            kind: "shape" as const,
            x: 0,
            y: 0,
            w: 22,
            h: 1123,
            zIndex: 0,
            content: "",
            fontSize: 12,
            fontWeight: "normal" as const,
            fontFamily: "sans" as const,
            textAlign: "left" as const,
            textColor: "#FFFFFF",
            bgColor: accent,
            accentColor: accent,
            borderColor: "transparent",
            borderWidth: 0,
            borderRadius: 0,
            padding: 0,
            opacity: 1,
          },
        ]
      : isCompact
        ? [
            {
              id: "blk-top-band",
              kind: "shape" as const,
              x: 0,
              y: 0,
              w: 794,
              h: 16,
              zIndex: 0,
              content: "",
              fontSize: 12,
              fontWeight: "normal" as const,
              fontFamily: "sans" as const,
              textAlign: "left" as const,
              textColor: "#FFFFFF",
              bgColor: accent,
              accentColor: accent,
              borderColor: "transparent",
              borderWidth: 0,
              borderRadius: 0,
              padding: 0,
              opacity: 1,
            },
          ]
        : []),
    {
      id: "blk-header-bg",
      kind: "shape",
      x: contentX,
      y: 38,
      w: contentW,
      h: isClassic ? 104 : 112,
      zIndex: 1,
      content: "",
      fontSize: 12,
      fontWeight: "normal",
      fontFamily: "sans",
      textAlign: "left",
      textColor: "#17140D",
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
      padding: 0,
      opacity: 1,
    },
    {
      id: "blk-header-rule",
      kind: "shape",
      x: contentX,
      y: isClassic ? 142 : 148,
      w: contentW,
      h: isClassic ? 4 : 3,
      zIndex: 2,
      content: "",
      fontSize: 10,
      fontWeight: "normal",
      fontFamily: "sans",
      textAlign: "left",
      textColor: accent,
      bgColor: accent,
      accentColor: accent,
      borderColor: "transparent",
      borderWidth: 0,
      borderRadius: 0,
      padding: 0,
      opacity: 1,
    },
    ...(isClassic
      ? [
          {
            id: "blk-header-rule-2",
            kind: "shape" as const,
            x: contentX,
            y: 149,
            w: contentW,
            h: 1,
            zIndex: 2,
            content: "",
            fontSize: 10,
            fontWeight: "normal" as const,
            fontFamily: "sans" as const,
            textAlign: "left" as const,
            textColor: accent,
            bgColor: accent,
            accentColor: accent,
            borderColor: "transparent",
            borderWidth: 0,
            borderRadius: 0,
            padding: 0,
            opacity: 0.65,
          },
        ]
      : []),
    {
      id: "blk-brand-name",
      kind: "text",
      x: contentX + 14,
      y: 52,
      w: Math.floor(contentW * 0.56),
      h: 78,
      zIndex: 3,
      content: "{{fromName}}\n{{fromRole}}",
      fontSize: isClassic ? 23 : 21,
      fontWeight: "bold",
      fontFamily: isMinimal || isGeometric ? "sans" : "serif",
      textAlign: "left",
      textColor: isBanner ? "#F2EEE6" : "#17140D",
      bgColor: "transparent",
      accentColor: accent,
      borderColor: "transparent",
      borderWidth: 0,
      borderRadius: 0,
      padding: 4,
      opacity: 1,
    },
    {
      id: "blk-invoice-meta",
      kind: "text",
      x: contentX + Math.floor(contentW * 0.58),
      y: 48,
      w: Math.floor(contentW * 0.4),
      h: 92,
      zIndex: 4,
      content: `${style.titleLabel || "INVOICE"}\n# {{invoiceNumber}}\nIssued: {{issuedDate}}\nDue: {{dueDate}}`,
      fontSize: 12.5,
      fontWeight: "bold",
      fontFamily: isMinimal ? "mono" : "sans",
      textAlign: "right",
      textColor: isBanner ? "#E7CF98" : accent,
      bgColor: "transparent",
      accentColor: accent,
      borderColor: "transparent",
      borderWidth: 0,
      borderRadius: 0,
      padding: 4,
      opacity: 1,
    },
    {
      id: "blk-from",
      kind: "party-from",
      x: contentX,
      y: 174,
      w: halfW,
      h: 146,
      zIndex: 5,
      content: "",
      fontSize: 11.5,
      fontWeight: "normal",
      fontFamily: isClassic ? "serif" : "sans",
      textAlign: "left",
      textColor: "#17140D",
      bgColor: cardBg,
      accentColor: accent,
      borderColor: cardBorder,
      borderWidth: isMinimal ? 0 : 1,
      borderRadius: radius,
      padding: 14,
      opacity: 1,
    },
    {
      id: "blk-to",
      kind: "party-to",
      x: rightX,
      y: 174,
      w: halfW,
      h: 146,
      zIndex: 6,
      content: "",
      fontSize: 11.5,
      fontWeight: "normal",
      fontFamily: isClassic ? "serif" : "sans",
      textAlign: "left",
      textColor: "#17140D",
      bgColor: cardBg,
      accentColor: accent,
      borderColor: cardBorder,
      borderWidth: isMinimal ? 0 : 1,
      borderRadius: radius,
      padding: 14,
      opacity: 1,
    },
    {
      id: "blk-scope",
      kind: "scope",
      x: contentX,
      y: 338,
      w: contentW,
      h: 100,
      zIndex: 7,
      content: "",
      fontSize: 11.5,
      fontWeight: "normal",
      fontFamily: isClassic ? "serif" : "sans",
      textAlign: "left",
      textColor: "#17140D",
      bgColor: "#FFFFFF",
      accentColor: accent,
      borderColor: cardBorder,
      borderWidth: 1,
      borderRadius: radius,
      padding: 12,
      opacity: 1,
    },
    {
      id: "blk-kpis",
      kind: "kpi-summary",
      x: contentX,
      y: 454,
      w: contentW,
      h: 86,
      zIndex: 8,
      content: "",
      fontSize: 12.5,
      fontWeight: "bold",
      fontFamily: "sans",
      textAlign: "left",
      textColor: "#17140D",
      bgColor: isGeometric ? "#F0FDFA" : cardBg,
      accentColor: accent,
      borderColor: cardBorder,
      borderWidth: isGeometric ? 2 : 1,
      borderRadius: radius,
      padding: 12,
      opacity: 1,
    },
    {
      id: "blk-pay-table",
      kind: "payment-table",
      x: contentX,
      y: 556,
      w: contentW,
      h: 195,
      zIndex: 9,
      content: "",
      fontSize: 11,
      fontWeight: "normal",
      fontFamily: "sans",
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
    {
      id: "blk-pay-method",
      kind: "payment-method",
      x: contentX,
      y: 768,
      w: contentW,
      h: 126,
      zIndex: 10,
      content: "",
      fontSize: 11.5,
      fontWeight: "normal",
      fontFamily: "sans",
      textAlign: "left",
      textColor: "#17140D",
      bgColor: cardBg,
      accentColor: accent,
      borderColor: cardBorder,
      borderWidth: 1,
      borderRadius: radius,
      padding: 12,
      opacity: 1,
    },
    {
      id: "blk-terms",
      kind: "text",
      x: contentX,
      y: 916,
      w: Math.floor(contentW * 0.62),
      h: 105,
      zIndex: 11,
      content: "Notes & Terms\n{{termsNote}}",
      fontSize: 10.5,
      fontWeight: "normal",
      fontFamily: "sans",
      textAlign: "left",
      textColor: "#5C564A",
      bgColor: "transparent",
      accentColor: accent,
      borderColor: "transparent",
      borderWidth: 0,
      borderRadius: 0,
      padding: 6,
      opacity: 1,
    },
    {
      id: "blk-signature",
      kind: "signature",
      x: contentX + contentW - 230,
      y: 942,
      w: 230,
      h: 72,
      zIndex: 12,
      content: style.signatureLabel || "Authorized Signature",
      fontSize: 11,
      fontWeight: "semibold",
      fontFamily: "sans",
      textAlign: "center",
      textColor: "#5C564A",
      bgColor: "transparent",
      accentColor: accent,
      borderColor: accent,
      borderWidth: 1,
      borderRadius: 0,
      padding: 8,
      opacity: 1,
    },
  ];

  return blocks;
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
    hasBgImage?: boolean;
  }
): InvoiceCanvasBlock[] {
  const hiddenIds = new Set<string>();
  const hiddenBands: Array<{ top: number; bottom: number }> = [];

  for (const b of blocks) {
    const isHidden =
      (b.kind === "payment-table" && !options.showPaymentTable) ||
      (b.kind === "payment-method" && !options.showPaymentMethod);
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

  // Filter out bands that sit side-by-side horizontally with any visible non-decorative block
  const activeBands = hiddenBands
    .filter((band) => {
      const hasSideBySideSibling = visibleBlocks.some((vb) => {
        if (vb.h >= 600) return false; // ignore outer page frame rects
        const vbBottom = vb.y + vb.h;
        return vb.y < band.bottom - 6 && vbBottom > band.top + 6;
      });
      return !hasSideBySideSibling;
    })
    .sort((a, b) => a.top - b.top);

  if (activeBands.length === 0) {
    return visibleBlocks;
  }

  // Compute net upward collapse for each block from all hidden full-width bands above it
  return visibleBlocks.map((block) => {
    if (block.h >= 600) return block; // never shift full-page background frames
    let totalShift = 0;
    for (const band of activeBands) {
      if (block.y >= band.bottom - 6) {
        // Look up tightest gap to next visible block right below this band
        const belowYs = blocks
          .filter((b) => b.h < 600 && b.y >= band.bottom - 6)
          .map((b) => b.y);
        const minBelowY =
          belowYs.length > 0 ? Math.min(...belowYs) : band.bottom + 16;
        const gap = Math.max(8, Math.min(28, minBelowY - band.bottom));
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
