"use client";

import * as React from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  Check,
  ChevronDown,
  Copy,
  Download,
  Eye,
  FileDown,
  FileText,
  Image as ImageIcon,
  Loader2,
  Mail,
  MessageCircle,
  Palette,
  Pencil,
  Plus,
  RotateCcw,
  Share2,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  createCustomInvoiceTemplateAction,
  deleteCustomInvoiceTemplateAction,
  getInvoiceStudioDataAction,
  saveInvoicePreferencesAction,
} from "@/actions/invoice";
import { CanvaInvoiceEditor } from "@/components/invoices/canva-invoice-editor";
import { InvoicePreviewSheet } from "@/components/invoices/invoice-preview-sheet";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { buildCanvasBlocksFromStyle } from "@/lib/invoice-canvas";
import {
  captureElementToPngBlob,
  copyPngBlobToClipboard,
  downloadBlobAsFile,
  exportHtmlElementToA4PdfBlob,
  shareInvoiceImageOrFallback,
} from "@/lib/invoice-export";
import {
  A4_CANVAS_WIDTH,
  BUILTIN_INVOICE_TEMPLATES,
  CURATED_INVOICE_ACCENTS,
  type InvoiceBankDetails,
  type InvoicePartyFrom,
  type InvoicePartyTo,
  type InvoicePaymentMethodMode,
  type InvoiceTemplateStyleConfig,
  type InvoiceUpiDetails,
} from "@/lib/invoice-templates";
import type { SavedCustomTemplateDTO } from "@/lib/invoice-resolver";
import { cn, formatCurrency } from "@/lib/utils";
import type { PaymentItemDTO, ProjectStatus } from "@/types";

export interface InvoiceShareControlProps {
  projectId: string;
  projectTitle: string;
  clientName: string;
  clientCompany?: string;
  clientEmail?: string;
  clientPhone?: string;
  agreedAmount: number;
  paidAmount: number;
  discountAmount?: number;
  outstandingAmount: number;
  overpaidAmount?: number;
  buttonLabel?: string;
  variant?: "outline" | "default";
  size?: "sm" | "default";
  className?: string;
}

type StudioStep = 1 | 2 | 3;

function sanitizePhoneDigits(raw: string): string {
  return raw.replace(/[^\d]/g, "");
}

function buildShareSummaryText(params: {
  projectTitle: string;
  to: InvoicePartyTo;
  agreedAmount: number;
  paidAmount: number;
  discountAmount: number;
  outstandingAmount: number;
  overpaidAmount: number;
  paymentMethodMode: InvoicePaymentMethodMode;
  upi: InvoiceUpiDetails;
  bank: InvoiceBankDetails;
  invoiceNumber: string;
}): string {
  const clientLabel = params.to.company
    ? `${params.to.name} (${params.to.company})`
    : params.to.name;
  const lines = [
    `Invoice #${params.invoiceNumber} — ${params.projectTitle}`,
    `Bill To: ${clientLabel}`,
    `Agreed Amount: ${formatCurrency(params.agreedAmount)}`,
    `Paid Received: ${formatCurrency(params.paidAmount)}`,
  ];

  if (params.discountAmount > 0) {
    lines.push(`Discount / Waiver: ${formatCurrency(params.discountAmount)}`);
  }

  if (params.overpaidAmount > 0) {
    lines.push(
      `Overpaid Balance: +${formatCurrency(params.overpaidAmount)}`
    );
  } else if (params.outstandingAmount > 0) {
    lines.push(`Balance Due: ${formatCurrency(params.outstandingAmount)}`);
  } else {
    lines.push(`Status: Payment Done (Settled in Full)`);
  }

  if (
    (params.paymentMethodMode === "upi" ||
      params.paymentMethodMode === "both") &&
    params.upi.upiId.trim()
  ) {
    lines.push(`UPI ID: ${params.upi.upiId.trim()}`);
  }
  if (
    (params.paymentMethodMode === "bank" ||
      params.paymentMethodMode === "both") &&
    params.bank.accountNumber.trim()
  ) {
    lines.push(
      `Bank Transfer: ${params.bank.bankName || "Bank"} | A/C ${params.bank.accountNumber}${
        params.bank.ifscCode ? ` | IFSC ${params.bank.ifscCode}` : ""
      }`
    );
  }

  return lines.join("\n");
}

export function InvoiceShareControl(props: InvoiceShareControlProps) {
  const {
    projectId,
    projectTitle,
    clientName,
    clientCompany = "",
    clientEmail = "",
    clientPhone = "",
    agreedAmount,
    paidAmount,
    discountAmount = 0,
    outstandingAmount,
    overpaidAmount = 0,
    buttonLabel = "Generate Invoice",
    variant = "outline",
    size = "sm",
    className,
  } = props;

  const [open, setOpen] = React.useState(false);
  const [step, setStep] = React.useState<StudioStep>(1);
  const [loadingStudio, setLoadingStudio] = React.useState(false);
  const [generatingPdf, setGeneratingPdf] = React.useState(false);
  const [savingPrefs, setSavingPrefs] = React.useState(false);
  const [sharingFile, setSharingFile] = React.useState(false);
  const [mobilePane, setMobilePane] = React.useState<"edit" | "preview">(
    "edit"
  );

  // Live project billing snapshot
  const [accountEmail, setAccountEmail] = React.useState("");
  const [projectDescription, setProjectDescription] = React.useState("");
  const [projectStatus, setProjectStatus] =
    React.useState<ProjectStatus>("In Progress");
  const [projectStartDate, setProjectStartDate] = React.useState<string>(() =>
    new Date().toISOString()
  );
  const [projectDeadline, setProjectDeadline] = React.useState<string>(() =>
    new Date().toISOString()
  );
  const [payments, setPayments] = React.useState<PaymentItemDTO[]>([]);
  const [totals, setTotals] = React.useState({
    paidAmount,
    discountAmount,
    outstandingAmount,
    overpaidAmount,
  });

  // Template state
  const [templateId, setTemplateId] = React.useState<string>("vault-gold");
  const [templateStyle, setTemplateStyle] =
    React.useState<InvoiceTemplateStyleConfig>({
      ...BUILTIN_INVOICE_TEMPLATES[0].style,
    });
  const [customTemplates, setCustomTemplates] = React.useState<
    SavedCustomTemplateDTO[]
  >([]);
  const [newTemplateName, setNewTemplateName] = React.useState("");
  const [savingTemplate, setSavingTemplate] = React.useState(false);

  // Parties & Meta (zero preset phone/email unless stored on client/saved by user)
  const [from, setFrom] = React.useState<InvoicePartyFrom>({
    name: "Freelancer",
    roleTitle: "",
    email: "",
    phone: "",
    address: "",
    taxId: "",
  });
  const [to, setTo] = React.useState<InvoicePartyTo>({
    name: clientName,
    company: clientCompany,
    email: clientEmail,
    phone: clientPhone,
    address: "",
    taxId: "",
  });
  const [invoiceNumber, setInvoiceNumber] = React.useState(
    `INV-${new Date().getFullYear()}-${projectId.slice(-6).toUpperCase()}`
  );
  const [issuedDate, setIssuedDate] = React.useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [dueDate, setDueDate] = React.useState("");
  const [termsNote, setTermsNote] = React.useState("");

  // Payment method instructions on invoice
  const [paymentMethodMode, setPaymentMethodMode] =
    React.useState<InvoicePaymentMethodMode>("none");
  const [upi, setUpi] = React.useState<InvoiceUpiDetails>({
    upiId: "",
    payeeName: "",
    note: "",
  });
  const [bank, setBank] = React.useState<InvoiceBankDetails>({
    accountHolder: "",
    bankName: "",
    accountNumber: "",
    ifscCode: "",
    branch: "",
  });

  // Save scope checkboxes
  const [saveAsDefault, setSaveAsDefault] = React.useState(false);
  const [saveForClient, setSaveForClient] = React.useState(false);
  const [saveForProject, setSaveForProject] = React.useState(false);
  const [loadedSourceLabel, setLoadedSourceLabel] = React.useState<string>("");

  // Make Your Template studio state
  const captureRef = React.useRef<HTMLDivElement>(null);
  const [canvaOpen, setCanvaOpen] = React.useState(false);
  const [draftCustomLabel, setDraftCustomLabel] = React.useState("");

  // Download (PDF vs PNG), Copy (Image vs Text) + Export & Send state
  const [downloadMenuOpen, setDownloadMenuOpen] = React.useState(false);
  const [copyMenuOpen, setCopyMenuOpen] = React.useState(false);
  const [stepDownloadMenuOpen, setStepDownloadMenuOpen] = React.useState(false);
  const [stepCopyMenuOpen, setStepCopyMenuOpen] = React.useState(false);
  const [waPhone, setWaPhone] = React.useState(clientPhone);
  const [emailTo, setEmailTo] = React.useState(clientEmail);
  const [shareText, setShareText] = React.useState("");
  const [copiedMode, setCopiedMode] = React.useState<"image" | "text" | null>(
    null
  );
  const [copyingImage, setCopyingImage] = React.useState(false);
  const [savingPng, setSavingPng] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    let active = true;
    setLoadingStudio(true);
    setStep(1);
    setMobilePane("edit");
    setDownloadMenuOpen(false);
    setCopyMenuOpen(false);
    setStepDownloadMenuOpen(false);
    setStepCopyMenuOpen(false);
    setCopiedMode(null);
    setDraftCustomLabel("");

    getInvoiceStudioDataAction(projectId)
      .then((res) => {
        if (!active || !res.success) {
          if (active && !res.success) toast.error(res.error);
          return;
        }
        const d = res.data;
        setAccountEmail(d.accountEmail);
        setProjectDescription(d.projectDescription);
        setProjectStatus(d.projectStatus);
        setProjectStartDate(d.projectStartDate);
        setProjectDeadline(d.projectDeadline);
        setPayments(d.payments);
        setTotals({
          paidAmount: d.totals.paidAmount,
          discountAmount: d.totals.discountAmount,
          outstandingAmount: d.totals.outstandingAmount,
          overpaidAmount: d.totals.overpaidAmount,
        });

        setTemplateId(d.config.templateId);
        setTemplateStyle(d.config.templateStyle);
        setFrom(d.config.from);
        setTo(d.config.to);
        setPaymentMethodMode(d.config.paymentMethodMode);
        setUpi(d.config.upi);
        setBank(d.config.bank);
        setTermsNote(d.config.termsNote);
        setInvoiceNumber(d.invoiceNumber);
        setIssuedDate(d.issuedDate);
        setDueDate(d.dueDate);
        setCustomTemplates(d.customTemplates);

        setWaPhone(d.config.to.phone || "");
        setEmailTo(d.config.to.email || "");

        setSaveAsDefault(d.savedFlags.hasDefault);
        setSaveForClient(d.savedFlags.hasClient);
        setSaveForProject(d.savedFlags.hasProject);

        if (d.savedFlags.activeSource === "project") {
          setLoadedSourceLabel("Saved Project setup");
        } else if (d.savedFlags.activeSource === "client") {
          setLoadedSourceLabel("Saved Client setup");
        } else if (d.savedFlags.activeSource === "account_default") {
          setLoadedSourceLabel("Account Default setup");
        } else {
          setLoadedSourceLabel("");
        }
      })
      .finally(() => {
        if (active) setLoadingStudio(false);
      });

    return () => {
      active = false;
    };
  }, [open, projectId]);

  React.useEffect(() => {
    setShareText(
      buildShareSummaryText({
        projectTitle,
        to,
        agreedAmount,
        paidAmount: totals.paidAmount,
        discountAmount: totals.discountAmount,
        outstandingAmount: totals.outstandingAmount,
        overpaidAmount: totals.overpaidAmount,
        paymentMethodMode,
        upi,
        bank,
        invoiceNumber,
      })
    );
  }, [
    projectTitle,
    to,
    agreedAmount,
    totals,
    paymentMethodMode,
    upi,
    bank,
    invoiceNumber,
  ]);

  function buildPayload() {
    return {
      projectId,
      templateId,
      templateStyle,
      from,
      to,
      paymentMethodMode,
      upi,
      bank,
      invoiceNumber,
      issuedDate,
      dueDate,
      termsNote,
      saveScopes: {
        saveAsDefault,
        saveForClient,
        saveForProject,
      },
    };
  }

  function applyTemplatePreset(
    id: string,
    style: InvoiceTemplateStyleConfig
  ) {
    setDraftCustomLabel("");
    setTemplateId(id);
    setTemplateStyle({ ...style });
  }

  function getInvoiceFileSlug(): string {
    const slug = projectTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40);
    return `invoice-${slug || projectId.slice(-6)}`;
  }

  function handleOpenStartBlank() {
    setTemplateId("custom");
    setDraftCustomLabel("Blank Custom Design");
    setTemplateStyle((prev) => ({
      ...prev,
      mode: "canvas",
      canvasBgImage: "",
      canvasPageBg: "#FFFFFF",
      canvasBorderWidth: 0,
      canvasBlocks: [],
    }));
    setCanvaOpen(true);
  }

  function handleEditTemplateInCanva(
    label: string,
    sourceStyle: InvoiceTemplateStyleConfig
  ) {
    const merged: InvoiceTemplateStyleConfig = {
      ...sourceStyle,
      showProjectScope: templateStyle.showProjectScope,
      showPaymentTable: templateStyle.showPaymentTable,
      showSignatureLine: templateStyle.showSignatureLine,
    };
    const nextBlocks =
      merged.mode === "canvas" &&
      merged.canvasBlocks &&
      merged.canvasBlocks.length > 0
        ? merged.canvasBlocks
        : buildCanvasBlocksFromStyle(merged);

    setTemplateId("custom");
    setDraftCustomLabel(`${label} (Edited)`);
    setTemplateStyle({
      ...merged,
      mode: "canvas",
      canvasBlocks: nextBlocks,
    });
    setCanvaOpen(true);
  }

  function handleDiscardCustomDraft() {
    const fallback = BUILTIN_INVOICE_TEMPLATES[0];
    setDraftCustomLabel("");
    setTemplateId(fallback.id);
    setTemplateStyle({
      ...fallback.style,
      showProjectScope: templateStyle.showProjectScope,
      showPaymentTable: templateStyle.showPaymentTable,
      showSignatureLine: templateStyle.showSignatureLine,
    });
    toast.info("Switched back to Ready-Made template.");
  }

  async function handleSaveCustomTemplate() {
    const trimmed = newTemplateName.trim();
    if (trimmed.length < 2) {
      toast.error("Enter a template name (at least 2 characters).");
      return;
    }
    setSavingTemplate(true);
    try {
      const res = await createCustomInvoiceTemplateAction({
        name: trimmed,
        style: templateStyle,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      setCustomTemplates((prev) => [res.data, ...prev]);
      setTemplateId(`custom:${res.data.id}`);
      setDraftCustomLabel("");
      setNewTemplateName("");
      toast.success(`Saved "${res.data.name}" to Customized Templates!`);
    } finally {
      setSavingTemplate(false);
    }
  }

  async function handleDeleteCustomTemplate(id: string) {
    const res = await deleteCustomInvoiceTemplateAction(id);
    if (!res.success) {
      toast.error(res.error);
      return;
    }
    setCustomTemplates((prev) => prev.filter((t) => t.id !== id));
    if (templateId === `custom:${id}`) {
      applyTemplatePreset(
        BUILTIN_INVOICE_TEMPLATES[0].id,
        BUILTIN_INVOICE_TEMPLATES[0].style
      );
    }
    toast.success("Custom template removed.");
  }

  async function handleSavePreferencesOnly() {
    if (!saveAsDefault && !saveForClient && !saveForProject) {
      toast.info(
        "Select Default, Always for this Client, or This Project below to remember."
      );
      return;
    }
    setSavingPrefs(true);
    try {
      const res = await saveInvoicePreferencesAction(buildPayload());
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Saved setup for: ${res.data.savedScopes.join(", ")}`);
    } finally {
      setSavingPrefs(false);
    }
  }

  async function captureInvoicePngBlob(): Promise<Blob> {
    if (!captureRef.current) {
      throw new Error("Invoice preview is still preparing. Try again.");
    }
    return captureElementToPngBlob(captureRef.current);
  }

  async function fetchGeneratedPdfFile(): Promise<File> {
    const res = await fetch(`/api/projects/${projectId}/invoice`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildPayload()),
      cache: "no-store",
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => null);
      throw new Error(
        (errJson as { error?: string } | null)?.error ||
          "Could not generate invoice PDF."
      );
    }

    const blob = await res.blob();
    return new File([blob], `${getInvoiceFileSlug()}.pdf`, {
      type: "application/pdf",
    });
  }

  async function handleGenerateAndDownloadPdf() {
    setDownloadMenuOpen(false);
    setStepDownloadMenuOpen(false);
    if (!from.name.trim()) {
      toast.error('Please enter your "From" name in Step 1.');
      setStep(1);
      return;
    }
    if (!to.name.trim()) {
      toast.error('Please enter the client "Bill To" name in Step 1.');
      setStep(1);
      return;
    }

    setGeneratingPdf(true);
    try {
      const savedList: string[] = [];
      if (saveAsDefault) savedList.push("Default");
      if (saveForClient) savedList.push("Client");
      if (saveForProject) savedList.push("Project");

      if (templateStyle.mode === "html" || templateStyle.mode === "canvas") {
        if (!captureRef.current) {
          throw new Error("Invoice preview sheet is not ready yet.");
        }
        if (savedList.length > 0) {
          await saveInvoicePreferencesAction(buildPayload());
        }
        const pdfBlob = await exportHtmlElementToA4PdfBlob(captureRef.current);
        downloadBlobAsFile(pdfBlob, `${getInvoiceFileSlug()}.pdf`);
      } else {
        const file = await fetchGeneratedPdfFile();
        downloadBlobAsFile(file, file.name);
      }

      toast.success(
        savedList.length > 0
          ? `PDF downloaded & remembered (${savedList.join(", ")})!`
          : "Invoice PDF downloaded!"
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to generate invoice PDF."
      );
    } finally {
      setGeneratingPdf(false);
    }
  }

  async function handleCopyAsImage() {
    setCopyingImage(true);
    setCopyMenuOpen(false);
    setStepCopyMenuOpen(false);
    try {
      const blob = await captureInvoicePngBlob();
      await copyPngBlobToClipboard(blob);
      setCopiedMode("image");
      toast.success(
        "Invoice copied as Image! Paste (Ctrl+V) in WhatsApp, Email, or Docs."
      );
      window.setTimeout(() => setCopiedMode(null), 2000);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not copy invoice image."
      );
    } finally {
      setCopyingImage(false);
    }
  }

  async function handleCopyAsText() {
    setCopyMenuOpen(false);
    setStepCopyMenuOpen(false);
    try {
      await navigator.clipboard.writeText(shareText);
      setCopiedMode("text");
      toast.success("Invoice summary copied as Text!");
      window.setTimeout(() => setCopiedMode(null), 2000);
    } catch {
      toast.error("Could not copy text.");
    }
  }

  async function handleSavePng() {
    setDownloadMenuOpen(false);
    setStepDownloadMenuOpen(false);
    setSavingPng(true);
    try {
      const blob = await captureInvoicePngBlob();
      downloadBlobAsFile(blob, `${getInvoiceFileSlug()}.png`);
      toast.success("Invoice PNG downloaded!");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not export PNG."
      );
    } finally {
      setSavingPng(false);
    }
  }

  async function handleShareInvoice() {
    setSharingFile(true);
    try {
      const pngBlob = await captureInvoicePngBlob();
      const outcome = await shareInvoiceImageOrFallback({
        pngBlob,
        filename: `${getInvoiceFileSlug()}.png`,
        title: `Invoice ${invoiceNumber} — ${projectTitle}`,
        text: shareText,
      });
      if (outcome === "shared") {
        toast.success("Invoice shared!");
      } else if (outcome === "clipboard_fallback") {
        setCopiedMode("image");
        window.setTimeout(() => setCopiedMode(null), 2000);
        toast.success(
          "Direct OS share unavailable — Invoice Image copied to clipboard! Press Ctrl+V to paste."
        );
      }
    } catch {
      try {
        await handleCopyAsImage();
      } catch {
        toast.error("Could not share invoice.");
      }
    } finally {
      setSharingFile(false);
    }
  }

  async function handleOpenWhatsApp() {
    try {
      const blob = await captureInvoicePngBlob();
      await copyPngBlobToClipboard(blob);
      toast.success(
        "Invoice image copied! Paste (Ctrl+V) inside WhatsApp chat."
      );
    } catch {
      // Clipboard best-effort; still open WhatsApp
    }
    const digits = sanitizePhoneDigits(waPhone);
    const encoded = encodeURIComponent(shareText);
    const url = digits
      ? `https://wa.me/${digits}?text=${encoded}`
      : `https://wa.me/?text=${encoded}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function handleOpenEmail() {
    const recipient = emailTo.trim();
    const subject = encodeURIComponent(
      `Invoice ${invoiceNumber} — ${projectTitle}`
    );
    const body = encodeURIComponent(
      `Hi ${to.name},\n\nPlease find your billing details below:\n\n${shareText}\n`
    );
    window.location.href = `mailto:${encodeURIComponent(recipient)}?subject=${subject}&body=${body}`;
  }

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={size}
        onClick={() => setOpen(true)}
        className={cn("gap-1.5", className)}
      >
        <FileDown className="h-3.5 w-3.5" />
        {buttonLabel}
      </Button>

      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && canvaOpen) {
            setCanvaOpen(false);
            return;
          }
          setOpen(nextOpen);
          if (!nextOpen) {
            setCanvaOpen(false);
            setDownloadMenuOpen(false);
            setCopyMenuOpen(false);
            setStepDownloadMenuOpen(false);
            setStepCopyMenuOpen(false);
          }
        }}
      >
        <DialogContent
          className={cn(
            "max-h-[94vh] overflow-y-auto p-4 sm:p-6",
            canvaOpen
              ? "flex h-[92vh] w-[min(1320px,97vw)] max-w-[1320px] flex-col overflow-hidden p-0 sm:p-0"
              : "w-[min(1140px,96vw)] max-w-[1140px]"
          )}
        >
          {/* Off-screen unscaled A4 capture target for crisp PNG copy, PDF & WhatsApp */}
          {!loadingStudio && (
            <div
              aria-hidden="true"
              style={{
                position: "fixed",
                left: "-12000px",
                top: 0,
                width: `${A4_CANVAS_WIDTH}px`,
                pointerEvents: "none",
                zIndex: -1,
              }}
            >
              <InvoicePreviewSheet
                ref={captureRef}
                unscaled
                invoiceNumber={invoiceNumber}
                issuedDate={issuedDate}
                dueDate={dueDate}
                templateStyle={templateStyle}
                from={from}
                to={to}
                projectTitle={projectTitle}
                projectDescription={projectDescription}
                projectStatus={projectStatus}
                projectStartDate={projectStartDate}
                projectDeadline={projectDeadline}
                agreedAmount={agreedAmount}
                totals={totals}
                payments={payments}
                paymentMethodMode={paymentMethodMode}
                upi={upi}
                bank={bank}
                termsNote={termsNote}
              />
            </div>
          )}

          {canvaOpen ? (
            <>
              <DialogHeader className="sr-only">
                <DialogTitle>Make Your Template</DialogTitle>
                <DialogDescription>
                  Customize your invoice layout visually.
                </DialogDescription>
              </DialogHeader>
              <CanvaInvoiceEditor
                templateStyle={templateStyle}
                onChangeStyle={(nextStyle) => {
                  setTemplateId((prevId) =>
                    prevId.startsWith("custom:") ? prevId : "custom"
                  );
                  setTemplateStyle(nextStyle);
                }}
                previewData={{
                  invoiceNumber,
                  issuedDate,
                  dueDate,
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
                }}
                onDone={() => setCanvaOpen(false)}
              />
            </>
          ) : (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-start justify-between gap-2 pr-10">
                  <div>
                    <DialogTitle className="font-display text-2xl font-normal">
                      Generate Invoice
                    </DialogTitle>
                    <DialogDescription className="mt-0.5">
                      3 quick steps — enter details, pick or make your template,
                      and send PDF or Image.
                    </DialogDescription>
                  </div>
                  {loadedSourceLabel && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-primary">
                      <BookmarkCheck className="h-3 w-3" />
                      {loadedSourceLabel}
                    </span>
                  )}
                </div>

                {/* Clean 3-Step Indicator */}
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 1, title: "1. Details & Bank" },
                      { id: 2, title: "2. Template" },
                      { id: 3, title: "3. Export & Send" },
                    ] as const
                  ).map((item) => {
                    const active = step === item.id;
                    const done = step > item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setStep(item.id);
                          setMobilePane("edit");
                        }}
                        className={cn(
                          "flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-all",
                          active
                            ? "border-primary bg-primary text-primary-foreground"
                            : done
                              ? "border-[color:var(--border-gold)] bg-primary/10 text-primary"
                              : "border-border bg-card/50 text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {done && <Check className="h-3.5 w-3.5 shrink-0" />}
                        <span className="truncate">{item.title}</span>
                      </button>
                    );
                  })}
                </div>
              </DialogHeader>

              {/* Mobile Switcher */}
              <div className="grid grid-cols-2 gap-2 lg:hidden">
                <Button
                  type="button"
                  size="sm"
                  variant={mobilePane === "edit" ? "default" : "outline"}
                  onClick={() => setMobilePane("edit")}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Step {step} Controls
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={mobilePane === "preview" ? "default" : "outline"}
                  onClick={() => setMobilePane("preview")}
                >
                  <Eye className="h-3.5 w-3.5" />
                  Live Bill Preview
                </Button>
              </div>

              {loadingStudio ? (
                <div className="flex min-h-[320px] items-center justify-center gap-2.5 text-sm text-muted-foreground">
                  <Loader2 className="h-5 w-5 animate-spin text-primary" />
                  Loading your invoice setup...
                </div>
              ) : (
                <div className="grid items-start gap-6 lg:grid-cols-12">
                  {/* LEFT PANE: Active Step Content */}
                  <div
                    className={cn(
                      "space-y-4 lg:col-span-7",
                      mobilePane !== "edit" && "hidden lg:block"
                    )}
                  >
                    {/* ==================== STEP 1: DETAILS & BANK ==================== */}
                    {step === 1 && (
                      <div className="space-y-4">
                        {/* What to show toggles (with zero-gap guarantee) */}
                        <div className="rounded-[16px] border border-[color:var(--border-gold-soft)] bg-card/50 p-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="vault-eyebrow text-primary">
                              Show on Bill
                            </span>
                            <span className="text-[11px] text-muted-foreground">
                              Hidden sections collapse automatically (no empty gap)
                            </span>
                          </div>
                          <div className="mt-2.5 flex flex-wrap gap-2">
                            {(
                              [
                                {
                                  key: "showProjectScope",
                                  label: "Project Description",
                                },
                                {
                                  key: "showPaymentTable",
                                  label: "Payment History",
                                },
                                {
                                  key: "showSignatureLine",
                                  label: "Signature Line",
                                },
                              ] as const
                            ).map((t) => {
                              const checked = templateStyle[t.key];
                              return (
                                <button
                                  key={t.key}
                                  type="button"
                                  aria-pressed={checked}
                                  onClick={() => {
                                    setTemplateStyle((prev) => ({
                                      ...prev,
                                      [t.key]: !prev[t.key],
                                    }));
                                  }}
                                  className={cn(
                                    "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                                    checked
                                      ? "border-primary bg-primary/15 text-primary"
                                      : "border-border bg-background/60 text-muted-foreground hover:text-foreground"
                                  )}
                                >
                                  {checked ? (
                                    <Check className="h-3 w-3" />
                                  ) : (
                                    <Plus className="h-3 w-3 opacity-60" />
                                  )}
                                  {t.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* From & Bill To */}
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="space-y-2 rounded-[14px] border border-border bg-card/40 p-3.5">
                            <div className="flex items-center justify-between">
                              <p className="vault-eyebrow text-primary">
                                From (You)
                              </p>
                              {accountEmail && !from.email && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setFrom((prev) => ({
                                      ...prev,
                                      email: accountEmail,
                                    }))
                                  }
                                  className="cursor-pointer font-mono text-[10px] text-primary underline"
                                >
                                  Fill login email
                                </button>
                              )}
                            </div>
                            <Input
                              placeholder="Your Name / Studio *"
                              value={from.name}
                              onChange={(e) =>
                                setFrom((p) => ({ ...p, name: e.target.value }))
                              }
                              className="h-8 text-xs"
                            />
                            <Input
                              placeholder="Role / Tagline (Optional)"
                              value={from.roleTitle}
                              onChange={(e) =>
                                setFrom((p) => ({
                                  ...p,
                                  roleTitle: e.target.value,
                                }))
                              }
                              className="h-8 text-xs"
                            />
                            <div className="grid grid-cols-2 gap-1.5">
                              <Input
                                type="email"
                                placeholder="Email (Opt.)"
                                value={from.email}
                                onChange={(e) =>
                                  setFrom((p) => ({
                                    ...p,
                                    email: e.target.value,
                                  }))
                                }
                                className="h-8 text-xs"
                              />
                              <Input
                                placeholder="Phone (Opt.)"
                                value={from.phone}
                                onChange={(e) =>
                                  setFrom((p) => ({
                                    ...p,
                                    phone: e.target.value,
                                  }))
                                }
                                className="h-8 text-xs"
                              />
                            </div>
                            <Input
                              placeholder="Address / City (Optional)"
                              value={from.address}
                              onChange={(e) =>
                                setFrom((p) => ({
                                  ...p,
                                  address: e.target.value,
                                }))
                              }
                              className="h-8 text-xs"
                            />
                            <Input
                              placeholder="Tax ID / GSTIN (Optional)"
                              value={from.taxId}
                              onChange={(e) =>
                                setFrom((p) => ({
                                  ...p,
                                  taxId: e.target.value,
                                }))
                              }
                              className="h-8 text-xs"
                            />
                          </div>

                          <div className="space-y-2 rounded-[14px] border border-border bg-card/40 p-3.5">
                            <p className="vault-eyebrow text-primary">
                              Bill To (Client)
                            </p>
                            <Input
                              placeholder="Client Full Name *"
                              value={to.name}
                              onChange={(e) =>
                                setTo((p) => ({ ...p, name: e.target.value }))
                              }
                              className="h-8 text-xs"
                            />
                            <Input
                              placeholder="Company / Organization (Opt.)"
                              value={to.company}
                              onChange={(e) =>
                                setTo((p) => ({
                                  ...p,
                                  company: e.target.value,
                                }))
                              }
                              className="h-8 text-xs"
                            />
                            <div className="grid grid-cols-2 gap-1.5">
                              <Input
                                type="email"
                                placeholder="Email (Opt.)"
                                value={to.email}
                                onChange={(e) =>
                                  setTo((p) => ({ ...p, email: e.target.value }))
                                }
                                className="h-8 text-xs"
                              />
                              <Input
                                placeholder="Phone (Opt.)"
                                value={to.phone}
                                onChange={(e) =>
                                  setTo((p) => ({ ...p, phone: e.target.value }))
                                }
                                className="h-8 text-xs"
                              />
                            </div>
                            <Input
                              placeholder="Client Address (Optional)"
                              value={to.address}
                              onChange={(e) =>
                                setTo((p) => ({
                                  ...p,
                                  address: e.target.value,
                                }))
                              }
                              className="h-8 text-xs"
                            />
                            <Input
                              placeholder="Client GSTIN / Tax ID (Opt.)"
                              value={to.taxId}
                              onChange={(e) =>
                                setTo((p) => ({ ...p, taxId: e.target.value }))
                              }
                              className="h-8 text-xs"
                            />
                          </div>
                        </div>

                        {/* Meta Dates & Invoice Number */}
                        <div className="grid gap-2.5 sm:grid-cols-3">
                          <div className="space-y-1">
                            <label className="vault-eyebrow block">
                              Invoice #
                            </label>
                            <Input
                              value={invoiceNumber}
                              onChange={(e) => setInvoiceNumber(e.target.value)}
                              className="h-8 text-xs"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="vault-eyebrow block">
                              Issued Date
                            </label>
                            <Input
                              type="date"
                              value={issuedDate}
                              onChange={(e) => setIssuedDate(e.target.value)}
                              className="h-8 text-xs"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="vault-eyebrow block">
                              Due Date (Opt.)
                            </label>
                            <Input
                              type="date"
                              value={dueDate}
                              onChange={(e) => setDueDate(e.target.value)}
                              className="h-8 text-xs"
                            />
                          </div>
                        </div>

                        {/* Payment Method Selection */}
                        <div className="space-y-3 rounded-[16px] border border-border bg-card/40 p-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="vault-eyebrow text-primary">
                              Payment Method (UPI / Bank)
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {(
                                [
                                  { id: "none", label: "None" },
                                  { id: "upi", label: "UPI" },
                                  { id: "bank", label: "Bank" },
                                  { id: "both", label: "Both" },
                                ] as const
                              ).map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => setPaymentMethodMode(opt.id)}
                                  className={cn(
                                    "cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors",
                                    paymentMethodMode === opt.id
                                      ? "border-primary bg-primary text-primary-foreground"
                                      : "border-border bg-background/60 text-muted-foreground hover:text-foreground"
                                  )}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          {(paymentMethodMode === "upi" ||
                            paymentMethodMode === "both") && (
                            <div className="grid gap-2 border-t border-border/60 pt-2.5 sm:grid-cols-3">
                              <Input
                                placeholder="UPI ID (e.g. name@oksbi)"
                                value={upi.upiId}
                                onChange={(e) =>
                                  setUpi((u) => ({
                                    ...u,
                                    upiId: e.target.value,
                                  }))
                                }
                                className="h-8 text-xs"
                              />
                              <Input
                                placeholder="Payee Name (Opt.)"
                                value={upi.payeeName}
                                onChange={(e) =>
                                  setUpi((u) => ({
                                    ...u,
                                    payeeName: e.target.value,
                                  }))
                                }
                                className="h-8 text-xs"
                              />
                              <Input
                                placeholder="UPI Note (Opt.)"
                                value={upi.note}
                                onChange={(e) =>
                                  setUpi((u) => ({ ...u, note: e.target.value }))
                                }
                                className="h-8 text-xs"
                              />
                            </div>
                          )}

                          {(paymentMethodMode === "bank" ||
                            paymentMethodMode === "both") && (
                            <div className="grid gap-2 border-t border-border/60 pt-2.5 sm:grid-cols-2">
                              <Input
                                placeholder="Account Holder Name"
                                value={bank.accountHolder}
                                onChange={(e) =>
                                  setBank((b) => ({
                                    ...b,
                                    accountHolder: e.target.value,
                                  }))
                                }
                                className="h-8 text-xs"
                              />
                              <Input
                                placeholder="Bank Name"
                                value={bank.bankName}
                                onChange={(e) =>
                                  setBank((b) => ({
                                    ...b,
                                    bankName: e.target.value,
                                  }))
                                }
                                className="h-8 text-xs"
                              />
                              <Input
                                placeholder="Account Number"
                                value={bank.accountNumber}
                                onChange={(e) =>
                                  setBank((b) => ({
                                    ...b,
                                    accountNumber: e.target.value,
                                  }))
                                }
                                className="h-8 font-mono text-xs"
                              />
                              <Input
                                placeholder="IFSC Code"
                                value={bank.ifscCode}
                                onChange={(e) =>
                                  setBank((b) => ({
                                    ...b,
                                    ifscCode: e.target.value.toUpperCase(),
                                  }))
                                }
                                className="h-8 font-mono text-xs uppercase"
                              />
                            </div>
                          )}
                        </div>

                        {/* Notes & Save My Personal/Bank Details */}
                        <div className="space-y-2">
                          <Input
                            placeholder="Optional Footer Notes / Payment Terms (blank = hidden)"
                            value={termsNote}
                            onChange={(e) => setTermsNote(e.target.value)}
                            className="h-9 text-xs"
                          />
                          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-border/80 bg-background/40 px-3 py-2 text-xs">
                            <input
                              type="checkbox"
                              checked={saveAsDefault}
                              onChange={(e) =>
                                setSaveAsDefault(e.target.checked)
                              }
                              className="h-4 w-4 accent-[#D9B876]"
                            />
                            <span>
                              <strong>Save my From &amp; Bank/UPI details</strong>{" "}
                              so every future bill pre-fills automatically
                            </span>
                          </label>
                        </div>

                        <div className="flex justify-end pt-1">
                          <Button
                            type="button"
                            onClick={() => setStep(2)}
                            className="gap-1.5"
                          >
                            Next: Choose or Make Template
                            <ArrowRight className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* ==================== STEP 2: CHOOSE OR START WITH BLANK ==================== */}
                    {step === 2 && (
                      <div className="space-y-4">
                        {/* Single Start with Blank button (100% blank A4 page) */}
                        <button
                          type="button"
                          onClick={handleOpenStartBlank}
                          className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-[14px] border border-[color:var(--border-gold)] bg-primary/10 px-4 py-3 text-left transition-colors hover:bg-primary/15"
                        >
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center gap-2 text-xs font-semibold text-primary">
                              <Plus className="h-4 w-4" />
                              Start with Blank
                            </span>
                            <p className="text-[11px] leading-snug text-muted-foreground">
                              Open a completely blank A4 sheet and build your own
                              invoice design from scratch.
                            </p>
                          </div>
                          <span className="shrink-0 rounded-full border border-[color:var(--border-gold)] bg-background/60 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-primary">
                            Blank Page
                          </span>
                        </button>

                        {/* Customized Templates Section (Edited Draft + Saved Templates) */}
                        {(customTemplates.length > 0 ||
                          (templateStyle.mode === "canvas" &&
                            !templateId.startsWith("custom:"))) && (
                          <div>
                            <p className="vault-eyebrow mb-2 text-primary">
                              Customized Templates (
                              {customTemplates.length +
                                (templateStyle.mode === "canvas" &&
                                !templateId.startsWith("custom:")
                                  ? 1
                                  : 0)}
                              )
                            </p>
                            <div className="grid gap-2 sm:grid-cols-2">
                              {templateStyle.mode === "canvas" &&
                                !templateId.startsWith("custom:") && (
                                  <div className="flex items-center justify-between gap-2 rounded-[12px] border border-primary bg-primary/10 px-3 py-2.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleEditTemplateInCanva(
                                          draftCustomLabel || "Custom Design",
                                          templateStyle
                                        )
                                      }
                                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                                    >
                                      <span
                                        className="h-3 w-3 shrink-0 rounded-full border border-black/15"
                                        style={{
                                          backgroundColor:
                                            templateStyle.accentColor,
                                        }}
                                      />
                                      <div className="min-w-0">
                                        <p className="truncate text-xs font-semibold text-foreground">
                                          {draftCustomLabel || "Edited Draft"}
                                        </p>
                                        <p className="truncate text-[10px] text-primary">
                                          Active custom canvas • name below to
                                          save
                                        </p>
                                      </div>
                                    </button>
                                    <div className="flex shrink-0 items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleEditTemplateInCanva(
                                            draftCustomLabel || "Custom Design",
                                            templateStyle
                                          )
                                        }
                                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[color:var(--border-gold)] bg-background/70 px-2 py-1 text-[11px] font-medium text-primary hover:bg-primary/20"
                                      >
                                        <Pencil className="h-3 w-3" />
                                        Edit
                                      </button>
                                      <button
                                        type="button"
                                        onClick={handleDiscardCustomDraft}
                                        aria-label="Discard unsaved draft"
                                        title="Discard draft"
                                        className="cursor-pointer p-1 text-muted-foreground hover:text-destructive"
                                      >
                                        <RotateCcw className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                )}

                              {customTemplates.map((ct) => {
                                const active = templateId === `custom:${ct.id}`;
                                return (
                                  <div
                                    key={ct.id}
                                    className={cn(
                                      "flex items-center justify-between gap-2 rounded-[12px] border px-3 py-2",
                                      active
                                        ? "border-primary bg-primary/10"
                                        : "border-border bg-card/50 hover:border-[color:var(--border-gold)]"
                                    )}
                                  >
                                    <button
                                      type="button"
                                      onClick={() =>
                                        applyTemplatePreset(
                                          `custom:${ct.id}`,
                                          ct.style
                                        )
                                      }
                                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                                    >
                                      <span
                                        className="h-3 w-3 shrink-0 rounded-full border border-black/15"
                                        style={{
                                          backgroundColor: ct.style.accentColor,
                                        }}
                                      />
                                      <div className="min-w-0">
                                        <p className="truncate text-xs font-semibold text-foreground">
                                          {ct.name}
                                        </p>
                                        <p className="truncate text-[10px] text-muted-foreground">
                                          Saved custom template
                                        </p>
                                      </div>
                                    </button>
                                    <div className="flex shrink-0 items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleEditTemplateInCanva(
                                            ct.name,
                                            ct.style
                                          )
                                        }
                                        aria-label={`Edit custom template ${ct.name}`}
                                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border bg-background/60 px-2 py-1 text-[11px] font-medium text-foreground hover:border-[color:var(--border-gold)] hover:text-primary"
                                      >
                                        <Pencil className="h-3 w-3" />
                                        Edit
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void handleDeleteCustomTemplate(ct.id)
                                        }
                                        aria-label={`Delete custom template ${ct.name}`}
                                        className="shrink-0 cursor-pointer p-1 text-muted-foreground hover:text-destructive"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* 8 Built-in Ready-Made Presets (each with Edit in Canva) */}
                        <div>
                          <p className="vault-eyebrow mb-2">
                            Ready-Made Templates ({BUILTIN_INVOICE_TEMPLATES.length})
                          </p>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {BUILTIN_INVOICE_TEMPLATES.map((tpl) => {
                              const active = templateId === tpl.id;
                              return (
                                <div
                                  key={tpl.id}
                                  className={cn(
                                    "flex items-center justify-between gap-2 rounded-[14px] border p-3 transition-all",
                                    active
                                      ? "border-primary bg-primary/10"
                                      : "border-border bg-card/50 hover:border-[color:var(--border-gold)]"
                                  )}
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      applyTemplatePreset(tpl.id, {
                                        ...tpl.style,
                                        showProjectScope:
                                          templateStyle.showProjectScope,
                                        showPaymentTable:
                                          templateStyle.showPaymentTable,
                                        showSignatureLine:
                                          templateStyle.showSignatureLine,
                                      })
                                    }
                                    className="min-w-0 flex-1 cursor-pointer space-y-0.5 text-left"
                                  >
                                    <div className="flex items-center gap-2">
                                      <span
                                        aria-hidden="true"
                                        className="h-3 w-3 shrink-0 rounded-full border border-black/15"
                                        style={{
                                          backgroundColor:
                                            tpl.style.accentColor,
                                        }}
                                      />
                                      <span className="truncate text-xs font-semibold text-foreground">
                                        {tpl.name}
                                      </span>
                                      {active && (
                                        <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                                      )}
                                    </div>
                                    <p className="truncate text-[11px] text-muted-foreground">
                                      {tpl.subtitle}
                                    </p>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleEditTemplateInCanva(
                                        tpl.name,
                                        tpl.style
                                      )
                                    }
                                    aria-label={`Edit ${tpl.name} in studio`}
                                    className={cn(
                                      "inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors",
                                      active
                                        ? "border-primary/50 bg-primary/15 text-primary hover:bg-primary/25"
                                        : "border-border bg-background/60 text-muted-foreground hover:border-[color:var(--border-gold)] hover:text-foreground"
                                    )}
                                  >
                                    <Pencil className="h-3 w-3" />
                                    Edit
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Quick Color, Title & Save Template Bar */}
                        <div className="space-y-3 rounded-[14px] border border-border bg-card/40 p-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <Palette className="h-3.5 w-3.5 text-primary" />
                              <span className="vault-eyebrow">Quick Style</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {CURATED_INVOICE_ACCENTS.map((sw) => (
                                <button
                                  key={sw.hex}
                                  type="button"
                                  title={sw.label}
                                  onClick={() => {
                                    setTemplateId("custom");
                                    setTemplateStyle((prev) => ({
                                      ...prev,
                                      accentColor: sw.hex,
                                      canvasBorderColor: sw.hex,
                                    }));
                                  }}
                                  className={cn(
                                    "h-5 w-5 cursor-pointer rounded-full border-2",
                                    templateStyle.accentColor.toUpperCase() ===
                                      sw.hex.toUpperCase()
                                      ? "border-foreground ring-1 ring-primary"
                                      : "border-transparent"
                                  )}
                                  style={{ backgroundColor: sw.hex }}
                                />
                              ))}
                              <Input
                                value={templateStyle.titleLabel}
                                onChange={(e) => {
                                  setTemplateId("custom");
                                  setTemplateStyle((prev) => ({
                                    ...prev,
                                    titleLabel: e.target.value,
                                  }));
                                }}
                                placeholder="INVOICE"
                                className="ml-1 h-7 w-28 text-xs"
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-2.5">
                            <Input
                              value={newTemplateName}
                              onChange={(e) =>
                                setNewTemplateName(e.target.value)
                              }
                              placeholder="Name your customized template..."
                              className="h-8 flex-1 text-xs"
                            />
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={savingTemplate}
                              onClick={handleSaveCustomTemplate}
                            >
                              {savingTemplate ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Plus className="h-3.5 w-3.5" />
                              )}
                              Save to Customized
                            </Button>
                          </div>
                        </div>

                        {/* Remember Preferences Box */}
                        <div className="space-y-2 rounded-[16px] border border-[color:var(--border-gold-soft)] bg-background/50 p-3.5">
                          <div className="flex items-center justify-between gap-2">
                            <p className="vault-eyebrow text-primary">
                              Where should we remember this setup?
                            </p>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={handleSavePreferencesOnly}
                              disabled={savingPrefs}
                              className="h-7 px-2 text-xs text-primary"
                            >
                              {savingPrefs ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <BookmarkCheck className="h-3 w-3" />
                              )}
                              Save now
                            </Button>
                          </div>
                          <div className="grid gap-1.5 text-xs sm:grid-cols-3">
                            <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-border/70 bg-card/40 p-2">
                              <input
                                type="checkbox"
                                checked={saveForClient}
                                onChange={(e) =>
                                  setSaveForClient(e.target.checked)
                                }
                                className="mt-0.5 h-3.5 w-3.5 accent-[#D9B876]"
                              />
                              <span>
                                <strong>Always for {to.name || clientName}</strong>
                              </span>
                            </label>
                            <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-border/70 bg-card/40 p-2">
                              <input
                                type="checkbox"
                                checked={saveForProject}
                                onChange={(e) =>
                                  setSaveForProject(e.target.checked)
                                }
                                className="mt-0.5 h-3.5 w-3.5 accent-[#D9B876]"
                              />
                              <span>
                                <strong>Only this Project</strong>
                              </span>
                            </label>
                            <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-border/70 bg-card/40 p-2">
                              <input
                                type="checkbox"
                                checked={saveAsDefault}
                                onChange={(e) =>
                                  setSaveAsDefault(e.target.checked)
                                }
                                className="mt-0.5 h-3.5 w-3.5 accent-[#D9B876]"
                              />
                              <span>
                                <strong>Default for all bills</strong>
                              </span>
                            </label>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-1">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => setStep(1)}
                            className="gap-1.5"
                          >
                            <ArrowLeft className="h-4 w-4" />
                            Back
                          </Button>
                          <Button
                            type="button"
                            onClick={() => setStep(3)}
                            className="gap-1.5"
                          >
                            Next: Export &amp; Send
                            <ArrowRight className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* ==================== STEP 3: EXPORT, COPY (IMAGE/TEXT) & SEND ==================== */}
                    {step === 3 && (
                      <div className="space-y-4">
                        {/* Unified Download (PDF / PNG) + Copy (Image / Text) */}
                        <div className="space-y-3 rounded-[16px] border border-[color:var(--border-gold-soft)] bg-card/60 p-4">
                          <p className="vault-eyebrow text-primary">
                            Download or Copy Bill
                          </p>
                          <div className="grid gap-2.5 sm:grid-cols-2">
                            <div className="relative">
                              <Button
                                type="button"
                                onClick={() => {
                                  setStepDownloadMenuOpen((p) => !p);
                                  setStepCopyMenuOpen(false);
                                }}
                                disabled={generatingPdf || savingPng}
                                className="w-full gap-2"
                              >
                                {generatingPdf || savingPng ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Download className="h-4 w-4" />
                                )}
                                {generatingPdf
                                  ? "Generating PDF..."
                                  : savingPng
                                    ? "Saving PNG..."
                                    : "Download"}
                                <ChevronDown className="h-3.5 w-3.5 opacity-80" />
                              </Button>

                              {stepDownloadMenuOpen && (
                                <div className="absolute left-0 right-0 top-full z-30 mt-1.5 rounded-xl border border-[color:var(--border-gold)] bg-card p-1.5 shadow-xl">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleGenerateAndDownloadPdf()
                                    }
                                    className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-foreground hover:bg-primary/15"
                                  >
                                    <FileText className="h-3.5 w-3.5 text-primary" />
                                    Download PDF
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleSavePng()}
                                    className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-foreground hover:bg-primary/15"
                                  >
                                    <ImageIcon className="h-3.5 w-3.5 text-primary" />
                                    Download PNG Image
                                  </button>
                                </div>
                              )}
                            </div>

                            <div className="relative">
                              <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                  setStepCopyMenuOpen((p) => !p);
                                  setStepDownloadMenuOpen(false);
                                }}
                                disabled={copyingImage}
                                className="w-full gap-2"
                              >
                                {copyingImage ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : copiedMode ? (
                                  <Check className="h-4 w-4 text-[color:var(--positive)]" />
                                ) : (
                                  <Copy className="h-4 w-4 text-primary" />
                                )}
                                {copiedMode === "image"
                                  ? "Copied as Image!"
                                  : copiedMode === "text"
                                    ? "Copied as Text!"
                                    : "Copy"}
                                <ChevronDown className="h-3.5 w-3.5 opacity-75" />
                              </Button>

                              {stepCopyMenuOpen && (
                                <div className="absolute left-0 right-0 top-full z-30 mt-1.5 rounded-xl border border-[color:var(--border-gold)] bg-card p-1.5 shadow-xl">
                                  <button
                                    type="button"
                                    onClick={() => void handleCopyAsImage()}
                                    className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-foreground hover:bg-primary/15"
                                  >
                                    <ImageIcon className="h-3.5 w-3.5 text-primary" />
                                    Copy as Image (PNG)
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleCopyAsText()}
                                    className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-foreground hover:bg-primary/15"
                                  >
                                    <FileText className="h-3.5 w-3.5 text-primary" />
                                    Copy as Text
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Direct Phone (WhatsApp) & Email Send */}
                        <div className="space-y-3 rounded-[16px] border border-border bg-card/50 p-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="vault-eyebrow text-primary">
                              Send to Client (WhatsApp or Email)
                            </p>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => void handleShareInvoice()}
                              disabled={sharingFile}
                              className="h-7 gap-1.5 text-xs"
                            >
                              {sharingFile ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Share2 className="h-3.5 w-3.5" />
                              )}
                              System Share Sheet
                            </Button>
                          </div>

                          <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-2 rounded-xl border border-border bg-background/50 p-3">
                              <label className="vault-eyebrow block">
                                WhatsApp Number
                              </label>
                              <Input
                                type="tel"
                                placeholder="e.g. 919876543210 (blank = choose in WA)"
                                value={waPhone}
                                onChange={(e) => setWaPhone(e.target.value)}
                                className="h-9 text-xs"
                              />
                              <Button
                                type="button"
                                size="sm"
                                onClick={handleOpenWhatsApp}
                                className="w-full gap-1.5"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                                Send on WhatsApp
                              </Button>
                            </div>

                            <div className="space-y-2 rounded-xl border border-border bg-background/50 p-3">
                              <label className="vault-eyebrow block">
                                Client Email
                              </label>
                              <Input
                                type="email"
                                placeholder="client@example.com"
                                value={emailTo}
                                onChange={(e) => setEmailTo(e.target.value)}
                                className="h-9 text-xs"
                              />
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={handleOpenEmail}
                                className="w-full gap-1.5"
                              >
                                <Mail className="h-3.5 w-3.5" />
                                Send via Email
                              </Button>
                            </div>
                          </div>

                          <div className="space-y-1">
                            <label className="vault-eyebrow block">
                              Summary Message Preview (Included when sending / copying text)
                            </label>
                            <Textarea
                              rows={4}
                              value={shareText}
                              onChange={(e) => setShareText(e.target.value)}
                              className="text-xs"
                            />
                          </div>
                        </div>

                        <div className="flex justify-start">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => setStep(2)}
                            className="gap-1.5"
                          >
                            <ArrowLeft className="h-4 w-4" />
                            Back to Template
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* RIGHT PANE: LIVE PREVIEW + QUICK EXPORT STRIP */}
                  <div
                    className={cn(
                      "space-y-3 lg:col-span-5",
                      mobilePane !== "preview" && "hidden lg:block"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="vault-eyebrow">Live Invoice Preview</span>
                      <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
                        {templateStyle.showPaymentTable
                          ? "Payment History ON"
                          : "Auto-Compact Flow"}
                      </span>
                    </div>

                    <InvoicePreviewSheet
                      invoiceNumber={invoiceNumber}
                      issuedDate={issuedDate}
                      dueDate={dueDate}
                      templateStyle={templateStyle}
                      from={from}
                      to={to}
                      projectTitle={projectTitle}
                      projectDescription={projectDescription}
                      projectStatus={projectStatus}
                      projectStartDate={projectStartDate}
                      projectDeadline={projectDeadline}
                      agreedAmount={agreedAmount}
                      totals={totals}
                      payments={payments}
                      paymentMethodMode={paymentMethodMode}
                      upi={upi}
                      bank={bank}
                      termsNote={termsNote}
                    />

                    {/* Always-reachable Quick Export Bar under preview */}
                    <div className="space-y-2 pt-1">
                      <div className="relative">
                        <Button
                          type="button"
                          onClick={() => {
                            setDownloadMenuOpen((p) => !p);
                            setCopyMenuOpen(false);
                          }}
                          disabled={generatingPdf || savingPng}
                          className="w-full gap-2"
                        >
                          {generatingPdf || savingPng ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Download className="h-4 w-4" />
                          )}
                          {generatingPdf
                            ? "Generating PDF..."
                            : savingPng
                              ? "Saving PNG..."
                              : "Download"}
                          <ChevronDown className="h-3.5 w-3.5 opacity-80" />
                        </Button>

                        {downloadMenuOpen && (
                          <div className="absolute bottom-full left-0 right-0 z-30 mb-1.5 rounded-xl border border-[color:var(--border-gold)] bg-card p-1.5 shadow-xl">
                            <button
                              type="button"
                              onClick={() =>
                                void handleGenerateAndDownloadPdf()
                              }
                              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-foreground hover:bg-primary/15"
                            >
                              <FileText className="h-3.5 w-3.5 text-primary" />
                              Download PDF
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleSavePng()}
                              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-foreground hover:bg-primary/15"
                            >
                              <ImageIcon className="h-3.5 w-3.5 text-primary" />
                              Download PNG Image
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="relative flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setCopyMenuOpen((p) => !p);
                            setDownloadMenuOpen(false);
                          }}
                          disabled={copyingImage}
                          className="flex-1 gap-1.5"
                        >
                          {copyingImage ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : copiedMode ? (
                            <Check className="h-3.5 w-3.5 text-[color:var(--positive)]" />
                          ) : (
                            <Copy className="h-3.5 w-3.5 text-primary" />
                          )}
                          Copy
                          <ChevronDown className="h-3 w-3 opacity-70" />
                        </Button>

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setDownloadMenuOpen(false);
                            setCopyMenuOpen(false);
                            setStep(3);
                            setMobilePane("edit");
                          }}
                          className="flex-1 gap-1.5"
                        >
                          <Share2 className="h-3.5 w-3.5 text-primary" />
                          Send
                        </Button>

                        {copyMenuOpen && (
                          <div className="absolute bottom-full left-0 z-30 mb-1.5 w-56 rounded-xl border border-[color:var(--border-gold)] bg-card p-1.5 shadow-xl">
                            <button
                              type="button"
                              onClick={() => void handleCopyAsImage()}
                              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-foreground hover:bg-primary/15"
                            >
                              <ImageIcon className="h-3.5 w-3.5 text-primary" />
                              Copy as Image (PNG)
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleCopyAsText()}
                              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-foreground hover:bg-primary/15"
                            >
                              <FileText className="h-3.5 w-3.5 text-primary" />
                              Copy as Text
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
