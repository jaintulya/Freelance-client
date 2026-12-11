"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarCheck2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  History,
  Link2,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  addDeliverableAttachmentAction,
  removeDeliverableAttachmentAction,
} from "@/actions/deliverable";
import { attachmentLinkSchema } from "@/schemas/deliverable";
import {
  DELIVERABLE_STATUS_META,
  DeliverableStatusBadge,
} from "@/components/deliverables/deliverable-status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn, formatDate, formatDateTime } from "@/lib/utils";
import type { DeliverableItemDTO } from "@/types";

interface DeliverableCardProps {
  deliverable: DeliverableItemDTO;
  onUpdated: (updated: DeliverableItemDTO) => void;
  onChangeStatus: (deliverable: DeliverableItemDTO) => void;
  onEdit: (deliverable: DeliverableItemDTO) => void;
  onDelete: (deliverable: DeliverableItemDTO) => void;
}

export function DeliverableCard({
  deliverable,
  onUpdated,
  onChangeStatus,
  onEdit,
  onDelete,
}: DeliverableCardProps) {
  const router = useRouter();
  const [addingLink, setAddingLink] = React.useState(false);
  const [linkLabel, setLinkLabel] = React.useState("");
  const [linkUrl, setLinkUrl] = React.useState("");
  const [linkError, setLinkError] = React.useState<string | null>(null);
  const [linkBusy, setLinkBusy] = React.useState(false);
  const [removingId, setRemovingId] = React.useState<string | null>(null);
  const [timelineOpen, setTimelineOpen] = React.useState(true);

  const needsRevision = deliverable.status === "Revision Required";
  const headline = deliverable.title.trim();

  async function handleAddLink(e: React.FormEvent) {
    e.preventDefault();
    setLinkError(null);
    const parsed = attachmentLinkSchema.safeParse({
      label: linkLabel,
      url: linkUrl,
    });
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message ?? "Invalid link.";
      setLinkError(msg);
      toast.error(msg);
      return;
    }

    setLinkBusy(true);
    try {
      const res = await addDeliverableAttachmentAction(
        deliverable.id,
        parsed.data
      );
      if (!res.success) {
        setLinkError(res.error);
        toast.error(res.error);
        return;
      }
      toast.success(`Added link "${parsed.data.label}"`);
      setLinkLabel("");
      setLinkUrl("");
      setAddingLink(false);
      onUpdated(res.data);
      router.refresh();
    } finally {
      setLinkBusy(false);
    }
  }

  async function handleRemoveLink(attachmentId: string, label: string) {
    setRemovingId(attachmentId);
    try {
      const res = await removeDeliverableAttachmentAction(
        deliverable.id,
        attachmentId
      );
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Removed link "${label}"`);
      onUpdated(res.data);
      router.refresh();
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <Card
      className={cn(
        "flex flex-col justify-between transition-colors",
        needsRevision && "border-l-[3px] border-l-destructive"
      )}
    >
      <CardHeader className="space-y-3 pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em]",
                  deliverable.side === "from_client"
                    ? "border-primary/45 bg-primary/10 text-primary"
                    : "border-border bg-secondary/50 text-foreground"
                )}
              >
                {deliverable.side === "from_client" ? (
                  <>
                    <ArrowDownLeft className="h-3 w-3" />
                    From Client
                  </>
                ) : (
                  <>
                    <ArrowUpRight className="h-3 w-3" />
                    My Side
                  </>
                )}
              </span>
              <DeliverableStatusBadge status={deliverable.status} />
              <span className="inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                <CalendarCheck2 className="h-3.5 w-3.5" />
                {deliverable.submissionDate
                  ? `${deliverable.side === "from_client" ? "Received" : "Submitted"} ${formatDate(deliverable.submissionDate)}`
                  : deliverable.side === "from_client"
                    ? "Waiting from client"
                    : "Not submitted yet"}
              </span>
            </div>
            {headline ? (
              <CardTitle className="font-display text-lg font-bold leading-snug text-foreground">
                {headline}
              </CardTitle>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 px-2.5 text-xs"
              onClick={() => onChangeStatus(deliverable)}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Status
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => onEdit(deliverable)}
              aria-label="Edit deliverable"
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-destructive"
              onClick={() => onDelete(deliverable)}
              aria-label="Delete deliverable"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
          {deliverable.description}
        </p>

        {/* Attachment links */}
        <div className="space-y-2 rounded-[14px] border border-border bg-background/50 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
              <Link2 className="h-3.5 w-3.5" />
              Attachment Links ({deliverable.attachments.length})
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 gap-1 px-2 text-xs"
              onClick={() => {
                setLinkError(null);
                setAddingLink((prev) => !prev);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              {addingLink ? "Close" : "Add link"}
            </Button>
          </div>

          {addingLink && (
            <form
              onSubmit={handleAddLink}
              className="space-y-2 rounded-md border border-border bg-card p-2.5"
            >
              {linkError && (
                <p role="alert" className="text-xs text-destructive">
                  {linkError}
                </p>
              )}
              <div className="grid gap-2 sm:grid-cols-[1fr_1.4fr]">
                <Input
                  aria-label="Attachment link label"
                  placeholder="Label (e.g. Loom walkthrough)"
                  value={linkLabel}
                  onChange={(e) => setLinkLabel(e.target.value)}
                  className="h-9 text-xs"
                />
                <Input
                  type="url"
                  aria-label="Attachment link URL"
                  placeholder="https://..."
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 text-xs"
                  onClick={() => {
                    setAddingLink(false);
                    setLinkError(null);
                  }}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  className="h-8 text-xs"
                  disabled={linkBusy}
                >
                  {linkBusy && (
                    <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
                  )}
                  Save link
                </Button>
              </div>
            </form>
          )}

          {deliverable.attachments.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No attachment links added yet.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {deliverable.attachments.map((att) => (
                <div
                  key={att.id}
                  className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-xs"
                >
                  <a
                    href={att.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 truncate font-medium text-foreground hover:text-primary hover:underline"
                    title={att.url}
                  >
                    <ExternalLink className="h-3 w-3 shrink-0 text-muted-foreground" />
                    <span className="truncate">{att.label}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => handleRemoveLink(att.id, att.label)}
                    disabled={removingId === att.id}
                    className="ml-0.5 inline-flex h-4 w-4 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                    aria-label={`Remove link ${att.label}`}
                  >
                    {removingId === att.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <X className="h-3 w-3" />
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Status History Timeline */}
        <div className="border-t border-border pt-3">
          <button
            type="button"
            aria-expanded={timelineOpen}
            onClick={() => setTimelineOpen((prev) => !prev)}
            className="flex w-full items-center justify-between rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
              <History className="h-3.5 w-3.5" />
              Status History ({deliverable.statusHistory.length})
            </span>
            {timelineOpen ? (
              <ChevronUp className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            )}
          </button>

          {timelineOpen && (
            <ol className="mt-3 space-y-3 border-l-2 border-border pl-4">
              {deliverable.statusHistory.length === 0 ? (
                <li className="text-xs text-muted-foreground">
                  No status history recorded.
                </li>
              ) : (
                deliverable.statusHistory.map((entry) => (
                  <li key={entry.id} className="relative space-y-1">
                    <span
                      className={cn(
                        "absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full ring-2 ring-card",
                        DELIVERABLE_STATUS_META[entry.status].dotClass
                      )}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <DeliverableStatusBadge
                        status={entry.status}
                        className="px-2 py-0 text-[10px]"
                      />
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {formatDateTime(entry.changedAt)}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {entry.note.trim() !== ""
                        ? entry.note
                        : `Marked as ${entry.status}.`}
                    </p>
                  </li>
                ))
              )}
            </ol>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
