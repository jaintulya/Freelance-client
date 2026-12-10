"use server";

import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import { AiConfigError, generateValidatedAiJson } from "@/lib/ai-client";
import { connectDB } from "@/lib/db";
import { computePaymentSummary } from "@/lib/payment-helpers";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Client } from "@/models/Client";
import { Deliverable } from "@/models/Deliverable";
import { Payment } from "@/models/Payment";
import { Project } from "@/models/Project";
import { Task } from "@/models/Task";
import { User } from "@/models/User";
import {
  vaultaQuestionSchema,
  vaultaResponseSchema,
  type VaultaResponseDTO,
} from "@/schemas/auth";
import type { ActionResult } from "@/types";

export async function askVaultaAction(
  input: unknown
): Promise<ActionResult<VaultaResponseDTO>> {
  const session = await auth();
  const rawUserId = session?.user?.id;
  if (!rawUserId || !mongoose.Types.ObjectId.isValid(rawUserId)) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  const parsed = vaultaQuestionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ??
        "Ask a question about your clients, projects, or payouts.",
    };
  }

  try {
    await connectDB();
    const userId = new mongoose.Types.ObjectId(rawUserId);

    const now = new Date();
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      0,
      0,
      0,
      0
    );
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const endOfNext7Days = new Date(startOfToday);
    endOfNext7Days.setDate(endOfNext7Days.getDate() + 7);
    endOfNext7Days.setHours(23, 59, 59, 999);

    const [
      userDoc,
      clientsDocs,
      projectsDocs,
      tasksDocs,
      deliverablesDocs,
      paymentsDocs,
    ] = await Promise.all([
      User.findById(userId)
        .select("name roleTitle studioName preferredCurrency typicalProjectRate")
        .lean(),
      Client.find({ userId }).select("name company email").lean(),
      Project.find({ userId })
        .select(
          "title clientId status priority progress budget agreedAmount startDate deadline"
        )
        .sort({ deadline: 1, createdAt: -1 })
        .lean(),
      Task.find({ userId })
        .select("title projectId type status priority deadline")
        .sort({ deadline: 1 })
        .lean(),
      Deliverable.find({ userId })
        .select("title projectId status submissionDate")
        .lean(),
      Payment.find({ userId })
        .select("projectId clientId amount type method date notes")
        .sort({ date: -1, createdAt: -1 })
        .lean(),
    ]);

    const currency = userDoc?.preferredCurrency || "INR";
    const fmt = (val: number) => formatCurrency(val, currency);

    const clientNameMap = new Map(
      clientsDocs.map((c) => [
        c._id.toString(),
        c.company ? `${c.name} (${c.company})` : c.name,
      ])
    );

    const projectNameMap = new Map(
      projectsDocs.map((p) => [p._id.toString(), p.title])
    );

    const paidByProject = new Map<string, number>();
    let totalEarned = 0;
    let thisMonthEarned = 0;

    for (const pay of paymentsDocs) {
      totalEarned += pay.amount;
      if (new Date(pay.date).getTime() >= startOfMonth.getTime()) {
        thisMonthEarned += pay.amount;
      }
      const pid = pay.projectId.toString();
      paidByProject.set(pid, (paidByProject.get(pid) ?? 0) + pay.amount);
    }

    let totalAgreed = 0;
    let totalOutstanding = 0;
    let totalOverpaid = 0;
    let overdueProjectsCount = 0;
    const statusCounts: Record<string, number> = {
      Planning: 0,
      "In Progress": 0,
      "On Hold": 0,
      Completed: 0,
      Cancelled: 0,
    };

    const clientTotals = new Map<
      string,
      { projects: number; agreed: number; paid: number; outstanding: number }
    >();

    const projectSummaries = projectsDocs.map((proj) => {
      const pid = proj._id.toString();
      const cid = proj.clientId.toString();
      const paid = paidByProject.get(pid) ?? 0;
      const summary = computePaymentSummary(
        proj.agreedAmount,
        paid,
        proj.status
      );

      statusCounts[proj.status] = (statusCounts[proj.status] ?? 0) + 1;

      if (proj.status !== "Cancelled") {
        totalAgreed += proj.agreedAmount;
        totalOutstanding += summary.outstandingAmount;
        totalOverpaid += summary.overpaidAmount;
      }

      const isOverdue =
        (proj.status === "Planning" ||
          proj.status === "In Progress" ||
          proj.status === "On Hold") &&
        new Date(proj.deadline).getTime() < startOfToday.getTime();
      if (isOverdue) {
        overdueProjectsCount += 1;
      }

      const currentClientStats = clientTotals.get(cid) ?? {
        projects: 0,
        agreed: 0,
        paid: 0,
        outstanding: 0,
      };
      currentClientStats.projects += 1;
      if (proj.status !== "Cancelled") {
        currentClientStats.agreed += proj.agreedAmount;
      }
      currentClientStats.paid += paid;
      currentClientStats.outstanding += summary.outstandingAmount;
      clientTotals.set(cid, currentClientStats);

      return {
        title: proj.title,
        client: clientNameMap.get(cid) ?? "Client",
        status: proj.status,
        priority: proj.priority,
        progressPercent: proj.progress,
        deadline: formatDate(proj.deadline),
        overdue: isOverdue,
        agreedFee: fmt(proj.agreedAmount),
        paidAmount: fmt(paid),
        pendingPayout: fmt(summary.outstandingAmount),
      };
    });

    const clientSummaries = clientsDocs.slice(0, 20).map((c) => {
      const cid = c._id.toString();
      const stats = clientTotals.get(cid) ?? {
        projects: 0,
        agreed: 0,
        paid: 0,
        outstanding: 0,
      };
      return {
        name: c.name,
        company: c.company || "",
        projectsCount: stats.projects,
        billed: fmt(stats.agreed),
        paid: fmt(stats.paid),
        pendingPayout: fmt(stats.outstanding),
      };
    });

    const overdueTasks = tasksDocs
      .filter(
        (t) =>
          t.status !== "Completed" &&
          new Date(t.deadline).getTime() < startOfToday.getTime()
      )
      .slice(0, 12)
      .map((t) => ({
        title: t.title,
        project: projectNameMap.get(t.projectId.toString()) ?? "Project",
        type: t.type,
        priority: t.priority,
        deadline: formatDate(t.deadline),
      }));

    const upcoming7DaysTasks = tasksDocs
      .filter((t) => {
        if (t.status === "Completed") return false;
        const ts = new Date(t.deadline).getTime();
        return ts >= startOfToday.getTime() && ts <= endOfNext7Days.getTime();
      })
      .slice(0, 12)
      .map((t) => ({
        title: t.title,
        project: projectNameMap.get(t.projectId.toString()) ?? "Project",
        type: t.type,
        priority: t.priority,
        deadline: formatDate(t.deadline),
      }));

    const deliverableCounts = {
      Pending: 0,
      Submitted: 0,
      Approved: 0,
      "Revision Required": 0,
    };
    const deliverablesNeedingAttention = deliverablesDocs
      .filter((d) => {
        const key = d.status as keyof typeof deliverableCounts;
        if (key in deliverableCounts) {
          deliverableCounts[key] += 1;
        }
        return d.status === "Pending" || d.status === "Revision Required";
      })
      .slice(0, 10)
      .map((d) => ({
        title: d.title,
        project: projectNameMap.get(d.projectId.toString()) ?? "Project",
        status: d.status,
      }));

    const recentPayments = paymentsDocs.slice(0, 10).map((p) => ({
      project: projectNameMap.get(p.projectId.toString()) ?? "Project",
      client: clientNameMap.get(p.clientId.toString()) ?? "Client",
      amount: fmt(p.amount),
      type: p.type,
      date: formatDate(p.date),
      method: p.method || "",
    }));

    const ledgerSnapshot = {
      asOfDate: formatDate(now),
      freelancer: {
        name: userDoc?.name || session.user.name || "Freelancer",
        studioName: userDoc?.studioName || "",
        roleTitle: userDoc?.roleTitle || "",
        currency,
      },
      totals: {
        totalClients: clientsDocs.length,
        totalProjects: projectsDocs.length,
        projectStatusCounts: statusCounts,
        overdueProjectsCount,
        totalAgreedFees: fmt(totalAgreed),
        totalEarnedAllTime: fmt(totalEarned),
        thisMonthEarned: fmt(thisMonthEarned),
        totalPendingPayout: fmt(totalOutstanding),
        totalOverpaid: fmt(totalOverpaid),
        paymentsCount: paymentsDocs.length,
        totalTasks: tasksDocs.length,
        completedTasks: tasksDocs.filter((t) => t.status === "Completed")
          .length,
        overdueTasksCount: overdueTasks.length,
        upcoming7DaysTasksCount: upcoming7DaysTasks.length,
        deliverableCounts,
      },
      clients: clientSummaries,
      projects: projectSummaries.slice(0, 25),
      overdueTasks,
      upcoming7DaysTasks,
      deliverablesNeedingAttention,
      recentPayments,
    };

    const systemPrompt = [
      'You are "Vaulta", the private AI ledger assistant inside FreelanceFlow ("The Vault").',
      "You answer questions exclusively from the user's verified LIVE_LEDGER_SNAPSHOT JSON provided below.",
      "Rules:",
      "1. NEVER invent or guess numbers, client names, project titles, dates, or payouts not present in LIVE_LEDGER_SNAPSHOT.",
      "2. Mirror the user's language naturally (clear English or friendly Hinglish if they ask in Hindi/Hinglish).",
      "3. Be concise, direct, and helpful (2-5 clear sentences in 'answer', plus 2-4 crisp bullet 'highlights' with key figures, and 2-3 useful 'followUps' questions).",
      "4. Respond ONLY with valid JSON matching:",
      '{ "answer": "...", "highlights": ["..."], "followUps": ["..."] }',
    ].join("\n");

    const historyText =
      parsed.data.history.length > 0
        ? `Recent Conversation:\n${parsed.data.history
            .map((m) => `${m.role === "user" ? "User" : "Vaulta"}: ${m.content}`)
            .join("\n")}\n\n`
        : "";

    const userPrompt = [
      `LIVE_LEDGER_SNAPSHOT:\n${JSON.stringify(ledgerSnapshot)}`,
      `${historyText}Current User Question: ${parsed.data.question}`,
    ].join("\n\n");

    const response = await generateValidatedAiJson(
      systemPrompt,
      userPrompt,
      vaultaResponseSchema
    );

    return { success: true, data: response };
  } catch (err) {
    if (err instanceof AiConfigError) {
      return { success: false, error: err.message };
    }
    console.error("askVaultaAction error:", err);
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "Vaulta could not answer right now. Please try again.",
    };
  }
}
