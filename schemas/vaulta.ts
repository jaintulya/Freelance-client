import { z } from "zod";
import { DELIVERABLE_SIDES, DELIVERABLE_STATUSES } from "@/schemas/deliverable";
import { PAYMENT_TYPES } from "@/schemas/payment";
import { PROJECT_PRIORITIES, PROJECT_STATUSES } from "@/schemas/project";
import { TASK_STATUSES, TASK_TYPES } from "@/schemas/task";

export const vaultaQuestionSchema = z.object({
  question: z
    .string()
    .trim()
    .min(1, "Enter a message for Vaulta")
    .max(600, "Keep your message under 600 characters"),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(1200),
      })
    )
    .max(10)
    .optional()
    .default([]),
});

export const vaultaViewRecordSchema = z.object({
  kind: z
    .enum(["client", "project", "payment", "task", "deliverable", "rate"])
    .catch("project"),
  title: z.string().max(160),
  subtitle: z.string().max(220).optional().default(""),
  metric: z.string().max(80).optional().default(""),
  href: z.string().max(160).optional().default(""),
});

export const vaultaOperationSchema = z.discriminatedUnion("op", [
  // CLIENTS
  z.object({
    op: z.literal("create_client"),
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().max(160).optional().default(""),
    phone: z.string().trim().max(40).optional().default(""),
    company: z.string().trim().max(120).optional().default(""),
    notes: z.string().trim().max(2000).optional().default(""),
  }),
  z.object({
    op: z.literal("update_client"),
    clientId: z.string().trim().optional().default(""),
    clientName: z.string().trim().optional().default(""),
    name: z.string().trim().max(120).optional(),
    email: z.string().trim().max(160).optional(),
    phone: z.string().trim().max(40).optional(),
    company: z.string().trim().max(120).optional(),
    notes: z.string().trim().max(2000).optional(),
    appendNote: z.string().trim().max(1000).optional(),
  }),
  z.object({
    op: z.literal("delete_client"),
    clientId: z.string().trim().optional().default(""),
    clientName: z.string().trim().optional().default(""),
  }),

  // PROJECTS
  z.object({
    op: z.literal("create_project"),
    clientId: z.string().trim().optional().default(""),
    clientName: z.string().trim().optional().default(""),
    title: z.string().trim().min(2).max(160),
    description: z.string().trim().max(5000).optional().default(""),
    budget: z.number().min(0).optional(),
    agreedAmount: z.number().min(0).optional(),
    startDate: z.string().trim().optional(),
    deadline: z.string().trim().optional(),
    status: z.enum(PROJECT_STATUSES).optional(),
    priority: z.enum(PROJECT_PRIORITIES).optional(),
  }),
  z.object({
    op: z.literal("update_project"),
    projectId: z.string().trim().optional().default(""),
    projectTitle: z.string().trim().optional().default(""),
    title: z.string().trim().max(160).optional(),
    description: z.string().trim().max(5000).optional(),
    budget: z.number().min(0).optional(),
    agreedAmount: z.number().min(0).optional(),
    deadline: z.string().trim().optional(),
    status: z.enum(PROJECT_STATUSES).optional(),
    priority: z.enum(PROJECT_PRIORITIES).optional(),
  }),
  z.object({
    op: z.literal("delete_project"),
    projectId: z.string().trim().optional().default(""),
    projectTitle: z.string().trim().optional().default(""),
  }),

  // TASKS
  z.object({
    op: z.literal("add_task"),
    projectId: z.string().trim().optional().default(""),
    projectTitle: z.string().trim().optional().default(""),
    title: z.string().trim().min(2).max(200),
    description: z.string().trim().max(3000).optional().default(""),
    type: z.enum(TASK_TYPES).optional().default("task"),
    deadline: z.string().trim().optional(),
    priority: z.enum(PROJECT_PRIORITIES).optional().default("Medium"),
    status: z.enum(TASK_STATUSES).optional().default("To Do"),
  }),
  z.object({
    op: z.literal("update_task"),
    taskId: z.string().trim().optional().default(""),
    taskTitle: z.string().trim().optional().default(""),
    projectId: z.string().trim().optional().default(""),
    projectTitle: z.string().trim().optional().default(""),
    title: z.string().trim().max(200).optional(),
    description: z.string().trim().max(3000).optional(),
    type: z.enum(TASK_TYPES).optional(),
    deadline: z.string().trim().optional(),
    priority: z.enum(PROJECT_PRIORITIES).optional(),
    status: z.enum(TASK_STATUSES).optional(),
  }),
  z.object({
    op: z.literal("delete_task"),
    taskId: z.string().trim().optional().default(""),
    taskTitle: z.string().trim().optional().default(""),
    projectId: z.string().trim().optional().default(""),
    projectTitle: z.string().trim().optional().default(""),
  }),

  // DELIVERABLES
  z.object({
    op: z.literal("add_deliverable"),
    projectId: z.string().trim().optional().default(""),
    projectTitle: z.string().trim().optional().default(""),
    side: z.enum(DELIVERABLE_SIDES).optional().default("my_side"),
    title: z.string().trim().max(160).optional().default(""),
    description: z.string().trim().min(2).max(2000),
    status: z.enum(DELIVERABLE_STATUSES).optional().default("Pending"),
  }),
  z.object({
    op: z.literal("update_deliverable"),
    deliverableId: z.string().trim().optional().default(""),
    deliverableTitle: z.string().trim().optional().default(""),
    projectId: z.string().trim().optional().default(""),
    projectTitle: z.string().trim().optional().default(""),
    title: z.string().trim().max(160).optional(),
    description: z.string().trim().max(2000).optional(),
    side: z.enum(DELIVERABLE_SIDES).optional(),
    status: z.enum(DELIVERABLE_STATUSES).optional(),
    note: z.string().trim().max(500).optional(),
  }),
  z.object({
    op: z.literal("delete_deliverable"),
    deliverableId: z.string().trim().optional().default(""),
    deliverableTitle: z.string().trim().optional().default(""),
    projectId: z.string().trim().optional().default(""),
    projectTitle: z.string().trim().optional().default(""),
  }),

  // PAYMENTS
  z.object({
    op: z.literal("record_payment"),
    projectId: z.string().trim().optional().default(""),
    projectTitle: z.string().trim().optional().default(""),
    clientName: z.string().trim().optional().default(""),
    amount: z.number().min(0).max(1000000000).optional().default(0),
    discountAmount: z.number().min(0).max(1000000000).optional().default(0),
    type: z.enum(PAYMENT_TYPES).optional().default("milestone"),
    method: z.string().trim().max(60).optional().default("Bank Transfer"),
    date: z.string().trim().optional(),
    note: z.string().trim().max(1000).optional().default(""),
  }),
  z.object({
    op: z.literal("update_payment"),
    paymentId: z.string().trim().optional().default(""),
    projectId: z.string().trim().optional().default(""),
    projectTitle: z.string().trim().optional().default(""),
    amount: z.number().min(0).max(1000000000).optional(),
    discountAmount: z.number().min(0).max(1000000000).optional(),
    type: z.enum(PAYMENT_TYPES).optional(),
    method: z.string().trim().max(60).optional(),
    date: z.string().trim().optional(),
    note: z.string().trim().max(1000).optional(),
  }),
  z.object({
    op: z.literal("delete_payment"),
    paymentId: z.string().trim().optional().default(""),
    projectId: z.string().trim().optional().default(""),
    projectTitle: z.string().trim().optional().default(""),
    amountHint: z.number().min(0).optional(),
  }),
]);

export const vaultaResponseSchema = z.object({
  answer: z.string().min(1).max(2500),
  needsClarification: z.boolean().optional().default(false),
  highlights: z.array(z.string().max(220)).max(6).optional().default([]),
  viewRecords: z.array(vaultaViewRecordSchema).max(6).optional().default([]),
  followUps: z.array(z.string().max(140)).max(3).optional().default([]),
  operations: z.array(vaultaOperationSchema).max(5).optional().default([]),
});

export const vaultaConfirmOperationsSchema = z.object({
  operations: z.array(vaultaOperationSchema).min(1).max(5),
});

export type VaultaViewRecord = z.infer<typeof vaultaViewRecordSchema>;
export type VaultaOperation = z.infer<typeof vaultaOperationSchema>;
export type VaultaRawOutput = z.infer<typeof vaultaResponseSchema>;

export type VaultaPendingActionItem = {
  op: VaultaOperation["op"];
  actionKind: "create" | "update" | "delete";
  entity: "Client" | "Project" | "Task" | "Deliverable" | "Payment";
  title: string;
  changes: string[];
  warning?: string;
};

export type VaultaResponseDTO = {
  answer: string;
  needsClarification?: boolean;
  highlights: string[];
  viewRecords: VaultaViewRecord[];
  followUps: string[];
  pendingOperations?: VaultaOperation[];
  pendingActions?: VaultaPendingActionItem[];
  executedActions?: string[];
  mutated?: boolean;
  didRecordPayment?: boolean;
};
