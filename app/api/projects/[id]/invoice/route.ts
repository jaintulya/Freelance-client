import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { computePaymentSummary, serializePayment } from "@/lib/payment-helpers";
import { renderInvoicePdfBuffer } from "@/components/pdf/invoice-document";
import { Payment } from "@/models/Payment";
import { Project } from "@/models/Project";
import { User } from "@/models/User";

export const runtime = "nodejs";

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
    await connectDB();
    const userId = new mongoose.Types.ObjectId(rawUserId);
    const projectId = new mongoose.Types.ObjectId(id);

    const [userDoc, projectDoc, paymentDocs] = await Promise.all([
      User.findById(userId).select("name email roleTitle studioName").lean(),
      Project.findOne({ _id: projectId, userId })
        .populate("clientId", "name company email phone")
        .lean(),
      Payment.find({ userId, projectId })
        .sort({ date: 1, createdAt: 1 })
        .lean(),
    ]);

    if (!projectDoc) {
      return NextResponse.json(
        { error: "Project not found." },
        { status: 404 }
      );
    }

    const clientObj =
      typeof projectDoc.clientId === "object" &&
      projectDoc.clientId !== null &&
      "name" in projectDoc.clientId
        ? (projectDoc.clientId as {
            name: string;
            company?: string;
            email?: string;
            phone?: string;
          })
        : null;

    const fallbackClient = {
      name: clientObj?.name ?? "Client",
      company: clientObj?.company ?? "",
    };

    const payments = paymentDocs.map((p) =>
      serializePayment(p, projectDoc.title, fallbackClient)
    );
    const paidAmount = payments.reduce((sum, p) => sum + p.amount, 0);
    const summary = computePaymentSummary(
      projectDoc.agreedAmount,
      paidAmount,
      projectDoc.status
    );

    const year = new Date(projectDoc.createdAt).getFullYear();
    const invoiceNumber = `INV-${year}-${id.slice(-6).toUpperCase()}`;

    const pdfBuffer = await renderInvoicePdfBuffer({
      invoiceNumber,
      issuedAt: new Date().toISOString(),
      freelancer: {
        name: userDoc?.studioName
          ? `${userDoc.name} · ${userDoc.studioName}`
          : userDoc?.name ?? session.user.name ?? "Freelancer",
        email: userDoc?.email ?? session.user.email ?? "",
        roleTitle: userDoc?.roleTitle ?? "Freelancer",
      },
      client: {
        name: clientObj?.name ?? "Client",
        company: clientObj?.company ?? "",
        email: clientObj?.email ?? "",
        phone: clientObj?.phone ?? "",
      },
      project: {
        title: projectDoc.title,
        description: projectDoc.description ?? "",
        status: projectDoc.status,
        startDate: projectDoc.startDate.toISOString(),
        deadline: projectDoc.deadline.toISOString(),
        agreedAmount: projectDoc.agreedAmount,
      },
      payments,
      totals: {
        paidAmount: summary.paidAmount,
        outstandingAmount: summary.outstandingAmount,
        overpaidAmount: summary.overpaidAmount,
      },
    });

    const slug = projectDoc.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40);

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="invoice-${slug || id.slice(-6)}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("Invoice PDF generation error:", err);
    return NextResponse.json(
      { error: "Failed to generate invoice PDF." },
      { status: 500 }
    );
  }
}
