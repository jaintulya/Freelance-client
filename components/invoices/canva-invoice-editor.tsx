"use client";

import * as React from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Grid,
  ImagePlus,
  Italic,
  Layers,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Type,
  Underline,
  Ungroup,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { toast } from "sonner";
import {
  buildPreviewRenderContext,
  renderCanvasBlockInner,
  type InvoicePreviewProps,
} from "@/components/invoices/invoice-preview-sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  buildCanvasBlocksFromStyle,
  createNewCanvasBlock,
  ungroupCompositeCanvasBlock,
} from "@/lib/invoice-canvas";
import { buildInvoiceTokenMap } from "@/lib/invoice-html-renderer";
import {
  A4_CANVAS_HEIGHT,
  A4_CANVAS_WIDTH,
  CURATED_INVOICE_ACCENTS,
  INVOICE_FONT_CATALOG,
  TEMPLATE_VARIABLE_CHIPS,
  normalizeHexColor,
  normalizeInvoiceFontId,
  resolveInvoiceFontCss,
  resolveInvoiceTextShadowCss,
  type InvoiceCanvasBlock,
  type InvoiceCanvasBlockKind,
  type InvoiceTemplateStyleConfig,
} from "@/lib/invoice-templates";

interface CanvaInvoiceEditorProps {
  templateStyle: InvoiceTemplateStyleConfig;
  onChangeStyle: (next: InvoiceTemplateStyleConfig) => void;
  previewData: Omit<InvoicePreviewProps, "templateStyle" | "unscaled">;
  onDone: () => void;
}

type DragState =
  | {
      mode: "move" | "resize";
      blockId: string;
      startClientX: number;
      startClientY: number;
      origX: number;
      origY: number;
      origW: number;
      origH: number;
    }
  | null;

const BLOCK_LABELS: Record<InvoiceCanvasBlockKind, string> = {
  text: "Text / Variable",
  shape: "Box / Divider",
  image: "Logo / Image",
  "party-from": "From (Seller)",
  "party-to": "Bill To (Client)",
  scope: "Project Scope",
  "kpi-summary": "Fee Totals",
  "payment-table": "Payment History",
  "payment-method": "UPI / Bank Info",
  signature: "Signature Line",
};

type FontFilterCategory = "All" | "Sans" | "Display" | "Serif" | "Script" | "Mono";

const UNGROUPABLE_KINDS: ReadonlySet<InvoiceCanvasBlockKind> = new Set([
  "party-from",
  "party-to",
  "scope",
  "kpi-summary",
  "payment-method",
  "signature",
]);

function applyStylePresetPatch(
  preset:
    | "editorial-head"
    | "eyebrow-track"
    | "gold-badge"
    | "ink-pill"
    | "script-sig"
    | "ledger-num",
  accent: string
): Partial<InvoiceCanvasBlock> {
  if (preset === "editorial-head") {
    return {
      fontFamily: "playfair",
      fontSize: 24,
      fontWeight: "bold",
      fontStyle: "normal",
      textTransform: "none",
      letterSpacing: 0,
      textShadow: "soft",
      bgColor: "transparent",
      borderWidth: 0,
    };
  }
  if (preset === "eyebrow-track") {
    return {
      fontFamily: "mono",
      fontSize: 10,
      fontWeight: "bold",
      fontStyle: "normal",
      textTransform: "uppercase",
      letterSpacing: 2.5,
      textColor: accent,
      bgColor: "transparent",
      borderWidth: 0,
      textShadow: "none",
    };
  }
  if (preset === "gold-badge") {
    return {
      fontFamily: "space",
      fontSize: 10,
      fontWeight: "bold",
      textTransform: "uppercase",
      letterSpacing: 1.5,
      textColor: "#17140D",
      bgColor: accent,
      borderRadius: 99,
      padding: 6,
      borderWidth: 0,
      textShadow: "none",
    };
  }
  if (preset === "ink-pill") {
    return {
      fontFamily: "oswald",
      fontSize: 12,
      fontWeight: "bold",
      textTransform: "uppercase",
      letterSpacing: 1.8,
      textColor: "#FFFFFF",
      bgColor: "#17140D",
      borderRadius: 6,
      padding: 7,
      borderWidth: 0,
      textShadow: "none",
    };
  }
  if (preset === "script-sig") {
    return {
      fontFamily: "dancing",
      fontSize: 20,
      fontWeight: "bold",
      fontStyle: "normal",
      textTransform: "none",
      letterSpacing: 0.5,
      textColor: "#17140D",
      bgColor: "transparent",
      borderWidth: 0,
      textShadow: "none",
    };
  }
  return {
    fontFamily: "mono",
    fontSize: 14,
    fontWeight: "bold",
    fontStyle: "normal",
    textTransform: "none",
    letterSpacing: 0.5,
    bgColor: "transparent",
    borderWidth: 0,
    textShadow: "crisp",
  };
}

async function compressImageFileToDataUrl(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not load selected image."));
      el.src = objectUrl;
    });

    const maxDim = 480;
    const ratio = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
    const targetW = Math.max(1, Math.round(img.width * ratio));
    const targetH = Math.max(1, Math.round(img.height * ratio));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas context unavailable.");
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const pngUrl = canvas.toDataURL("image/png");
    if (pngUrl.length <= 280_000) {
      return pngUrl;
    }
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function CanvaInvoiceEditor({
  templateStyle,
  onChangeStyle,
  previewData,
  onDone,
}: CanvaInvoiceEditorProps) {
  const blocks = templateStyle.canvasBlocks;
  const [selectedId, setSelectedId] = React.useState<string | null>(
    blocks[0]?.id ?? null
  );
  const [inlineEditId, setInlineEditId] = React.useState<string | null>(null);
  const [fontFilter, setFontFilter] = React.useState<FontFilterCategory>("All");
  const [zoom, setZoom] = React.useState<number>(0.68);
  const [snapGrid, setSnapGrid] = React.useState<boolean>(true);
  const [dragState, setDragState] = React.useState<DragState>(null);
  const viewportRef = React.useRef<HTMLDivElement>(null);
  const imageInputRef = React.useRef<HTMLInputElement>(null);

  const selectedBlock = React.useMemo(
    () => blocks.find((b) => b.id === selectedId) ?? null,
    [blocks, selectedId]
  );

  // Auto-fit artboard comfortably inside viewport width on mount
  React.useEffect(() => {
    const node = viewportRef.current;
    if (!node) return;
    const avail = node.clientWidth - 40;
    if (avail > 200) {
      const fitted = Math.min(0.86, Math.max(0.38, avail / A4_CANVAS_WIDTH));
      setZoom(Number(fitted.toFixed(2)));
    }
  }, []);

  const snapValue = React.useCallback(
    (val: number) => (snapGrid ? Math.round(val / 8) * 8 : Math.round(val)),
    [snapGrid]
  );

  const updateBlocks = React.useCallback(
    (updater: (prev: InvoiceCanvasBlock[]) => InvoiceCanvasBlock[]) => {
      onChangeStyle({
        ...templateStyle,
        mode: "canvas",
        canvasBlocks: updater(templateStyle.canvasBlocks),
      });
    },
    [onChangeStyle, templateStyle]
  );

  const updateSelected = React.useCallback(
    (patch: Partial<InvoiceCanvasBlock>) => {
      if (!selectedId) return;
      updateBlocks((prev) =>
        prev.map((b) => (b.id === selectedId ? { ...b, ...patch } : b))
      );
    },
    [selectedId, updateBlocks]
  );

  // Pointer drag / resize listeners
  React.useEffect(() => {
    if (!dragState) return;

    const handleMove = (e: PointerEvent) => {
      const dx = (e.clientX - dragState.startClientX) / zoom;
      const dy = (e.clientY - dragState.startClientY) / zoom;

      onChangeStyle({
        ...templateStyle,
        mode: "canvas",
        canvasBlocks: templateStyle.canvasBlocks.map((b) => {
          if (b.id !== dragState.blockId) return b;
          if (dragState.mode === "move") {
            const nextX = Math.max(
              0,
              Math.min(A4_CANVAS_WIDTH - b.w, snapValue(dragState.origX + dx))
            );
            const nextY = Math.max(
              0,
              Math.min(A4_CANVAS_HEIGHT - b.h, snapValue(dragState.origY + dy))
            );
            return { ...b, x: nextX, y: nextY };
          }
          const maxW = A4_CANVAS_WIDTH - dragState.origX;
          const maxH = A4_CANVAS_HEIGHT - dragState.origY;
          const nextW = Math.max(
            24,
            Math.min(maxW, snapValue(dragState.origW + dx))
          );
          const nextH = Math.max(
            3,
            Math.min(maxH, snapValue(dragState.origH + dy))
          );
          return { ...b, w: nextW, h: nextH };
        }),
      });
    };

    const handleUp = () => setDragState(null);

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
    };
  }, [dragState, zoom, snapValue, onChangeStyle, templateStyle]);

  const handleAddBlock = (kind: InvoiceCanvasBlockKind) => {
    const maxZ = blocks.reduce((acc, b) => Math.max(acc, b.zIndex ?? 0), 0);
    const created = createNewCanvasBlock(
      kind,
      templateStyle.accentColor,
      maxZ
    );
    onChangeStyle({
      ...templateStyle,
      mode: "canvas",
      showPaymentTable:
        kind === "payment-table" ? true : templateStyle.showPaymentTable,
      canvasBlocks: [...templateStyle.canvasBlocks, created],
    });
    setSelectedId(created.id);
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      const maxZ = blocks.reduce((acc, b) => Math.max(acc, b.zIndex ?? 0), 0);
      const imgBlock: InvoiceCanvasBlock = {
        ...createNewCanvasBlock("image", templateStyle.accentColor, maxZ),
        w: 140,
        h: 72,
        x: 42,
        y: 38,
        bgColor: "transparent",
        borderWidth: 0,
        padding: 0,
        imageData: dataUrl,
      };
      updateBlocks((prev) => [...prev, imgBlock]);
      setSelectedId(imgBlock.id);
      toast.success("Logo / image added to canvas.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not load image file."
      );
    }
  };

  const handleDuplicateSelected = () => {
    if (!selectedBlock) return;
    const maxZ = blocks.reduce((acc, b) => Math.max(acc, b.zIndex ?? 0), 0);
    const copy: InvoiceCanvasBlock = {
      ...selectedBlock,
      id: `${selectedBlock.kind}-${Math.random().toString(36).slice(2, 8)}`,
      x: Math.min(A4_CANVAS_WIDTH - selectedBlock.w, selectedBlock.x + 18),
      y: Math.min(A4_CANVAS_HEIGHT - selectedBlock.h, selectedBlock.y + 18),
      zIndex: maxZ + 1,
    };
    updateBlocks((prev) => [...prev, copy]);
    setSelectedId(copy.id);
  };

  const handleDeleteSelected = () => {
    if (!selectedId) return;
    const remaining = blocks.filter((b) => b.id !== selectedId);
    updateBlocks(() => remaining);
    setSelectedId(remaining[0]?.id ?? null);
    setInlineEditId(null);
  };

  const handleUngroupSelected = () => {
    if (!selectedBlock) return;
    const split = ungroupCompositeCanvasBlock(selectedBlock);
    if (!split) return;
    updateBlocks((prev) => {
      const idx = prev.findIndex((b) => b.id === selectedBlock.id);
      if (idx === -1) return prev;
      return [...prev.slice(0, idx), ...split, ...prev.slice(idx + 1)];
    });
    const firstText = split.find((b) => b.kind === "text") ?? split[0];
    setSelectedId(firstText?.id ?? null);
    toast.success("Broken into individual editable texts! Click any piece to edit.");
  };

  const handleResetCanvasFromPreset = () => {
    const rebuilt = buildCanvasBlocksFromStyle(templateStyle);
    onChangeStyle({
      ...templateStyle,
      mode: "canvas",
      canvasBgImage: "",
      canvasBlocks: rebuilt,
    });
    setSelectedId(rebuilt[0]?.id ?? null);
    toast.success("Template reset to preset layout.");
  };

  const handleStartBlankCanvas = () => {
    onChangeStyle({
      ...templateStyle,
      mode: "canvas",
      canvasPageBg: "#FFFFFF",
      canvasBorderWidth: 0,
      canvasBgImage: "",
      canvasBlocks: [],
    });
    setSelectedId(null);
    toast.success("Started a completely blank A4 page! Add elements from the left panel.");
  };

  const fullPreviewProps: InvoicePreviewProps = {
    ...previewData,
    templateStyle,
  };
  const tokens = buildInvoiceTokenMap(
    buildPreviewRenderContext(fullPreviewProps)
  );
  const sortedBlocks = [...blocks].sort(
    (a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0)
  );

  const pageBg = normalizeHexColor(templateStyle.canvasPageBg, "#FFFFFF");
  const frameColor = normalizeHexColor(
    templateStyle.canvasBorderColor,
    templateStyle.accentColor
  );
  const frameWidth = Math.max(
    0,
    Math.min(12, templateStyle.canvasBorderWidth ?? 0)
  );

  return (
    <div className="flex h-full min-h-[600px] flex-col bg-background">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card/80 py-3 pl-4 pr-14">
        <div className="flex items-center gap-2">
          <span className="rounded-md bg-primary/15 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
            Make Your Template (A4)
          </span>
          <span className="hidden text-xs text-muted-foreground sm:inline">
            Click any word to edit or drag · Double-click text to type right on page
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant={templateStyle.showPaymentTable ? "default" : "outline"}
            size="sm"
            onClick={() =>
              onChangeStyle({
                ...templateStyle,
                showPaymentTable: !templateStyle.showPaymentTable,
              })
            }
          >
            {templateStyle.showPaymentTable
              ? "Payment History: ON"
              : "Payment History: OFF"}
          </Button>

          <Button
            type="button"
            variant={snapGrid ? "secondary" : "outline"}
            size="sm"
            onClick={() => setSnapGrid((prev) => !prev)}
            title="Toggle 8px alignment snap"
          >
            <Grid className="h-3.5 w-3.5" />
            Snap
          </Button>

          <div className="flex items-center rounded-md border border-border bg-background/70">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 px-2"
              onClick={() =>
                setZoom((z) => Math.max(0.35, Number((z - 0.08).toFixed(2))))
              }
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </Button>
            <span className="px-1.5 text-[11px] font-mono tabular-nums text-foreground">
              {Math.round(zoom * 100)}%
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 px-2"
              onClick={() =>
                setZoom((z) => Math.min(1.1, Number((z + 0.08).toFixed(2))))
              }
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </Button>
          </div>

          <Button type="button" size="sm" onClick={onDone}>
            <Check className="h-3.5 w-3.5" />
            Done Editing
          </Button>
        </div>
      </div>

      {/* Main 3-Column Studio */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[205px_minmax(0,1fr)_316px]">
        {/* Left Elements Rail */}
        <div className="overflow-y-auto border-b border-border bg-card/40 p-3 lg:border-b-0 lg:border-r">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Add Elements
            </span>
            <span className="text-[10px] text-muted-foreground">
              {blocks.length}/150
            </span>
          </div>

          <input
            ref={imageInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            className="hidden"
            onChange={handleUploadImage}
          />

          <div className="grid grid-cols-2 gap-1.5 lg:grid-cols-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="justify-start text-xs"
              onClick={() => handleAddBlock("text")}
            >
              <Type className="h-3.5 w-3.5 text-primary" />
              Text / Variable
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="justify-start text-xs"
              onClick={() => imageInputRef.current?.click()}
            >
              <ImagePlus className="h-3.5 w-3.5 text-primary" />
              Upload Logo / Seal
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="justify-start text-xs"
              onClick={() => handleAddBlock("shape")}
            >
              <Square className="h-3.5 w-3.5 text-primary" />
              Box / Divider Line
            </Button>
            {(
              [
                "party-from",
                "party-to",
                "scope",
                "kpi-summary",
                "payment-table",
                "payment-method",
                "signature",
              ] as const
            ).map((kind) => (
              <Button
                key={kind}
                type="button"
                variant="outline"
                size="sm"
                className="justify-start text-xs"
                onClick={() => handleAddBlock(kind)}
              >
                <Plus className="h-3.5 w-3.5 text-primary" />
                {BLOCK_LABELS[kind]}
              </Button>
            ))}
          </div>

          <div className="mt-4 space-y-1.5 border-t border-border pt-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full justify-start text-xs text-muted-foreground"
              onClick={handleStartBlankCanvas}
            >
              <Square className="h-3.5 w-3.5" />
              Start Blank Page
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full justify-start text-xs text-muted-foreground"
              onClick={handleResetCanvasFromPreset}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset from Preset
            </Button>
          </div>
        </div>

        {/* Center Interactive Artboard */}
        <div
          ref={viewportRef}
          className="flex min-h-[420px] items-start justify-center overflow-auto bg-[#161512] p-5"
          onClick={() => {
            setSelectedId(null);
            setInlineEditId(null);
          }}
        >
          <div
            style={{
              width: `${Math.round(A4_CANVAS_WIDTH * zoom)}px`,
              height: `${Math.round(A4_CANVAS_HEIGHT * zoom)}px`,
              flexShrink: 0,
            }}
          >
            <div
              style={{
                position: "relative",
                width: `${A4_CANVAS_WIDTH}px`,
                height: `${A4_CANVAS_HEIGHT}px`,
                transform: `scale(${zoom})`,
                transformOrigin: "top left",
                backgroundColor: pageBg,
                color: "#17140D",
                border:
                  frameWidth > 0
                    ? `${frameWidth}px solid ${frameColor}`
                    : "1px solid #DFD5C0",
                boxShadow: "0 20px 55px rgba(0, 0, 0, 0.55)",
                overflow: "hidden",
                userSelect: "none",
              }}
            >
              {templateStyle.canvasBgImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={templateStyle.canvasBgImage}
                  alt="Custom background letterhead"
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
              {sortedBlocks.length === 0 && !templateStyle.canvasBgImage ? (
                <div
                  style={{
                    position: "absolute",
                    inset: "72px",
                    border: "2px dashed #D6CFC2",
                    borderRadius: "16px",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    textAlign: "center",
                    padding: "36px",
                    pointerEvents: "none",
                    color: "#7A7365",
                    zIndex: 1,
                  }}
                >
                  <p
                    style={{
                      fontSize: "20px",
                      fontWeight: 700,
                      color: "#3F3A32",
                      margin: 0,
                    }}
                  >
                    Blank A4 Page
                  </p>
                  <p
                    style={{
                      fontSize: "13px",
                      lineHeight: 1.6,
                      maxWidth: "420px",
                      marginTop: "10px",
                    }}
                  >
                    Pick any block on the left panel (Text Box, Header Card, From
                    / Bill To, Financial Summary, UPI / Bank Box, or Shape) to
                    design your bill from scratch.
                  </p>
                </div>
              ) : null}
              {sortedBlocks.map((block) => {
                const isSelected = block.id === selectedId;
                const isInlineEditing =
                  block.id === inlineEditId && block.kind === "text";
                return (
                  <div
                    key={block.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (inlineEditId && inlineEditId !== block.id) {
                        setInlineEditId(null);
                      }
                      setSelectedId(block.id);
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      setSelectedId(block.id);
                      if (block.kind === "text") {
                        setInlineEditId(block.id);
                      }
                    }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      if (inlineEditId === block.id) return;
                      if (inlineEditId && inlineEditId !== block.id) {
                        setInlineEditId(null);
                      }
                      setSelectedId(block.id);
                      setDragState({
                        mode: "move",
                        blockId: block.id,
                        startClientX: e.clientX,
                        startClientY: e.clientY,
                        origX: block.x,
                        origY: block.y,
                        origW: block.w,
                        origH: block.h,
                      });
                    }}
                    style={{
                      position: "absolute",
                      left: `${block.x}px`,
                      top: `${block.y}px`,
                      width: `${block.w}px`,
                      height: `${block.h}px`,
                      zIndex: isInlineEditing ? 120 : (block.zIndex ?? 1),
                      fontSize: `${block.fontSize}px`,
                      fontWeight:
                        block.fontWeight === "bold"
                          ? 700
                          : block.fontWeight === "semibold"
                            ? 600
                            : 400,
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
                      fontFamily: resolveInvoiceFontCss(block.fontFamily),
                      textAlign: block.textAlign,
                      color: block.textColor || "#17140D",
                      backgroundColor: block.bgColor || "transparent",
                      border:
                        block.borderWidth > 0 && block.kind !== "signature"
                          ? `${block.borderWidth}px solid ${
                              block.borderColor || templateStyle.accentColor
                            }`
                          : "none",
                      borderRadius: `${block.borderRadius ?? 0}px`,
                      padding: `${block.padding ?? 0}px`,
                      opacity: block.opacity ?? 1,
                      boxSizing: "border-box",
                      cursor: isInlineEditing
                        ? "text"
                        : isSelected
                          ? "move"
                          : "pointer",
                      outline: isInlineEditing
                        ? "2px solid #D9B45B"
                        : isSelected
                          ? "2px solid #D9B45B"
                          : block.kind === "text"
                            ? "1px dashed rgba(184, 142, 61, 0.22)"
                            : "none",
                      outlineOffset: isSelected ? "1px" : "0px",
                      overflow: "visible",
                    }}
                  >
                    <div
                      style={{
                        width: "100%",
                        height: "100%",
                        overflow: isInlineEditing ? "visible" : "hidden",
                      }}
                    >
                      {isInlineEditing ? (
                        <textarea
                          autoFocus
                          value={block.content}
                          onChange={(e) =>
                            updateBlocks((prev) =>
                              prev.map((b) =>
                                b.id === block.id
                                  ? { ...b, content: e.target.value }
                                  : b
                              )
                            )
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Escape") {
                              e.stopPropagation();
                              setInlineEditId(null);
                            }
                          }}
                          onBlur={() => setInlineEditId(null)}
                          onClick={(e) => e.stopPropagation()}
                          onPointerDown={(e) => e.stopPropagation()}
                          style={{
                            width: "100%",
                            height: "100%",
                            resize: "none",
                            background: "rgba(255, 255, 255, 0.94)",
                            color: "#17140D",
                            font: "inherit",
                            letterSpacing: "inherit",
                            textTransform: "inherit",
                            textAlign: block.textAlign,
                            border: "none",
                            outline: "none",
                            padding: 0,
                            margin: 0,
                          }}
                        />
                      ) : (
                        renderCanvasBlockInner({
                          block,
                          props: fullPreviewProps,
                          tokens,
                          isEditor: true,
                        })
                      )}
                    </div>

                    {isSelected ? (
                      <>
                        <div
                          style={{
                            position: "absolute",
                            top: "-20px",
                            left: "0px",
                            backgroundColor: "#D9B45B",
                            color: "#17140D",
                            fontSize: "10px",
                            fontWeight: 700,
                            padding: "1px 6px",
                            borderRadius: "4px",
                            whiteSpace: "nowrap",
                            pointerEvents: "none",
                          }}
                        >
                          {BLOCK_LABELS[block.kind]} ({Math.round(block.w)}×
                          {Math.round(block.h)})
                        </div>
                        <div
                          title="Drag to resize"
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            setDragState({
                              mode: "resize",
                              blockId: block.id,
                              startClientX: e.clientX,
                              startClientY: e.clientY,
                              origX: block.x,
                              origY: block.y,
                              origW: block.w,
                              origH: block.h,
                            });
                          }}
                          style={{
                            position: "absolute",
                            right: "-6px",
                            bottom: "-6px",
                            width: "13px",
                            height: "13px",
                            borderRadius: "3px",
                            backgroundColor: "#D9B45B",
                            border: "2px solid #17140D",
                            cursor: "nwse-resize",
                            zIndex: 99,
                          }}
                        />
                      </>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Property Inspector */}
        <div className="overflow-y-auto border-t border-border bg-card/40 p-3.5 lg:border-l lg:border-t-0">
          {selectedBlock ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <div>
                  <p className="text-xs font-semibold text-foreground">
                    {BLOCK_LABELS[selectedBlock.kind]}
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    Layer z:{selectedBlock.zIndex}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0"
                    title="Bring Forward"
                    onClick={() =>
                      updateSelected({ zIndex: (selectedBlock.zIndex ?? 1) + 1 })
                    }
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0"
                    title="Send Backward"
                    onClick={() =>
                      updateSelected({
                        zIndex: Math.max(0, (selectedBlock.zIndex ?? 1) - 1),
                      })
                    }
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0"
                    title="Duplicate"
                    onClick={handleDuplicateSelected}
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                    title="Delete Block"
                    onClick={handleDeleteSelected}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              {/* Coordinates */}
              <div className="grid grid-cols-4 gap-1.5">
                {(["x", "y", "w", "h"] as const).map((field) => (
                  <label key={field} className="space-y-1">
                    <span className="text-[10px] font-semibold uppercase text-muted-foreground">
                      {field}
                    </span>
                    <Input
                      type="number"
                      className="h-7 px-1.5 text-xs"
                      value={Math.round(selectedBlock[field])}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (!Number.isFinite(val)) return;
                        updateSelected({
                          [field]: Math.max(field === "h" ? 3 : 0, val),
                        });
                      }}
                    />
                  </label>
                ))}
              </div>

              {/* Composite Block -> Break into Editable Text Boxes */}
              {UNGROUPABLE_KINDS.has(selectedBlock.kind) && (
                <div className="rounded-lg border border-[color:var(--border-gold)] bg-primary/10 p-2.5">
                  <p className="text-[11px] font-medium text-foreground">
                    Want to edit individual words inside this block?
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleUngroupSelected}
                    className="mt-2 h-7 w-full gap-1.5 text-xs"
                  >
                    <Ungroup className="h-3.5 w-3.5" />
                    Break into Editable Texts
                  </Button>
                </div>
              )}

              {/* Content & Tokens for text/signature */}
              {(selectedBlock.kind === "text" ||
                selectedBlock.kind === "signature") && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                      Text Content
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      or double-click on sheet
                    </span>
                  </div>
                  <Textarea
                    rows={3}
                    className="text-xs"
                    value={selectedBlock.content}
                    onChange={(e) =>
                      updateSelected({ content: e.target.value })
                    }
                  />
                  {selectedBlock.kind === "text" ? (
                    <div className="space-y-1">
                      <span className="text-[10px] text-muted-foreground">
                        Insert Dynamic Variable:
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {TEMPLATE_VARIABLE_CHIPS.map((chip) => (
                          <button
                            key={chip.token}
                            type="button"
                            className="rounded border border-border bg-background px-1.5 py-0.5 text-[10px] text-foreground hover:border-primary"
                            onClick={() =>
                              updateSelected({
                                content: selectedBlock.content
                                  ? `${selectedBlock.content} ${chip.token}`
                                  : chip.token,
                              })
                            }
                          >
                            +{chip.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              )}

              {/* Rich Canva Typography & Text Style Gallery */}
              {selectedBlock.kind !== "shape" &&
              selectedBlock.kind !== "image" ? (
                <div className="space-y-3 border-t border-border pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                      Fonts &amp; Styles
                    </span>
                    <span className="text-[10px] text-primary">
                      13 fonts
                    </span>
                  </div>

                  {/* Category Filter Pills */}
                  <div className="flex flex-wrap gap-1">
                    {(
                      ["All", "Sans", "Display", "Serif", "Script", "Mono"] as const
                    ).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setFontFilter(cat)}
                        className={`cursor-pointer rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors ${
                          fontFilter === cat
                            ? "bg-primary text-primary-foreground"
                            : "bg-background text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  {/* Live-Rendered Font Catalog */}
                  <div className="grid max-h-48 grid-cols-1 gap-1.5 overflow-y-auto rounded-lg border border-border bg-background/60 p-1.5">
                    {INVOICE_FONT_CATALOG.filter(
                      (f) => fontFilter === "All" || f.category === fontFilter
                    ).map((opt) => {
                      const activeFont =
                        normalizeInvoiceFontId(selectedBlock.fontFamily) ===
                        opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateSelected({ fontFamily: opt.id })}
                          className={`flex cursor-pointer items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-left transition-all ${
                            activeFont
                              ? "border-primary bg-primary/15"
                              : "border-transparent hover:border-border hover:bg-card"
                          }`}
                        >
                          <div className="min-w-0">
                            <p
                              className="truncate text-sm text-foreground"
                              style={{ fontFamily: opt.cssFamily }}
                            >
                              {opt.label}
                            </p>
                            <p
                              className="truncate text-[10px] text-muted-foreground"
                              style={{ fontFamily: opt.cssFamily }}
                            >
                              {opt.sampleText}
                            </p>
                          </div>
                          <span className="shrink-0 rounded bg-card/80 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-muted-foreground">
                            {opt.category}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Font Size & Weight */}
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-[10px] text-muted-foreground">
                        Size ({selectedBlock.fontSize}px)
                      </span>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 px-2"
                          onClick={() =>
                            updateSelected({
                              fontSize: Math.max(8, selectedBlock.fontSize - 1),
                            })
                          }
                        >
                          <Minus className="h-3 w-3" />
                        </Button>
                        <Input
                          type="number"
                          className="h-7 px-1 text-center text-xs"
                          value={selectedBlock.fontSize}
                          onChange={(e) =>
                            updateSelected({
                              fontSize: Math.min(
                                72,
                                Math.max(8, Number(e.target.value) || 12)
                              ),
                            })
                          }
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 px-2"
                          onClick={() =>
                            updateSelected({
                              fontSize: Math.min(72, selectedBlock.fontSize + 1),
                            })
                          }
                        >
                          <Plus className="h-3 w-3" />
                        </Button>
                      </div>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-muted-foreground">
                        Weight
                      </span>
                      <div className="grid grid-cols-3 gap-1">
                        {(["normal", "semibold", "bold"] as const).map((w) => (
                          <Button
                            key={w}
                            type="button"
                            size="sm"
                            variant={
                              selectedBlock.fontWeight === w
                                ? "default"
                                : "outline"
                            }
                            className="h-7 px-1 text-[10px]"
                            onClick={() => updateSelected({ fontWeight: w })}
                          >
                            {w === "normal"
                              ? "Reg"
                              : w === "semibold"
                                ? "Med"
                                : "Bold"}
                          </Button>
                        ))}
                      </div>
                    </label>
                  </div>

                  {/* Format Bar: Italic, Underline, Case, Alignment */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] text-muted-foreground">
                      Style, Case &amp; Align
                    </span>
                    <div className="grid grid-cols-6 gap-1">
                      <Button
                        type="button"
                        size="sm"
                        title="Italic"
                        variant={
                          selectedBlock.fontStyle === "italic"
                            ? "default"
                            : "outline"
                        }
                        className="h-7 px-0"
                        onClick={() =>
                          updateSelected({
                            fontStyle:
                              selectedBlock.fontStyle === "italic"
                                ? "normal"
                                : "italic",
                          })
                        }
                      >
                        <Italic className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        title="Underline"
                        variant={
                          selectedBlock.textDecoration === "underline"
                            ? "default"
                            : "outline"
                        }
                        className="h-7 px-0"
                        onClick={() =>
                          updateSelected({
                            textDecoration:
                              selectedBlock.textDecoration === "underline"
                                ? "none"
                                : "underline",
                          })
                        }
                      >
                        <Underline className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        title="Toggle Uppercase"
                        variant={
                          selectedBlock.textTransform === "uppercase"
                            ? "default"
                            : "outline"
                        }
                        className="h-7 px-0 text-[10px] font-bold"
                        onClick={() =>
                          updateSelected({
                            textTransform:
                              selectedBlock.textTransform === "uppercase"
                                ? "none"
                                : "uppercase",
                          })
                        }
                      >
                        AA
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={
                          selectedBlock.textAlign === "left"
                            ? "default"
                            : "outline"
                        }
                        className="h-7 px-0"
                        onClick={() => updateSelected({ textAlign: "left" })}
                      >
                        <AlignLeft className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={
                          selectedBlock.textAlign === "center"
                            ? "default"
                            : "outline"
                        }
                        className="h-7 px-0"
                        onClick={() => updateSelected({ textAlign: "center" })}
                      >
                        <AlignCenter className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={
                          selectedBlock.textAlign === "right"
                            ? "default"
                            : "outline"
                        }
                        className="h-7 px-0"
                        onClick={() => updateSelected({ textAlign: "right" })}
                      >
                        <AlignRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>

                  {/* Letter Spacing & Line Height */}
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-[10px] text-muted-foreground">
                        Tracking ({selectedBlock.letterSpacing ?? 0}px)
                      </span>
                      <input
                        type="range"
                        min={-2}
                        max={12}
                        step={0.5}
                        value={selectedBlock.letterSpacing ?? 0}
                        onChange={(e) =>
                          updateSelected({
                            letterSpacing: Number(e.target.value),
                          })
                        }
                        className="w-full accent-primary"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-muted-foreground">
                        Line Height ({(selectedBlock.lineHeight ?? 1.38).toFixed(2)})
                      </span>
                      <input
                        type="range"
                        min={0.95}
                        max={2.2}
                        step={0.05}
                        value={selectedBlock.lineHeight ?? 1.38}
                        onChange={(e) =>
                          updateSelected({
                            lineHeight: Number(e.target.value),
                          })
                        }
                        className="w-full accent-primary"
                      />
                    </label>
                  </div>

                  {/* Text Effect & Quick Style Presets */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] text-muted-foreground">
                      Text Effect / Shadow
                    </span>
                    <div className="grid grid-cols-4 gap-1">
                      {(["none", "soft", "crisp", "glow"] as const).map(
                        (fx) => (
                          <Button
                            key={fx}
                            type="button"
                            size="sm"
                            variant={
                              (selectedBlock.textShadow ?? "none") === fx
                                ? "default"
                                : "outline"
                            }
                            className="h-6 px-1 text-[10px] capitalize"
                            onClick={() => updateSelected({ textShadow: fx })}
                          >
                            {fx}
                          </Button>
                        )
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                      <Sparkles className="h-3 w-3 text-primary" />
                      One-Click Canva Text Styles
                    </span>
                    <div className="grid grid-cols-2 gap-1">
                      {(
                        [
                          { id: "editorial-head", label: "Luxury Heading" },
                          { id: "eyebrow-track", label: "Tracked Eyebrow" },
                          { id: "gold-badge", label: "Gold Pill Tag" },
                          { id: "ink-pill", label: "Obsidian Tag" },
                          { id: "script-sig", label: "Script Signature" },
                          { id: "ledger-num", label: "Ledger Stat" },
                        ] as const
                      ).map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() =>
                            updateSelected(
                              applyStylePresetPatch(
                                preset.id,
                                selectedBlock.accentColor ||
                                  templateStyle.accentColor
                              )
                            )
                          }
                          className="cursor-pointer rounded border border-border bg-background/70 px-2 py-1 text-left text-[10px] font-medium text-foreground transition-colors hover:border-primary hover:bg-primary/10"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Colors & Box */}
              <div className="space-y-2.5 border-t border-border pt-3">
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  Colors & Box
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="text-[10px] text-muted-foreground">
                      Text Color
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={normalizeHexColor(
                          selectedBlock.textColor,
                          "#17140D"
                        )}
                        onChange={(e) =>
                          updateSelected({ textColor: e.target.value })
                        }
                        className="h-7 w-7 cursor-pointer rounded border border-border bg-transparent p-0"
                      />
                      <Input
                        className="h-7 text-xs font-mono"
                        value={selectedBlock.textColor}
                        onChange={(e) =>
                          updateSelected({ textColor: e.target.value })
                        }
                      />
                    </div>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-muted-foreground">
                      Fill Background
                    </span>
                    <div className="flex items-center gap-1">
                      <input
                        type="color"
                        value={normalizeHexColor(
                          selectedBlock.bgColor === "transparent"
                            ? "#FFFFFF"
                            : selectedBlock.bgColor,
                          "#FFFFFF"
                        )}
                        onChange={(e) =>
                          updateSelected({ bgColor: e.target.value })
                        }
                        className="h-7 w-7 cursor-pointer rounded border border-border bg-transparent p-0"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant={
                          selectedBlock.bgColor === "transparent"
                            ? "default"
                            : "outline"
                        }
                        className="h-7 px-2 text-[10px]"
                        onClick={() =>
                          updateSelected({
                            bgColor:
                              selectedBlock.bgColor === "transparent"
                                ? "#FAF7F0"
                                : "transparent",
                          })
                        }
                      >
                        {selectedBlock.bgColor === "transparent"
                          ? "None ✓"
                          : "Clear"}
                      </Button>
                    </div>
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  <label className="space-y-1">
                    <span className="text-[10px] text-muted-foreground">
                      Border px
                    </span>
                    <Input
                      type="number"
                      min={0}
                      max={8}
                      className="h-7 text-xs"
                      value={selectedBlock.borderWidth}
                      onChange={(e) =>
                        updateSelected({
                          borderWidth: Math.min(
                            8,
                            Math.max(0, Number(e.target.value) || 0)
                          ),
                        })
                      }
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-muted-foreground">
                      Radius px
                    </span>
                    <Input
                      type="number"
                      min={0}
                      max={32}
                      className="h-7 text-xs"
                      value={selectedBlock.borderRadius}
                      onChange={(e) =>
                        updateSelected({
                          borderRadius: Math.min(
                            32,
                            Math.max(0, Number(e.target.value) || 0)
                          ),
                        })
                      }
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-muted-foreground">
                      Padding
                    </span>
                    <Input
                      type="number"
                      min={0}
                      max={32}
                      className="h-7 text-xs"
                      value={selectedBlock.padding}
                      onChange={(e) =>
                        updateSelected({
                          padding: Math.min(
                            32,
                            Math.max(0, Number(e.target.value) || 0)
                          ),
                        })
                      }
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="text-[10px] text-muted-foreground">
                      Border Color
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={normalizeHexColor(
                          selectedBlock.borderColor,
                          "#DFD5C0"
                        )}
                        onChange={(e) =>
                          updateSelected({ borderColor: e.target.value })
                        }
                        className="h-7 w-7 cursor-pointer rounded border border-border bg-transparent p-0"
                      />
                      <Input
                        className="h-7 text-xs font-mono"
                        value={selectedBlock.borderColor}
                        onChange={(e) =>
                          updateSelected({ borderColor: e.target.value })
                        }
                      />
                    </div>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-muted-foreground">
                      Opacity ({Math.round((selectedBlock.opacity ?? 1) * 100)}
                      %)
                    </span>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={selectedBlock.opacity ?? 1}
                      onChange={(e) =>
                        updateSelected({ opacity: Number(e.target.value) })
                      }
                      className="mt-1.5 w-full accent-primary"
                    />
                  </label>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-2 border-b border-border pb-2">
                <Layers className="h-4 w-4 text-primary" />
                <div>
                  <p className="text-xs font-semibold text-foreground">
                    Page & Background
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    Click any element on the A4 sheet to edit it.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  Page Paper Color
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={pageBg}
                    onChange={(e) =>
                      onChangeStyle({
                        ...templateStyle,
                        canvasPageBg: e.target.value,
                      })
                    }
                    className="h-8 w-8 cursor-pointer rounded border border-border"
                  />
                  <Input
                    className="h-8 text-xs font-mono"
                    value={templateStyle.canvasPageBg}
                    onChange={(e) =>
                      onChangeStyle({
                        ...templateStyle,
                        canvasPageBg: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {["#FFFFFF", "#FAF7F0", "#F8FAFC", "#FFFDF5"].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      className="h-6 w-6 rounded border border-border"
                      style={{ backgroundColor: hex }}
                      title={hex}
                      onClick={() =>
                        onChangeStyle({ ...templateStyle, canvasPageBg: hex })
                      }
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-2 border-t border-border pt-3">
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  Outer Page Frame
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="text-[10px] text-muted-foreground">
                      Border px (0–12)
                    </span>
                    <Input
                      type="number"
                      min={0}
                      max={12}
                      className="h-8 text-xs"
                      value={templateStyle.canvasBorderWidth}
                      onChange={(e) =>
                        onChangeStyle({
                          ...templateStyle,
                          canvasBorderWidth: Math.min(
                            12,
                            Math.max(0, Number(e.target.value) || 0)
                          ),
                        })
                      }
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-muted-foreground">
                      Frame Color
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={frameColor}
                        onChange={(e) =>
                          onChangeStyle({
                            ...templateStyle,
                            canvasBorderColor: e.target.value,
                          })
                        }
                        className="h-8 w-8 cursor-pointer rounded border border-border"
                      />
                    </div>
                  </label>
                </div>
              </div>

              <div className="space-y-2 border-t border-border pt-3">
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  Quick Theme Accent
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {CURATED_INVOICE_ACCENTS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      title={c.label}
                      className="h-6 w-6 rounded-full border border-white/20"
                      style={{ backgroundColor: c.hex }}
                      onClick={() =>
                        onChangeStyle({
                          ...templateStyle,
                          accentColor: c.hex,
                          canvasBorderColor: c.hex,
                          canvasBlocks: templateStyle.canvasBlocks.map((b) =>
                            b.kind === "shape" && b.h <= 6
                              ? { ...b, bgColor: c.hex, accentColor: c.hex }
                              : { ...b, accentColor: c.hex }
                          ),
                        })
                      }
                    />
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
