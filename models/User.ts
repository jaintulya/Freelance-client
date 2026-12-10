import mongoose, { Schema, model, models, type Model } from "mongoose";

export type AuthProviderKind = "credentials" | "google";

export interface IUser {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  passwordHash?: string;
  roleTitle: string;
  authProviders: AuthProviderKind[];
  firebaseUid?: string;
  avatarUrl?: string;
  emailVerified: boolean;
  onboardingCompleted: boolean;
  studioName: string;
  services: string[];
  experienceLevel: string;
  preferredCurrency: string;
  typicalProjectRate: string;
  bio: string;
  failedLoginAttempts: number;
  lockUntil: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: false,
      select: false,
    },
    roleTitle: {
      type: String,
      default: "Freelance developer",
      trim: true,
      maxlength: 80,
    },
    authProviders: {
      type: [String],
      enum: ["credentials", "google"],
      default: ["credentials"],
    },
    firebaseUid: {
      type: String,
      sparse: true,
      index: true,
      trim: true,
    },
    avatarUrl: {
      type: String,
      default: "",
      trim: true,
      maxlength: 500,
    },
    emailVerified: {
      type: Boolean,
      default: true,
    },
    // Defaults true for legacy/pre-existing DB users; new registrations & first-time Google logins explicitly set false.
    onboardingCompleted: {
      type: Boolean,
      default: true,
    },
    studioName: {
      type: String,
      default: "",
      trim: true,
      maxlength: 100,
    },
    services: {
      type: [String],
      default: [],
    },
    experienceLevel: {
      type: String,
      default: "",
      trim: true,
      maxlength: 60,
    },
    preferredCurrency: {
      type: String,
      default: "INR",
      trim: true,
      maxlength: 8,
    },
    typicalProjectRate: {
      type: String,
      default: "",
      trim: true,
      maxlength: 80,
    },
    bio: {
      type: String,
      default: "",
      trim: true,
      maxlength: 800,
    },
    failedLoginAttempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    lockUntil: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

export const User: Model<IUser> =
  models.User || model<IUser>("User", UserSchema);
