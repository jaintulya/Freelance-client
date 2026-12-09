import { z } from "zod";

export const PROJECT_STATUSES = [
  "Planning",
  "In Progress",
  "On Hold",
  "Completed",
  "Cancelled",
] as const;

export const PROJECT_PRIORITIES = [
  "Low",
  "Medium",
  "High",
  "Urgent",
] as const;

const dateStringSchema = z
  .string()
  .trim()
  .min(1, "Date is required")
  .refine((val) => !Number.isNaN(Date.parse(val)), "Enter a valid date");

export const projectFormSchema = z
  .object({
    clientId: z
      .string()
      .trim()
      .regex(/^[0-9a-fA-F]{24}$/, "Please select a valid client"),
    title: z
      .string()
      .trim()
      .min(2, "Project title must be at least 2 characters")
      .max(160, "Project title cannot exceed 160 characters"),
    description: z
      .string()
      .trim()
      .max(5000, "Description cannot exceed 5000 characters"),
    budget: z
      .number({ invalid_type_error: "Budget must be a valid number" })
      .min(0, "Budget cannot be negative"),
    agreedAmount: z
      .number({ invalid_type_error: "Agreed amount must be a valid number" })
      .min(0, "Agreed amount cannot be negative"),
    startDate: dateStringSchema,
    deadline: dateStringSchema,
    status: z.enum(PROJECT_STATUSES),
    priority: z.enum(PROJECT_PRIORITIES),
  })
  .refine((data) => new Date(data.deadline) >= new Date(data.startDate), {
    message: "Deadline must be on or after the start date",
    path: ["deadline"],
  });

export const projectStatusSchema = z.enum(PROJECT_STATUSES);

export type ProjectFormInput = z.infer<typeof projectFormSchema>;
