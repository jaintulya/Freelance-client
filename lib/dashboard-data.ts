import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { PROJECT_STATUS_COLORS } from "@/lib/project-constants";
import { formatCurrency } from "@/lib/utils";
import { Client } from "@/models/Client";
import { Deliverable } from "@/models/Deliverable";
import { Payment } from "@/models/Payment";
import { Project } from "@/models/Project";
import { Task } from "@/models/Task";
import { PROJECT_STATUSES } from "@/schemas/project";
import type {
  DashboardDataDTO,
  MonthlyEarningsPointDTO,
  NudgeAlertItemDTO,
  PriorityLevel,
  ProjectStatus,
  UpcomingDeadlineItemDTO,
} from "@/types";

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function calendarDaysDelta(target: Date, todayStart: Date): number {
  const targetStart = startOfDay(target);
  return Math.round(
    (targetStart.getTime() - todayStart.getTime()) / (24 * 60 * 60 * 1000)
  );
}

/**
 * Fetch and aggregate Dashboard data strictly scoped to `userId` using MongoDB aggregation pipelines.
 */
export async function getDashboardData(
  userId: mongoose.Types.ObjectId
): Promise<DashboardDataDTO> {
  await connectDB();

  const now = new Date();
  const todayStart = startOfDay(now);
  const sevenDaysEnd = new Date(todayStart);
  sevenDaysEnd.setDate(sevenDaysEnd.getDate() + 7);
  sevenDaysEnd.setHours(23, 59, 59, 999);

  // Trailing 12-month window ending this month
  const windowStart = new Date(now.getFullYear(), now.getMonth() - 11, 1);

  const clientCollection = Client.collection.name;
  const paymentCollection = Payment.collection.name;
  const projectCollection = Project.collection.name;

  const [
    projectSummaryAgg,
    paymentFacetAgg,
    projectBalanceAgg,
    upcomingTasksAgg,
    upcomingProjectsAgg,
    revisionDeliverablesAgg,
    clientsDocs,
    clientsCount,
  ] = await Promise.all([
    // 1. Project counts by status
    Project.aggregate<{ _id: ProjectStatus; count: number }>([
      { $match: { userId } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),

    // 2. Payment totals + monthly earnings bar series
    Payment.aggregate<{
      totals: Array<{ totalEarnings: number; count: number }>;
      monthly: Array<{
        _id: { year: number; month: number };
        earnings: number;
        count: number;
      }>;
    }>([
      { $match: { userId } },
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: null,
                totalEarnings: { $sum: "$amount" },
                count: { $sum: 1 },
              },
            },
          ],
          monthly: [
            { $match: { date: { $gte: windowStart } } },
            {
              $group: {
                _id: {
                  year: { $year: "$date" },
                  month: { $month: "$date" },
                },
                earnings: { $sum: "$amount" },
                count: { $sum: 1 },
              },
            },
            { $sort: { "_id.year": 1, "_id.month": 1 } },
          ],
        },
      },
    ]),

    // 3. Per-project paid/discount/outstanding rollup via $lookup
    Project.aggregate<{
      _id: mongoose.Types.ObjectId;
      title: string;
      status: ProjectStatus;
      agreedAmount: number;
      deadline: Date;
      updatedAt: Date;
      clientId: mongoose.Types.ObjectId;
      clientName: string;
      clientCompany: string;
      paidAmount: number;
      discountAmount: number;
    }>([
      { $match: { userId } },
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
                total: { $sum: "$amount" },
                discount: { $sum: { $ifNull: ["$discountAmount", 0] } },
              },
            },
          ],
          as: "paySum",
        },
      },
      {
        $project: {
          title: 1,
          status: 1,
          agreedAmount: 1,
          deadline: 1,
          updatedAt: 1,
          clientId: 1,
          clientName: {
            $ifNull: [{ $arrayElemAt: ["$clientDoc.name", 0] }, "Client"],
          },
          clientCompany: {
            $ifNull: [{ $arrayElemAt: ["$clientDoc.company", 0] }, ""],
          },
          paidAmount: {
            $ifNull: [{ $arrayElemAt: ["$paySum.total", 0] }, 0],
          },
          discountAmount: {
            $ifNull: [{ $arrayElemAt: ["$paySum.discount", 0] }, 0],
          },
        },
      },
      { $sort: { deadline: 1 } },
    ]),

    // 4. Upcoming & overdue tasks/milestones (deadline <= +7 days, not completed)
    Task.aggregate<{
      _id: mongoose.Types.ObjectId;
      title: string;
      type: "task" | "milestone";
      deadline: Date;
      priority: PriorityLevel;
      projectId: mongoose.Types.ObjectId;
      projectTitle: string;
      clientName: string;
    }>([
      {
        $match: {
          userId,
          status: { $ne: "Completed" },
          deadline: { $lte: sevenDaysEnd },
        },
      },
      {
        $lookup: {
          from: projectCollection,
          localField: "projectId",
          foreignField: "_id",
          as: "projectDoc",
        },
      },
      { $unwind: "$projectDoc" },
      { $match: { "projectDoc.status": { $ne: "Cancelled" } } },
      {
        $lookup: {
          from: clientCollection,
          localField: "projectDoc.clientId",
          foreignField: "_id",
          as: "clientDoc",
        },
      },
      {
        $project: {
          title: 1,
          type: 1,
          deadline: 1,
          priority: 1,
          projectId: 1,
          projectTitle: "$projectDoc.title",
          clientName: {
            $ifNull: [
              { $arrayElemAt: ["$clientDoc.company", 0] },
              { $ifNull: [{ $arrayElemAt: ["$clientDoc.name", 0] }, "Client"] },
            ],
          },
        },
      },
      { $sort: { deadline: 1 } },
      { $limit: 10 },
    ]),

    // 5. Upcoming active project deadlines (next 7 days / overdue)
    Project.aggregate<{
      _id: mongoose.Types.ObjectId;
      title: string;
      deadline: Date;
      priority: PriorityLevel;
      clientName: string;
    }>([
      {
        $match: {
          userId,
          status: { $in: ["Planning", "In Progress", "On Hold"] },
          deadline: { $lte: sevenDaysEnd },
        },
      },
      {
        $lookup: {
          from: clientCollection,
          localField: "clientId",
          foreignField: "_id",
          as: "clientDoc",
        },
      },
      {
        $project: {
          title: 1,
          deadline: 1,
          priority: 1,
          clientName: {
            $ifNull: [
              { $arrayElemAt: ["$clientDoc.company", 0] },
              { $ifNull: [{ $arrayElemAt: ["$clientDoc.name", 0] }, "Client"] },
            ],
          },
        },
      },
      { $sort: { deadline: 1 } },
      { $limit: 5 },
    ]),

    // 6. Deliverables needing revision for "Needs a nudge"
    Deliverable.aggregate<{
      _id: mongoose.Types.ObjectId;
      title: string;
      description: string;
      projectId: mongoose.Types.ObjectId;
      projectTitle: string;
      clientName: string;
      updatedAt: Date;
    }>([
      { $match: { userId, status: "Revision Required" } },
      {
        $lookup: {
          from: projectCollection,
          localField: "projectId",
          foreignField: "_id",
          as: "projectDoc",
        },
      },
      { $unwind: "$projectDoc" },
      {
        $lookup: {
          from: clientCollection,
          localField: "projectDoc.clientId",
          foreignField: "_id",
          as: "clientDoc",
        },
      },
      {
        $project: {
          title: 1,
          description: 1,
          projectId: 1,
          updatedAt: 1,
          projectTitle: "$projectDoc.title",
          clientName: {
            $ifNull: [
              { $arrayElemAt: ["$clientDoc.company", 0] },
              { $ifNull: [{ $arrayElemAt: ["$clientDoc.name", 0] }, "Client"] },
            ],
          },
        },
      },
      { $sort: { updatedAt: -1 } },
      { $limit: 3 },
    ]),

    Client.find({ userId }).select("name company").sort({ name: 1 }).lean(),
    Client.countDocuments({ userId }),
  ]);

  // Status distribution
  const statusCountMap = new Map<ProjectStatus, number>();
  for (const s of PROJECT_STATUSES) {
    statusCountMap.set(s, 0);
  }
  let totalProjectsCount = 0;
  for (const row of projectSummaryAgg) {
    statusCountMap.set(row._id, row.count);
    totalProjectsCount += row.count;
  }

  const completedProjectsCount = statusCountMap.get("Completed") ?? 0;
  const inProgressCount = statusCountMap.get("In Progress") ?? 0;
  const planningCount = statusCountMap.get("Planning") ?? 0;
  const onHoldCount = statusCountMap.get("On Hold") ?? 0;
  const activeProjectsCount = inProgressCount + planningCount + onHoldCount;

  const statusOrder: ProjectStatus[] = [
    "Completed",
    "In Progress",
    "Planning",
    "On Hold",
    "Cancelled",
  ];
  const statusBreakdown = statusOrder.map((status) => {
    const count = statusCountMap.get(status) ?? 0;
    const percentage =
      totalProjectsCount > 0
        ? Math.round((count / totalProjectsCount) * 1000) / 10
        : 0;
    return {
      status,
      count,
      color: PROJECT_STATUS_COLORS[status],
      percentage,
    };
  });

  // Payment totals & 12-month bar series
  const totalEarnings = paymentFacetAgg[0]?.totals[0]?.totalEarnings ?? 0;
  const monthlyRawMap = new Map<string, { earnings: number; count: number }>();
  for (const m of paymentFacetAgg[0]?.monthly ?? []) {
    const key = `${m._id.year}-${String(m._id.month).padStart(2, "0")}`;
    monthlyRawMap.set(key, { earnings: m.earnings, count: m.count });
  }

  const monthlyEarnings: MonthlyEarningsPointDTO[] = [];
  for (let offset = 11; offset >= 0; offset--) {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const entry = monthlyRawMap.get(key);
    monthlyEarnings.push({
      monthKey: key,
      label: new Intl.DateTimeFormat("en-US", {
        month: "short",
        year: "numeric",
      }).format(d),
      shortLabel: new Intl.DateTimeFormat("en-US", {
        month: "short",
      })
        .format(d)
        .slice(0, 3),
      earnings: entry?.earnings ?? 0,
      count: entry?.count ?? 0,
      isCurrentMonth: offset === 0,
    });
  }

  const thisMonthEarnings =
    monthlyEarnings[monthlyEarnings.length - 1]?.earnings ?? 0;
  const bestMonth = monthlyEarnings.reduce<MonthlyEarningsPointDTO | null>(
    (best, cur) => {
      if (!best || cur.earnings > best.earnings) return cur;
      return best;
    },
    null
  );
  const bestMonthLabel =
    bestMonth && bestMonth.earnings > 0
      ? `Best month: ${bestMonth.label}, ${formatCurrency(bestMonth.earnings)}`
      : "No recorded payments in past 12 months";

  // Outstanding, overdue balances, and payment options
  let outstandingAmount = 0;
  let pendingProjectsCount = 0;
  let overdueAmount = 0;
  const nudges: NudgeAlertItemDTO[] = [];

  const projectsForPayment = projectBalanceAgg.map((p) => {
    const discount = p.discountAmount ?? 0;
    const pending =
      p.status === "Cancelled"
        ? 0
        : Math.max(0, p.agreedAmount - (p.paidAmount + discount));
    const pid = p._id.toString();
    const displayClient = p.clientCompany || p.clientName;
    const deadlineDelta = calendarDaysDelta(new Date(p.deadline), todayStart);

    if (pending > 0) {
      outstandingAmount += pending;
      pendingProjectsCount += 1;
      if (deadlineDelta < 0) {
        overdueAmount += pending;
        nudges.push({
          id: `pay-${pid}`,
          category: "payment",
          eyebrow: `Balance pending · ${Math.abs(deadlineDelta)}d past deadline`,
          message: `${displayClient} still owes ${formatCurrency(pending)} on "${p.title}".`,
          href: `/projects/${pid}?tab=payments`,
          actionLabel: "Open payment ledger",
        });
      }
    }

    return {
      id: pid,
      title: p.title,
      clientId: p.clientId.toString(),
      clientName: p.clientName,
      clientCompany: p.clientCompany,
      agreedAmount: p.agreedAmount,
      paidAmount: p.paidAmount,
      discountAmount: discount,
      outstandingAmount: pending,
      status: p.status,
    };
  });

  // Add pending payment nudge fallback if no overdue payment exists
  if (nudges.length === 0 && pendingProjectsCount > 0) {
    const topPending = projectBalanceAgg.find(
      (p) =>
        p.status !== "Cancelled" &&
        p.agreedAmount > p.paidAmount + (p.discountAmount ?? 0)
    );
    if (topPending) {
      const dueAmt = Math.max(
        0,
        topPending.agreedAmount -
          (topPending.paidAmount + (topPending.discountAmount ?? 0))
      );
      nudges.push({
        id: `pay-${topPending._id.toString()}`,
        category: "payment",
        eyebrow: "Pending balance",
        message: `${topPending.clientCompany || topPending.clientName} has ${formatCurrency(dueAmt)} remaining on "${topPending.title}".`,
        href: `/projects/${topPending._id.toString()}?tab=payments`,
        actionLabel: "Record payment",
      });
    }
  }

  for (const rev of revisionDeliverablesAgg) {
    nudges.push({
      id: `rev-${rev._id.toString()}`,
      category: "revision",
      eyebrow: "Revision required",
      message: `${rev.clientName}: "${rev.title.trim() || rev.description}" needs follow-up on ${rev.projectTitle}.`,
      href: `/projects/${rev.projectId.toString()}?tab=deliverables`,
      actionLabel: "Review deliverable",
    });
  }

  for (const p of projectBalanceAgg) {
    if (p.status === "On Hold" && nudges.length < 5) {
      nudges.push({
        id: `hold-${p._id.toString()}`,
        category: "on_hold",
        eyebrow: "Project on hold",
        message: `${p.clientCompany || p.clientName} / ${p.title} is currently paused.`,
        href: `/projects/${p._id.toString()}`,
      });
    }
  }

  // Merge upcoming tasks + project deadlines sorted chronologically
  const taskDeadlines: UpcomingDeadlineItemDTO[] = upcomingTasksAgg.map((t) => ({
    id: `task-${t._id.toString()}`,
    kind: t.type,
    title: t.title,
    projectId: t.projectId.toString(),
    projectTitle: t.projectTitle,
    clientName: t.clientName,
    deadline: t.deadline.toISOString(),
    daysDelta: calendarDaysDelta(new Date(t.deadline), todayStart),
    priority: t.priority,
  }));

  const projectDeadlines: UpcomingDeadlineItemDTO[] = upcomingProjectsAgg.map(
    (p) => ({
      id: `proj-${p._id.toString()}`,
      kind: "project",
      title: `Project deadline: ${p.title}`,
      projectId: p._id.toString(),
      projectTitle: p.title,
      clientName: p.clientName,
      deadline: p.deadline.toISOString(),
      daysDelta: calendarDaysDelta(new Date(p.deadline), todayStart),
      priority: p.priority,
    })
  );

  const upcomingDeadlines = [...taskDeadlines, ...projectDeadlines]
    .sort(
      (a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime()
    )
    .slice(0, 8);

  const dueNext7DaysCount = upcomingDeadlines.filter(
    (item) => item.daysDelta >= 0 && item.daysDelta <= 7
  ).length;
  const overdueItemsCount = upcomingDeadlines.filter(
    (item) => item.daysDelta < 0
  ).length;

  return {
    stats: {
      totalEarnings,
      thisMonthEarnings,
      outstandingAmount,
      pendingProjectsCount,
      overdueAmount,
      activeProjectsCount,
      inProgressCount,
      planningCount,
      onHoldCount,
      completedProjectsCount,
      totalProjectsCount,
      clientsCount,
      dueNext7DaysCount,
      overdueItemsCount,
    },
    monthlyEarnings,
    bestMonthLabel,
    statusBreakdown,
    upcomingDeadlines,
    nudges: nudges.slice(0, 4),
    clients: clientsDocs.map((c) => ({
      id: c._id.toString(),
      name: c.name,
      company: c.company ?? "",
    })),
    projectsForPayment,
  };
}
