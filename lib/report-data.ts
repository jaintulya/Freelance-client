import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Client } from "@/models/Client";
import { Deliverable } from "@/models/Deliverable";
import { Payment } from "@/models/Payment";
import { Project } from "@/models/Project";
import { Task } from "@/models/Task";
import { PROJECT_STATUSES } from "@/schemas/project";
import type {
  PriorityLevel,
  ProjectStatus,
  ReportRowDTO,
  ReportTotalsDTO,
  ReportsPageDataDTO,
} from "@/types";

export interface ReportFilters {
  clientId?: string;
  status?: string;
  from?: string;
  to?: string;
}

/**
 * Aggregate per-project reports filtered by client, status, and deadline date range.
 * Always scopes every query strictly to `userId`.
 */
export async function getReportsData(
  userId: mongoose.Types.ObjectId,
  filters?: ReportFilters
): Promise<ReportsPageDataDTO> {
  await connectDB();

  const match: Record<string, unknown> = { userId };

  const rawClientId = filters?.clientId?.trim() ?? "all";
  if (rawClientId !== "" && rawClientId !== "all") {
    if (mongoose.Types.ObjectId.isValid(rawClientId)) {
      match.clientId = new mongoose.Types.ObjectId(rawClientId);
    } else {
      // Invalid non-"all" filter matches zero projects safely
      match.clientId = new mongoose.Types.ObjectId();
    }
  }

  const rawStatus = filters?.status?.trim() ?? "all";
  if (
    rawStatus !== "" &&
    rawStatus !== "all" &&
    (PROJECT_STATUSES as readonly string[]).includes(rawStatus)
  ) {
    match.status = rawStatus;
  }

  const fromRaw = filters?.from?.trim() ?? "";
  const toRaw = filters?.to?.trim() ?? "";
  const fromDate =
    fromRaw && !Number.isNaN(Date.parse(fromRaw)) ? new Date(fromRaw) : null;
  const toDate =
    toRaw && !Number.isNaN(Date.parse(toRaw)) ? new Date(toRaw) : null;
  if (toDate) {
    toDate.setHours(23, 59, 59, 999);
  }
  if (fromDate || toDate) {
    const range: Record<string, Date> = {};
    if (fromDate) range.$gte = fromDate;
    if (toDate) range.$lte = toDate;
    match.deadline = range;
  }

  const clientCollection = Client.collection.name;
  const taskCollection = Task.collection.name;
  const deliverableCollection = Deliverable.collection.name;
  const paymentCollection = Payment.collection.name;

  const [aggregatedRows, clientsDocs] = await Promise.all([
    Project.aggregate<{
      _id: mongoose.Types.ObjectId;
      title: string;
      clientId: mongoose.Types.ObjectId;
      clientName: string;
      clientCompany: string;
      status: ProjectStatus;
      priority: PriorityLevel;
      startDate: Date;
      deadline: Date;
      budget: number;
      agreedAmount: number;
      progress: number;
      paidAmount: number;
      discountAmount: number;
      paymentsCount: number;
      tasksTotal: number;
      tasksCompleted: number;
      deliverablesTotal: number;
      deliverablesApproved: number;
    }>([
      { $match: match },
      {
        $lookup: {
          from: clientCollection,
          localField: "clientId",
          foreignField: "_id",
          as: "clientDoc",
        },
      },
      {
        $lookup: {
          from: paymentCollection,
          let: { pid: "$_id", uid: "$userId" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$projectId", "$$pid"] },
                    { $eq: ["$userId", "$$uid"] },
                  ],
                },
              },
            },
            {
              $group: {
                _id: null,
                totalPaid: { $sum: "$amount" },
                totalDiscount: { $sum: { $ifNull: ["$discountAmount", 0] } },
                count: { $sum: 1 },
              },
            },
          ],
          as: "paymentAgg",
        },
      },
      {
        $lookup: {
          from: taskCollection,
          let: { pid: "$_id", uid: "$userId" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$projectId", "$$pid"] },
                    { $eq: ["$userId", "$$uid"] },
                  ],
                },
              },
            },
            {
              $group: {
                _id: null,
                total: { $sum: 1 },
                completed: {
                  $sum: { $cond: [{ $eq: ["$status", "Completed"] }, 1, 0] },
                },
              },
            },
          ],
          as: "taskAgg",
        },
      },
      {
        $lookup: {
          from: deliverableCollection,
          let: { pid: "$_id", uid: "$userId" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$projectId", "$$pid"] },
                    { $eq: ["$userId", "$$uid"] },
                  ],
                },
              },
            },
            {
              $group: {
                _id: null,
                total: { $sum: 1 },
                approved: {
                  $sum: { $cond: [{ $eq: ["$status", "Approved"] }, 1, 0] },
                },
              },
            },
          ],
          as: "delivAgg",
        },
      },
      {
        $project: {
          title: 1,
          clientId: 1,
          clientName: {
            $ifNull: [{ $arrayElemAt: ["$clientDoc.name", 0] }, "Client"],
          },
          clientCompany: {
            $ifNull: [{ $arrayElemAt: ["$clientDoc.company", 0] }, ""],
          },
          status: 1,
          priority: 1,
          startDate: 1,
          deadline: 1,
          budget: 1,
          agreedAmount: 1,
          progress: 1,
          paidAmount: {
            $ifNull: [{ $arrayElemAt: ["$paymentAgg.totalPaid", 0] }, 0],
          },
          discountAmount: {
            $ifNull: [{ $arrayElemAt: ["$paymentAgg.totalDiscount", 0] }, 0],
          },
          paymentsCount: {
            $ifNull: [{ $arrayElemAt: ["$paymentAgg.count", 0] }, 0],
          },
          tasksTotal: {
            $ifNull: [{ $arrayElemAt: ["$taskAgg.total", 0] }, 0],
          },
          tasksCompleted: {
            $ifNull: [{ $arrayElemAt: ["$taskAgg.completed", 0] }, 0],
          },
          deliverablesTotal: {
            $ifNull: [{ $arrayElemAt: ["$delivAgg.total", 0] }, 0],
          },
          deliverablesApproved: {
            $ifNull: [{ $arrayElemAt: ["$delivAgg.approved", 0] }, 0],
          },
        },
      },
      { $sort: { deadline: 1, title: 1 } },
    ]),
    Client.find({ userId }).select("name company").sort({ name: 1 }).lean(),
  ]);

  const rows: ReportRowDTO[] = aggregatedRows.map((r) => {
    const outstandingAmount =
      r.status === "Cancelled"
        ? 0
        : Math.max(
            0,
            r.agreedAmount - (r.paidAmount + (r.discountAmount ?? 0))
          );
    return {
      projectId: r._id.toString(),
      title: r.title,
      clientId: r.clientId.toString(),
      clientName: r.clientName,
      clientCompany: r.clientCompany,
      status: r.status,
      priority: r.priority,
      startDate: r.startDate.toISOString(),
      deadline: r.deadline.toISOString(),
      budget: r.budget,
      agreedAmount: r.agreedAmount,
      paidAmount: r.paidAmount,
      outstandingAmount,
      progress: r.progress,
      tasksCompleted: r.tasksCompleted,
      tasksTotal: r.tasksTotal,
      deliverablesApproved: r.deliverablesApproved,
      deliverablesTotal: r.deliverablesTotal,
      paymentsCount: r.paymentsCount,
    };
  });

  const totals: ReportTotalsDTO = {
    projectCount: rows.length,
    totalBudget: rows.reduce((s, r) => s + r.budget, 0),
    totalAgreed: rows
      .filter((r) => r.status !== "Cancelled")
      .reduce((s, r) => s + r.agreedAmount, 0),
    totalPaid: rows.reduce((s, r) => s + r.paidAmount, 0),
    totalOutstanding: rows.reduce((s, r) => s + r.outstandingAmount, 0),
    totalTasksCompleted: rows.reduce((s, r) => s + r.tasksCompleted, 0),
    totalTasks: rows.reduce((s, r) => s + r.tasksTotal, 0),
    totalDeliverablesApproved: rows.reduce(
      (s, r) => s + r.deliverablesApproved,
      0
    ),
    totalDeliverables: rows.reduce((s, r) => s + r.deliverablesTotal, 0),
    avgProgress:
      rows.length > 0
        ? Math.round(
            rows.reduce((s, r) => s + r.progress, 0) / rows.length
          )
        : 0,
  };

  return {
    rows,
    totals,
    clients: clientsDocs.map((c) => ({
      id: c._id.toString(),
      name: c.name,
      company: c.company ?? "",
    })),
  };
}

function escapeCsvCell(value: string | number): string {
  if (typeof value === "number") {
    return String(value);
  }
  const str = value ?? "";
  // Mitigate spreadsheet formula execution if text begins with trigger chars
  const guarded = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${guarded.replace(/"/g, '""')}"`;
}

/** Generate RFC-4180 UTF-8 CSV matching the Reports table and totals row. */
export function buildReportsCsv(
  rows: ReportRowDTO[],
  totals: ReportTotalsDTO
): string {
  const headers = [
    "Project",
    "Client",
    "Company",
    "Status",
    "Priority",
    "Start Date",
    "Deadline",
    "Progress (%)",
    "Tasks Completed",
    "Total Tasks",
    "Deliverables Approved",
    "Total Deliverables",
    "Budget (INR)",
    "Agreed Amount (INR)",
    "Paid Amount (INR)",
    "Outstanding Amount (INR)",
  ];

  const lines = [headers.map(escapeCsvCell).join(",")];

  for (const r of rows) {
    lines.push(
      [
        r.title,
        r.clientName,
        r.clientCompany,
        r.status,
        r.priority,
        r.startDate.slice(0, 10),
        r.deadline.slice(0, 10),
        r.progress,
        r.tasksCompleted,
        r.tasksTotal,
        r.deliverablesApproved,
        r.deliverablesTotal,
        r.budget,
        r.agreedAmount,
        r.paidAmount,
        r.outstandingAmount,
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }

  lines.push(
    [
      `TOTALS (${totals.projectCount} projects)`,
      "",
      "",
      "",
      "",
      "",
      "",
      totals.avgProgress,
      totals.totalTasksCompleted,
      totals.totalTasks,
      totals.totalDeliverablesApproved,
      totals.totalDeliverables,
      totals.totalBudget,
      totals.totalAgreed,
      totals.totalPaid,
      totals.totalOutstanding,
    ]
      .map(escapeCsvCell)
      .join(",")
  );

  return `\uFEFF${lines.join("\r\n")}`;
}
