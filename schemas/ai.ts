import { z } from "zod";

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
