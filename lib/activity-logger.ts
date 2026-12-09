import type mongoose from "mongoose";
import { Activity } from "@/models/Activity";
import type { ActivityItemDTO, ActivityType } from "@/types";

export interface RawActivityDoc {
  _id: mongoose.Types.ObjectId;
  projectId: mongoose.Types.ObjectId;
  type: ActivityType;
  message: string;
  createdAt: Date;
}

export function serializeActivity(doc: RawActivityDoc): ActivityItemDTO {
  return {
    id: doc._id.toString(),
    projectId: doc.projectId.toString(),
    type: doc.type,
    message: doc.message,
    createdAt: doc.createdAt.toISOString(),
  };
}

/** Record an automated audit event or comment safely without breaking primary mutations. */
export async function logProjectActivity(params: {
  userId: mongoose.Types.ObjectId;
  projectId: mongoose.Types.ObjectId;
  type: ActivityType;
  message: string;
}): Promise<void> {
  try {
    await Activity.create({
      userId: params.userId,
      projectId: params.projectId,
      type: params.type,
      message: params.message.slice(0, 2000),
    });
  } catch (err) {
    console.warn("logProjectActivity warning:", err);
  }
}
