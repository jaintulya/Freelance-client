import mongoose, { Schema, model, models, type Model } from "mongoose";
import type { ActivityType } from "@/types";

export const ACTIVITY_TYPE_VALUES: ActivityType[] = [
  "comment",
  "status_change",
  "payment_added",
  "payment_updated",
  "payment_deleted",
  "deliverable_added",
  "deliverable_status",
  "project_created",
];

export interface IActivity {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  projectId: mongoose.Types.ObjectId;
  type: ActivityType;
  message: string;
  createdAt: Date;
  updatedAt: Date;
}

const ActivitySchema = new Schema<IActivity>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    projectId: {
      type: Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ACTIVITY_TYPE_VALUES,
      required: true,
      index: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 2000,
    },
  },
  { timestamps: true }
);

ActivitySchema.index({ userId: 1, projectId: 1, createdAt: -1 });

export const Activity: Model<IActivity> =
  models.Activity || model<IActivity>("Activity", ActivitySchema);
