"use server";

import mongoose from "mongoose";
import { revalidatePath } from "next/cache";
import { getCachedUserObjectId } from "@/lib/auth-helpers";
import { connectDB } from "@/lib/db";
import { logProjectActivity } from "@/lib/activity-logger";
import {
  buildOverpaymentWarning,
  computePaymentSummary,
  serializePayment,
} from "@/lib/payment-helpers";
import { formatCurrency } from "@/lib/utils";
import { Client } from "@/models/Client";
import { Payment } from "@/models/Payment";
import { Project } from "@/models/Project";
import { paymentFormSchema } from "@/schemas/payment";
import type {
  ActionResult,
  PaymentItemDTO,
  PaymentsPageDataDTO,
  ProjectEarningsRowDTO,
  ProjectStatus,
} from "@/types";

async function getAuthenticatedUserObjectId(): Promise<mongoose.Types.ObjectId | null> {
  return getCachedUserObjectId();
}

function revalidatePaymentRoutes(projectId: string, clientId: string) {
  revalidatePath("/payments");
  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/clients");
  revalidatePath(`/clients/${clientId}`);
  revalidatePath("/reports");
  revalidatePath("/dashboard");
}

async function computeProjectPaymentTotals(
  userId: mongoose.Types.ObjectId,
  projectId: mongoose.Types.ObjectId,
  agreedAmount: number
): Promise<{
  totalPaid: number;
  totalDiscount: number;
  overpaymentWarning: string | null;
}> {
  const agg = await Payment.aggregate([
    { $match: { userId, projectId } },
    {
      $group: {
        _id: "$projectId",
        totalPaid: { $sum: "$amount" },
        totalDiscount: { $sum: { $ifNull: ["$discountAmount", 0] } },
      },
    },
  ]);
  const totalPaid = (agg[0]?.totalPaid as number) ?? 0;
  const totalDiscount = (agg[0]?.totalDiscount as number) ?? 0;
  return {
    totalPaid,
    totalDiscount,
    overpaymentWarning: buildOverpaymentWarning(
      agreedAmount,
      totalPaid,
      totalDiscount
    ),
  };
}

export async function listPaymentsPageData(filters?: {
  search?: string;
  clientId?: string;
  status?: string;
  balance?: string;
  type?: string;
  from?: string;
  to?: string;
}): Promise<ActionResult<PaymentsPageDataDTO>> {
  const userId = await getAuthenticatedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  try {
    await connectDB();

    const [clientsDocs, projectsDocs, paymentDocs] = await Promise.all([
      Client.find({ userId })
        .select("name company")
        .sort({ name: 1 })
        .lean(),
      Project.find({ userId })
        .populate("clientId", "name company")
        .sort({ deadline: 1, createdAt: -1 })
        .lean(),
      Payment.find({ userId })
        .populate("projectId", "title")
        .populate("clientId", "name company")
        .sort({ date: -1, createdAt: -1 })
        .lean(),
    ]);

    const search = filters?.search?.trim().toLowerCase() ?? "";
    const clientIdFilter = filters?.clientId?.trim() ?? "all";
    const statusFilter = filters?.status?.trim() ?? "all";
    const balanceFilter = filters?.balance?.trim() ?? "all";
    const typeFilter = filters?.type?.trim() ?? "all";
    const fromRaw = filters?.from?.trim() ?? "";
    const toRaw = filters?.to?.trim() ?? "";

    const fromDate =
      fromRaw && !Number.isNaN(Date.parse(fromRaw)) ? new Date(fromRaw) : null;
    const toDate =
      toRaw && !Number.isNaN(Date.parse(toRaw)) ? new Date(toRaw) : null;
    if (toDate) {
      toDate.setHours(23, 59, 59, 999);
    }

    // Build authoritative project totals across ALL payments for the tenant
    const paidByProject = new Map<string, number>();
    const discountByProject = new Map<string, number>();
    const countByProject = new Map<string, number>();
    const lastDateByProject = new Map<string, string>();

    const allPayments: PaymentItemDTO[] = paymentDocs.map((doc) => {
      const dto = serializePayment(doc);
      paidByProject.set(
        dto.projectId,
        (paidByProject.get(dto.projectId) ?? 0) + dto.amount
      );
      discountByProject.set(
        dto.projectId,
        (discountByProject.get(dto.projectId) ?? 0) + dto.discountAmount
      );
      countByProject.set(
        dto.projectId,
        (countByProject.get(dto.projectId) ?? 0) + 1
      );
      if (!lastDateByProject.has(dto.projectId)) {
        lastDateByProject.set(dto.projectId, dto.date);
      }
      return dto;
    });

    const projectStatusById = new Map<string, ProjectStatus>();
    const projectMetricsById = new Map<string, ProjectEarningsRowDTO>();

    const projectOptions = projectsDocs.map((p) => {
      const clientObj =
        typeof p.clientId === "object" &&
        p.clientId !== null &&
        "name" in p.clientId
          ? (p.clientId as {
              _id: mongoose.Types.ObjectId;
              name: string;
              company?: string;
            })
          : null;

      const pid = p._id.toString();
      const cid = clientObj ? clientObj._id.toString() : String(p.clientId);
      const clientName = clientObj?.name ?? "Client";
      const clientCompany = clientObj?.company ?? "";
      const paidAmount = paidByProject.get(pid) ?? 0;
      const discountAmount = discountByProject.get(pid) ?? 0;
      const metrics = computePaymentSummary(
        p.agreedAmount,
        paidAmount,
        p.status,
        discountAmount
      );

      projectStatusById.set(pid, p.status);
      projectMetricsById.set(pid, {
        projectId: pid,
        title: p.title,
        status: p.status,
        priority: p.priority,
        deadline: p.deadline.toISOString(),
        clientId: cid,
        clientName,
        clientCompany,
        agreedAmount: p.agreedAmount,
        paidAmount,
        discountAmount,
        outstandingAmount: metrics.outstandingAmount,
        overpaidAmount: metrics.overpaidAmount,
        paymentCount: countByProject.get(pid) ?? 0,
        lastPaymentDate: lastDateByProject.get(pid) ?? null,
        progressPercent: metrics.progressPercent,
      });

      return {
        id: pid,
        title: p.title,
        clientId: cid,
        clientName,
        clientCompany,
        agreedAmount: p.agreedAmount,
        paidAmount,
        discountAmount,
        outstandingAmount: metrics.outstandingAmount,
        status: p.status,
      };
    });

    function matchesBalance(row: ProjectEarningsRowDTO): boolean {
      if (balanceFilter === "pending") return row.outstandingAmount > 0;
      if (balanceFilter === "settled") {
        return (
          row.outstandingAmount === 0 &&
          row.overpaidAmount === 0 &&
          row.agreedAmount > 0
        );
      }
      if (balanceFilter === "overpaid") return row.overpaidAmount > 0;
      return true;
    }

    // Filter individual payment transactions first
    const hasPaymentSpecificFilter =
      (typeFilter !== "" && typeFilter !== "all") ||
      fromDate !== null ||
      toDate !== null;

    const filteredPayments = allPayments.filter((p) => {
      if (clientIdFilter !== "all" && p.clientId !== clientIdFilter) {
        return false;
      }
      const pStatus = projectStatusById.get(p.projectId);
      if (statusFilter !== "all" && pStatus !== statusFilter) {
        return false;
      }
      const projRow = projectMetricsById.get(p.projectId);
      if (projRow && !matchesBalance(projRow)) {
        return false;
      }
      if (typeFilter !== "all" && p.type !== typeFilter) {
        return false;
      }
      const pTime = new Date(p.date).getTime();
      if (fromDate && pTime < fromDate.getTime()) return false;
      if (toDate && pTime > toDate.getTime()) return false;

      if (search) {
        const hay = [
          p.projectTitle,
          p.clientName,
          p.clientCompany,
          p.method,
          p.type,
          p.note,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const projectIdsWithFilteredPayments = new Set(
      filteredPayments.map((p) => p.projectId)
    );

    const filteredProjectEarnings = Array.from(
      projectMetricsById.values()
    ).filter((row) => {
      if (clientIdFilter !== "all" && row.clientId !== clientIdFilter) {
        return false;
      }
      if (statusFilter !== "all" && row.status !== statusFilter) {
        return false;
      }
      if (!matchesBalance(row)) {
        return false;
      }
      if (hasPaymentSpecificFilter && !projectIdsWithFilteredPayments.has(row.projectId)) {
        return false;
      }
      if (search) {
        const hay = [row.title, row.clientName, row.clientCompany, row.status]
          .join(" ")
          .toLowerCase();
        if (
          !hay.includes(search) &&
          !projectIdsWithFilteredPayments.has(row.projectId)
        ) {
          return false;
        }
      }
      return true;
    });

    const totalAgreed = filteredProjectEarnings
      .filter((r) => r.status !== "Cancelled")
      .reduce((sum, r) => sum + r.agreedAmount, 0);
    const totalEarned = hasPaymentSpecificFilter
      ? filteredPayments.reduce((sum, p) => sum + p.amount, 0)
      : filteredProjectEarnings.reduce((sum, r) => sum + r.paidAmount, 0);
    const totalDiscount = hasPaymentSpecificFilter
      ? filteredPayments.reduce((sum, p) => sum + p.discountAmount, 0)
      : filteredProjectEarnings.reduce((sum, r) => sum + r.discountAmount, 0);
    const totalOutstanding = filteredProjectEarnings.reduce(
      (sum, r) => sum + r.outstandingAmount,
      0
    );
    const totalOverpaid = filteredProjectEarnings.reduce(
      (sum, r) => sum + r.overpaidAmount,
      0
    );
    const collectionRate =
      totalAgreed > 0
        ? Math.min(
            100,
            Math.round(((totalEarned + totalDiscount) / totalAgreed) * 100)
          )
        : 0;

    return {
      success: true,
      data: {
        summary: {
          totalAgreed,
          totalEarned,
          totalDiscount,
          totalOutstanding,
          totalOverpaid,
          collectionRate,
          paymentCount: filteredPayments.length,
          pendingProjectsCount: filteredProjectEarnings.filter(
            (r) => r.outstandingAmount > 0
          ).length,
          overpaidProjectsCount: filteredProjectEarnings.filter(
            (r) => r.overpaidAmount > 0
          ).length,
        },
        projectEarnings: filteredProjectEarnings,
        payments: filteredPayments,
        clients: clientsDocs.map((c) => ({
          id: c._id.toString(),
          name: c.name,
          company: c.company ?? "",
        })),
        projects: projectOptions,
      },
    };
  } catch (err) {
    console.error("listPaymentsPageData error:", err);
    return { success: false, error: "Failed to load payments ledger." };
  }
}

export async function createPaymentAction(
  input: unknown
): Promise<
  ActionResult<{ payment: PaymentItemDTO; overpaymentWarning: string | null }>
> {
  const userId = await getAuthenticatedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  const rawInput =
    typeof input === "object" && input !== null
      ? {
          ...(input as Record<string, unknown>),
          discountAmount:
            typeof (input as Record<string, unknown>).discountAmount === "number"
              ? (input as Record<string, unknown>).discountAmount
              : 0,
        }
      : input;

  const parsed = paymentFormSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid payment fields.",
    };
  }

  try {
    await connectDB();
    const projectObjectId = new mongoose.Types.ObjectId(parsed.data.projectId);

    const project = await Project.findOne({ _id: projectObjectId, userId })
      .populate("clientId", "name company")
      .lean();
    if (!project) {
      return { success: false, error: "Selected project was not found." };
    }

    const clientObj =
      typeof project.clientId === "object" &&
      project.clientId !== null &&
      "name" in project.clientId
        ? (project.clientId as {
            _id: mongoose.Types.ObjectId;
            name: string;
            company?: string;
          })
        : null;
    const clientObjectId = clientObj
      ? clientObj._id
      : new mongoose.Types.ObjectId(String(project.clientId));

    const created = await Payment.create({
      userId,
      projectId: projectObjectId,
      clientId: clientObjectId,
      amount: parsed.data.amount,
      discountAmount: parsed.data.discountAmount,
      type: parsed.data.type,
      date: new Date(parsed.data.date),
      method: parsed.data.method,
      note: parsed.data.note,
    });

    const { overpaymentWarning } = await computeProjectPaymentTotals(
      userId,
      projectObjectId,
      project.agreedAmount
    );

    const discountSuffix =
      parsed.data.discountAmount > 0
        ? ` + ${formatCurrency(parsed.data.discountAmount)} discount`
        : "";

    await logProjectActivity({
      userId,
      projectId: projectObjectId,
      type: "payment_added",
      message: `Recorded ${parsed.data.type} payment of ${formatCurrency(
        parsed.data.amount
      )}${discountSuffix} via ${parsed.data.method}${
        parsed.data.note ? ` — "${parsed.data.note}"` : ""
      }.`,
    });

    const projectIdStr = projectObjectId.toString();
    const clientIdStr = clientObjectId.toString();
    revalidatePaymentRoutes(projectIdStr, clientIdStr);

    return {
      success: true,
      data: {
        payment: serializePayment(created, project.title, {
          name: clientObj?.name ?? "Client",
          company: clientObj?.company ?? "",
        }),
        overpaymentWarning,
      },
    };
  } catch (err) {
    console.error("createPaymentAction error:", err);
    return { success: false, error: "Could not record payment." };
  }
}

export async function updatePaymentAction(
  paymentId: string,
  input: unknown
): Promise<
  ActionResult<{ payment: PaymentItemDTO; overpaymentWarning: string | null }>
> {
  const userId = await getAuthenticatedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  if (!mongoose.Types.ObjectId.isValid(paymentId)) {
    return { success: false, error: "Invalid payment identifier." };
  }

  const rawInput =
    typeof input === "object" && input !== null
      ? {
          ...(input as Record<string, unknown>),
          discountAmount:
            typeof (input as Record<string, unknown>).discountAmount === "number"
              ? (input as Record<string, unknown>).discountAmount
              : 0,
        }
      : input;

  const parsed = paymentFormSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid payment fields.",
    };
  }

  try {
    await connectDB();
    const targetId = new mongoose.Types.ObjectId(paymentId);
    const existing = await Payment.findOne({ _id: targetId, userId });
    if (!existing) {
      return { success: false, error: "Payment record not found." };
    }

    const previousProjectId = existing.projectId.toString();
    const previousClientId = existing.clientId.toString();

    const projectObjectId = new mongoose.Types.ObjectId(parsed.data.projectId);
    const project = await Project.findOne({ _id: projectObjectId, userId })
      .populate("clientId", "name company")
      .lean();
    if (!project) {
      return { success: false, error: "Selected project was not found." };
    }

    const clientObj =
      typeof project.clientId === "object" &&
      project.clientId !== null &&
      "name" in project.clientId
        ? (project.clientId as {
            _id: mongoose.Types.ObjectId;
            name: string;
            company?: string;
          })
        : null;
    const clientObjectId = clientObj
      ? clientObj._id
      : new mongoose.Types.ObjectId(String(project.clientId));

    existing.projectId = projectObjectId;
    existing.clientId = clientObjectId;
    existing.amount = parsed.data.amount;
    existing.discountAmount = parsed.data.discountAmount;
    existing.type = parsed.data.type;
    existing.date = new Date(parsed.data.date);
    existing.method = parsed.data.method;
    existing.note = parsed.data.note;
    await existing.save();

    const { overpaymentWarning } = await computeProjectPaymentTotals(
      userId,
      projectObjectId,
      project.agreedAmount
    );

    const discountSuffix =
      parsed.data.discountAmount > 0
        ? ` + ${formatCurrency(parsed.data.discountAmount)} discount`
        : "";

    await logProjectActivity({
      userId,
      projectId: projectObjectId,
      type: "payment_updated",
      message: `Updated payment entry to ${formatCurrency(parsed.data.amount)}${discountSuffix} (${parsed.data.type}, ${parsed.data.method}).`,
    });

    const nextProjectId = projectObjectId.toString();
    const nextClientId = clientObjectId.toString();
    revalidatePaymentRoutes(nextProjectId, nextClientId);
    if (previousProjectId !== nextProjectId || previousClientId !== nextClientId) {
      revalidatePaymentRoutes(previousProjectId, previousClientId);
    }

    return {
      success: true,
      data: {
        payment: serializePayment(existing, project.title, {
          name: clientObj?.name ?? "Client",
          company: clientObj?.company ?? "",
        }),
        overpaymentWarning,
      },
    };
  } catch (err) {
    console.error("updatePaymentAction error:", err);
    return { success: false, error: "Could not update payment record." };
  }
}

export async function deletePaymentAction(
  paymentId: string
): Promise<ActionResult<{ id: string; projectId: string }>> {
  const userId = await getAuthenticatedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  if (!mongoose.Types.ObjectId.isValid(paymentId)) {
    return { success: false, error: "Invalid payment identifier." };
  }

  try {
    await connectDB();
    const targetId = new mongoose.Types.ObjectId(paymentId);

    const deleted = await Payment.findOneAndDelete({
      _id: targetId,
      userId,
    }).lean();

    if (!deleted) {
      return { success: false, error: "Payment record not found." };
    }

    await logProjectActivity({
      userId,
      projectId: deleted.projectId,
      type: "payment_deleted",
      message: `Removed ${deleted.type} payment of ${formatCurrency(
        deleted.amount
      )} (${deleted.method}).`,
    });

    const projectIdStr = deleted.projectId.toString();
    const clientIdStr = deleted.clientId.toString();
    revalidatePaymentRoutes(projectIdStr, clientIdStr);

    return {
      success: true,
      data: { id: paymentId, projectId: projectIdStr },
    };
  } catch (err) {
    console.error("deletePaymentAction error:", err);
    return { success: false, error: "Could not delete payment record." };
  }
}
