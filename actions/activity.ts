"use server";

import mongoose from "mongoose";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { serializeActivity } from "@/lib/activity-logger";
import { connectDB } from "@/lib/db";
import { Activity } from "@/models/Activity";
import { Project } from "@/models/Project";
import { activityCommentSchema } from "@/schemas/activity";
import type { ActionResult, ActivityItemDTO } from "@/types";

async function getAuthenticatedUserObjectId(): Promise<mongoose.Types.ObjectId | null> {
  const session = await auth();
  const rawId = session?.user?.id;
  if (!rawId || !mongoose.Types.ObjectId.isValid(rawId)) {
    return null;
  }
  return new mongoose.Types.ObjectId(rawId);
}

export async function createProjectCommentAction(
  projectId: string,
  input: unknown
): Promise<ActionResult<ActivityItemDTO>> {
  const userId = await getAuthenticatedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  if (!mongoose.Types.ObjectId.isValid(projectId)) {
    return { success: false, error: "Invalid project identifier." };
  }

  const parsed = activityCommentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid comment.",
    };
  }

  try {
    await connectDB();
    const projectObjectId = new mongoose.Types.ObjectId(projectId);

    const project = await Project.findOne({ _id: projectObjectId, userId })
      .select("_id")
      .lean();
    if (!project) {
      return { success: false, error: "Project not found." };
    }

    const created = await Activity.create({
      userId,
      projectId: projectObjectId,
      type: "comment",
      message: parsed.data.message,
    });

    revalidatePath(`/projects/${projectId}`);

    return {
      success: true,
      data: serializeActivity(created),
    };
  } catch (err) {
    console.error("createProjectCommentAction error:", err);
    return { success: false, error: "Could not post comment." };
  }
}

export async function deleteProjectCommentAction(
  activityId: string
): Promise<ActionResult<{ id: string }>> {
  const userId = await getAuthenticatedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  if (!mongoose.Types.ObjectId.isValid(activityId)) {
    return { success: false, error: "Invalid comment identifier." };
  }

  try {
    await connectDB();
    const targetId = new mongoose.Types.ObjectId(activityId);

    const deleted = await Activity.findOneAndDelete({
      _id: targetId,
      userId,
      type: "comment",
    }).lean();

    if (!deleted) {
      return {
        success: false,
        error: "Comment not found or system audit events cannot be deleted.",
      };
    }

    revalidatePath(`/projects/${deleted.projectId.toString()}`);

    return { success: true, data: { id: activityId } };
  } catch (err) {
    console.error("deleteProjectCommentAction error:", err);
    return { success: false, error: "Could not delete comment." };
  }
}
