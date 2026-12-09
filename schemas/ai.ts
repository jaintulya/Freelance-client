import { z } from "zod";

export const proposalInputSchema = z.object({
  projectTitle: z
    .string()
    .trim()
    .min(2, "Project title must be at least 2 characters.")
    .max(160, "Project title cannot exceed 160 characters."),
  clientName: z
    .string()
    .trim()
    .min(2, "Client name must be at least 2 characters.")
    .max(120, "Client name cannot exceed 120 characters."),
  requirements: z
    .string()
    .trim()
    .min(10, "Enter at least 10 characters of client requirements.")
    .max(5000, "Requirements text cannot exceed 5000 characters."),
  budgetHint: z
    .string()
    .trim()
    .max(120, "Budget hint cannot exceed 120 characters."),
});

export type ProposalInputValues = z.infer<typeof proposalInputSchema>;

export const proposalOutputSchema = z.object({
  summary: z.string().trim().min(10),
  scope: z.array(z.string().trim().min(3)).min(2).max(12),
  milestones: z
    .array(
      z.object({
        title: z.string().trim().min(2),
        deliverables: z.string().trim().min(2),
        duration: z.string().trim().min(1),
      })
    )
    .min(2)
    .max(8),
  timeline: z.object({
    totalDuration: z.string().trim().min(2),
    phases: z
      .array(
        z.object({
          phase: z.string().trim().min(2),
          weeks: z.string().trim().min(1),
          focus: z.string().trim().min(2),
        })
      )
      .min(1)
      .max(8),
  }),
  priceRange: z.object({
    currency: z.string().trim().min(2),
    minAmount: z.number().nonnegative(),
    maxAmount: z.number().nonnegative(),
    rationale: z.string().trim().min(5),
  }),
});

export type ProposalOutputDTO = z.infer<typeof proposalOutputSchema>;

export const progressSummaryOutputSchema = z.object({
  executiveSummary: z.string().trim().min(10),
  highlights: z.array(z.string().trim().min(2)).min(1).max(8),
  risksAndBlockers: z.array(z.string().trim().min(2)).max(8),
  nextSteps: z.array(z.string().trim().min(2)).min(1).max(8),
  clientUpdateDraft: z.string().trim().min(10),
});

export type ProgressSummaryOutputDTO = z.infer<
  typeof progressSummaryOutputSchema
>;
