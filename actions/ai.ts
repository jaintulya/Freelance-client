"use server";

import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import { AiConfigError, generateValidatedAiJson } from "@/lib/ai-client";
import { connectDB } from "@/lib/db";
import { Deliverable } from "@/models/Deliverable";
import { Payment } from "@/models/Payment";
import { Project } from "@/models/Project";
import { Task } from "@/models/Task";
import { User } from "@/models/User";
import {
  progressSummaryOutputSchema,
  proposalInputSchema,
  proposalOutputSchema,
  type ProgressSummaryOutputDTO,
  type ProposalOutputDTO,
} from "@/schemas/ai";
import type { ActionResult } from "@/types";

async function getAuthenticatedUserObjectId(): Promise<mongoose.Types.ObjectId | null> {
  const session = await auth();
  const rawId = session?.user?.id;
  if (!rawId || !mongoose.Types.ObjectId.isValid(rawId)) {
    return null;
  }
  return new mongoose.Types.ObjectId(rawId);
}

export async function generateProposalAction(
  input: unknown
): Promise<ActionResult<ProposalOutputDTO>> {
  const userId = await getAuthenticatedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  const parsed = proposalInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid proposal input.",
    };
  }

  try {
    await connectDB();
    const freelancer = await User.findById(userId)
      .select(
        "name roleTitle studioName services experienceLevel preferredCurrency typicalProjectRate bio"
      )
      .lean();

    const defaultCurrency = freelancer?.preferredCurrency || "INR";

    const systemPrompt = [
      "You are a senior freelance software consultant writing structured project proposals.",
      "Respond ONLY with valid JSON matching this exact structure:",
      "{",
      '  "summary": "2-3 sentence executive pitch tailored to the client",',
      '  "scope": ["concrete deliverable/feature item 1", "..."],',
      '  "milestones": [{ "title": "...", "deliverables": "...", "duration": "e.g. Week 1-2" }],',
      '  "timeline": { "totalDuration": "e.g. 6 weeks", "phases": [{ "phase": "...", "weeks": "Week 1-2", "focus": "..." }] },',
      `  "priceRange": { "currency": "${defaultCurrency}", "minAmount": 80000, "maxAmount": 120000, "rationale": "..." }`,
      "}",
      "Use realistic numeric amounts for priceRange without currency symbols in minAmount/maxAmount.",
    ].join("\n");

    const studioContextLines = freelancer
      ? [
          `Freelancer Name: ${freelancer.studioName || freelancer.name}`,
          `Specialty: ${freelancer.roleTitle}`,
          freelancer.services?.length
            ? `Core Services: ${freelancer.services.join(", ")}`
            : null,
          freelancer.experienceLevel
            ? `Experience: ${freelancer.experienceLevel}`
            : null,
          freelancer.typicalProjectRate
            ? `Typical Rate Band: ${freelancer.typicalProjectRate}`
            : null,
          freelancer.bio ? `Studio Bio: ${freelancer.bio}` : null,
        ].filter(Boolean)
      : [];

    const userPrompt = [
      ...studioContextLines,
      `Client: ${parsed.data.clientName}`,
      `Project Title: ${parsed.data.projectTitle}`,
      parsed.data.budgetHint
        ? `Budget / Pricing Guidance: ${parsed.data.budgetHint}`
        : `Currency preference: ${defaultCurrency} (unless requirements explicitly request another currency).`,
      `Requirements:\n${parsed.data.requirements}`,
    ].join("\n\n");

    const proposal = await generateValidatedAiJson(
      systemPrompt,
      userPrompt,
      proposalOutputSchema
    );

    return { success: true, data: proposal };
  } catch (err) {
    if (err instanceof AiConfigError) {
      return { success: false, error: err.message };
    }
    console.error("generateProposalAction error:", err);
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "Could not generate structured proposal.",
    };
  }
}

export async function summarizeProgressAction(
  projectId: string
): Promise<ActionResult<ProgressSummaryOutputDTO>> {
  const userId = await getAuthenticatedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  if (!mongoose.Types.ObjectId.isValid(projectId)) {
    return { success: false, error: "Invalid project identifier." };
  }

  try {
    await connectDB();
    const targetId = new mongoose.Types.ObjectId(projectId);

    const [project, tasks, deliverables, payments] = await Promise.all([
      Project.findOne({ _id: targetId, userId })
        .populate("clientId", "name company")
        .lean(),
      Task.find({ userId, projectId: targetId })
        .select("title type status priority deadline")
        .lean(),
      Deliverable.find({ userId, projectId: targetId })
        .select("title description status submissionDate")
        .lean(),
      Payment.find({ userId, projectId: targetId })
        .select("amount type date")
        .lean(),
    ]);

    if (!project) {
      return { success: false, error: "Project not found." };
    }

    const clientObj =
      typeof project.clientId === "object" &&
      project.clientId !== null &&
      "name" in project.clientId
        ? (project.clientId as { name: string; company?: string })
        : null;

    const paidTotal = payments.reduce((sum, p) => sum + p.amount, 0);
    const outstanding =
      project.status === "Cancelled"
        ? 0
        : Math.max(0, project.agreedAmount - paidTotal);

    const systemPrompt = [
      "You are a concise freelance project status analyst.",
      "Respond ONLY with valid JSON matching this exact shape:",
      "{",
      '  "executiveSummary": "2-3 sentences summarizing current momentum, completion, and financial status",',
      '  "highlights": ["completed milestone or achievement", "..."],',
      '  "risksAndBlockers": ["overdue task, revision deliverable, or payment risk (can be empty array if none)"],',
      '  "nextSteps": ["clear upcoming action item", "..."],',
      '  "clientUpdateDraft": "Polite, ready-to-send client status update email/message summarizing progress and next steps"',
      "}",
    ].join("\n");

    const nowIso = new Date().toISOString().slice(0, 10);
    const facts = {
      today: nowIso,
      projectTitle: project.title,
      client: clientObj?.company || clientObj?.name || "Client",
      status: project.status,
      priority: project.priority,
      progressPercent: project.progress,
      deadline: project.deadline.toISOString().slice(0, 10),
      agreedAmountINR: project.agreedAmount,
      paidAmountINR: paidTotal,
      outstandingAmountINR: outstanding,
      tasks: tasks.map((t) => ({
        title: t.title,
        type: t.type,
        status: t.status,
        priority: t.priority,
        deadline: t.deadline.toISOString().slice(0, 10),
      })),
      deliverables: deliverables.map((d) => ({
        title: d.title || d.description.slice(0, 80),
        status: d.status,
        submissionDate: d.submissionDate
          ? d.submissionDate.toISOString().slice(0, 10)
          : null,
      })),
    };

    const summary = await generateValidatedAiJson(
      systemPrompt,
      `Project Snapshot:\n${JSON.stringify(facts, null, 2)}`,
      progressSummaryOutputSchema
    );

    return { success: true, data: summary };
  } catch (err) {
    if (err instanceof AiConfigError) {
      return { success: false, error: err.message };
    }
    console.error("summarizeProgressAction error:", err);
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "Could not summarize project progress.",
    };
  }
}
