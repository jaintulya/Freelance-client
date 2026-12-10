import { z } from "zod";

export const strongPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password must be 72 characters or fewer")
  .regex(/[A-Z]/, "Password must include at least 1 uppercase letter (A–Z)")
  .regex(/[0-9]/, "Password must include at least 1 number (0–9)");

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email is required")
    .email("Enter a valid email address"),
  password: z
    .string()
    .min(1, "Password is required")
    .min(6, "Password must be at least 6 characters"),
});

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters")
      .max(100, "Full name is too long"),
    email: z
      .string()
      .trim()
      .min(1, "Email is required")
      .email("Enter a valid email address"),
    roleTitle: z
      .string()
      .trim()
      .max(80, "Work role must be 80 characters or fewer")
      .optional()
      .default(""),
    password: strongPasswordSchema,
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const verifyOtpSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email is required")
    .email("Enter a valid email address"),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit verification code sent to your email"),
});

export const resendOtpSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email is required")
    .email("Enter a valid email address"),
});

export const forgotPasswordRequestSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Enter your registered account email")
    .email("Enter a valid email address"),
});

export const forgotPasswordResetSchema = z
  .object({
    email: z
      .string()
      .trim()
      .min(1, "Email is required")
      .email("Enter a valid email address"),
    otp: z
      .string()
      .trim()
      .regex(/^\d{6}$/, "Enter the 6-digit code sent to your email"),
    password: strongPasswordSchema,
    confirmPassword: z.string().min(1, "Please confirm your new password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().optional().default(""),
    newPassword: strongPasswordSchema,
    confirmNewPassword: z.string().min(1, "Please confirm your new password"),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: "New passwords do not match",
    path: ["confirmNewPassword"],
  });

export const deleteAccountSchema = z.object({
  confirmText: z
    .string()
    .trim()
    .refine((val) => val === "DELETE", {
      message: "Type DELETE exactly to confirm permanent account deletion",
    }),
});

export const onboardingSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name is too long"),
  roleTitle: z
    .string()
    .trim()
    .min(2, "Tell clients what work you do (e.g. Full-Stack Developer)")
    .max(80, "Title must be 80 characters or fewer"),
  studioName: z
    .string()
    .trim()
    .max(100, "Studio / business name must be 100 characters or fewer"),
  services: z
    .array(z.string().trim().min(1).max(60))
    .min(1, "Select or add at least one freelance service")
    .max(10, "Maximum 10 services"),
  experienceLevel: z
    .string()
    .trim()
    .min(1, "Select your experience level")
    .max(60),
  preferredCurrency: z
    .string()
    .trim()
    .min(3)
    .max(8),
  typicalProjectRate: z
    .string()
    .trim()
    .max(80, "Keep rate range concise (under 80 characters)"),
  bio: z
    .string()
    .trim()
    .min(10, "Write at least a brief 10-character summary of your work")
    .max(800, "Bio must be 800 characters or fewer"),
});

export const aiPolishProfileInputSchema = z.object({
  roughWorkNotes: z
    .string()
    .trim()
    .min(10, "Describe your freelance work briefly (at least 10 characters)")
    .max(800, "Keep notes under 800 characters"),
  preferredCurrency: z.string().trim().max(8).optional(),
});

export const aiPolishProfileOutputSchema = z.object({
  roleTitle: z.string().min(2).max(80),
  studioNameSuggestion: z.string().max(100),
  services: z.array(z.string().min(2).max(60)).min(2).max(8),
  typicalProjectRate: z.string().max(80),
  bio: z.string().min(20).max(800),
});

export const vaultaQuestionSchema = z.object({
  question: z
    .string()
    .trim()
    .min(2, "Ask a question about your clients, projects, or payouts")
    .max(500, "Keep your question under 500 characters"),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(1200),
      })
    )
    .max(8)
    .optional()
    .default([]),
});

export const vaultaResponseSchema = z.object({
  answer: z.string().min(1).max(1800),
  highlights: z.array(z.string().max(160)).max(4).optional().default([]),
  followUps: z.array(z.string().max(100)).max(3).optional().default([]),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.input<typeof registerSchema>;
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;
export type ForgotPasswordRequestInput = z.infer<
  typeof forgotPasswordRequestSchema
>;
export type ForgotPasswordResetInput = z.infer<
  typeof forgotPasswordResetSchema
>;
export type ChangePasswordInput = z.input<typeof changePasswordSchema>;
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;
export type OnboardingInput = z.infer<typeof onboardingSchema>;
export type AiPolishProfileOutput = z.infer<typeof aiPolishProfileOutputSchema>;
export type VaultaResponseDTO = z.infer<typeof vaultaResponseSchema>;
