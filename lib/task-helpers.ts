import mongoose from "mongoose";
import { Project } from "@/models/Project";
import { Task } from "@/models/Task";

export async function recomputeProjectProgress(
  userId: mongoose.Types.ObjectId,
  projectId: mongoose.Types.ObjectId
): Promise<number> {
  const tasks = await Task.find({ userId, projectId })
    .select("status")
    .lean();

  const progress =
    tasks.length === 0
      ? 0
      : Math.round(
          (tasks.filter((t) => t.status === "Completed").length /
            tasks.length) *
            100
        );

  await Project.updateOne({ _id: projectId, userId }, { progress });
  return progress;
}
