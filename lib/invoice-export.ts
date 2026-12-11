"use client";

import { toBlob, toPng } from "html-to-image";
import { jsPDF } from "jspdf";

async function waitForDocumentFonts(): Promise<void> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Ignore font readiness rejection in constrained environments
    }
  }
}

export async function captureElementToPngBlob(
  element: HTMLElement
): Promise<Blob> {
  await waitForDocumentFonts();
  try {
    const blob = await toBlob(element, {
      pixelRatio: 2,
      backgroundColor: "#ffffff",
      cacheBust: true,
    });
    if (blob) return blob;
  } catch {
    // Retry skipping external font rules in case CORS stylesheets block CSSStyleSheet.cssRules
  }

  const fallbackBlob = await toBlob(element, {
    pixelRatio: 2,
    backgroundColor: "#ffffff",
    skipFonts: true,
  });
  if (!fallbackBlob) {
    throw new Error("Could not render invoice image.");
  }
  return fallbackBlob;
}

export async function copyPngBlobToClipboard(blob: Blob): Promise<void> {
  if (
    typeof navigator === "undefined" ||
    !navigator.clipboard?.write ||
    typeof ClipboardItem === "undefined"
  ) {
    throw new Error("Clipboard image copy is not supported in this browser.");
  }

  await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
}

export function downloadBlobAsFile(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

export async function exportHtmlElementToA4PdfBlob(
  element: HTMLElement
): Promise<Blob> {
  await waitForDocumentFonts();
  let pngDataUrl: string;
  try {
    pngDataUrl = await toPng(element, {
      pixelRatio: 2,
      backgroundColor: "#ffffff",
      cacheBust: true,
    });
  } catch {
    pngDataUrl = await toPng(element, {
      pixelRatio: 2,
      backgroundColor: "#ffffff",
      skipFonts: true,
    });
  }

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });
  const pdfWidth = pdf.internal.pageSize.getWidth();
  const rect = element.getBoundingClientRect();
  const aspectHeight =
    rect.width > 0 ? (rect.height / rect.width) * pdfWidth : 297;
  const clampedHeight = Math.min(297, Math.max(120, aspectHeight));

  pdf.addImage(pngDataUrl, "PNG", 0, 0, pdfWidth, clampedHeight, undefined, "FAST");
  return pdf.output("blob");
}

export async function shareInvoiceImageOrFallback(params: {
  pngBlob: Blob;
  filename: string;
  title: string;
  text: string;
}): Promise<"shared" | "clipboard_fallback" | "cancelled"> {
  const file = new File([params.pngBlob], params.filename, {
    type: "image/png",
  });

  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      const canFiles =
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] });

      if (canFiles) {
        await navigator.share({
          title: params.title,
          text: params.text,
          files: [file],
        });
        return "shared";
      }

      // Some browsers support text+image clipboard fallback better if file share is unsupported
      await copyPngBlobToClipboard(params.pngBlob);
      return "clipboard_fallback";
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") {
        return "cancelled";
      }
      await copyPngBlobToClipboard(params.pngBlob);
      return "clipboard_fallback";
    }
  }

  await copyPngBlobToClipboard(params.pngBlob);
  return "clipboard_fallback";
}
