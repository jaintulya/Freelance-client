import mongoose, { Schema, model, models, type Model } from "mongoose";

export interface IClient {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  name: string;
  email: string;
  phone: string;
  company: string;
  notes: string;
  createdAt: Date;
  updatedAt: Date;
}

const ClientSchema = new Schema<IClient>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    email: {
      type: String,
      required: false,
      default: "",
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      default: "",
      trim: true,
      maxlength: 40,
    },
    company: {
      type: String,
      default: "",
      trim: true,
      maxlength: 120,
    },
    notes: {
      type: String,
      default: "",
      trim: true,
      maxlength: 4000,
    },
  },
  { timestamps: true }
);

ClientSchema.index(
  { userId: 1, email: 1 },
  {
    unique: true,
    partialFilterExpression: { email: { $type: "string", $gt: "" } },
  }
);
ClientSchema.index({ userId: 1, createdAt: -1 });

export const Client: Model<IClient> =
  models.Client || model<IClient>("Client", ClientSchema);
