"use server";

import mongoose from "mongoose";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { recomputeProjectProgress } from "@/lib/task-helpers";
import { Project } from "@/models/Project";
import { Task } from "@/models/Task";
import { reorderTasksSchema, taskFormSchema } from "@/schemas/task";
import type { ActionResult, TaskItemDTO } from "@/types";

async function getAuthenticatedUserObjectId(): Promise<mongoose.Types.ObjectId | null> {
  const session = await auth();
  const rawId = session?.user?.id;
  if (!rawId || !mongoose.Types.ObjectId.isValid(rawId)) {
    return null;
  }
  return new mongoose.Types.ObjectId(rawId);
}

function serializeTask(doc: {
  _id: mongoose.Types.ObjectId;
  projectId: mongoose.Types.ObjectId;
  title: string;
  description?: string;
  type: "task" | "milestone";
  deadline: Date;
  priority: "Low" | "Medium" | "High" | "Urgent";
  status: "To Do" | "In Progress" | "Completed";
  completedAt: Date | null;
  order: number;
  createdAt: Date;
  updatedAt: Date;
}): TaskItemDTO {
  return {
    id: doc._id.toString(),
    projectId: doc.projectId.toString(),
    title: doc.title,
    description: doc.description ?? "",
    type: doc.type,
    deadline: doc.deadline.toISOString(),
    priority: doc.priority,
    status: doc.status,
    completedAt: doc.completedAt ? doc.completedAt.toISOString() : null,
    order: doc.order,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export async function createTaskAction(
  projectId: string,
  input: unknown
): Promise<ActionResult<{ task: TaskItemDTO; progress: number }>> {
  const userId = await getAuthenticatedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  if (!mongoose.Types.ObjectId.isValid(projectId)) {
    return { success: false, error: "Invalid project identifier." };
  }

  const parsed = taskFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid task fields.",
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

    const lastInColumn = await Task.findOne({
      userId,
      projectId: projectObjectId,
      status: parsed.data.status,
    })
      .sort({ order: -1 })
      .select("order")
      .lean();

    const nextOrder = lastInColumn ? lastInColumn.order + 1 : 0;
    const completedAt =
      parsed.data.status === "Completed" ? new Date() : null;

    const created = await Task.create({
      userId,
      projectId: projectObjectId,
      title: parsed.data.title,
      description: parsed.data.description,
      type: parsed.data.type,
      deadline: new Date(parsed.data.deadline),
      priority: parsed.data.priority,
      status: parsed.data.status,
      completedAt,
      order: nextOrder,
    });

    const progress = await recomputeProjectProgress(userId, projectObjectId);

    revalidatePath(`/projects/${projectId}`);
    revalidatePath("/projects");
    revalidatePath(`/clients/${project.clientId.toString()}`);
    revalidatePath("/reports");
    revalidatePath("/dashboard");

    return {
      success: true,
      data: { task: serializeTask(created), progress },
    };
  } catch (err) {
    console.error("createTaskAction error:", err);
    return { success: false, error: "Could not create task." };
  }
}

export async function updateTaskAction(
  taskId: string,
  input: unknown
): Promise<ActionResult<{ task: TaskItemDTO; progress: number }>> {
  const userId = await getAuthenticatedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  if (!mongoose.Types.ObjectId.isValid(taskId)) {
    return { success: false, error: "Invalid task identifier." };
  }

  const parsed = taskFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid task fields.",
    };
  }

  try {
    await connectDB();
    const targetId = new mongoose.Types.ObjectId(taskId);

    const existing = await Task.findOne({ _id: targetId, userId });
    if (!existing) {
      return { success: false, error: "Task not found." };
    }

    const statusChanged = parsed.data.status !== existing.status;
    let nextOrder = existing.order;

    if (statusChanged) {
      const lastInTarget = await Task.findOne({
        userId,
        projectId: existing.projectId,
        status: parsed.data.status,
        _id: { $ne: targetId },
      })
        .sort({ order: -1 })
        .select("order")
        .lean();
      nextOrder = lastInTarget ? lastInTarget.order + 1 : 0;
    }

    let nextCompletedAt = existing.completedAt;
    if (parsed.data.status === "Completed" && existing.status !== "Completed") {
      nextCompletedAt = new Date();
    } else if (parsed.data.status !== "Completed") {
      nextCompletedAt = null;
    }

    existing.title = parsed.data.title;
    existing.description = parsed.data.description;
    existing.type = parsed.data.type;
    existing.deadline = new Date(parsed.data.deadline);
    existing.priority = parsed.data.priority;
    existing.status = parsed.data.status;
    existing.completedAt = nextCompletedAt;
    existing.order = nextOrder;

    await existing.save();

    const progress = await recomputeProjectProgress(
      userId,
      existing.projectId
    );

    const pid = existing.projectId.toString();
    revalidatePath(`/projects/${pid}`);
    revalidatePath("/projects");
    revalidatePath("/clients");
    revalidatePath("/reports");
    revalidatePath("/dashboard");

    return {
      success: true,
      data: { task: serializeTask(existing), progress },
    };
  } catch (err) {
    console.error("updateTaskAction error:", err);
    return { success: false, error: "Could not update task." };
  }
}

export async function reorderTasksAction(
  input: unknown
): Promise<ActionResult<{ progress: number }>> {
  const userId = await getAuthenticatedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  const parsed = reorderTasksSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid reorder payload.",
    };
  }

  try {
    await connectDB();
    const projectObjectId = new mongoose.Types.ObjectId(parsed.data.projectId);

    const project = await Project.findOne({
      _id: projectObjectId,
      userId,
    })
      .select("_id clientId")
      .lean();
    if (!project) {
      return { success: false, error: "Project not found." };
    }

    const existingTasks = await Task.find({
      userId,
      projectId: projectObjectId,
    })
      .select("_id status completedAt")
      .lean();

    const existingMap = new Map(
      existingTasks.map((t) => [t._id.toString(), t])
    );

    const now = new Date();
    const ops = parsed.data.items
      .filter((item) => existingMap.has(item.id))
      .map((item) => {
        const prev = existingMap.get(item.id)!;
        let completedAt = prev.completedAt;
        if (item.status === "Completed" && prev.status !== "Completed") {
          completedAt = now;
        } else if (item.status !== "Completed") {
          completedAt = null;
        }

        return {
          updateOne: {
            filter: {
              _id: new mongoose.Types.ObjectId(item.id),
              userId,
              projectId: projectObjectId,
            },
            update: {
              $set: {
                status: item.status,
                order: item.order,
                completedAt,
              },
            },
          },
        };
      });

    if (ops.length > 0) {
      await Task.bulkWrite(ops);
    }

    const progress = await recomputeProjectProgress(userId, projectObjectId);

    revalidatePath(`/projects/${parsed.data.projectId}`);
    revalidatePath("/projects");
    revalidatePath(`/clients/${project.clientId.toString()}`);
    revalidatePath("/reports");
    revalidatePath("/dashboard");

    return { success: true, data: { progress } };
  } catch (err) {
    console.error("reorderTasksAction error:", err);
    return { success: false, error: "Could not save board order." };
  }
}

export async function deleteTaskAction(
  taskId: string
): Promise<ActionResult<{ progress: number }>> {
  const userId = await getAuthenticatedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  if (!mongoose.Types.ObjectId.isValid(taskId)) {
    return { success: false, error: "Invalid task identifier." };
  }

  try {
    await connectDB();
    const targetId = new mongoose.Types.ObjectId(taskId);

    const deleted = await Task.findOneAndDelete({
      _id: targetId,
      userId,
    }).lean();
    if (!deleted) {
      return { success: false, error: "Task not found." };
    }

    const progress = await recomputeProjectProgress(
      userId,
      deleted.projectId
    );

    const pid = deleted.projectId.toString();
    revalidatePath(`/projects/${pid}`);
    revalidatePath("/projects");
    revalidatePath("/clients");
    revalidatePath("/reports");
    revalidatePath("/dashboard");

    return { success: true, data: { progress } };
  } catch (err) {
    console.error("deleteTaskAction error:", err);
    return { success: false, error: "Could not delete task." };
  }
}
