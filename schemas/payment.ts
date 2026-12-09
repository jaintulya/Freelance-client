import { z } from "zod";

export const PAYMENT_TYPES = [
  "advance",
  "milestone",
  "final",
  "other",
] as const;

export const PAYMENT_METHOD_SUGGESTIONS = [
  "Bank Transfer",
  "UPI",
  "Wire / SWIFT",
  "Card",
  "PayPal / Stripe",
  "Cash",
] as const;

const dateStringSchema = z
  .string()
  .trim()
  .min(1, "Payment date is required.")
  .refine(
    (val) => !Number.isNaN(Date.parse(val)),
    "Please enter a valid payment date."
  );

export const paymentFormSchema = z.object({
  projectId: z
    .string()
    .trim()
    .regex(/^[0-9a-fA-F]{24}$/, "Please select a valid project."),
  amount: z
    .number({ invalid_type_error: "Amount must be a valid number." })
    .positive("Payment amount must be greater than 0.")
    .max(1000000000, "Amount exceeds allowed limit."),
  type: z.enum(PAYMENT_TYPES),
  date: dateStringSchema,
  method: z
    .string()
    .trim()
    .min(1, "Payment method is required.")
    .max(60, "Method cannot exceed 60 characters."),
  note: z
    .string()
    .trim()
    .max(1000, "Note cannot exceed 1000 characters."),
});

export type PaymentFormValues = z.infer<typeof paymentFormSchema>;
