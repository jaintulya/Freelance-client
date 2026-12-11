import * as React from "react";
import {
  Document,
  Image as PdfImage,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer";
import {
  compactVisibleCanvasBlocks,
  resolveInvoiceTokens,
} from "@/lib/invoice-canvas";
import { buildInvoiceTokenMap } from "@/lib/invoice-html-renderer";
import {
  A4_CANVAS_WIDTH,
  normalizeHexColor,
  type InvoiceBankDetails,
  type InvoiceCanvasBlock,
  type InvoiceFontFamily,
  type InvoicePartyFrom,
  type InvoicePartyTo,
  type InvoicePaymentMethodMode,
  type InvoiceTemplateStyleConfig,
  type InvoiceUpiDetails,
} from "@/lib/invoice-templates";
import { formatDate } from "@/lib/utils";
import type { PaymentItemDTO, ProjectStatus } from "@/types";

export interface InvoiceDocumentProps {
  invoiceNumber: string;
  issuedAt: string;
  dueDate?: string;
  templateStyle: InvoiceTemplateStyleConfig;
  freelancer: InvoicePartyFrom;
  client: InvoicePartyTo;
  project: {
    title: string;
    description: string;
    status: ProjectStatus;
    startDate: string;
    deadline: string;
    agreedAmount: number;
  };
  payments: PaymentItemDTO[];
  totals: {
    paidAmount: number;
    discountAmount: number;
    settledAmount: number;
    outstandingAmount: number;
    overpaidAmount: number;
  };
  paymentMethodMode: InvoicePaymentMethodMode;
  upi: InvoiceUpiDetails;
  bank: InvoiceBankDetails;
  termsNote?: string;
}

/** Built-in Helvetica in PDF readers cannot render U+20B9; format with explicit INR prefix. */
function formatPdfInr(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: safe % 1 === 0 ? 0 : 2,
  }).format(safe);
  return `INR ${formatted}`;
}

function resolvePdfFont(
  family: InvoiceFontFamily,
  weight: "normal" | "semibold" | "bold",
  style: "normal" | "italic" = "normal"
): string {
  const bold = weight === "bold" || weight === "semibold";
  const italic = style === "italic";
  const isSerifLike =
    family === "serif" ||
    family === "fraunces" ||
    family === "playfair" ||
    family === "cormorant" ||
    family === "cinzel" ||
    family === "dancing" ||
    family === "caveat";

  if (isSerifLike) {
    if (bold && italic) return "Times-BoldItalic";
    if (bold) return "Times-Bold";
    if (italic) return "Times-Italic";
    return "Times-Roman";
  }
  if (family === "mono") {
    if (bold && italic) return "Courier-BoldOblique";
    if (bold) return "Courier-Bold";
    if (italic) return "Courier-Oblique";
    return "Courier";
  }
  if (bold && italic) return "Helvetica-BoldOblique";
  if (bold) return "Helvetica-Bold";
  if (italic) return "Helvetica-Oblique";
  return "Helvetica";
}

function buildCanvasPdfDocument(props: InvoiceDocumentProps) {
  const {
    invoiceNumber,
    issuedAt,
    dueDate = "",
    templateStyle,
    freelancer,
    client,
    project,
    payments,
    totals,
    paymentMethodMode,
    upi,
    bank,
    termsNote = "",
  } = props;

  // Map 794 x 1123 artboard coordinates accurately onto A4 (595.28 x 841.89 pt)
  const SCALE = 595.28 / A4_CANVAS_WIDTH;
  const pt = (val: number) => Math.round(val * SCALE * 100) / 100;

  const tokens = buildInvoiceTokenMap({
    invoiceNumber,
    issuedDate: issuedAt,
    dueDate,
    from: freelancer,
    to: client,
    projectTitle: project.title,
    projectDescription: project.description,
    projectStatus: project.status,
    projectStartDate: project.startDate,
    projectDeadline: project.deadline,
    agreedAmount: project.agreedAmount,
    totals,
    payments,
    showPaymentTable: templateStyle.showPaymentTable,
    paymentMethodMode,
    upi,
    bank,
    termsNote,
  });

  const showUpi =
    (paymentMethodMode === "upi" || paymentMethodMode === "both") &&
    Boolean(upi.upiId.trim() || upi.payeeName.trim());
  const showBank =
    (paymentMethodMode === "bank" || paymentMethodMode === "both") &&
    Boolean(
      bank.accountNumber.trim() ||
        bank.ifscCode.trim() ||
        bank.bankName.trim() ||
        bank.accountHolder.trim()
    );

  const compactedBlocks = compactVisibleCanvasBlocks(
    templateStyle.canvasBlocks ?? [],
    {
      showPaymentTable: templateStyle.showPaymentTable,
      showPaymentMethod: paymentMethodMode !== "none" && (showUpi || showBank),
      showProjectScope: templateStyle.showProjectScope,
      showSignatureLine: templateStyle.showSignatureLine,
      hasBgImage: Boolean(templateStyle.canvasBgImage),
    }
  );
  const sortedBlocks = [...compactedBlocks].sort(
    (a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0)
  );

  const isSettled =
    totals.outstandingAmount === 0 &&
    totals.overpaidAmount === 0 &&
    project.agreedAmount > 0 &&
    project.status !== "Cancelled";

  const renderCanvasBlock = (block: InvoiceCanvasBlock) => {
    if (block.kind === "payment-table" && !templateStyle.showPaymentTable) {
      return null;
    }
    if (block.kind === "payment-method" && !showUpi && !showBank) {
      return null;
    }

    const baseStyle = {
      position: "absolute" as const,
      left: pt(block.x),
      top: pt(block.y),
      width: pt(block.w),
      height: pt(block.h),
      backgroundColor:
        block.bgColor === "transparent" ? undefined : block.bgColor,
      borderColor:
        block.borderWidth > 0 && block.borderColor !== "transparent"
          ? block.borderColor
          : undefined,
      borderWidth: block.borderWidth > 0 ? pt(block.borderWidth) : 0,
      borderRadius: pt(block.borderRadius),
      padding: pt(block.padding),
      opacity: block.opacity ?? 1,
      overflow: "hidden" as const,
    };

    const accent = normalizeHexColor(
      block.accentColor || templateStyle.accentColor,
      "#B88E3D"
    );

    if (block.kind === "shape") {
      return <View key={block.id} style={baseStyle} />;
    }

    if (block.kind === "image" && block.imageData) {
      return (
        <View key={block.id} style={baseStyle}>
          <PdfImage
            src={block.imageData}
            style={{ width: "100%", height: "100%", objectFit: "contain" }}
          />
        </View>
      );
    }

    if (block.kind === "text") {
      const resolvedRaw = resolveInvoiceTokens(block.content, tokens);
      const resolved =
        block.textTransform === "uppercase"
          ? resolvedRaw.toUpperCase()
          : block.textTransform === "lowercase"
            ? resolvedRaw.toLowerCase()
            : resolvedRaw;
      return (
        <View key={block.id} style={baseStyle}>
          <Text
            style={{
              fontFamily: resolvePdfFont(
                block.fontFamily,
                block.fontWeight,
                block.fontStyle ?? "normal"
              ),
              fontSize: pt(block.fontSize),
              color: block.textColor || "#17140D",
              textAlign: block.textAlign,
              letterSpacing: block.letterSpacing ? pt(block.letterSpacing) : undefined,
              lineHeight: block.lineHeight ?? 1.35,
            }}
          >
            {resolved}
          </Text>
        </View>
      );
    }

    if (block.kind === "party-from") {
      return (
        <View key={block.id} style={baseStyle}>
          <Text
            style={{
              fontFamily: "Helvetica-Bold",
              fontSize: pt(8.5),
              color: accent,
              textTransform: "uppercase",
              marginBottom: pt(3),
            }}
          >
            FROM
          </Text>
          <Text
            style={{
              fontFamily: "Helvetica-Bold",
              fontSize: pt(block.fontSize + 1),
              color: block.textColor,
              marginBottom: pt(2),
            }}
          >
            {freelancer.name}
          </Text>
          {freelancer.roleTitle ? (
            <Text style={{ fontSize: pt(block.fontSize - 1), color: "#433E34" }}>
              {freelancer.roleTitle}
            </Text>
          ) : null}
          {freelancer.email ? (
            <Text style={{ fontSize: pt(block.fontSize - 1), color: "#433E34" }}>
              {freelancer.email}
            </Text>
          ) : null}
          {freelancer.phone ? (
            <Text style={{ fontSize: pt(block.fontSize - 1), color: "#433E34" }}>
              {freelancer.phone}
            </Text>
          ) : null}
          {freelancer.address ? (
            <Text style={{ fontSize: pt(block.fontSize - 1.5), color: "#433E34" }}>
              {freelancer.address}
            </Text>
          ) : null}
          {freelancer.taxId ? (
            <Text style={{ fontSize: pt(block.fontSize - 1.5), color: "#433E34" }}>
              Tax / GSTIN: {freelancer.taxId}
            </Text>
          ) : null}
        </View>
      );
    }

    if (block.kind === "party-to") {
      return (
        <View key={block.id} style={baseStyle}>
          <Text
            style={{
              fontFamily: "Helvetica-Bold",
              fontSize: pt(8.5),
              color: accent,
              textTransform: "uppercase",
              marginBottom: pt(3),
            }}
          >
            BILL TO
          </Text>
          <Text
            style={{
              fontFamily: "Helvetica-Bold",
              fontSize: pt(block.fontSize + 1),
              color: block.textColor,
              marginBottom: pt(2),
            }}
          >
            {client.company ? `${client.name} (${client.company})` : client.name}
          </Text>
          {client.email ? (
            <Text style={{ fontSize: pt(block.fontSize - 1), color: "#433E34" }}>
              {client.email}
            </Text>
          ) : null}
          {client.phone ? (
            <Text style={{ fontSize: pt(block.fontSize - 1), color: "#433E34" }}>
              {client.phone}
            </Text>
          ) : null}
          {client.address ? (
            <Text style={{ fontSize: pt(block.fontSize - 1.5), color: "#433E34" }}>
              {client.address}
            </Text>
          ) : null}
          {client.taxId ? (
            <Text style={{ fontSize: pt(block.fontSize - 1.5), color: "#433E34" }}>
              Tax / GSTIN: {client.taxId}
            </Text>
          ) : null}
        </View>
      );
    }

    if (block.kind === "scope") {
      return (
        <View
          key={block.id}
          style={{
            ...baseStyle,
            borderLeftWidth: pt(3),
            borderLeftColor: accent,
          }}
        >
          <Text
            style={{
              fontFamily: "Helvetica-Bold",
              fontSize: pt(8.5),
              color: accent,
              textTransform: "uppercase",
              marginBottom: pt(2),
            }}
          >
            ENGAGEMENT
          </Text>
          <Text
            style={{
              fontFamily: "Helvetica-Bold",
              fontSize: pt(block.fontSize + 2),
              color: block.textColor,
            }}
          >
            {project.title}
          </Text>
          {templateStyle.showProjectScope && project.description ? (
            <Text
              style={{
                fontSize: pt(block.fontSize - 1),
                color: "#433E34",
                marginTop: pt(2),
              }}
            >
              {project.description}
            </Text>
          ) : null}
          <Text
            style={{
              fontSize: pt(9.5),
              color: "#6E685C",
              marginTop: pt(3),
            }}
          >
            Status: {project.status} | Start: {formatDate(project.startDate)} |
            Deadline: {formatDate(project.deadline)}
          </Text>
        </View>
      );
    }

    if (block.kind === "kpi-summary") {
      const cols = [
        { label: "AGREED FEE", value: formatPdfInr(project.agreedAmount), color: "#17140D" },
        { label: "CASH PAID", value: formatPdfInr(totals.paidAmount), color: "#2D6A4F" },
        ...(totals.discountAmount > 0
          ? [{ label: "DISCOUNT", value: formatPdfInr(totals.discountAmount), color: "#17140D" }]
          : []),
        {
          label: isSettled ? "STATUS" : "BALANCE",
          value: isSettled
            ? "PAYMENT DONE"
            : totals.overpaidAmount > 0
              ? `+${formatPdfInr(totals.overpaidAmount)}`
              : formatPdfInr(totals.outstandingAmount),
          color:
            totals.outstandingAmount > 0 || totals.overpaidAmount > 0
              ? "#B84A32"
              : "#2D6A4F",
        },
      ];
      return (
        <View
          key={block.id}
          style={{
            ...baseStyle,
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            gap: pt(8),
          }}
        >
          {cols.map((c) => (
            <View key={c.label} style={{ flex: 1 }}>
              <Text
                style={{
                  fontFamily: "Helvetica-Bold",
                  fontSize: pt(8),
                  color: accent,
                }}
              >
                {c.label}
              </Text>
              <Text
                style={{
                  fontFamily: "Helvetica-Bold",
                  fontSize: pt(block.fontSize),
                  color: c.color,
                  marginTop: pt(2),
                }}
              >
                {c.value}
              </Text>
            </View>
          ))}
        </View>
      );
    }

    if (block.kind === "payment-table") {
      return (
        <View key={block.id} style={baseStyle}>
          <Text
            style={{
              fontFamily: "Helvetica-Bold",
              fontSize: pt(11),
              color: block.textColor,
              marginBottom: pt(4),
            }}
          >
            Payment History ({payments.length})
          </Text>
          <View style={{ borderWidth: 0.75, borderColor: "#DFD5C0" }}>
            <View
              style={{
                flexDirection: "row",
                backgroundColor: "#F3EDE0",
                paddingVertical: pt(5),
                paddingHorizontal: pt(6),
                borderBottomWidth: 0.75,
                borderBottomColor: "#DFD5C0",
              }}
            >
              <Text style={{ width: "16%", fontSize: pt(8.5), fontFamily: "Helvetica-Bold" }}>DATE</Text>
              <Text style={{ width: "15%", fontSize: pt(8.5), fontFamily: "Helvetica-Bold" }}>TYPE</Text>
              <Text style={{ width: "21%", fontSize: pt(8.5), fontFamily: "Helvetica-Bold" }}>METHOD</Text>
              <Text style={{ width: "26%", fontSize: pt(8.5), fontFamily: "Helvetica-Bold" }}>NOTE</Text>
              <Text style={{ width: "22%", fontSize: pt(8.5), fontFamily: "Helvetica-Bold", textAlign: "right" }}>AMOUNT</Text>
            </View>
            {payments.length === 0 ? (
              <Text style={{ padding: pt(8), fontSize: pt(9.5), textAlign: "center", color: "#6E685C" }}>
                No payments recorded yet.
              </Text>
            ) : (
              payments.slice(0, 6).map((p) => (
                <View
                  key={p.id}
                  style={{
                    flexDirection: "row",
                    paddingVertical: pt(4.5),
                    paddingHorizontal: pt(6),
                    borderBottomWidth: 0.5,
                    borderBottomColor: "#EAE4D6",
                  }}
                >
                  <Text style={{ width: "16%", fontSize: pt(9) }}>{formatDate(p.date)}</Text>
                  <Text style={{ width: "15%", fontSize: pt(9) }}>{p.type.toUpperCase()}</Text>
                  <Text style={{ width: "21%", fontSize: pt(9) }}>{p.method}</Text>
                  <Text style={{ width: "26%", fontSize: pt(9) }}>{p.note || "-"}</Text>
                  <Text style={{ width: "22%", fontSize: pt(9), fontFamily: "Helvetica-Bold", textAlign: "right" }}>
                    {formatPdfInr(p.amount)}
                  </Text>
                </View>
              ))
            )}
          </View>
        </View>
      );
    }

    if (block.kind === "payment-method") {
      return (
        <View
          key={block.id}
          style={{
            ...baseStyle,
            flexDirection: "row",
            gap: pt(12),
          }}
        >
          {showUpi ? (
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontFamily: "Helvetica-Bold",
                  fontSize: pt(8.5),
                  color: accent,
                  textTransform: "uppercase",
                  marginBottom: pt(3),
                }}
              >
                PAY VIA UPI
              </Text>
              {upi.upiId ? (
                <Text style={{ fontSize: pt(block.fontSize - 1), fontFamily: "Helvetica-Bold" }}>
                  UPI ID: {upi.upiId}
                </Text>
              ) : null}
              {upi.payeeName ? (
                <Text style={{ fontSize: pt(block.fontSize - 1.5) }}>
                  Payee: {upi.payeeName}
                </Text>
              ) : null}
              {upi.note ? (
                <Text style={{ fontSize: pt(block.fontSize - 1.5) }}>
                  Remark: {upi.note}
                </Text>
              ) : null}
            </View>
          ) : null}

          {showBank ? (
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontFamily: "Helvetica-Bold",
                  fontSize: pt(8.5),
                  color: accent,
                  textTransform: "uppercase",
                  marginBottom: pt(3),
                }}
              >
                BANK TRANSFER
              </Text>
              {bank.accountHolder ? (
                <Text style={{ fontSize: pt(block.fontSize - 1.5) }}>
                  A/C Name: {bank.accountHolder}
                </Text>
              ) : null}
              {bank.bankName ? (
                <Text style={{ fontSize: pt(block.fontSize - 1.5) }}>
                  Bank: {bank.bankName}
                </Text>
              ) : null}
              {bank.accountNumber ? (
                <Text style={{ fontSize: pt(block.fontSize - 1), fontFamily: "Helvetica-Bold" }}>
                  A/C #: {bank.accountNumber}
                </Text>
              ) : null}
              {bank.ifscCode ? (
                <Text style={{ fontSize: pt(block.fontSize - 1), fontFamily: "Helvetica-Bold" }}>
                  IFSC: {bank.ifscCode}
                </Text>
              ) : null}
              {bank.branch ? (
                <Text style={{ fontSize: pt(block.fontSize - 1.5) }}>
                  Branch: {bank.branch}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
      );
    }

    if (block.kind === "signature") {
      return (
        <View
          key={block.id}
          style={{
            ...baseStyle,
            borderWidth: 0,
            justifyContent: "flex-end",
            alignItems: "center",
          }}
        >
          <View
            style={{
              width: "100%",
              borderTopWidth: 1,
              borderTopColor: block.borderColor || accent,
              marginBottom: pt(4),
            }}
          />
          <Text
            style={{
              fontSize: pt(block.fontSize - 1),
              color: block.textColor || "#5C564A",
            }}
          >
            {block.content || templateStyle.signatureLabel || "Authorized Signature"}
          </Text>
        </View>
      );
    }

    return null;
  };

  return (
    <Document
      title={`${templateStyle.titleLabel || "Invoice"} ${invoiceNumber} - ${project.title}`}
      author={freelancer.name}
    >
      <Page
        size="A4"
        style={{
          backgroundColor: templateStyle.canvasPageBg || "#FFFFFF",
          position: "relative",
        }}
      >
        {templateStyle.canvasBgImage ? (
          <PdfImage
            src={templateStyle.canvasBgImage}
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
            }}
          />
        ) : null}
        {(templateStyle.canvasBorderWidth ?? 0) > 0 && (
          <View
            style={{
              position: "absolute",
              left: pt(16),
              top: pt(16),
              right: pt(16),
              bottom: pt(16),
              borderWidth: pt(templateStyle.canvasBorderWidth ?? 1),
              borderColor: templateStyle.canvasBorderColor || "#B88E3D",
            }}
          />
        )}
        {sortedBlocks.map(renderCanvasBlock)}
      </Page>
    </Document>
  );
}

export function buildInvoiceDocument(props: InvoiceDocumentProps) {
  if (
    props.templateStyle.mode === "canvas" &&
    (props.templateStyle.canvasBlocks?.length ?? 0) > 0
  ) {
    return buildCanvasPdfDocument(props);
  }

  const {
    invoiceNumber,
    issuedAt,
    dueDate,
    templateStyle,
    freelancer,
    client,
    project,
    payments,
    totals,
    paymentMethodMode,
    upi,
    bank,
    termsNote,
  } = props;

  const accent = normalizeHexColor(templateStyle.accentColor, "#B88E3D");
  const baseLayout = templateStyle.baseLayout ?? "editorial";
  const isBanner =
    baseLayout === "banner" || templateStyle.headerBg === "dark";
  const isMinimal = baseLayout === "minimal";
  const isFramed = baseLayout === "framed";
  const isSidebar = baseLayout === "sidebar";
  const isGeometric = baseLayout === "geometric";
  const isClassic = baseLayout === "classic";
  const isCompact = baseLayout === "compact";
  const isSpacious = !templateStyle.showPaymentTable;
  const isIvory = templateStyle.headerBg === "ivory" && !isBanner && !isGeometric;

  const headingFont = isClassic ? "Times-Bold" : "Helvetica-Bold";
  const bodyFont = isClassic ? "Times-Roman" : "Helvetica";
  const radius = isMinimal || isGeometric ? 0 : isCompact ? 8 : 5;
  const surfaceBg = isMinimal
    ? "#FFFFFF"
    : isClassic
      ? "#FDFBF7"
      : isCompact
        ? "#FFFDF9"
        : isGeometric
          ? "#F8FAFC"
          : isIvory
            ? "#FAF7F0"
            : "#F6F6F7";
  const borderColor = isMinimal
    ? "#D4D4D8"
    : isGeometric
      ? "#CBD5E1"
      : isCompact
        ? "#E2D9C8"
        : "#DFD5C0";
  const tableHeaderBg = isBanner || isGeometric
    ? "#0F172A"
    : isMinimal
      ? "#F4F4F5"
      : isClassic
        ? "#EFE9DC"
        : "#F3EDE0";
  const tableHeaderTextColor =
    isBanner || isGeometric ? "#E7CF98" : "#5C564A";

  const styles = StyleSheet.create({
    page: {
      padding: isFramed ? 24 : isSidebar ? 30 : 34,
      paddingLeft: isSidebar ? 44 : isFramed ? 24 : 34,
      fontFamily: bodyFont,
      fontSize: isSpacious ? 10 : 9.5,
      color: "#17140D",
      backgroundColor: isClassic ? "#FCF9F2" : "#FFFFFF",
      position: "relative",
    },
    sidebarRibbon: {
      position: "absolute",
      top: 0,
      left: 0,
      bottom: 0,
      width: 14,
      backgroundColor: accent,
    },
    compactTopBar: {
      height: 7,
      backgroundColor: accent,
      borderRadius: 4,
      marginBottom: isSpacious ? 16 : 12,
    },
    frameInner: {
      flexGrow: 1,
      justifyContent: isSpacious ? "space-between" : "flex-start",
      borderWidth: isFramed ? 1.5 : 0,
      borderColor: isFramed ? accent : "transparent",
      padding: isFramed ? (isSpacious ? 22 : 18) : 0,
    },
    topFlow: {
      flexDirection: "column",
    },
    bottomFlow: {
      flexDirection: "column",
    },
    bannerHeader: {
      backgroundColor: isGeometric ? "#0F172A" : "#17140D",
      padding: isSpacious ? 22 : 18,
      borderRadius: radius,
      marginBottom: isSpacious ? 22 : 16,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      borderBottomWidth: isGeometric ? 4 : 3,
      borderBottomColor: accent,
    },
    standardHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      borderTopWidth: isClassic ? 2 : 0,
      borderTopColor: accent,
      borderBottomWidth: isClassic ? 2 : isMinimal ? 1 : 2,
      borderBottomColor: isMinimal ? "#17140D" : accent,
      backgroundColor: isClassic
        ? "#F8F3E6"
        : isCompact
          ? "#FAF6EE"
          : isIvory
            ? "#FAF7F0"
            : "#FFFFFF",
      padding: isClassic || isCompact || isIvory ? (isSpacious ? 16 : 14) : 0,
      paddingTop: isClassic ? (isSpacious ? 16 : 13) : isCompact || isIvory ? (isSpacious ? 16 : 14) : 0,
      paddingBottom: isSpacious ? 16 : 14,
      marginBottom: isSpacious ? 22 : 16,
      borderRadius: radius,
    },
    badgePill: {
      alignSelf: "flex-start",
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: isGeometric || isMinimal ? 2 : 99,
      backgroundColor: accent,
      marginBottom: 6,
    },
    badgeText: {
      fontSize: 7.5,
      fontFamily: "Helvetica-Bold",
      color: "#FFFFFF",
      letterSpacing: 1,
    },
    brandTitle: {
      fontSize: isSpacious ? 20 : 18,
      fontFamily: headingFont,
      color: isBanner ? "#F2EEE6" : "#17140D",
      letterSpacing: -0.3,
    },
    brandSubtitle: {
      fontSize: 9,
      color: isBanner ? "#D9B876" : "#6E685C",
      marginTop: 3,
    },
    invoiceMetaRight: {
      alignItems: "flex-end",
    },
    invoiceLabel: {
      fontSize: isSpacious ? 17 : 15,
      fontFamily: headingFont,
      color: isBanner ? "#E7CF98" : accent,
      letterSpacing: 1.4,
    },
    metaText: {
      fontSize: 8.5,
      color: isBanner ? "#D6D0C4" : "#5C564A",
      marginTop: 3,
    },
    partyGrid: {
      flexDirection: "row",
      justifyContent: "space-between",
      gap: 14,
      marginBottom: isSpacious ? 20 : 14,
    },
    partyBox: {
      flex: 1,
      padding: isMinimal ? 10 : isSpacious ? 14 : 11,
      backgroundColor: surfaceBg,
      borderWidth: isMinimal ? 0 : 1,
      borderBottomWidth: 1,
      borderTopWidth: isGeometric ? 2.5 : isMinimal ? 0 : 1,
      borderTopColor: isGeometric ? accent : borderColor,
      borderColor,
      borderRadius: radius,
    },
    eyebrow: {
      fontSize: 7.5,
      fontFamily: "Helvetica-Bold",
      color: accent,
      textTransform: "uppercase",
      letterSpacing: 0.8,
      marginBottom: 4,
    },
    eyebrowDarkCard: {
      fontSize: 7.5,
      fontFamily: "Helvetica-Bold",
      color: "#CBD5E1",
      textTransform: "uppercase",
      letterSpacing: 0.8,
      marginBottom: 4,
    },
    partyName: {
      fontSize: isSpacious ? 11.5 : 10.5,
      fontFamily: headingFont,
      color: "#17140D",
      marginBottom: 3,
    },
    partyDetail: {
      fontSize: isSpacious ? 9 : 8.5,
      color: "#433E34",
      lineHeight: 1.45,
    },
    projectSection: {
      marginBottom: isSpacious ? 20 : 14,
      padding: isMinimal ? 10 : isSpacious ? 15 : 11,
      borderWidth: isMinimal ? 0 : 1,
      borderLeftWidth: isClassic ? 1 : 3.5,
      borderLeftColor: accent,
      borderColor,
      borderRadius: radius,
      backgroundColor: isClassic || isCompact ? surfaceBg : "#FFFFFF",
    },
    projectTitle: {
      fontSize: isSpacious ? 13 : 12,
      fontFamily: headingFont,
      color: "#17140D",
      marginBottom: 4,
    },
    projectDesc: {
      fontSize: isSpacious ? 9 : 8.5,
      color: "#433E34",
      lineHeight: 1.5,
      marginBottom: 6,
    },
    projectDates: {
      fontSize: 8,
      color: "#6E685C",
    },
    kpiRow: {
      flexDirection: "row",
      gap: 9,
      marginBottom: isSpacious ? 20 : 14,
    },
    kpiCard: {
      flex: 1,
      padding: isSpacious ? 12 : 9,
      borderWidth: 1,
      borderColor: isGeometric ? "#0F172A" : borderColor,
      borderRadius: radius,
      backgroundColor: isGeometric ? "#0F172A" : surfaceBg,
    },
    kpiValue: {
      fontSize: isSpacious ? 13 : 11.5,
      fontFamily: headingFont,
      color: isGeometric ? "#FFFFFF" : "#17140D",
      marginTop: 2,
    },
    kpiGreen: {
      color: isGeometric ? "#6EE7B7" : "#2D6A4F",
    },
    kpiRed: {
      color: isGeometric ? "#FCA5A5" : "#B84A32",
    },
    tableTitle: {
      fontSize: 10,
      fontFamily: headingFont,
      color: "#17140D",
      marginBottom: 6,
    },
    table: {
      borderWidth: 1,
      borderColor,
      borderRadius: radius,
      marginBottom: 14,
    },
    tableHeader: {
      flexDirection: "row",
      backgroundColor: tableHeaderBg,
      borderBottomWidth: 1,
      borderBottomColor: borderColor,
      paddingVertical: 6.5,
      paddingHorizontal: 8,
    },
    tableRow: {
      flexDirection: "row",
      borderBottomWidth: 1,
      borderBottomColor: "#EAE4D6",
      paddingVertical: 6.5,
      paddingHorizontal: 8,
    },
    tableHeaderText: {
      fontSize: 7.5,
      fontFamily: "Helvetica-Bold",
      textTransform: "uppercase",
      color: tableHeaderTextColor,
    },
    colDate: { width: "14%" },
    colType: { width: "13%" },
    colMethod: { width: "17%" },
    colNote: { width: "26%" },
    colDiscount: { width: "14%", textAlign: "right" },
    colAmount: { width: "16%", textAlign: "right" },
    cellText: {
      fontSize: 8.5,
      color: "#17140D",
    },
    emptyRow: {
      padding: 12,
      textAlign: "center",
      fontSize: 8.5,
      color: "#6E685C",
    },
    payBoxWrapper: {
      flexDirection: "row",
      gap: 12,
      marginBottom: isSpacious ? 20 : 14,
    },
    payBox: {
      flex: 1,
      padding: isSpacious ? 13 : 10,
      borderWidth: 1,
      borderColor,
      borderRadius: radius,
      backgroundColor: surfaceBg,
    },
    payField: {
      fontSize: isSpacious ? 9 : 8.5,
      color: "#26231D",
      lineHeight: 1.5,
    },
    payHighlight: {
      fontFamily: "Helvetica-Bold",
      color: "#17140D",
    },
    statementBar: {
      padding: 12,
      borderWidth: 1,
      borderColor,
      borderLeftWidth: 3,
      borderLeftColor: accent,
      borderRadius: radius,
      backgroundColor: surfaceBg,
      marginBottom: 14,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    statementText: {
      fontSize: 8.5,
      color: "#433E34",
      lineHeight: 1.4,
    },
    statementBadge: {
      fontSize: 9,
      fontFamily: "Helvetica-Bold",
      color: accent,
    },
    bottomRow: {
      marginTop: 8,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-end",
      gap: 20,
    },
    termsBox: {
      flex: 1,
    },
    termsText: {
      fontSize: 8,
      color: "#5C564A",
      lineHeight: 1.45,
    },
    signatureBox: {
      width: 170,
      alignItems: "center",
      paddingTop: 18,
    },
    signatureRule: {
      width: "100%",
      borderTopWidth: 1,
      borderTopColor: accent,
      marginBottom: 4,
    },
    signatureText: {
      fontSize: 8,
      color: "#5C564A",
    },
    footer: {
      marginTop: 16,
      borderTopWidth: 1,
      borderTopColor: borderColor,
      paddingTop: 8,
      flexDirection: "row",
      justifyContent: "space-between",
      fontSize: 8,
      color: "#6E685C",
    },
  });

  const balanceLabel =
    totals.overpaidAmount > 0
      ? "Overpaid Balance"
      : project.status === "Cancelled"
        ? "Cancelled"
        : totals.outstandingAmount === 0 && project.agreedAmount > 0
          ? "Status"
          : "Outstanding Due";

  const balanceDisplay =
    totals.overpaidAmount > 0
      ? `+${formatPdfInr(totals.overpaidAmount)}`
      : project.status === "Cancelled"
        ? formatPdfInr(0)
        : totals.outstandingAmount === 0 && project.agreedAmount > 0
          ? "PAYMENT DONE"
          : formatPdfInr(totals.outstandingAmount);

  const showUpi =
    (paymentMethodMode === "upi" || paymentMethodMode === "both") &&
    Boolean(upi.upiId.trim() || upi.payeeName.trim());

  const showBank =
    (paymentMethodMode === "bank" || paymentMethodMode === "both") &&
    Boolean(
      bank.accountNumber.trim() ||
        bank.ifscCode.trim() ||
        bank.bankName.trim() ||
        bank.accountHolder.trim()
    );

  return (
    <Document
      title={`${templateStyle.titleLabel || "Invoice"} ${invoiceNumber} - ${project.title}`}
      author={freelancer.name}
    >
      <Page size="A4" style={styles.page}>
        {isSidebar ? <View style={styles.sidebarRibbon} fixed /> : null}
        <View style={styles.frameInner}>
          <View style={styles.topFlow}>
            {isCompact ? <View style={styles.compactTopBar} /> : null}
            {/* Header */}
            <View style={isBanner ? styles.bannerHeader : styles.standardHeader}>
            <View>
              {templateStyle.brandBadgeText ? (
                <View style={styles.badgePill}>
                  <Text style={styles.badgeText}>
                    {templateStyle.brandBadgeText.toUpperCase()}
                  </Text>
                </View>
              ) : null}
              <Text style={styles.brandTitle}>{freelancer.name}</Text>
              {freelancer.roleTitle ? (
                <Text style={styles.brandSubtitle}>
                  {freelancer.roleTitle}
                </Text>
              ) : (
                <Text style={styles.brandSubtitle}>
                  Project Statement &amp; Billing Invoice
                </Text>
              )}
            </View>

            <View style={styles.invoiceMetaRight}>
              <Text style={styles.invoiceLabel}>
                {templateStyle.titleLabel || "INVOICE"}
              </Text>
              <Text style={styles.metaText}>Invoice #: {invoiceNumber}</Text>
              <Text style={styles.metaText}>
                Issued: {formatDate(issuedAt)}
              </Text>
              {dueDate ? (
                <Text style={styles.metaText}>Due: {formatDate(dueDate)}</Text>
              ) : null}
            </View>
          </View>

          {/* From & Bill To */}
          <View style={styles.partyGrid}>
            <View style={styles.partyBox}>
              <Text style={styles.eyebrow}>From</Text>
              <Text style={styles.partyName}>{freelancer.name}</Text>
              {freelancer.roleTitle ? (
                <Text style={styles.partyDetail}>{freelancer.roleTitle}</Text>
              ) : null}
              {freelancer.email ? (
                <Text style={styles.partyDetail}>{freelancer.email}</Text>
              ) : null}
              {freelancer.phone ? (
                <Text style={styles.partyDetail}>{freelancer.phone}</Text>
              ) : null}
              {freelancer.address ? (
                <Text style={styles.partyDetail}>{freelancer.address}</Text>
              ) : null}
              {freelancer.taxId ? (
                <Text style={styles.partyDetail}>
                  Tax / GSTIN: {freelancer.taxId}
                </Text>
              ) : null}
            </View>

            <View style={styles.partyBox}>
              <Text style={styles.eyebrow}>Bill To</Text>
              <Text style={styles.partyName}>
                {client.company
                  ? `${client.name} (${client.company})`
                  : client.name}
              </Text>
              {client.email ? (
                <Text style={styles.partyDetail}>{client.email}</Text>
              ) : null}
              {client.phone ? (
                <Text style={styles.partyDetail}>{client.phone}</Text>
              ) : null}
              {client.address ? (
                <Text style={styles.partyDetail}>{client.address}</Text>
              ) : null}
              {client.taxId ? (
                <Text style={styles.partyDetail}>
                  Tax / GSTIN: {client.taxId}
                </Text>
              ) : null}
            </View>
          </View>

          {/* Project Scope */}
          <View style={styles.projectSection}>
            <Text style={styles.eyebrow}>Engagement</Text>
            <Text style={styles.projectTitle}>{project.title}</Text>
            {templateStyle.showProjectScope && project.description ? (
              <Text style={styles.projectDesc}>{project.description}</Text>
            ) : null}
            <Text style={styles.projectDates}>
              Status: {project.status}  |  Start: {formatDate(project.startDate)}{" "}
              |  Deadline: {formatDate(project.deadline)}
            </Text>
          </View>

          {/* Financial KPIs */}
          <View style={styles.kpiRow}>
            <View style={styles.kpiCard}>
              <Text style={isGeometric ? styles.eyebrowDarkCard : styles.eyebrow}>
                Agreed Fee
              </Text>
              <Text style={styles.kpiValue}>
                {formatPdfInr(project.agreedAmount)}
              </Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={isGeometric ? styles.eyebrowDarkCard : styles.eyebrow}>
                Cash Paid
              </Text>
              <Text style={[styles.kpiValue, styles.kpiGreen]}>
                {formatPdfInr(totals.paidAmount)}
              </Text>
            </View>
            {totals.discountAmount > 0 ? (
              <View style={styles.kpiCard}>
                <Text
                  style={isGeometric ? styles.eyebrowDarkCard : styles.eyebrow}
                >
                  Discount
                </Text>
                <Text style={styles.kpiValue}>
                  {formatPdfInr(totals.discountAmount)}
                </Text>
              </View>
            ) : null}
            <View style={styles.kpiCard}>
              <Text style={isGeometric ? styles.eyebrowDarkCard : styles.eyebrow}>
                {balanceLabel}
              </Text>
              <Text
                style={[
                  styles.kpiValue,
                  totals.outstandingAmount > 0 || totals.overpaidAmount > 0
                    ? styles.kpiRed
                    : styles.kpiGreen,
                ]}
              >
                {balanceDisplay}
              </Text>
            </View>
          </View>

          {/* Payment History Table (ONLY when showPaymentTable is enabled) */}
          {templateStyle.showPaymentTable ? (
            <>
              <Text style={styles.tableTitle}>
                Payment History ({payments.length})
              </Text>
              <View style={styles.table}>
                <View style={styles.tableHeader}>
                  <Text style={[styles.tableHeaderText, styles.colDate]}>
                    Date
                  </Text>
                  <Text style={[styles.tableHeaderText, styles.colType]}>
                    Type
                  </Text>
                  <Text style={[styles.tableHeaderText, styles.colMethod]}>
                    Method
                  </Text>
                  <Text style={[styles.tableHeaderText, styles.colNote]}>
                    Note
                  </Text>
                  <Text style={[styles.tableHeaderText, styles.colDiscount]}>
                    Discount
                  </Text>
                  <Text style={[styles.tableHeaderText, styles.colAmount]}>
                    Amount
                  </Text>
                </View>

                {payments.length === 0 ? (
                  <Text style={styles.emptyRow}>
                    No payments have been recorded against this engagement yet.
                  </Text>
                ) : (
                  payments.map((p) => (
                    <View key={p.id} style={styles.tableRow}>
                      <Text style={[styles.cellText, styles.colDate]}>
                        {formatDate(p.date)}
                      </Text>
                      <Text style={[styles.cellText, styles.colType]}>
                        {p.type.toUpperCase()}
                      </Text>
                      <Text style={[styles.cellText, styles.colMethod]}>
                        {p.method}
                      </Text>
                      <Text style={[styles.cellText, styles.colNote]}>
                        {p.note || "-"}
                      </Text>
                      <Text style={[styles.cellText, styles.colDiscount]}>
                        {p.discountAmount > 0
                          ? formatPdfInr(p.discountAmount)
                          : "-"}
                      </Text>
                      <Text style={[styles.cellText, styles.colAmount]}>
                        {formatPdfInr(p.amount)}
                      </Text>
                    </View>
                  ))
                )}
              </View>
            </>
          ) : null}

          {/* Payment Methods (UPI / Bank / Both / None) */}
          {showUpi || showBank ? (
            <View style={styles.payBoxWrapper}>
              {showUpi ? (
                <View style={styles.payBox}>
                  <Text style={styles.eyebrow}>Pay via UPI</Text>
                  {upi.upiId ? (
                    <Text style={styles.payField}>
                      UPI ID:{" "}
                      <Text style={styles.payHighlight}>{upi.upiId}</Text>
                    </Text>
                  ) : null}
                  {upi.payeeName ? (
                    <Text style={styles.payField}>
                      Payee Name: {upi.payeeName}
                    </Text>
                  ) : null}
                  {upi.note ? (
                    <Text style={styles.payField}>Reference: {upi.note}</Text>
                  ) : null}
                </View>
              ) : null}

              {showBank ? (
                <View style={styles.payBox}>
                  <Text style={styles.eyebrow}>Bank Transfer Details</Text>
                  {bank.accountHolder ? (
                    <Text style={styles.payField}>
                      A/C Name:{" "}
                      <Text style={styles.payHighlight}>
                        {bank.accountHolder}
                      </Text>
                    </Text>
                  ) : null}
                  {bank.bankName ? (
                    <Text style={styles.payField}>Bank: {bank.bankName}</Text>
                  ) : null}
                  {bank.accountNumber ? (
                    <Text style={styles.payField}>
                      Account #:{" "}
                      <Text style={styles.payHighlight}>
                        {bank.accountNumber}
                      </Text>
                    </Text>
                  ) : null}
                  {bank.ifscCode ? (
                    <Text style={styles.payField}>
                      IFSC Code:{" "}
                      <Text style={styles.payHighlight}>{bank.ifscCode}</Text>
                    </Text>
                  ) : null}
                  {bank.branch ? (
                    <Text style={styles.payField}>Branch: {bank.branch}</Text>
                  ) : null}
                </View>
              ) : null}
            </View>
          ) : null}
          </View>

          <View style={styles.bottomFlow}>
            {isSpacious ? (
              <View style={styles.statementBar}>
                <View>
                  <Text style={styles.eyebrow}>Account Summary</Text>
                  <Text style={styles.statementText}>
                    Statement generated for {project.title} ({payments.length}{" "}
                    recorded {payments.length === 1 ? "payment" : "payments"})
                  </Text>
                </View>
                <Text style={styles.statementBadge}>
                  {totals.outstandingAmount === 0 && totals.overpaidAmount === 0
                    ? "SETTLED IN FULL"
                    : balanceDisplay}
                </Text>
              </View>
            ) : null}

            {/* Terms + Optional Signature */}
            {(termsNote && termsNote.trim() !== "") ||
            templateStyle.showSignatureLine ? (
              <View style={styles.bottomRow}>
                <View style={styles.termsBox}>
                  {termsNote && termsNote.trim() !== "" ? (
                    <>
                      <Text style={styles.eyebrow}>Notes &amp; Terms</Text>
                      <Text style={styles.termsText}>{termsNote.trim()}</Text>
                    </>
                  ) : null}
                </View>

                {templateStyle.showSignatureLine ? (
                  <View style={styles.signatureBox}>
                    <View style={styles.signatureRule} />
                    <Text style={styles.signatureText}>
                      {templateStyle.signatureLabel || "Authorized Signature"}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* Footer */}
            <View style={styles.footer}>
              <Text>{freelancer.name}</Text>
              <Text>
                {totals.outstandingAmount === 0 && totals.overpaidAmount === 0
                  ? "Payment Done (Settled)"
                  : balanceDisplay}
              </Text>
            </View>
          </View>
        </View>
      </Page>
    </Document>
  );
}

export async function renderInvoicePdfBuffer(
  props: InvoiceDocumentProps
): Promise<Buffer> {
  return renderToBuffer(buildInvoiceDocument(props));
}
