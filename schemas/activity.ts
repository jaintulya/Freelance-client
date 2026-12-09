import { z } from "zod";

export const activityCommentSchema = z.object({
  message: z
    .string()
    .trim()
    .min(2, "Comment must be at least 2 characters.")
    .max(2000, "Comment cannot exceed 2000 characters."),
});

export type ActivityCommentValues = z.infer<typeof activityCommentSchema>;
