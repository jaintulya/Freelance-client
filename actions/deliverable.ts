"use server";

import mongoose from "mongoose";
import { revalidatePath } from "next/cache";
import { getCachedUserObjectId } from "@/lib/auth-helpers";
import { connectDB } from "@/lib/db";
import { logProjectActivity } from "@/lib/activity-logger";
import { serializeDeliverable } from "@/lib/deliverable-helpers";
import { Deliverable } from "@/models/Deliverable";
import { Project } from "@/models/Project";
import {
  attachmentLinkSchema,
  deliverableFormSchema,
  deliverableStatusChangeSchema,
} from "@/schemas/deliverable";
import type { ActionResult, DeliverableItemDTO } from "@/types";

async function getAuthenticatedUserObjectId(): Promise<mongoose.Types.ObjectId | null> {
  return getCachedUserObjectId();
}

function parseOptionalDate(raw?: string): Date | null {
  if (!raw || raw.trim() === "") return null;
  const parsed = new Date(raw.trim());
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function revalidateProjectRoutes(projectId: string, clientId?: string) {
  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/clients");
  if (clientId) {
    revalidatePath(`/clients/${clientId}`);
  }
  revalidatePath("/reports");
  revalidatePath("/dashboard");
}

async function getOwnedDeliverableProjectClientId(
  userId: mongoose.Types.ObjectId,
  projectId: mongoose.Types.ObjectId
): Promise<string | undefined> {
  const proj = await Project.findOne({ _id: projectId, userId })
    .select("clientId")
    .lean();
  return proj?.clientId?.toString();
}

export async function createDeliverableAction(
  projectId: string,
  input: unknown
): Promise<ActionResult<DeliverableItemDTO>> {
  const userId = await getAuthenticatedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  if (!mongoose.Types.ObjectId.isValid(projectId)) {
    return { success: false, error: "Invalid project identifier." };
  }

  const rawInput =
    typeof input === "object" && input !== null
      ? {
          ...(input as Record<string, unknown>),
          side:
            (input as Record<string, unknown>).side === "from_client"
              ? "from_client"
              : "my_side",
        }
      : input;

  const parsed = deliverableFormSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid deliverable fields.",
    };
  }

  try {
    await connectDB();
    const projectObjectId = new mongoose.Types.ObjectId(projectId);

    const project = await Project.findOne({
      _id: projectObjectId,
      userId,
    })
      .select("clientId")
      .lean();
    if (!project) {
      return { success: false, error: "Project not found." };
    }

    const now = new Date();
    let submissionDate = parseOptionalDate(parsed.data.submissionDate);
    if (!submissionDate && parsed.data.status === "Submitted") {
      submissionDate = now;
    }

    const created = await Deliverable.create({
      userId,
      projectId: projectObjectId,
      title: parsed.data.title ?? "",
      description: parsed.data.description,
      side: parsed.data.side,
      submissionDate,
      attachments: (parsed.data.attachments ?? []).map((item) => ({
        label: item.label,
        url: item.url,
      })),
      status: parsed.data.status,
      statusHistory: [
        {
          status: parsed.data.status,
          note: parsed.data.note ?? "",
          changedAt: now,
        },
      ],
    });

    const sideLabel =
      parsed.data.side === "from_client" ? "From Client" : "My Side";

    await logProjectActivity({
      userId,
      projectId: projectObjectId,
      type: "deliverable_added",
      message: `Added ${sideLabel} deliverable "${
        parsed.data.title?.trim() || parsed.data.description.slice(0, 80)
      }" (${parsed.data.status}).`,
    });

    revalidateProjectRoutes(projectId, project.clientId.toString());

    return {
      success: true,
      data: serializeDeliverable(created),
    };
  } catch (err) {
    console.error("createDeliverableAction error:", err);
    return { success: false, error: "Could not create deliverable." };
  }
}

export async function updateDeliverableAction(
  deliverableId: string,
  input: unknown
): Promise<ActionResult<DeliverableItemDTO>> {
  const userId = await getAuthenticatedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  if (!mongoose.Types.ObjectId.isValid(deliverableId)) {
    return { success: false, error: "Invalid deliverable identifier." };
  }

  const rawInput =
    typeof input === "object" && input !== null
      ? {
          ...(input as Record<string, unknown>),
          side:
            (input as Record<string, unknown>).side === "from_client"
              ? "from_client"
              : "my_side",
        }
      : input;

  const parsed = deliverableFormSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid deliverable fields.",
    };
  }

  try {
    await connectDB();
    const targetId = new mongoose.Types.ObjectId(deliverableId);
    const existing = await Deliverable.findOne({ _id: targetId, userId });
    if (!existing) {
      return { success: false, error: "Deliverable not found." };
    }

    const now = new Date();
    let nextSubmissionDate =
      parsed.data.submissionDate !== undefined
        ? parseOptionalDate(parsed.data.submissionDate)
        : existing.submissionDate;

    if (parsed.data.status === "Submitted" && !nextSubmissionDate) {
      nextSubmissionDate = now;
    }

    const statusChanged = parsed.data.status !== existing.status;

    existing.title = parsed.data.title ?? "";
    existing.description = parsed.data.description;
    existing.side = parsed.data.side;
    existing.submissionDate = nextSubmissionDate;
    if (parsed.data.attachments !== undefined) {
      existing.attachments = parsed.data.attachments.map((item) => ({
        _id: new mongoose.Types.ObjectId(),
        label: item.label,
        url: item.url,
      }));
    }
    existing.status = parsed.data.status;

    if (statusChanged || (parsed.data.note && parsed.data.note.trim() !== "")) {
      existing.statusHistory.push({
        _id: new mongoose.Types.ObjectId(),
        status: parsed.data.status,
        note: parsed.data.note ?? "",
        changedAt: now,
      });
    }

    await existing.save();

    if (statusChanged) {
      const label =
        existing.title.trim() || existing.description.slice(0, 80);
      await logProjectActivity({
        userId,
        projectId: existing.projectId,
        type: "deliverable_status",
        message: `Deliverable "${label}" updated to "${parsed.data.status}"${
          parsed.data.note?.trim() ? ` — "${parsed.data.note.trim()}"` : ""
        }.`,
      });
    }

    const projectId = existing.projectId.toString();
    const clientId = await getOwnedDeliverableProjectClientId(
      userId,
      existing.projectId
    );
    revalidateProjectRoutes(projectId, clientId);

    return {
      success: true,
      data: serializeDeliverable(existing),
    };
  } catch (err) {
    console.error("updateDeliverableAction error:", err);
    return { success: false, error: "Could not update deliverable." };
  }
}

export async function changeDeliverableStatusAction(
  deliverableId: string,
  input: unknown
): Promise<ActionResult<DeliverableItemDTO>> {
  const userId = await getAuthenticatedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  if (!mongoose.Types.ObjectId.isValid(deliverableId)) {
    return { success: false, error: "Invalid deliverable identifier." };
  }

  const parsed = deliverableStatusChangeSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid status update.",
    };
  }

  try {
    await connectDB();
    const targetId = new mongoose.Types.ObjectId(deliverableId);
    const existing = await Deliverable.findOne({ _id: targetId, userId });
    if (!existing) {
      return { success: false, error: "Deliverable not found." };
    }

    const trimmedNote = parsed.data.note?.trim() ?? "";
    const statusChanged = parsed.data.status !== existing.status;

    if (!statusChanged && trimmedNote === "") {
      return {
        success: false,
        error: "Select a different status or add a note for the history timeline.",
      };
    }

    const now = new Date();
    if (
      parsed.data.submissionDate !== undefined &&
      parsed.data.submissionDate.trim() !== ""
    ) {
      existing.submissionDate = parseOptionalDate(parsed.data.submissionDate);
    } else if (parsed.data.status === "Submitted" && !existing.submissionDate) {
      existing.submissionDate = now;
    }

    existing.status = parsed.data.status;
    existing.statusHistory.push({
      _id: new mongoose.Types.ObjectId(),
      status: parsed.data.status,
      note: trimmedNote,
      changedAt: now,
    });

    await existing.save();

    const label =
      existing.title.trim() || existing.description.slice(0, 80);
    await logProjectActivity({
      userId,
      projectId: existing.projectId,
      type: "deliverable_status",
      message: `Deliverable "${label}" marked "${parsed.data.status}"${
        trimmedNote ? ` — "${trimmedNote}"` : ""
      }.`,
    });

    const projectId = existing.projectId.toString();
    const clientId = await getOwnedDeliverableProjectClientId(
      userId,
      existing.projectId
    );
    revalidateProjectRoutes(projectId, clientId);

    return {
      success: true,
      data: serializeDeliverable(existing),
    };
  } catch (err) {
    console.error("changeDeliverableStatusAction error:", err);
    return { success: false, error: "Could not change deliverable status." };
  }
}

export async function addDeliverableAttachmentAction(
  deliverableId: string,
  input: unknown
): Promise<ActionResult<DeliverableItemDTO>> {
  const userId = await getAuthenticatedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  if (!mongoose.Types.ObjectId.isValid(deliverableId)) {
    return { success: false, error: "Invalid deliverable identifier." };
  }

  const parsed = attachmentLinkSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid attachment link.",
    };
  }

  try {
    await connectDB();
    const targetId = new mongoose.Types.ObjectId(deliverableId);
    const existing = await Deliverable.findOne({ _id: targetId, userId });
    if (!existing) {
      return { success: false, error: "Deliverable not found." };
    }

    if (existing.attachments.length >= 20) {
      return {
        success: false,
        error: "Maximum of 20 attachment links per deliverable reached.",
      };
    }

    existing.attachments.push({
      _id: new mongoose.Types.ObjectId(),
      label: parsed.data.label,
      url: parsed.data.url,
    });

    await existing.save();

    const projectId = existing.projectId.toString();
    const clientId = await getOwnedDeliverableProjectClientId(
      userId,
      existing.projectId
    );
    revalidateProjectRoutes(projectId, clientId);

    return {
      success: true,
      data: serializeDeliverable(existing),
    };
  } catch (err) {
    console.error("addDeliverableAttachmentAction error:", err);
    return { success: false, error: "Could not add attachment link." };
  }
}

export async function removeDeliverableAttachmentAction(
  deliverableId: string,
  attachmentId: string
): Promise<ActionResult<DeliverableItemDTO>> {
  const userId = await getAuthenticatedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  if (
    !mongoose.Types.ObjectId.isValid(deliverableId) ||
    !mongoose.Types.ObjectId.isValid(attachmentId)
  ) {
    return { success: false, error: "Invalid identifier." };
  }

  try {
    await connectDB();
    const targetId = new mongoose.Types.ObjectId(deliverableId);
    const existing = await Deliverable.findOne({ _id: targetId, userId });
    if (!existing) {
      return { success: false, error: "Deliverable not found." };
    }

    const beforeCount = existing.attachments.length;
    existing.attachments = existing.attachments.filter(
      (att) => att._id.toString() !== attachmentId
    );

    if (existing.attachments.length === beforeCount) {
      return { success: false, error: "Attachment link not found." };
    }

    await existing.save();

    const projectId = existing.projectId.toString();
    const clientId = await getOwnedDeliverableProjectClientId(
      userId,
      existing.projectId
    );
    revalidateProjectRoutes(projectId, clientId);

    return {
      success: true,
      data: serializeDeliverable(existing),
    };
  } catch (err) {
    console.error("removeDeliverableAttachmentAction error:", err);
    return { success: false, error: "Could not remove attachment link." };
  }
}

export async function deleteDeliverableAction(
  deliverableId: string
): Promise<ActionResult<{ id: string }>> {
  const userId = await getAuthenticatedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  if (!mongoose.Types.ObjectId.isValid(deliverableId)) {
    return { success: false, error: "Invalid deliverable identifier." };
  }

  try {
    await connectDB();
    const targetId = new mongoose.Types.ObjectId(deliverableId);

    const existing = await Deliverable.findOneAndDelete({
      _id: targetId,
      userId,
    }).lean();

    if (!existing) {
      return { success: false, error: "Deliverable not found." };
    }

    const projectId = existing.projectId.toString();
    const clientId = await getOwnedDeliverableProjectClientId(
      userId,
      existing.projectId
    );
    revalidateProjectRoutes(projectId, clientId);

    return { success: true, data: { id: deliverableId } };
  } catch (err) {
    console.error("deleteDeliverableAction error:", err);
    return { success: false, error: "Could not delete deliverable." };
  }
}
