"use client";

import * as React from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Info,
  Loader2,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { summarizeProgressAction } from "@/actions/ai";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ProgressSummaryOutputDTO } from "@/schemas/ai";

interface AiProgressDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  projectTitle: string;
}

function AiProgressBody({
  projectId,
  onClose,
}: {
  projectId: string;
  onClose: () => void;
}) {
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [summary, setSummary] = React.useState<ProgressSummaryOutputDTO | null>(
    null
  );
  const [copied, setCopied] = React.useState(false);

  async function handleGenerate() {
    setLoading(true);
    setError(null);
    try {
      const res = await summarizeProgressAction(projectId);
      if (!res.success) {
        setError(res.error);
        toast.error(res.error);
        return;
      }
      setSummary(res.data);
      toast.success("Progress summary ready — review before sending.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCopyClientUpdate() {
    if (!summary) return;
    await navigator.clipboard.writeText(summary.clientUpdateDraft);
    setCopied(true);
    toast.success("Client status draft copied to clipboard.");
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-4">
      {error && (
        <div
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      {!summary ? (
        <div className="rounded-md border border-dashed border-border bg-secondary/20 p-5 text-center">
          <p className="text-sm text-foreground">
            Analyze live tasks, milestones, deliverables, and payment progress
            to produce an executive briefing and ready-to-edit client update.
          </p>
          <Button
            type="button"
            onClick={handleGenerate}
            disabled={loading}
            className="mt-4"
          >
            {loading ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="mr-1.5 h-4 w-4" />
            )}
            {loading ? "Summarizing..." : "Generate progress summary"}
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#C98A0A]/40 bg-[#C98A0A]/10 p-3 text-xs text-foreground"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#C98A0A]" />
              <div>
                <p className="font-semibold uppercase tracking-[0.06em]">
                  Review before sending
                </p>
                <p className="mt-0.5 text-muted-foreground">
                  Verify figures, upcoming deadlines, and phrasing before
                  emailing your client.
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 gap-1.5"
              onClick={handleCopyClientUpdate}
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-[color:var(--positive)]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? "Copied" : "Copy client draft"}
            </Button>
          </div>

          <div className="space-y-3 rounded-md border border-border bg-secondary/20 p-4 text-sm">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                Executive Summary
              </p>
              <p className="mt-1 leading-relaxed text-foreground">
                {summary.executiveSummary}
              </p>
            </div>

            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                Highlights
              </p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-foreground">
                {summary.highlights.map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
            </div>

            {summary.risksAndBlockers.length > 0 ? (
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-destructive">
                  Risks &amp; Blockers
                </p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-foreground">
                  {summary.risksAndBlockers.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                Recommended Next Steps
              </p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-foreground">
                {summary.nextSteps.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            </div>

            <div className="rounded border border-border bg-card p-3">
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                Draft Client Update (Review Before Sending)
              </p>
              <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-foreground">
                {summary.clientUpdateDraft}
              </p>
            </div>
          </div>
        </div>
      )}

      <DialogFooter>
        {summary ? (
          <Button
            type="button"
            variant="outline"
            onClick={handleGenerate}
            disabled={loading}
          >
            {loading && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
            Regenerate
          </Button>
        ) : null}
        <Button type="button" variant="outline" onClick={onClose}>
          Close
        </Button>
      </DialogFooter>
    </div>
  );
}

export function AiProgressDialog({
  open,
  onOpenChange,
  projectId,
  projectTitle,
}: AiProgressDialogProps) {
  const [infoOpen, setInfoOpen] = React.useState(false);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[620px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            <span>AI Progress Summary — {projectTitle}</span>
            <button
              type="button"
              onMouseEnter={() => setInfoOpen(true)}
              onMouseLeave={() => setInfoOpen(false)}
              onClick={() => setInfoOpen((prev) => !prev)}
              aria-label="Free AI tier usage notice"
              title="Free AI version notice — limits can apply"
              className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:border-primary/60 hover:text-primary"
            >
              <Info className="h-3 w-3" />
            </button>
          </DialogTitle>
          <DialogDescription>
            Server-side progress synthesis from tasks, deliverables, and
            payment totals.
          </DialogDescription>
          {infoOpen && (
            <p
              role="note"
              className="mt-1 rounded-[12px] border border-[color:var(--border-gold-soft)] bg-background/60 px-3 py-2 text-xs text-muted-foreground"
            >
              Uses a free AI tier, so rate limits or busy errors can occur —
              don&apos;t depend solely on AI.
            </p>
          )}
        </DialogHeader>

        {open ? (
          <AiProgressBody
            key={projectId}
            projectId={projectId}
            onClose={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
