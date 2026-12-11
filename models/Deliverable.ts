import mongoose, { Schema, model, models, type Model } from "mongoose";
import type { DeliverableSide, DeliverableStatus } from "@/types";

export interface IDeliverableAttachment {
  _id: mongoose.Types.ObjectId;
  label: string;
  url: string;
}

export interface IDeliverableHistoryEntry {
  _id: mongoose.Types.ObjectId;
  status: DeliverableStatus;
  note: string;
  changedAt: Date;
}

export interface IDeliverable {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  projectId: mongoose.Types.ObjectId;
  title: string;
  description: string;
  side: DeliverableSide;
  submissionDate: Date | null;
  attachments: IDeliverableAttachment[];
  status: DeliverableStatus;
  statusHistory: IDeliverableHistoryEntry[];
  createdAt: Date;
  updatedAt: Date;
}

const AttachmentSchema = new Schema<IDeliverableAttachment>(
  {
    label: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 100,
    },
    url: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
  },
  { _id: true }
);

const HistoryEntrySchema = new Schema<IDeliverableHistoryEntry>(
  {
    status: {
      type: String,
      enum: ["Pending", "Submitted", "Approved", "Revision Required"],
      required: true,
    },
    note: {
      type: String,
      default: "",
      trim: true,
      maxlength: 500,
    },
    changedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  { _id: true }
);

const DeliverableSchema = new Schema<IDeliverable>(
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
      default: "",
      trim: true,
      maxlength: 160,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 2000,
    },
    side: {
      type: String,
      enum: ["my_side", "from_client"],
      default: "my_side",
      index: true,
    },
    submissionDate: {
      type: Date,
      default: null,
    },
    attachments: {
      type: [AttachmentSchema],
      default: [],
    },
    status: {
      type: String,
      enum: ["Pending", "Submitted", "Approved", "Revision Required"],
      default: "Pending",
      index: true,
    },
    statusHistory: {
      type: [HistoryEntrySchema],
      default: [],
    },
  },
  { timestamps: true }
);

DeliverableSchema.index({ userId: 1, projectId: 1, createdAt: -1 });
DeliverableSchema.index({ userId: 1, projectId: 1, status: 1 });
DeliverableSchema.index({ userId: 1, projectId: 1, side: 1 });

export const Deliverable: Model<IDeliverable> =
  models.Deliverable ||
  model<IDeliverable>("Deliverable", DeliverableSchema);
