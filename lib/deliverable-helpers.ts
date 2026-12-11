import type mongoose from "mongoose";
import type {
  DeliverableItemDTO,
  DeliverableSide,
  DeliverableStatus,
} from "@/types";

export interface RawDeliverableDoc {
  _id: mongoose.Types.ObjectId;
  projectId: mongoose.Types.ObjectId;
  title?: string;
  description: string;
  side?: DeliverableSide;
  submissionDate: Date | null;
  attachments?: Array<{
    _id: mongoose.Types.ObjectId;
    label: string;
    url: string;
  }>;
  status: DeliverableStatus;
  statusHistory?: Array<{
    _id: mongoose.Types.ObjectId;
    status: DeliverableStatus;
    note?: string;
    changedAt: Date;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

/** Convert a Mongoose Deliverable document into a plain serializable DTO. */
export function serializeDeliverable(doc: RawDeliverableDoc): DeliverableItemDTO {
  return {
    id: doc._id.toString(),
    projectId: doc.projectId.toString(),
    title: doc.title ?? "",
    description: doc.description,
    side: doc.side === "from_client" ? "from_client" : "my_side",
    submissionDate: doc.submissionDate
      ? doc.submissionDate.toISOString()
      : null,
    attachments: (doc.attachments ?? []).map((att) => ({
      id: att._id.toString(),
      label: att.label,
      url: att.url,
    })),
    status: doc.status,
    statusHistory: (doc.statusHistory ?? [])
      .map((entry) => ({
        id: entry._id.toString(),
        status: entry.status,
        note: entry.note ?? "",
        changedAt: entry.changedAt.toISOString(),
      }))
      .sort(
        (a, b) =>
          new Date(b.changedAt).getTime() - new Date(a.changedAt).getTime()
      ),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}
