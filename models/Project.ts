import mongoose, { Schema, model, models, type Model } from "mongoose";
import type { PriorityLevel, ProjectStatus } from "@/types";

export interface IProject {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  clientId: mongoose.Types.ObjectId;
  title: string;
  description: string;
  budget: number;
  agreedAmount: number;
  startDate: Date;
  deadline: Date;
  status: ProjectStatus;
  priority: PriorityLevel;
  progress: number;
  createdAt: Date;
  updatedAt: Date;
}

const ProjectSchema = new Schema<IProject>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    clientId: {
      type: Schema.Types.ObjectId,
      ref: "Client",
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    description: {
      type: String,
      default: "",
      trim: true,
      maxlength: 5000,
    },
    budget: {
      type: Number,
      required: true,
      min: 0,
    },
    agreedAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    startDate: {
      type: Date,
      required: true,
    },
    deadline: {
      type: Date,
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ["Planning", "In Progress", "On Hold", "Completed", "Cancelled"],
      default: "Planning",
      index: true,
    },
    priority: {
      type: String,
      enum: ["Low", "Medium", "High", "Urgent"],
      default: "Medium",
    },
    progress: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
  },
  { timestamps: true }
);

ProjectSchema.index({ userId: 1, clientId: 1 });
ProjectSchema.index({ userId: 1, status: 1, deadline: 1 });

export const Project: Model<IProject> =
  models.Project || model<IProject>("Project", ProjectSchema);
