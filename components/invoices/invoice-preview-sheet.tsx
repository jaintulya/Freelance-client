"use client";
/* eslint-disable @next/next/no-img-element */

import * as React from "react";
import {
  compactVisibleCanvasBlocks,
  resolveInvoiceTokens,
} from "@/lib/invoice-canvas";
import {
  buildInvoiceTokenMap,
  renderCustomInvoiceHtml,
  type InvoiceRenderContext,
} from "@/lib/invoice-html-renderer";
import {
  A4_CANVAS_HEIGHT,
  A4_CANVAS_WIDTH,
  normalizeHexColor,
  resolveInvoiceFontCss,
  resolveInvoiceTextShadowCss,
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

export interface InvoicePreviewProps {
  invoiceNumber: string;
  issuedDate: string;
  dueDate: string;
  templateStyle: InvoiceTemplateStyleConfig;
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
  paymentMethodMode: InvoicePaymentMethodMode;
  upi: InvoiceUpiDetails;
  bank: InvoiceBankDetails;
  termsNote: string;
  unscaled?: boolean;
}

function formatInrText(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: safe % 1 === 0 ? 0 : 2,
  }).format(safe);
  return `INR ${formatted}`;
}

function mapCanvasFontFamily(family: InvoiceFontFamily): string {
  return resolveInvoiceFontCss(family);
}

function mapCanvasFontWeight(weight: InvoiceCanvasBlock["fontWeight"]): number {
  if (weight === "bold") return 700;
  if (weight === "semibold") return 600;
  return 400;
}

export function buildPreviewRenderContext(
  props: InvoicePreviewProps
): InvoiceRenderContext {
  return {
    invoiceNumber: props.invoiceNumber,
    issuedDate: props.issuedDate,
    dueDate: props.dueDate,
    from: props.from,
    to: props.to,
    projectTitle: props.projectTitle,
    projectDescription: props.projectDescription,
    projectStatus: props.projectStatus,
    projectStartDate: props.projectStartDate,
    projectDeadline: props.projectDeadline,
    agreedAmount: props.agreedAmount,
    totals: props.totals,
    payments: props.payments,
    showPaymentTable: props.templateStyle.showPaymentTable,
    paymentMethodMode: props.paymentMethodMode,
    upi: props.upi,
    bank: props.bank,
    termsNote: props.termsNote,
  };
}

export function renderCanvasBlockInner(params: {
  block: InvoiceCanvasBlock;
  props: InvoicePreviewProps;
  tokens: Record<string, string>;
  isEditor?: boolean;
}): React.ReactNode {
  const { block, props, tokens, isEditor = false } = params;
  const {
    from,
    to,
    projectTitle,
    projectDescription,
    projectStatus,
    projectStartDate,
    projectDeadline,
    agreedAmount,
    totals,
    payments,
    paymentMethodMode,
    upi,
    bank,
    templateStyle,
  } = props;

  const accent = normalizeHexColor(
    block.accentColor || templateStyle.accentColor,
    "#B88E3D"
  );
  const isSettled =
    totals.outstandingAmount === 0 &&
    totals.overpaidAmount === 0 &&
    agreedAmount > 0 &&
    projectStatus !== "Cancelled";

  if (block.kind === "shape") {
    return null;
  }

  if (block.kind === "image") {
    if (!block.imageData) {
      return isEditor ? (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            border: "1px dashed #B88E3D",
            color: "#6E685C",
            fontSize: "11px",
            textAlign: "center",
          }}
        >
          Logo / Image Slot
        </div>
      ) : null;
    }
    return (
      <img
        src={block.imageData}
        alt="Invoice element"
        draggable={false}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "contain",
          display: "block",
          pointerEvents: "none",
        }}
      />
    );
  }

  if (block.kind === "text") {
    const resolved = resolveInvoiceTokens(block.content || "", tokens);
    return (
      <div
        style={{
          whiteSpace: "pre-wrap",
          wordBreak: "break-word",
          lineHeight: block.lineHeight ?? 1.38,
        }}
      >
        {resolved || (isEditor ? "Empty text block" : "")}
      </div>
    );
  }

  if (block.kind === "party-from") {
    return (
      <div style={{ lineHeight: 1.42 }}>
        <div
          style={{
            fontSize: "9.5px",
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            color: accent,
            marginBottom: "4px",
          }}
        >
          From
        </div>
        <div style={{ fontWeight: 700, fontSize: `${block.fontSize + 1}px` }}>
          {from.name || "Your Studio / Name"}
        </div>
        {from.roleTitle ? (
          <div style={{ color: accent, fontSize: `${block.fontSize - 1}px` }}>
            {from.roleTitle}
          </div>
        ) : null}
        {from.email ? (
          <div style={{ fontSize: `${block.fontSize - 1.5}px`, color: "#433E34" }}>
            {from.email}
          </div>
        ) : null}
        {from.phone ? (
          <div style={{ fontSize: `${block.fontSize - 1.5}px`, color: "#433E34" }}>
            {from.phone}
          </div>
        ) : null}
        {from.address ? (
          <div style={{ fontSize: `${block.fontSize - 2}px`, color: "#5C564A" }}>
            {from.address}
          </div>
        ) : null}
        {from.taxId ? (
          <div style={{ fontSize: `${block.fontSize - 2}px`, color: "#5C564A" }}>
            Tax / GSTIN: {from.taxId}
          </div>
        ) : null}
      </div>
    );
  }

  if (block.kind === "party-to") {
    return (
      <div style={{ lineHeight: 1.42 }}>
        <div
          style={{
            fontSize: "9.5px",
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            color: accent,
            marginBottom: "4px",
          }}
        >
          Bill To
        </div>
        <div style={{ fontWeight: 700, fontSize: `${block.fontSize + 1}px` }}>
          {to.company ? `${to.name} (${to.company})` : to.name || "Client"}
        </div>
        {to.email ? (
          <div style={{ fontSize: `${block.fontSize - 1.5}px`, color: "#433E34" }}>
            {to.email}
          </div>
        ) : null}
        {to.phone ? (
          <div style={{ fontSize: `${block.fontSize - 1.5}px`, color: "#433E34" }}>
            {to.phone}
          </div>
        ) : null}
        {to.address ? (
          <div style={{ fontSize: `${block.fontSize - 2}px`, color: "#5C564A" }}>
            {to.address}
          </div>
        ) : null}
        {to.taxId ? (
          <div style={{ fontSize: `${block.fontSize - 2}px`, color: "#5C564A" }}>
            Tax / GSTIN: {to.taxId}
          </div>
        ) : null}
      </div>
    );
  }

  if (block.kind === "scope") {
    return (
      <div
        style={{
          borderLeft: `3px solid ${accent}`,
          paddingLeft: "10px",
          lineHeight: 1.4,
        }}
      >
        <div
          style={{
            fontSize: "9.5px",
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            color: accent,
            marginBottom: "2px",
          }}
        >
          Engagement
        </div>
        <div style={{ fontWeight: 700, fontSize: `${block.fontSize + 2}px` }}>
          {projectTitle}
        </div>
        {templateStyle.showProjectScope && projectDescription ? (
          <div
            style={{
              fontSize: `${block.fontSize - 1}px`,
              color: "#433E34",
              marginTop: "2px",
            }}
          >
            {projectDescription}
          </div>
        ) : null}
        <div
          style={{
            fontSize: "10px",
            color: "#6E685C",
            marginTop: "4px",
          }}
        >
          Status: {projectStatus} | Start:{" "}
          {projectStartDate ? formatDate(projectStartDate) : "-"} | Deadline:{" "}
          {projectDeadline ? formatDate(projectDeadline) : "-"}
        </div>
      </div>
    );
  }

  if (block.kind === "kpi-summary") {
    const cols = [
      { label: "Agreed Fee", value: formatInrText(agreedAmount), color: "#17140D" },
      { label: "Cash Paid", value: formatInrText(totals.paidAmount), color: "#2D6A4F" },
      ...(totals.discountAmount > 0
        ? [
            {
              label: "Discount",
              value: formatInrText(totals.discountAmount),
              color: "#17140D",
            },
          ]
        : []),
      {
        label: isSettled ? "Status" : "Balance",
        value: isSettled
          ? "PAYMENT DONE"
          : totals.overpaidAmount > 0
            ? `+${formatInrText(totals.overpaidAmount)}`
            : formatInrText(totals.outstandingAmount),
        color:
          totals.outstandingAmount > 0 || totals.overpaidAmount > 0
            ? "#B84A32"
            : "#2D6A4F",
      },
    ];
    return (
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))`,
          gap: "10px",
          alignItems: "center",
          width: "100%",
          height: "100%",
        }}
      >
        {cols.map((col) => (
          <div key={col.label}>
            <div
              style={{
                fontSize: "9px",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                color: accent,
              }}
            >
              {col.label}
            </div>
            <div
              style={{
                fontSize: `${block.fontSize}px`,
                fontWeight: 700,
                color: col.color,
                marginTop: "3px",
              }}
            >
              {col.value}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (block.kind === "payment-table") {
    if (!templateStyle.showPaymentTable) {
      return isEditor ? (
        <div
          style={{
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            border: "1px dashed #B88E3D",
            color: "#6E685C",
            fontSize: "11px",
            textAlign: "center",
            padding: "8px",
          }}
        >
          Payment History Table (Hidden until &quot;Show Payment History&quot; is ON)
        </div>
      ) : null;
    }

    return (
      <div>
        <div
          style={{
            fontSize: "11px",
            fontWeight: 700,
            marginBottom: "6px",
            color: block.textColor,
          }}
        >
          Payment History ({payments.length})
        </div>
        <div style={{ border: "1px solid #DFD5C0", overflow: "hidden" }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "18% 15% 21% 24% 22%",
              backgroundColor: "#F3EDE0",
              padding: "6px 8px",
              fontSize: "9px",
              fontWeight: 700,
              borderBottom: "1px solid #DFD5C0",
            }}
          >
            <div>DATE</div>
            <div>TYPE</div>
            <div>METHOD</div>
            <div>NOTE</div>
            <div style={{ textAlign: "right" }}>AMOUNT</div>
          </div>
          {payments.length === 0 ? (
            <div
              style={{
                padding: "10px",
                fontSize: "10px",
                textAlign: "center",
                color: "#6E685C",
              }}
            >
              No payments recorded yet.
            </div>
          ) : (
            payments.slice(0, 6).map((p) => (
              <div
                key={p.id}
                style={{
                  display: "grid",
                  gridTemplateColumns: "18% 15% 21% 24% 22%",
                  padding: "5px 8px",
                  fontSize: "10px",
                  borderBottom: "1px solid #EAE4D6",
                  alignItems: "center",
                }}
              >
                <div>{formatDate(p.date)}</div>
                <div style={{ textTransform: "uppercase" }}>{p.type}</div>
                <div>{p.method}</div>
                <div
                  style={{
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {p.note || "-"}
                </div>
                <div style={{ textAlign: "right", fontWeight: 700 }}>
                  {formatInrText(p.amount)}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  if (block.kind === "payment-method") {
    const showUpi =
      (paymentMethodMode === "upi" || paymentMethodMode === "both") &&
      Boolean(upi.upiId.trim() || upi.payeeName.trim());
    const showBank =
      (paymentMethodMode === "bank" || paymentMethodMode === "both") &&
      Boolean(
        bank.accountNumber.trim() ||
          bank.bankName.trim() ||
          bank.ifscCode.trim()
      );

    if (paymentMethodMode === "none" || (!showUpi && !showBank)) {
      return isEditor ? (
        <div
          style={{
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            border: "1px dashed #B88E3D",
            color: "#6E685C",
            fontSize: "11px",
            textAlign: "center",
          }}
        >
          Payment Instructions Slot (Set UPI/Bank details to show)
        </div>
      ) : null;
    }

    return (
      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            showUpi && showBank ? "1fr 1fr" : "minmax(0, 1fr)",
          gap: "14px",
          lineHeight: 1.45,
        }}
      >
        {showUpi ? (
          <div>
            <div
              style={{
                fontSize: "9.5px",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                color: accent,
                marginBottom: "3px",
              }}
            >
              UPI Payment
            </div>
            {upi.upiId ? (
              <div style={{ fontWeight: 700 }}>UPI ID: {upi.upiId}</div>
            ) : null}
            {upi.payeeName ? <div>Payee: {upi.payeeName}</div> : null}
            {upi.note ? (
              <div style={{ color: "#5C564A", fontSize: "10.5px" }}>
                Ref: {upi.note}
              </div>
            ) : null}
          </div>
        ) : null}
        {showBank ? (
          <div>
            <div
              style={{
                fontSize: "9.5px",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                color: accent,
                marginBottom: "3px",
              }}
            >
              Bank Transfer (NEFT / IMPS)
            </div>
            {bank.accountHolder ? (
              <div style={{ fontWeight: 700 }}>
                A/C Name: {bank.accountHolder}
              </div>
            ) : null}
            {bank.bankName ? <div>Bank: {bank.bankName}</div> : null}
            {bank.accountNumber ? <div>A/C #: {bank.accountNumber}</div> : null}
            {bank.ifscCode ? <div>IFSC: {bank.ifscCode}</div> : null}
            {bank.branch ? <div>Branch: {bank.branch}</div> : null}
          </div>
        ) : null}
      </div>
    );
  }

  if (block.kind === "signature") {
    return (
      <div
        style={{
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-end",
          alignItems: block.textAlign === "left" ? "flex-start" : block.textAlign === "right" ? "flex-end" : "center",
        }}
      >
        <div
          style={{
            width: "100%",
            borderTop: `1px solid ${accent}`,
            paddingTop: "6px",
            fontSize: `${block.fontSize}px`,
            fontWeight: 600,
            color: block.textColor,
          }}
        >
          {block.content || templateStyle.signatureLabel || "Authorized Signature"}
        </div>
      </div>
    );
  }

  return null;
}

function ScaledA4Container({
  children,
}: {
  children: React.ReactNode;
}) {
  const hostRef = React.useRef<HTMLDivElement>(null);
  const [scale, setScale] = React.useState(0.65);

  React.useEffect(() => {
    const node = hostRef.current;
    if (!node) return;
    const update = () => {
      const width = node.clientWidth;
      if (width > 0) {
        setScale(Math.min(1, width / A4_CANVAS_WIDTH));
      }
    };
    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={hostRef}
      style={{
        width: "100%",
        height: `${Math.round(A4_CANVAS_HEIGHT * scale)}px`,
        overflow: "hidden",
        borderRadius: "10px",
        border: "1px solid #DFD5C0",
        backgroundColor: "#FFFFFF",
      }}
    >
      <div
        style={{
          width: `${A4_CANVAS_WIDTH}px`,
          minHeight: `${A4_CANVAS_HEIGHT}px`,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
        }}
      >
        {children}
      </div>
    </div>
  );
}

export const InvoicePreviewSheet = React.forwardRef<
  HTMLDivElement,
  InvoicePreviewProps
>(function InvoicePreviewSheet(props, ref) {
  const {
    invoiceNumber,
    issuedDate,
    dueDate,
    templateStyle,
    from,
    to,
    projectTitle,
    projectDescription,
    projectStatus,
    projectStartDate,
    projectDeadline,
    agreedAmount,
    totals,
    payments,
    paymentMethodMode,
    upi,
    bank,
    termsNote,
    unscaled = false,
  } = props;

  const mode = templateStyle.mode ?? "structured";
  const accent = normalizeHexColor(templateStyle.accentColor, "#B88E3D");

  // 1) CANVAS MODE (Canva-style positioned A4 sheet)
  if (mode === "canvas") {
    const ctx = buildPreviewRenderContext(props);
    const tokens = buildInvoiceTokenMap(ctx);
    const hasPayMethod =
      paymentMethodMode !== "none" &&
      Boolean(
        upi.upiId.trim() ||
          upi.payeeName.trim() ||
          bank.accountNumber.trim() ||
          bank.bankName.trim() ||
          bank.ifscCode.trim()
      );
    const compactedBlocks = compactVisibleCanvasBlocks(
      templateStyle.canvasBlocks ?? [],
      {
        showPaymentTable: templateStyle.showPaymentTable,
        showPaymentMethod: hasPayMethod,
        showProjectScope: templateStyle.showProjectScope,
        showSignatureLine: templateStyle.showSignatureLine,
        hasBgImage: Boolean(templateStyle.canvasBgImage),
      }
    );
    const sortedBlocks = [...compactedBlocks].sort(
      (a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0)
    );
    const pageBg = normalizeHexColor(templateStyle.canvasPageBg, "#FFFFFF");
    const frameColor = normalizeHexColor(
      templateStyle.canvasBorderColor,
      accent
    );
    const frameWidth = Math.max(
      0,
      Math.min(12, templateStyle.canvasBorderWidth ?? 0)
    );
    const maxBlockBottom = sortedBlocks.reduce(
      (max, b) => Math.max(max, b.y + b.h + 36),
      0
    );
    const dynamicHeight =
      templateStyle.canvasBgImage || !unscaled
        ? A4_CANVAS_HEIGHT
        : Math.max(680, Math.min(A4_CANVAS_HEIGHT, maxBlockBottom));

    const canvasInner = (
      <div
        ref={ref}
        style={{
          position: "relative",
          width: `${A4_CANVAS_WIDTH}px`,
          height: `${dynamicHeight}px`,
          backgroundColor: pageBg,
          color: "#17140D",
          boxSizing: "border-box",
          overflow: "hidden",
          border: frameWidth > 0 ? `${frameWidth}px solid ${frameColor}` : "none",
          fontFamily: "Arial, Helvetica, sans-serif",
        }}
      >
        {templateStyle.canvasBgImage ? (
          <img
            src={templateStyle.canvasBgImage}
            alt="Invoice template background"
            draggable={false}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
              pointerEvents: "none",
              zIndex: 0,
            }}
          />
        ) : null}

        {sortedBlocks.map((block) => {
          return (
            <div
              key={block.id}
              style={{
                position: "absolute",
                left: `${block.x}px`,
                top: `${block.y}px`,
                width: `${block.w}px`,
                minHeight: `${block.h}px`,
                zIndex: block.zIndex ?? 1,
                fontSize: `${block.fontSize}px`,
                fontWeight: mapCanvasFontWeight(block.fontWeight),
                fontStyle: block.fontStyle ?? "normal",
                textDecoration: block.textDecoration ?? "none",
                textTransform: block.textTransform ?? "none",
                letterSpacing:
                  block.letterSpacing && block.letterSpacing !== 0
                    ? `${block.letterSpacing}px`
                    : undefined,
                lineHeight: block.lineHeight ?? 1.38,
                textShadow: resolveInvoiceTextShadowCss(
                  block.textShadow,
                  block.accentColor || templateStyle.accentColor
                ),
                fontFamily: mapCanvasFontFamily(block.fontFamily),
                textAlign: block.textAlign,
                color: block.textColor || "#17140D",
                backgroundColor: block.bgColor || "transparent",
                border:
                  block.borderWidth > 0 && block.kind !== "signature"
                    ? `${block.borderWidth}px solid ${block.borderColor || accent}`
                    : "none",
                borderRadius: `${block.borderRadius ?? 0}px`,
                padding: `${block.padding ?? 0}px`,
                opacity: block.opacity ?? 1,
                boxSizing: "border-box",
                overflow: "hidden",
                wordBreak: "break-word",
                overflowWrap: "anywhere",
              }}
            >
              {renderCanvasBlockInner({ block, props, tokens })}
            </div>
          );
        })}
      </div>
    );

    if (unscaled) {
      return canvasInner;
    }
    return <ScaledA4Container>{canvasInner}</ScaledA4Container>;
  }

  // 2) CUSTOM HTML MODE (Imported user template with placeholder replacement)
  if (mode === "html") {
    const ctx = buildPreviewRenderContext(props);
    const renderedHtml = renderCustomInvoiceHtml(
      templateStyle.customHtml || "",
      ctx
    );

    const htmlInner = (
      <div
        ref={ref}
        style={{
          width: `${A4_CANVAS_WIDTH}px`,
          backgroundColor: "#FFFFFF",
          color: "#17140D",
          boxSizing: "border-box",
          overflow: "hidden",
        }}
        dangerouslySetInnerHTML={{
          __html:
            renderedHtml ||
            `<div style="padding:48px;font-family:Arial,sans-serif;color:#5C564A;">No HTML template loaded yet. Paste your HTML + Inline CSS template inside the Import tab.</div>`,
        }}
      />
    );

    if (unscaled) {
      return htmlInner;
    }
    return <ScaledA4Container>{htmlInner}</ScaledA4Container>;
  }

  // 3) STRUCTURED MODE (All 8 distinct presets, pure inline hex colors & full-A4 proportional flow)
  const layout = templateStyle.baseLayout;
  const isBanner = layout === "banner" || templateStyle.headerBg === "dark";
  const isMinimal = layout === "minimal";
  const isFramed = layout === "framed";
  const isSidebar = layout === "sidebar";
  const isGeometric = layout === "geometric";
  const isClassic = layout === "classic";
  const isCompact = layout === "compact";
  const isIvory =
    (templateStyle.headerBg === "ivory" || isClassic) &&
    !isBanner &&
    !isMinimal &&
    !isGeometric &&
    !isCompact;

  const isSpacious = !templateStyle.showPaymentTable;
  const surfaceBg = isMinimal
    ? "#FFFFFF"
    : isCompact
      ? "#FFF9F7"
      : isGeometric
        ? "#F0FDFA"
        : isIvory
          ? "#FAF7F0"
          : "#F6F6F7";
  const borderColor = isMinimal
    ? "#D4D4D8"
    : isGeometric || isCompact || isSidebar
      ? accent
      : "#DFD5C0";
  const radius = isMinimal || isClassic ? "0px" : isGeometric || isCompact ? "12px" : "8px";
  const blockPad = isSpacious ? (unscaled ? "20px" : "15px") : "12px";
  const sectionGap = isSpacious ? (unscaled ? "22px" : "14px") : "14px";

  const showUpi =
    (paymentMethodMode === "upi" || paymentMethodMode === "both") &&
    Boolean(upi.upiId.trim() || upi.payeeName.trim());
  const showBank =
    (paymentMethodMode === "bank" || paymentMethodMode === "both") &&
    Boolean(
      bank.accountNumber.trim() ||
        bank.bankName.trim() ||
        bank.ifscCode.trim()
    );
  const showPaymentBox =
    paymentMethodMode !== "none" && (showUpi || showBank);

  const isSettled =
    totals.outstandingAmount === 0 &&
    totals.overpaidAmount === 0 &&
    agreedAmount > 0 &&
    projectStatus !== "Cancelled";

  return (
    <div
      ref={ref}
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        width: unscaled ? `${A4_CANVAS_WIDTH}px` : "100%",
        minHeight: unscaled ? `${A4_CANVAS_HEIGHT}px` : isSpacious ? "700px" : undefined,
        backgroundColor: "#FFFFFF",
        color: "#17140D",
        border: isFramed
          ? `2px solid ${accent}`
          : unscaled
            ? "none"
            : `1px solid ${borderColor}`,
        outline: isFramed ? "1px solid #DFD5C0" : undefined,
        outlineOffset: isFramed ? "-7px" : undefined,
        borderRadius: unscaled ? "0px" : "10px",
        padding: unscaled ? "40px" : "20px",
        paddingLeft: isSidebar ? (unscaled ? "56px" : "34px") : unscaled ? "40px" : "20px",
        paddingTop: isCompact ? (unscaled ? "46px" : "28px") : unscaled ? "40px" : "20px",
        fontSize: "12px",
        lineHeight: isSpacious ? 1.55 : 1.45,
        fontFamily: isClassic
          ? "Georgia, 'Times New Roman', serif"
          : "Arial, Helvetica, sans-serif",
        boxSizing: "border-box",
        overflow: "hidden",
      }}
    >
      {/* Executive Ribbon left accent bar */}
      {isSidebar ? (
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            bottom: 0,
            width: unscaled ? "16px" : "10px",
            backgroundColor: accent,
          }}
        />
      ) : null}

      {/* Crisp Bento top accent band */}
      {isCompact ? (
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 0,
            height: unscaled ? "14px" : "9px",
            backgroundColor: accent,
          }}
        />
      ) : null}

      {/* Upper & Main Content Flowing Group */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: sectionGap,
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            flexDirection: isClassic ? "column" : "row",
            flexWrap: "wrap",
            alignItems: isClassic ? "center" : "flex-start",
            textAlign: isClassic ? "center" : "left",
            justifyContent: "space-between",
            gap: "12px",
            backgroundColor: isBanner
              ? "#17140D"
              : isGeometric
                ? "#F0FDFA"
                : isIvory
                  ? "#FAF7F0"
                  : "#FFFFFF",
            color: isBanner ? "#F2EEE6" : "#17140D",
            borderBottom: isBanner
              ? "none"
              : isClassic
                ? `4px double ${accent}`
                : `2px solid ${accent}`,
            borderRadius: isBanner || isIvory || isGeometric ? radius : "0px",
            padding:
              isBanner || isIvory || isGeometric
                ? isSpacious
                  ? "20px"
                  : "16px"
                : "0px 0px 14px 0px",
          }}
        >
          <div>
            {templateStyle.brandBadgeText.trim() ? (
              <div
                style={{
                  display: "inline-block",
                  fontSize: "9.5px",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.14em",
                  color: isBanner || isGeometric ? "#17140D" : accent,
                  backgroundColor: isBanner || isGeometric ? accent : "transparent",
                  padding: isBanner || isGeometric ? "2px 8px" : "0px",
                  borderRadius: "99px",
                  marginBottom: "6px",
                }}
              >
                {templateStyle.brandBadgeText}
              </div>
            ) : null}
            <div
              style={{
                fontFamily: isMinimal || isGeometric ? "Arial, sans-serif" : "Georgia, 'Times New Roman', serif",
                fontSize: isClassic ? "24px" : "21px",
                fontWeight: 700,
                color: isBanner ? "#F2EEE6" : "#17140D",
              }}
            >
              {from.name || "Your Studio / Name"}
            </div>
            {from.roleTitle ? (
              <div style={{ fontSize: "11px", color: accent, marginTop: "3px" }}>
                {from.roleTitle}
              </div>
            ) : null}
          </div>

          <div style={{ textAlign: isClassic ? "center" : "right" }}>
            <div
              style={{
                fontSize: isClassic ? "14px" : "19px",
                fontWeight: 700,
                letterSpacing: "0.08em",
                color: accent,
              }}
            >
              {templateStyle.titleLabel || "INVOICE"}
            </div>
            <div
              style={{
                fontSize: "11px",
                fontFamily: isMinimal ? "ui-monospace, monospace" : "inherit",
                color: isBanner ? "#D6CFC0" : "#5C564A",
                marginTop: "4px",
              }}
            >
              # {invoiceNumber}
            </div>
            <div
              style={{
                fontSize: "10.5px",
                color: isBanner ? "#D6CFC0" : "#5C564A",
                marginTop: "2px",
              }}
            >
              Issued: {issuedDate ? formatDate(issuedDate) : "-"}
              {dueDate ? `  |  Due: ${formatDate(dueDate)}` : ""}
            </div>
          </div>
        </div>

        {/* From / Bill To */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: isSpacious ? "16px" : "12px",
          }}
        >
          <div
            style={{
              backgroundColor: surfaceBg,
              border: isMinimal ? "none" : `1px solid ${borderColor}`,
              borderBottom: `1px solid ${borderColor}`,
              borderRadius: radius,
              padding: blockPad,
            }}
          >
            <div
              style={{
                fontSize: "9.5px",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.1em",
                color: accent,
                marginBottom: "6px",
              }}
            >
              From
            </div>
            <div style={{ fontWeight: 700, color: "#17140D", fontSize: isSpacious ? "13px" : "12px" }}>
              {from.name || "-"}
            </div>
            {from.email ? (
              <div style={{ color: "#433E34", marginTop: "3px" }}>{from.email}</div>
            ) : null}
            {from.phone ? (
              <div style={{ color: "#433E34" }}>{from.phone}</div>
            ) : null}
            {from.address ? (
              <div style={{ color: "#5C564A", marginTop: "3px" }}>
                {from.address}
              </div>
            ) : null}
            {from.taxId ? (
              <div style={{ color: "#5C564A", marginTop: "3px" }}>
                Tax / GSTIN: {from.taxId}
              </div>
            ) : null}
          </div>

          <div
            style={{
              backgroundColor: surfaceBg,
              border: isMinimal ? "none" : `1px solid ${borderColor}`,
              borderBottom: `1px solid ${borderColor}`,
              borderRadius: radius,
              padding: blockPad,
            }}
          >
            <div
              style={{
                fontSize: "9.5px",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.1em",
                color: accent,
                marginBottom: "6px",
              }}
            >
              Bill To
            </div>
            <div style={{ fontWeight: 700, color: "#17140D", fontSize: isSpacious ? "13px" : "12px" }}>
              {to.company ? `${to.name} (${to.company})` : to.name || "Client"}
            </div>
            {to.email ? (
              <div style={{ color: "#433E34", marginTop: "3px" }}>{to.email}</div>
            ) : null}
            {to.phone ? (
              <div style={{ color: "#433E34" }}>{to.phone}</div>
            ) : null}
            {to.address ? (
              <div style={{ color: "#5C564A", marginTop: "3px" }}>
                {to.address}
              </div>
            ) : null}
            {to.taxId ? (
              <div style={{ color: "#5C564A", marginTop: "3px" }}>
                Tax / GSTIN: {to.taxId}
              </div>
            ) : null}
          </div>
        </div>

        {/* Project Engagement */}
        <div
          style={{
            backgroundColor: isMinimal ? "#FFFFFF" : isGeometric ? "#FFFFFF" : "#FCFBF8",
            border: isMinimal ? "none" : `1px solid ${borderColor}`,
            borderBottom: `1px solid ${borderColor}`,
            borderLeft: `4px solid ${accent}`,
            borderRadius: radius,
            padding: blockPad,
          }}
        >
          <div
            style={{
              fontSize: "9.5px",
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.1em",
              color: accent,
              marginBottom: "4px",
            }}
          >
            Project Engagement
          </div>
          <div
            style={{
              fontSize: isSpacious ? "16px" : "14px",
              fontWeight: 700,
              color: "#17140D",
            }}
          >
            {projectTitle}
          </div>
          {templateStyle.showProjectScope && projectDescription ? (
            <div style={{ color: "#433E34", marginTop: "5px" }}>
              {projectDescription}
            </div>
          ) : null}
          <div style={{ color: "#6E685C", fontSize: "10.5px", marginTop: "8px" }}>
            Status: {projectStatus} | Start:{" "}
            {projectStartDate ? formatDate(projectStartDate) : "-"} | Deadline:{" "}
            {projectDeadline ? formatDate(projectDeadline) : "-"}
          </div>
        </div>

        {/* Financial KPI Summary (Geometric uses inverted dark banner!) */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              totals.discountAmount > 0 ? "repeat(4, 1fr)" : "repeat(3, 1fr)",
            gap: "12px",
            backgroundColor: isGeometric
              ? "#17140D"
              : isMinimal
                ? "#FFFFFF"
                : surfaceBg,
            color: isGeometric ? "#F2EEE6" : "#17140D",
            border: isCompact
              ? `2px solid ${accent}`
              : isMinimal
                ? "none"
                : `1px solid ${borderColor}`,
            borderBottom: `1px solid ${borderColor}`,
            borderRadius: radius,
            padding: blockPad,
          }}
        >
          <div>
            <div
              style={{
                fontSize: "9.5px",
                fontWeight: 700,
                textTransform: "uppercase",
                color: isGeometric ? "#C9A45C" : "#6E685C",
              }}
            >
              Agreed Fee
            </div>
            <div
              style={{
                fontSize: isSpacious ? "17px" : "14px",
                fontWeight: 700,
                color: isGeometric ? "#FFFFFF" : "#17140D",
                marginTop: "4px",
              }}
            >
              {formatInrText(agreedAmount)}
            </div>
          </div>
          <div>
            <div
              style={{
                fontSize: "9.5px",
                fontWeight: 700,
                textTransform: "uppercase",
                color: isGeometric ? "#C9A45C" : "#6E685C",
              }}
            >
              Cash Paid
            </div>
            <div
              style={{
                fontSize: isSpacious ? "17px" : "14px",
                fontWeight: 700,
                color: isGeometric ? "#5EEAD4" : "#2D6A4F",
                marginTop: "4px",
              }}
            >
              {formatInrText(totals.paidAmount)}
            </div>
          </div>
          {totals.discountAmount > 0 ? (
            <div>
              <div
                style={{
                  fontSize: "9.5px",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  color: isGeometric ? "#C9A45C" : "#6E685C",
                }}
              >
                Discount
              </div>
              <div
                style={{
                  fontSize: isSpacious ? "17px" : "14px",
                  fontWeight: 700,
                  color: isGeometric ? "#FFFFFF" : "#17140D",
                  marginTop: "4px",
                }}
              >
                {formatInrText(totals.discountAmount)}
              </div>
            </div>
          ) : null}
          <div>
            <div
              style={{
                fontSize: "9.5px",
                fontWeight: 700,
                textTransform: "uppercase",
                color: isGeometric ? "#C9A45C" : "#6E685C",
              }}
            >
              {isSettled ? "Status" : "Balance Due"}
            </div>
            <div
              style={{
                fontSize: isSpacious ? "17px" : "14px",
                fontWeight: 700,
                color:
                  totals.outstandingAmount > 0 || totals.overpaidAmount > 0
                    ? isGeometric
                      ? "#FDA4AF"
                      : "#B84A32"
                    : isGeometric
                      ? "#5EEAD4"
                      : "#2D6A4F",
                marginTop: "4px",
              }}
            >
              {isSettled
                ? "PAYMENT DONE"
                : totals.overpaidAmount > 0
                  ? `+${formatInrText(totals.overpaidAmount)}`
                  : formatInrText(totals.outstandingAmount)}
            </div>
          </div>
        </div>

        {/* Payment History Table (Strictly Opt-in!) */}
        {templateStyle.showPaymentTable ? (
          <div>
            <div
              style={{
                fontSize: "10px",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                color: accent,
                marginBottom: "6px",
              }}
            >
              Payment History ({payments.length})
            </div>
            <div
              style={{
                border: `1px solid ${borderColor}`,
                borderRadius: radius,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "18% 15% 21% 24% 22%",
                  backgroundColor: isBanner ? "#17140D" : isMinimal ? "#F4F4F5" : "#F3EDE0",
                  color: isBanner ? "#E7CF98" : "#17140D",
                  padding: "7px 10px",
                  fontSize: "9.5px",
                  fontWeight: 700,
                  borderBottom: `1px solid ${borderColor}`,
                }}
              >
                <div>Date</div>
                <div>Type</div>
                <div>Method</div>
                <div>Note</div>
                <div style={{ textAlign: "right" }}>Amount</div>
              </div>
              {payments.length === 0 ? (
                <div
                  style={{
                    padding: "12px",
                    textAlign: "center",
                    color: "#6E685C",
                  }}
                >
                  No payments recorded yet.
                </div>
              ) : (
                payments.map((p) => (
                  <div
                    key={p.id}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "18% 15% 21% 24% 22%",
                      padding: "6px 10px",
                      fontSize: "10.5px",
                      borderBottom: "1px solid #EAE4D6",
                      alignItems: "center",
                    }}
                  >
                    <div>{formatDate(p.date)}</div>
                    <div style={{ textTransform: "uppercase" }}>{p.type}</div>
                    <div>{p.method}</div>
                    <div
                      style={{
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {p.note || "-"}
                    </div>
                    <div style={{ textAlign: "right", fontWeight: 700 }}>
                      {formatInrText(p.amount)}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : null}

        {/* Payment Instructions */}
        {showPaymentBox ? (
          <div
            style={{
              backgroundColor: surfaceBg,
              border: `1px solid ${borderColor}`,
              borderRadius: radius,
              padding: blockPad,
            }}
          >
            <div
              style={{
                fontSize: "9.5px",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                color: accent,
                marginBottom: "8px",
              }}
            >
              How to Pay
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  showUpi && showBank ? "1fr 1fr" : "minmax(0, 1fr)",
                gap: "12px",
              }}
            >
              {showUpi ? (
                <div>
                  <div
                    style={{
                      fontSize: "10px",
                      fontWeight: 700,
                      color: "#6E685C",
                      marginBottom: "2px",
                    }}
                  >
                    UPI Payment
                  </div>
                  {upi.upiId ? (
                    <div style={{ fontWeight: 700 }}>UPI ID: {upi.upiId}</div>
                  ) : null}
                  {upi.payeeName ? <div>Payee: {upi.payeeName}</div> : null}
                  {upi.note ? (
                    <div style={{ color: "#5C564A" }}>Ref: {upi.note}</div>
                  ) : null}
                </div>
              ) : null}
              {showBank ? (
                <div>
                  <div
                    style={{
                      fontSize: "10px",
                      fontWeight: 700,
                      color: "#6E685C",
                      marginBottom: "2px",
                    }}
                  >
                    Bank Transfer
                  </div>
                  {bank.accountHolder ? (
                    <div style={{ fontWeight: 700 }}>
                      A/C Name: {bank.accountHolder}
                    </div>
                  ) : null}
                  {bank.bankName ? <div>Bank: {bank.bankName}</div> : null}
                  {bank.accountNumber ? (
                    <div>A/C #: {bank.accountNumber}</div>
                  ) : null}
                  {bank.ifscCode ? <div>IFSC: {bank.ifscCode}</div> : null}
                  {bank.branch ? <div>Branch: {bank.branch}</div> : null}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      {/* Balanced Lower Footer Anchor (Terms + Signature + Statement Line) */}
      <div style={{ marginTop: isSpacious ? "24px" : "14px" }}>
        {Boolean(termsNote && termsNote.trim()) || templateStyle.showSignatureLine ? (
          <div
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "flex-end",
              justifyContent: "space-between",
              gap: "16px",
              borderTop: `1px solid ${borderColor}`,
              paddingTop: "14px",
              marginBottom: "12px",
            }}
          >
            <div style={{ flex: 1, color: "#5C564A", fontSize: "10.5px" }}>
              {termsNote && termsNote.trim() ? (
                <>
                  <div
                    style={{
                      fontWeight: 700,
                      color: "#17140D",
                      marginBottom: "2px",
                    }}
                  >
                    Notes & Terms
                  </div>
                  <div>{termsNote.trim()}</div>
                </>
              ) : null}
            </div>

            {templateStyle.showSignatureLine ? (
              <div style={{ width: "180px", textAlign: "center", flexShrink: 0 }}>
                <div
                  style={{
                    borderTop: `1px solid ${accent}`,
                    paddingTop: "5px",
                    marginTop: "22px",
                    fontSize: "10.5px",
                    fontWeight: 600,
                    color: "#5C564A",
                  }}
                >
                  {templateStyle.signatureLabel || "Authorized Signature"}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: `1px solid ${borderColor}`,
            paddingTop: "10px",
            fontSize: "10px",
            color: "#6E685C",
          }}
        >
          <span>
            {from.name || "FreelanceFlow"} · #{invoiceNumber}
          </span>
          <span style={{ fontWeight: 700, color: isSettled ? "#2D6A4F" : accent }}>
            {isSettled
              ? "STATUS: PAYMENT DONE"
              : totals.overpaidAmount > 0
                ? `OVERPAID: +${formatInrText(totals.overpaidAmount)}`
                : `BALANCE DUE: ${formatInrText(totals.outstandingAmount)}`}
          </span>
        </div>
      </div>
    </div>
  );
});
