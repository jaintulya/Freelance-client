import { z } from "zod";

export const clientFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Client name must be at least 2 characters")
    .max(120, "Client name cannot exceed 120 characters"),
  email: z
    .string()
    .trim()
    .max(160, "Email cannot exceed 160 characters")
    .refine(
      (val) => val === "" || z.string().email().safeParse(val).success,
      "Enter a valid email address"
    ),
  phone: z
    .string()
    .trim()
    .max(40, "Phone number cannot exceed 40 characters"),
  company: z
    .string()
    .trim()
    .max(120, "Company name cannot exceed 120 characters"),
  notes: z
    .string()
    .trim()
    .max(4000, "Notes cannot exceed 4000 characters"),
});

export const clientFilterSchema = z.object({
  search: z.string().trim().max(120),
  balance: z.enum(["all", "outstanding", "settled"]),
});

export type ClientFormInput = z.infer<typeof clientFormSchema>;
export type ClientFilterInput = z.infer<typeof clientFilterSchema>;
