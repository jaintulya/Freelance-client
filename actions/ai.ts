"use server";

import mongoose from "mongoose";
import { getCachedUserObjectId } from "@/lib/auth-helpers";
import { AiConfigError, generateValidatedAiJson } from "@/lib/ai-client";
import { connectDB } from "@/lib/db";
import { Deliverable } from "@/models/Deliverable";
import { Payment } from "@/models/Payment";
import { Project } from "@/models/Project";
import { Task } from "@/models/Task";
import {
  progressSummaryOutputSchema,
  type ProgressSummaryOutputDTO,
} from "@/schemas/ai";
import type { ActionResult } from "@/types";

export async function summarizeProgressAction(
  projectId: string
): Promise<ActionResult<ProgressSummaryOutputDTO>> {
  const userId = await getCachedUserObjectId();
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
        .select("amount discountAmount type date")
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
    const discountTotal = payments.reduce(
      (sum, p) => sum + (p.discountAmount ?? 0),
      0
    );
    const outstanding =
      project.status === "Cancelled"
        ? 0
        : Math.max(0, project.agreedAmount - (paidTotal + discountTotal));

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
      discountAmountINR: discountTotal,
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
