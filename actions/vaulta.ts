"use server";

import mongoose from "mongoose";
import { revalidatePath } from "next/cache";
import { getCachedSession } from "@/lib/auth-helpers";
import { AiConfigError, generateValidatedAiJson } from "@/lib/ai-client";
import { connectDB } from "@/lib/db";
import { computePaymentSummary } from "@/lib/payment-helpers";
import { formatCurrency, formatDate } from "@/lib/utils";
import {
  buildVaultaConfirmationPlan,
  executeVaultaOperations,
} from "@/lib/vaulta-operations";
import { Client } from "@/models/Client";
import { Deliverable } from "@/models/Deliverable";
import { Payment } from "@/models/Payment";
import { Project } from "@/models/Project";
import { Task } from "@/models/Task";
import { User } from "@/models/User";
import {
  vaultaConfirmOperationsSchema,
  vaultaQuestionSchema,
  vaultaResponseSchema,
  type VaultaRawOutput,
  type VaultaResponseDTO,
  type VaultaViewRecord,
} from "@/schemas/vaulta";
import type { ActionResult } from "@/types";

function toIsoDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

const APP_FEATURE_GUIDE = [
  "FreelanceFlow Feature & Workflow Reference:",
  "- Dashboard (/dashboard): Live earnings odometer, monthly revenue chart, project status split, upcoming deadlines, and 'Needs a nudge' alerts for overdue payments or revision requests.",
  "- Clients (/clients): Only Full Name is required when adding a client (Email, Phone, Company, Notes are all optional). Search & filter by All / Owes money / Paid up.",
  "- Projects (/projects & /projects/[id]): Budget and Agreed Fee default cleanly; track Overview, Tasks, Deliverables, Payments, Activity, Gold Seal Stamp (when Completed), and AI Progress Summary.",
  "- Kanban Board (/projects/[id] Tasks tab): A 3-column visual task board (To Do -> In Progress -> Completed). Drag cards or move status to auto-update project progress %, or switch to 'Upcoming & Overdue'.",
  "- Deliverables (/projects/[id] Deliverables tab): Two-sided handoff tracker with attachment links & status history (Pending / Submitted / Approved / Revision Required):",
  "   * My Side: Work the client asked you for (Figma links, code, staging previews, final files).",
  "   * From Client: Assets/inputs you requested from the client (logos, content copy, credentials).",
  "- Payments (/payments): Top 'Record a payment' gold card + Vault Ledger where clicking any project card opens its payment history and inline 'Settle Balance' form (supports Cash Amount + Discount / Waiver -> marks 'Payment Done' automatically). Plays custom coin drop MP3 sound (with Mute toggle).",
  "- Invoices (/projects/[id] or /payments): Click 'Generate Invoice' to pick/customize/Canva-edit/import HTML or JSON invoice templates, toggle 'Show Payment History', copy invoice PNG image, share, or export PDF.",
  "- Reports (/reports) & Settings (/settings): Filter financial progress & export CSV; manage profile, currency, password, or account deletion. Press Cmd+K / Ctrl+K for command search.",
].join("\n");

function buildLocalFallback(params: {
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
  taskSummaries: Array<{
    id: string;
    title: string;
    projectId: string;
    project: string;
    status: string;
    priority: string;
  }>;
  deliverableSummaries: Array<{
    id: string;
    title: string;
    projectId: string;
    project: string;
    side: string;
    status: string;
  }>;
  totals: {
    totalClients: number;
    totalProjects: number;
    totalAgreedFees: string;
    totalEarnedAllTime: string;
    totalPendingPayout: string;
  };
}): VaultaResponseDTO {
  const q = params.question.toLowerCase();

  if (q.includes("kanban")) {
    return {
      answer:
        "Kanban ek visual task board hai (Project workspace -> Tasks tab). Isme 3 columns hote hain: To Do, In Progress, aur Completed. Aap tasks/milestones cards drag karke status badal sakte ho, aur project completion % automatic calculate hota hai.",
      highlights: [
        "3 Columns: To Do -> In Progress -> Completed",
        "Auto-updates overall Project Progress %",
        "Switch to 'Upcoming & Overdue' for deadline view",
      ],
      viewRecords: [
        ...(params.projectSummaries[0]
          ? [
              {
                kind: "project" as const,
                title: `Open Kanban: ${params.projectSummaries[0].title}`,
                subtitle: "Tasks tab inside project workspace",
                metric: params.projectSummaries[0].status,
                href: `/projects/${params.projectSummaries[0].id}?tab=tasks`,
              },
            ]
          : []),
      ],
      followUps: [
        "Deliverables me From Client aur My Side kaise use karein?",
        "Payment settle aur discount kaise add karein?",
      ],
    };
  }

  if (
    q.includes("deliverable") &&
    !q.includes("add") &&
    !q.includes("search") &&
    !q.includes("show") &&
    !q.includes("delete")
  ) {
    return {
      answer:
        "Deliverables (Project -> Deliverables tab) me 2 sides hote hain: 'My Side' (kaam jo client ne aapse maanga hai) aur 'From Client' (cheezein jo aapne client se maangi hain jaise logo, content, access). Status aur links yahin track hote hain.",
      highlights: [
        "My Side: Client ne jo kaam aapse maanga",
        "From Client: Jo files/access aapne client se maangi",
        "Track links & revision history",
      ],
      viewRecords: [],
      followUps: [
        "Show all my clients, projects, paid & due amounts",
        "Kanban board kya hota hai?",
      ],
    };
  }

  const looksLikeActionRequest =
    /\b(add|create|new|bana|banado|banao|update|edit|change|delete|remove|hata|hatado|record|pay|payment|settle)\b/i.test(
      q
    );

  if (looksLikeActionRequest) {
    return {
      answer:
        "Free AI tier abhi temporary busy/limit me hai isliye automatic AI proposal prepare nahi ho paaya. Aap direct pages se instantly create/update/delete kar sakte hain — ya thodi der baad dubara try karein.",
      highlights: [
        "Free AI limit notice: Direct UI forms 100% reliable aur instant hain",
        `Current Vault: ${params.totals.totalClients} clients · ${params.totals.totalProjects} projects`,
      ],
      viewRecords: [
        {
          kind: "client",
          title: "Clients",
          subtitle: "Add, edit, or delete clients",
          metric: `${params.totals.totalClients} clients`,
          href: "/clients",
        },
        {
          kind: "project",
          title: "Projects, Tasks & Deliverables",
          subtitle: "Open any project to manage tasks & deliverables",
          metric: `${params.totals.totalProjects} projects`,
          href: "/projects",
        },
        {
          kind: "payment",
          title: "Payments Vault",
          subtitle: "Record/edit payments or Generate Invoice",
          metric: params.totals.totalPendingPayout,
          href: "/payments",
        },
      ],
      followUps: ["Show all my clients, projects, paid & due amounts"],
    };
  }

  const tokens = q.split(/\s+/).filter((t) => t.length >= 2);
  const matchedClients = params.clientSummaries.filter((c) =>
    tokens.some(
      (t) =>
        c.name.toLowerCase().includes(t) || c.company.toLowerCase().includes(t)
    )
  );
  const matchedProjects = params.projectSummaries.filter((p) =>
    tokens.some(
      (t) =>
        p.title.toLowerCase().includes(t) ||
        p.client.toLowerCase().includes(t) ||
        p.status.toLowerCase().includes(t)
    )
  );
  const matchedTasks = params.taskSummaries.filter((t) =>
    tokens.some(
      (tok) =>
        t.title.toLowerCase().includes(tok) ||
        t.project.toLowerCase().includes(tok) ||
        t.status.toLowerCase().includes(tok)
    )
  );
  const matchedDeliverables = params.deliverableSummaries.filter((d) =>
    tokens.some(
      (tok) =>
        d.title.toLowerCase().includes(tok) ||
        d.project.toLowerCase().includes(tok) ||
        d.status.toLowerCase().includes(tok)
    )
  );

  const viewRecords: VaultaViewRecord[] = [
    ...matchedClients.slice(0, 2).map((c) => ({
      kind: "client" as const,
      title: c.company ? `${c.name} (${c.company})` : c.name,
      subtitle: `${c.projectsCount} projects · Paid ${c.paid} · Due ${c.pendingPayout}`,
      metric: c.billed,
      href: `/clients/${c.id}`,
    })),
    ...(matchedProjects.length > 0 ? matchedProjects : params.projectSummaries)
      .slice(0, 2)
      .map((p) => ({
        kind: "project" as const,
        title: p.title,
        subtitle: `${p.client} · Paid ${p.paidAmount} · Due ${p.pendingPayout}`,
        metric: p.agreedFee,
        href: `/projects/${p.id}`,
      })),
    ...matchedTasks.slice(0, 2).map((t) => ({
      kind: "task" as const,
      title: t.title,
      subtitle: `${t.project} · ${t.status}`,
      metric: t.priority,
      href: `/projects/${t.projectId}?tab=tasks`,
    })),
    ...matchedDeliverables.slice(0, 2).map((d) => ({
      kind: "deliverable" as const,
      title: d.title,
      subtitle: `${d.project} · ${d.side}`,
      metric: d.status,
      href: `/projects/${d.projectId}?tab=deliverables`,
    })),
  ].slice(0, 6);

  return {
    answer: `Live Vault Summary: ${params.totals.totalClients} clients aur ${params.totals.totalProjects} projects me total ${params.totals.totalAgreedFees} agreed, ${params.totals.totalEarnedAllTime} paid, aur ${params.totals.totalPendingPayout} due hai. (Note: Free AI limit busy hone par live database search dikhaya gaya hai.)`,
    highlights: [
      `Total Agreed: ${params.totals.totalAgreedFees}`,
      `Total Paid: ${params.totals.totalEarnedAllTime}`,
      `Remaining Due: ${params.totals.totalPendingPayout}`,
    ],
    viewRecords,
    followUps: [
      "Show all my clients, projects, paid & due amounts",
      "Kanban & Deliverables kaise use karein?",
    ],
  };
}

export async function askVaultaAction(
  input: unknown
): Promise<ActionResult<VaultaResponseDTO>> {
  const session = await getCachedSession();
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
        "Enter a message to search or manage your Vault ledger.",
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
    const startOfMonth = new Date(
      now.getFullYear(),
      now.getMonth(),
      1,
      0,
      0,
      0,
      0
    );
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
        .select("name company email phone notes")
        .sort({ createdAt: -1 })
        .lean(),
      Project.find({ userId })
        .select(
          "title description clientId status priority progress budget agreedAmount startDate deadline"
        )
        .sort({ deadline: 1, createdAt: -1 })
        .lean(),
      Task.find({ userId })
        .select("title description projectId type status priority deadline")
        .sort({ deadline: 1, createdAt: -1 })
        .lean(),
      Deliverable.find({ userId })
        .select("title description side projectId status submissionDate")
        .sort({ createdAt: -1 })
        .lean(),
      Payment.find({ userId })
        .select("projectId clientId amount discountAmount type method date note")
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
    const discountByProject = new Map<string, number>();
    let totalEarned = 0;
    let totalDiscount = 0;
    let thisMonthEarned = 0;

    for (const pay of paymentsDocs) {
      const disc = pay.discountAmount ?? 0;
      totalEarned += pay.amount;
      totalDiscount += disc;
      if (new Date(pay.date).getTime() >= startOfMonth.getTime()) {
        thisMonthEarned += pay.amount;
      }
      const pid = pay.projectId.toString();
      paidByProject.set(pid, (paidByProject.get(pid) ?? 0) + pay.amount);
      discountByProject.set(pid, (discountByProject.get(pid) ?? 0) + disc);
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
      const discount = discountByProject.get(pid) ?? 0;
      const summary = computePaymentSummary(
        proj.agreedAmount,
        paid,
        proj.status,
        discount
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

    const clientSummaries = clientsDocs.slice(0, 60).map((c) => {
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

    const taskSummaries = tasksDocs.slice(0, 80).map((t) => ({
      id: t._id.toString(),
      title: t.title,
      projectId: t.projectId.toString(),
      project: projectNameMap.get(t.projectId.toString()) ?? "Project",
      type: t.type,
      status: t.status,
      priority: t.priority,
      deadline: formatDate(t.deadline),
    }));

    const deliverableSummaries = deliverablesDocs.slice(0, 80).map((d) => ({
      id: d._id.toString(),
      title: d.title || d.description.slice(0, 60),
      projectId: d.projectId.toString(),
      project: projectNameMap.get(d.projectId.toString()) ?? "Project",
      side: d.side === "from_client" ? "From Client" : "My Side",
      status: d.status,
    }));

    const paymentSummaries = paymentsDocs.slice(0, 80).map((p) => ({
      id: p._id.toString(),
      projectId: p.projectId.toString(),
      project: projectNameMap.get(p.projectId.toString()) ?? "Project",
      client: clientNameMap.get(p.clientId.toString()) ?? "Client",
      amount: fmt(p.amount),
      discount: fmt(p.discountAmount ?? 0),
      type: p.type,
      date: formatDate(p.date),
      method: p.method || "",
      note: p.note || "",
    }));

    const overdueTasksCount = tasksDocs.filter(
      (t) =>
        t.status !== "Completed" &&
        new Date(t.deadline).getTime() < startOfToday.getTime()
    ).length;

    const upcoming7DaysTasksCount = tasksDocs.filter((t) => {
      if (t.status === "Completed") return false;
      const ts = new Date(t.deadline).getTime();
      return ts >= startOfToday.getTime() && ts <= endOfNext7Days.getTime();
    }).length;

    const ledgerSnapshot = {
      todayIso: toIsoDay(now),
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
        totalDiscountsGranted: fmt(totalDiscount),
        thisMonthEarned: fmt(thisMonthEarned),
        totalPendingPayout: fmt(totalOutstanding),
        totalOverpaid: fmt(totalOverpaid),
        paymentsCount: paymentsDocs.length,
        totalTasks: tasksDocs.length,
        completedTasks: tasksDocs.filter((t) => t.status === "Completed")
          .length,
        overdueTasksCount,
        upcoming7DaysTasksCount,
        totalDeliverables: deliverablesDocs.length,
      },
      clients: clientSummaries,
      projects: projectSummaries.slice(0, 60),
      tasks: taskSummaries,
      deliverables: deliverableSummaries,
      payments: paymentSummaries,
    };

    const systemPrompt = [
      'You are "Vaulta", the intelligent AI copilot inside FreelanceFlow.',
      "You can do FOUR things:",
      "A) SEARCH & ANALYZE: Search clients, projects, tasks, deliverables, payments, rates, discounts, and pending payouts from LIVE_LEDGER_SNAPSHOT and include direct links in viewRecords.",
      "B) PRODUCT HELP: Answer FreelanceFlow workflow questions ('Kanban kya hai?', 'Deliverables me My Side vs From Client?', etc.) from APP_FEATURE_GUIDE.",
      "C) ASK WHEN IN DOUBT (`needsClarification: true`): If a request is unclear ('smj nhi aya'), incomplete, ambiguous (e.g. multiple matching projects/tasks/deliverables/payments), or missing critical info (e.g. which client/project, what amount, deliverable My Side vs From Client when unclear, task title missing): DO NOT GUESS! Set needsClarification: true, operations: [], politely ask the user for the exact missing detail in English or Hinglish, and give helpful quick-reply 'followUps'.",
      "D) PLAN CREATE / UPDATE / DELETE ACTIONS (Mandatory User Confirmation First): Put planned actions in 'operations'. The server ALWAYS shows a confirmation box to the user BEFORE changing the database! NEVER claim the action is already saved/deleted yet — instead explain clearly what change you have prepared to apply (e.g., 'Maine yeh change prepare kiya hai, niche detail check karke Confirm karein:').",
      "",
      "SUPPORTED OPERATIONS (max 5 in order):",
      '1. create_client: { "op": "create_client", "name": "...", "email": "", "phone": "", "company": "", "notes": "" }',
      '2. update_client: { "op": "update_client", "clientId": "...", "clientName": "...", "name": "...", "email": "...", "phone": "...", "company": "...", "notes": "...", "appendNote": "..." }',
      '3. delete_client: { "op": "delete_client", "clientId": "...", "clientName": "..." }',
      '4. create_project: { "op": "create_project", "clientId": "...", "clientName": "...", "title": "...", "description": "", "budget": 0, "agreedAmount": 0, "startDate": "YYYY-MM-DD", "deadline": "YYYY-MM-DD", "status": "Planning|In Progress|On Hold|Completed|Cancelled", "priority": "Low|Medium|High|Urgent" }',
      '5. update_project: { "op": "update_project", "projectId": "...", "projectTitle": "...", "title": "...", "agreedAmount": 0, "budget": 0, "deadline": "YYYY-MM-DD", "status": "...", "priority": "...", "description": "..." }',
      '6. delete_project: { "op": "delete_project", "projectId": "...", "projectTitle": "..." }',
      '7. add_task: { "op": "add_task", "projectId": "...", "projectTitle": "...", "title": "...", "description": "", "type": "task|milestone", "deadline": "YYYY-MM-DD", "priority": "Low|Medium|High|Urgent", "status": "To Do|In Progress|Completed" }',
      '8. update_task: { "op": "update_task", "taskId": "...", "taskTitle": "...", "projectId": "...", "projectTitle": "...", "title": "...", "status": "To Do|In Progress|Completed", "priority": "Low|Medium|High|Urgent", "type": "task|milestone", "deadline": "YYYY-MM-DD", "description": "..." }',
      '9. delete_task: { "op": "delete_task", "taskId": "...", "taskTitle": "...", "projectId": "...", "projectTitle": "..." }',
      '10. add_deliverable: { "op": "add_deliverable", "projectId": "...", "projectTitle": "...", "side": "my_side|from_client", "title": "...", "description": "...", "status": "Pending|Submitted|Approved|Revision Required" }',
      '11. update_deliverable: { "op": "update_deliverable", "deliverableId": "...", "deliverableTitle": "...", "projectId": "...", "projectTitle": "...", "title": "...", "description": "...", "side": "my_side|from_client", "status": "Pending|Submitted|Approved|Revision Required", "note": "..." }',
      '12. delete_deliverable: { "op": "delete_deliverable", "deliverableId": "...", "deliverableTitle": "...", "projectId": "...", "projectTitle": "..." }',
      '13. record_payment: { "op": "record_payment", "projectId": "...", "projectTitle": "...", "clientName": "...", "amount": 5000, "discountAmount": 0, "type": "advance|milestone|final|other", "method": "UPI|Bank Transfer|Cash", "date": "YYYY-MM-DD", "note": "" }',
      '14. update_payment: { "op": "update_payment", "paymentId": "...", "projectId": "...", "projectTitle": "...", "amount": 5000, "discountAmount": 0, "type": "...", "method": "...", "date": "YYYY-MM-DD", "note": "..." }',
      '15. delete_payment: { "op": "delete_payment", "paymentId": "...", "projectId": "...", "projectTitle": "...", "amountHint": 0 }',
      "",
      "CRITICAL RULES:",
      "1. NEVER invent IDs, fees, tasks, deliverables, or payouts not in LIVE_LEDGER_SNAPSHOT.",
      "2. ALWAYS match exact 24-char IDs from LIVE_LEDGER_SNAPSHOT when updating or deleting an existing Client, Project, Task, Deliverable, or Payment.",
      "3. When user asks something vague or ambiguous (or typo makes intent unclear), set needsClarification: true and ask clearly rather than guessing!",
      "4. Mirror the user's language naturally (English or friendly Hinglish).",
      "5. Respond ONLY with valid JSON:",
      '{ "answer": "...", "needsClarification": false, "highlights": ["..."], "viewRecords": [{ "kind": "client|project|payment|task|deliverable|rate", "title": "...", "subtitle": "...", "metric": "...", "href": "/projects/..." }], "followUps": ["..."], "operations": [] }',
    ].join("\n");

    const historyText =
      parsed.data.history.length > 0
        ? `Recent Conversation:\n${parsed.data.history
            .map((m) => `${m.role === "user" ? "User" : "Vaulta"}: ${m.content}`)
            .join("\n")}\n\n`
        : "";

    const userPrompt = [
      APP_FEATURE_GUIDE,
      `LIVE_LEDGER_SNAPSHOT:\n${JSON.stringify(ledgerSnapshot)}`,
      `${historyText}Current Request: ${parsed.data.question}`,
    ].join("\n\n");

    let parsedReply: VaultaRawOutput;
    try {
      parsedReply = await generateValidatedAiJson(
        systemPrompt,
        userPrompt,
        vaultaResponseSchema
      );
    } catch (aiErr) {
      if (aiErr instanceof AiConfigError) {
        throw aiErr;
      }
      console.warn("askVaultaAction fallback engaged:", aiErr);
      const fallback = buildLocalFallback({
        question: parsed.data.question,
        clientSummaries,
        projectSummaries,
        taskSummaries,
        deliverableSummaries,
        totals: ledgerSnapshot.totals,
      });
      return { success: true, data: fallback };
    }

    if (parsedReply.operations && parsedReply.operations.length > 0) {
      const plan = await buildVaultaConfirmationPlan({
        userId,
        operations: parsedReply.operations,
        clientsDocs,
        projectsDocs,
        tasksDocs,
        deliverablesDocs,
        paymentsDocs,
        formatAmt: fmt,
      });

      if (!plan.ok) {
        return {
          success: true,
          data: {
            answer: plan.clarificationAnswer,
            needsClarification: true,
            highlights: [],
            viewRecords: parsedReply.viewRecords,
            followUps: plan.followUps,
          },
        };
      }

      return {
        success: true,
        data: {
          answer: parsedReply.answer,
          needsClarification: false,
          highlights: parsedReply.highlights,
          viewRecords: parsedReply.viewRecords,
          followUps: [],
          pendingOperations: plan.operations,
          pendingActions: plan.pendingActions,
        },
      };
    }

    return {
      success: true,
      data: {
        answer: parsedReply.answer,
        needsClarification: Boolean(parsedReply.needsClarification),
        highlights: parsedReply.highlights,
        viewRecords: parsedReply.viewRecords,
        followUps: parsedReply.followUps,
      },
    };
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
          : "Vaulta could not complete your request right now. Please try again.",
    };
  }
}

export async function confirmVaultaOperationsAction(
  input: unknown
): Promise<ActionResult<VaultaResponseDTO>> {
  const session = await getCachedSession();
  const rawUserId = session?.user?.id;
  if (!rawUserId || !mongoose.Types.ObjectId.isValid(rawUserId)) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  const parsed = vaultaConfirmOperationsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ??
        "Invalid or expired confirmation payload.",
    };
  }

  try {
    await connectDB();
    const userId = new mongoose.Types.ObjectId(rawUserId);

    const [
      userDoc,
      clientsDocs,
      projectsDocs,
      tasksDocs,
      deliverablesDocs,
      paymentsDocs,
    ] = await Promise.all([
      User.findById(userId).select("preferredCurrency").lean(),
      Client.find({ userId }).select("name email phone company notes").lean(),
      Project.find({ userId })
        .select("title description clientId agreedAmount budget status priority")
        .lean(),
      Task.find({ userId })
        .select("title description projectId type status priority deadline")
        .lean(),
      Deliverable.find({ userId })
        .select("title description side projectId status")
        .lean(),
      Payment.find({ userId })
        .select("projectId clientId amount discountAmount type method date note")
        .lean(),
    ]);

    const fmt = (val: number) =>
      formatCurrency(val, userDoc?.preferredCurrency || "INR");

    const execResult = await executeVaultaOperations({
      userId,
      operations: parsed.data.operations,
      clientsDocs,
      projectsDocs,
      tasksDocs,
      deliverablesDocs,
      paymentsDocs,
      formatAmt: fmt,
    });

    if (execResult.mutated) {
      revalidatePath("/dashboard");
      revalidatePath("/clients");
      revalidatePath("/projects");
      revalidatePath("/payments");
      revalidatePath("/reports");
      for (const cid of execResult.touchedClientIds) {
        revalidatePath(`/clients/${cid}`);
      }
      for (const pid of execResult.touchedProjectIds) {
        revalidatePath(`/projects/${pid}`);
      }
    }

    return {
      success: true,
      data: {
        answer: execResult.mutated
          ? "Done! Confirmed changes have been saved to your Vault."
          : "Checked — no database changes were applied.",
        highlights: [],
        viewRecords: execResult.createdRecords.slice(0, 6),
        followUps: [],
        executedActions: execResult.executedActions,
        mutated: execResult.mutated,
        didRecordPayment: execResult.didRecordPayment,
      },
    };
  } catch (err) {
    console.error("confirmVaultaOperationsAction error:", err);
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "Could not apply confirmed changes right now.",
    };
  }
}
