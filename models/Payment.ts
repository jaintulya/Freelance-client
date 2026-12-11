import mongoose, { Schema, model, models, type Model } from "mongoose";
import type { PaymentType } from "@/types";

export interface IPayment {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  projectId: mongoose.Types.ObjectId;
  clientId: mongoose.Types.ObjectId;
  amount: number;
  discountAmount: number;
  type: PaymentType;
  date: Date;
  method: string;
  note: string;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentSchema = new Schema<IPayment>(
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
    clientId: {
      type: Schema.Types.ObjectId,
      ref: "Client",
      required: true,
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    discountAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    type: {
      type: String,
      enum: ["advance", "milestone", "final", "other"],
      default: "milestone",
    },
    date: {
      type: Date,
      required: true,
      index: true,
    },
    method: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    note: {
      type: String,
      default: "",
      trim: true,
      maxlength: 1000,
    },
  },
  { timestamps: true }
);

PaymentSchema.index({ userId: 1, clientId: 1, date: -1 });
PaymentSchema.index({ userId: 1, projectId: 1, date: -1 });

export const Payment: Model<IPayment> =
  models.Payment || model<IPayment>("Payment", PaymentSchema);
