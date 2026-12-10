import mongoose, { Schema, model, models, type Model } from "mongoose";

export type OtpPurpose = "register" | "reset-password";

export interface IEmailOtp {
  _id: mongoose.Types.ObjectId;
  email: string;
  purpose: OtpPurpose;
  name: string;
  roleTitle: string;
  passwordHash: string;
  otpHash: string;
  attempts: number;
  resendCount: number;
  lastSentAt: Date;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const EmailOtpSchema = new Schema<IEmailOtp>(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    purpose: {
      type: String,
      enum: ["register", "reset-password"],
      default: "register",
      required: true,
    },
    name: {
      type: String,
      default: "",
      trim: true,
      maxlength: 100,
    },
    roleTitle: {
      type: String,
      default: "Freelance developer",
      trim: true,
      maxlength: 80,
    },
    passwordHash: {
      type: String,
      default: "",
    },
    otpHash: {
      type: String,
      required: true,
    },
    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    resendCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastSentAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 },
    },
  },
  { timestamps: true }
);

export const EmailOtp: Model<IEmailOtp> =
  models.EmailOtp || model<IEmailOtp>("EmailOtp", EmailOtpSchema);
