import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import {
  loadProjectInvoiceBundle,
  persistInvoiceSaveScopes,
} from "@/lib/invoice-resolver";
import { renderInvoicePdfBuffer } from "@/components/pdf/invoice-document";
import { invoiceConfigPayloadSchema } from "@/schemas/invoice";

export const runtime = "nodejs";

function buildFilename(title: string, fallbackId: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return `invoice-${slug || fallbackId.slice(-6)}.pdf`;
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  const rawUserId = session?.user?.id;
  if (!rawUserId || !mongoose.Types.ObjectId.isValid(rawUserId)) {
    return NextResponse.json(
      { error: "Unauthorized. Please sign in again." },
      { status: 401 }
    );
  }

  const { id } = await params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json(
      { error: "Invalid project identifier." },
      { status: 400 }
    );
  }

  try {
    const userId = new mongoose.Types.ObjectId(rawUserId);
    const bundle = await loadProjectInvoiceBundle(userId, id);
    if (!bundle) {
      return NextResponse.json(
        { error: "Project not found." },
        { status: 404 }
      );
    }

    const pdfBuffer = await renderInvoicePdfBuffer({
      invoiceNumber: bundle.invoiceNumber,
      issuedAt: bundle.issuedDate,
      dueDate: bundle.dueDate,
      templateStyle: bundle.config.templateStyle,
      freelancer: bundle.config.from,
      client: bundle.config.to,
      project: {
        title: bundle.projectTitle,
        description: bundle.projectDescription,
        status: bundle.projectStatus,
        startDate: bundle.projectStartDate,
        deadline: bundle.projectDeadline,
        agreedAmount: bundle.agreedAmount,
      },
      payments: bundle.payments,
      totals: bundle.totals,
      paymentMethodMode: bundle.config.paymentMethodMode,
      upi: bundle.config.upi,
      bank: bundle.config.bank,
      termsNote: bundle.config.termsNote,
    });

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${buildFilename(bundle.projectTitle, id)}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("Invoice GET PDF generation error:", err);
    return NextResponse.json(
      { error: "Failed to generate invoice PDF." },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  const rawUserId = session?.user?.id;
  if (!rawUserId || !mongoose.Types.ObjectId.isValid(rawUserId)) {
    return NextResponse.json(
      { error: "Unauthorized. Please sign in again." },
      { status: 401 }
    );
  }

  const { id } = await params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json(
      { error: "Invalid project identifier." },
      { status: 400 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const parsed = invoiceConfigPayloadSchema.safeParse({
    ...(typeof body === "object" && body !== null ? body : {}),
    projectId: id,
  });
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Invalid invoice configuration.",
      },
      { status: 400 }
    );
  }

  try {
    const userId = new mongoose.Types.ObjectId(rawUserId);
    const bundle = await loadProjectInvoiceBundle(userId, id);
    if (!bundle) {
      return NextResponse.json(
        { error: "Project not found." },
        { status: 404 }
      );
    }

    await persistInvoiceSaveScopes({
      userId,
      clientId: bundle.clientId,
      payload: parsed.data,
    });

    const pdfBuffer = await renderInvoicePdfBuffer({
      invoiceNumber: parsed.data.invoiceNumber,
      issuedAt: parsed.data.issuedDate,
      dueDate: parsed.data.dueDate,
      templateStyle: parsed.data.templateStyle,
      freelancer: parsed.data.from,
      client: parsed.data.to,
      project: {
        title: bundle.projectTitle,
        description: bundle.projectDescription,
        status: bundle.projectStatus,
        startDate: bundle.projectStartDate,
        deadline: bundle.projectDeadline,
        agreedAmount: bundle.agreedAmount,
      },
      payments: bundle.payments,
      totals: bundle.totals,
      paymentMethodMode: parsed.data.paymentMethodMode,
      upi: parsed.data.upi,
      bank: parsed.data.bank,
      termsNote: parsed.data.termsNote,
    });

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${buildFilename(bundle.projectTitle, id)}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("Invoice POST PDF generation error:", err);
    return NextResponse.json(
      { error: "Failed to generate custom invoice PDF." },
      { status: 500 }
    );
  }
}
