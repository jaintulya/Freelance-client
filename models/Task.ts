import mongoose, { Schema, model, models, type Model } from "mongoose";
import type { PriorityLevel, TaskStatus, TaskType } from "@/types";

export interface ITask {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  projectId: mongoose.Types.ObjectId;
  title: string;
  description: string;
  type: TaskType;
  deadline: Date;
  priority: PriorityLevel;
  status: TaskStatus;
  completedAt: Date | null;
  order: number;
  createdAt: Date;
  updatedAt: Date;
}

const TaskSchema = new Schema<ITask>(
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
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 200,
    },
    description: {
      type: String,
      default: "",
      trim: true,
      maxlength: 3000,
    },
    type: {
      type: String,
      enum: ["task", "milestone"],
      default: "task",
      index: true,
    },
    deadline: {
      type: Date,
      required: true,
      index: true,
    },
    priority: {
      type: String,
      enum: ["Low", "Medium", "High", "Urgent"],
      default: "Medium",
    },
    status: {
      type: String,
      enum: ["To Do", "In Progress", "Completed"],
      default: "To Do",
      index: true,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    order: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

TaskSchema.index({ userId: 1, projectId: 1, status: 1, order: 1 });
TaskSchema.index({ userId: 1, deadline: 1 });

export const Task: Model<ITask> =
  models.Task || model<ITask>("Task", TaskSchema);
