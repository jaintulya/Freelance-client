import { z } from "zod";

export const vaultaQuestionSchema = z.object({
  question: z
    .string()
    .trim()
    .min(2, "Enter at least 2 characters to search your Vault ledger")
    .max(600, "Keep your search query under 600 characters"),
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

export const vaultaViewRecordSchema = z.object({
  kind: z
    .enum(["client", "project", "payment", "rate"])
    .catch("project"),
  title: z.string().max(160),
  subtitle: z.string().max(220).optional().default(""),
  metric: z.string().max(80).optional().default(""),
  href: z.string().max(160).optional().default(""),
});

export const vaultaResponseSchema = z.object({
  answer: z.string().min(1).max(2000),
  highlights: z.array(z.string().max(180)).max(6).optional().default([]),
  viewRecords: z.array(vaultaViewRecordSchema).max(6).optional().default([]),
  followUps: z.array(z.string().max(120)).max(3).optional().default([]),
});

export type VaultaViewRecord = z.infer<typeof vaultaViewRecordSchema>;
export type VaultaResponseDTO = z.infer<typeof vaultaResponseSchema>;
