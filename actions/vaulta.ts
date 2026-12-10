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
  type VaultaViewRecord,
} from "@/schemas/vaulta";
import type { ActionResult } from "@/types";

function toIsoDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Deterministic search fallback when upstream LLM endpoints experience 503/429 high demand. */
function buildLocalSearchFallback(params: {
  question: string;
  clientSummaries: Array<{
    id: string;
    name: string;
    company: string;
    projectsCount: number;
    billed: string;
    paid: string;
    pendingPayout: string;
  }>;
  projectSummaries: Array<{
    id: string;
    title: string;
    client: string;
    status: string;
    agreedFee: string;
    paidAmount: string;
    pendingPayout: string;
  }>;
  totals: {
    totalClients: number;
    totalProjects: number;
    totalAgreedFees: string;
    totalEarnedAllTime: string;
    totalPendingPayout: string;
  };
}): VaultaResponseDTO {
  const tokens = params.question
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  const matchedProjects = params.projectSummaries.filter((p) =>
    tokens.some(
      (t) =>
        p.title.toLowerCase().includes(t) ||
        p.client.toLowerCase().includes(t) ||
        p.status.toLowerCase().includes(t)
    )
  );

  const matchedClients = params.clientSummaries.filter((c) =>
    tokens.some(
      (t) =>
        c.name.toLowerCase().includes(t) || c.company.toLowerCase().includes(t)
    )
  );

  const viewRecords: VaultaViewRecord[] = [
    ...matchedClients.slice(0, 3).map((c) => ({
      kind: "client" as const,
      title: c.company ? `${c.name} (${c.company})` : c.name,
      subtitle: `${c.projectsCount} projects · Paid ${c.paid} · Due ${c.pendingPayout}`,
      metric: c.billed,
      href: `/clients/${c.id}`,
    })),
    ...(matchedProjects.length > 0 ? matchedProjects : params.projectSummaries)
      .slice(0, 4)
      .map((p) => ({
        kind: "project" as const,
        title: p.title,
        subtitle: `${p.client} · Paid ${p.paidAmount} · Due ${p.pendingPayout}`,
        metric: p.agreedFee,
        href: `/projects/${p.id}`,
      })),
  ].slice(0, 6);

  return {
    answer: `Search-Only Ledger Summary: You have ${params.totals.totalClients} clients and ${params.totals.totalProjects} projects totaling ${params.totals.totalAgreedFees} agreed, ${params.totals.totalEarnedAllTime} paid, and ${params.totals.totalPendingPayout} due.`,
    highlights: [
      `Total Agreed: ${params.totals.totalAgreedFees}`,
      `Total Paid: ${params.totals.totalEarnedAllTime}`,
      `Remaining Due: ${params.totals.totalPendingPayout}`,
    ],
    viewRecords,
    followUps: [
      "Show all my clients, projects, paid & due amounts",
      "How much payout is due and from which clients?",
    ],
  };
}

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
        "Ask a question to search your clients, projects, rates, or payouts.",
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
      Client.find({ userId })
        .select("name company email phone")
        .sort({ createdAt: -1 })
        .lean(),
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
      const cName = clientNameMap.get(cid) ?? "Client";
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
        id: pid,
        title: proj.title,
        client: cName,
        status: proj.status,
        priority: proj.priority,
        progressPercent: proj.progress,
        startDate: toIsoDay(new Date(proj.startDate)),
        deadline: formatDate(proj.deadline),
        overdue: isOverdue,
        budget: fmt(proj.budget),
        agreedFee: fmt(proj.agreedAmount),
        paidAmount: fmt(paid),
        pendingPayout: fmt(summary.outstandingAmount),
      };
    });

    const clientSummaries = clientsDocs.slice(0, 30).map((c) => {
      const cid = c._id.toString();
      const stats = clientTotals.get(cid) ?? {
        projects: 0,
        agreed: 0,
        paid: 0,
        outstanding: 0,
      };
      return {
        id: cid,
        name: c.name,
        email: c.email,
        phone: c.phone || "",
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
        typicalProjectRate: userDoc?.typicalProjectRate || "",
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
      projects: projectSummaries.slice(0, 30),
      overdueTasks,
      upcoming7DaysTasks,
      deliverablesNeedingAttention,
      recentPayments,
    };

    const systemPrompt = [
      'You are "Vaulta", a strictly SEARCH-ONLY (read-only) AI assistant inside FreelanceFlow.',
      "You answer search queries and summarize data exclusively from LIVE_LEDGER_SNAPSHOT.",
      "Rules:",
      "1. NEVER invent numbers, client names, emails, project titles, rates, or payouts not present in LIVE_LEDGER_SNAPSHOT.",
      "2. SEARCH ONLY: You cannot create, add, edit, or delete any clients, projects, rates, tasks, or payments. If the user asks you to add/create/update/delete anything, clearly state that Vaulta AI is Search-Only and tell them which page button (+ Add client / + New project / Record payment / Settings) to use, while showing any matching existing records.",
      "3. Mirror the user's language naturally (clear English or friendly Hinglish).",
      "4. Populate 'viewRecords' (up to 6 items) with clickable hrefs ('/clients/<id>', '/projects/<id>', '/payments', or '/settings') showing agreed fees, paid totals, and due balances.",
      "5. Respond ONLY with valid JSON matching:",
      '{ "answer": "...", "highlights": ["..."], "viewRecords": [{ "kind": "client|project|payment|rate", "title": "...", "subtitle": "...", "metric": "...", "href": "/projects/..." }], "followUps": ["..."] }',
    ].join("\n");

    const historyText =
      parsed.data.history.length > 0
        ? `Recent Conversation:\n${parsed.data.history
            .map((m) => `${m.role === "user" ? "User" : "Vaulta"}: ${m.content}`)
            .join("\n")}\n\n`
        : "";

    const userPrompt = [
      `LIVE_LEDGER_SNAPSHOT:\n${JSON.stringify(ledgerSnapshot)}`,
      `${historyText}Current Search Query: ${parsed.data.question}`,
    ].join("\n\n");

    let reply: VaultaResponseDTO;
    try {
      reply = await generateValidatedAiJson(
        systemPrompt,
        userPrompt,
        vaultaResponseSchema
      );
    } catch (aiErr) {
      if (aiErr instanceof AiConfigError) {
        throw aiErr;
      }
      console.warn("askVaultaAction search fallback engaged:", aiErr);
      reply = buildLocalSearchFallback({
        question: parsed.data.question,
        clientSummaries,
        projectSummaries,
        totals: ledgerSnapshot.totals,
      });
    }

    return { success: true, data: reply };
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
          : "Vaulta could not complete your search right now. Please try again.",
    };
  }
}
