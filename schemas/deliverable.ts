import { z } from "zod";

export const DELIVERABLE_SIDES = ["my_side", "from_client"] as const;

export const DELIVERABLE_STATUSES = [
  "Pending",
  "Submitted",
  "Approved",
  "Revision Required",
] as const;

export const attachmentLinkSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, "Link label is required.")
    .max(100, "Link label cannot exceed 100 characters."),
  url: z
    .string()
    .trim()
    .min(1, "Link URL is required.")
    .max(1000, "Link URL cannot exceed 1000 characters.")
    .url("Enter a valid URL (e.g. https://figma.com/...).")
    .refine(
      (val) => val.startsWith("https://") || val.startsWith("http://"),
      { message: "URL must begin with https:// or http://." }
    ),
});

const optionalDateString = z
  .string()
  .trim()
  .refine(
    (val) => val === "" || !Number.isNaN(new Date(val).getTime()),
    "Please enter a valid submission date."
  );

export const deliverableFormSchema = z.object({
  title: z
    .string()
    .trim()
    .max(160, "Title cannot exceed 160 characters.")
    .optional(),
  description: z
    .string()
    .trim()
    .min(2, "Deliverable description must be at least 2 characters.")
    .max(2000, "Description cannot exceed 2000 characters."),
  side: z.enum(DELIVERABLE_SIDES),
  submissionDate: optionalDateString.optional(),
  status: z.enum(DELIVERABLE_STATUSES),
  attachments: z
    .array(attachmentLinkSchema)
    .max(20, "A deliverable can have at most 20 links.")
    .optional(),
  note: z
    .string()
    .trim()
    .max(500, "Note cannot exceed 500 characters.")
    .optional(),
});

export const deliverableStatusChangeSchema = z.object({
  status: z.enum(DELIVERABLE_STATUSES),
  submissionDate: optionalDateString.optional(),
  note: z
    .string()
    .trim()
    .max(500, "Note cannot exceed 500 characters.")
    .optional(),
});

export type AttachmentLinkValues = z.infer<typeof attachmentLinkSchema>;
export type DeliverableFormValues = z.infer<typeof deliverableFormSchema>;
export type DeliverableStatusChangeValues = z.infer<
  typeof deliverableStatusChangeSchema
>;
