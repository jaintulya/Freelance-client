import { z } from "zod";
import { PROJECT_PRIORITIES } from "@/schemas/project";

export const TASK_TYPES = ["task", "milestone"] as const;

export const TASK_STATUSES = [
  "To Do",
  "In Progress",
  "Completed",
] as const;

const dateStringSchema = z
  .string()
  .trim()
  .min(1, "Deadline is required")
  .refine((val) => !Number.isNaN(Date.parse(val)), "Enter a valid deadline");

export const taskFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Task title must be at least 2 characters")
    .max(200, "Task title cannot exceed 200 characters"),
  description: z
    .string()
    .trim()
    .max(3000, "Description cannot exceed 3000 characters"),
  type: z.enum(TASK_TYPES),
  deadline: dateStringSchema,
  priority: z.enum(PROJECT_PRIORITIES),
  status: z.enum(TASK_STATUSES),
});

export const reorderTasksSchema = z.object({
  projectId: z
    .string()
    .trim()
    .regex(/^[0-9a-fA-F]{24}$/, "Invalid project ID"),
  items: z
    .array(
      z.object({
        id: z
          .string()
          .trim()
          .regex(/^[0-9a-fA-F]{24}$/, "Invalid task ID"),
        status: z.enum(TASK_STATUSES),
        order: z.number().int().min(0),
      })
    )
    .min(1),
});

export type TaskFormInput = z.infer<typeof taskFormSchema>;
export type ReorderTasksInput = z.infer<typeof reorderTasksSchema>;
