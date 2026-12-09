"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertTriangle,
  Check,
  Copy,
  Loader2,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { generateProposalAction } from "@/actions/ai";
import {
  proposalInputSchema,
  type ProposalInputValues,
  type ProposalOutputDTO,
} from "@/schemas/ai";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency } from "@/lib/utils";

interface AiProposalDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultProjectTitle?: string;
  defaultClientName?: string;
  defaultRequirements?: string;
}

function formatProposalMarkdown(
  values: ProposalInputValues,
  proposal: ProposalOutputDTO
): string {
  const scopeLines = proposal.scope.map((s) => `- ${s}`).join("\n");
  const milestoneLines = proposal.milestones
    .map((m, i) => `${i + 1}. **${m.title}** (${m.duration}): ${m.deliverables}`)
    .join("\n");
  const timelineLines = proposal.timeline.phases
    .map((p) => `- ${p.phase} (${p.weeks}): ${p.focus}`)
    .join("\n");

  return [
    `# Proposal: ${values.projectTitle}`,
    `Prepared for: ${values.clientName}`,
    "",
    "## Executive Summary",
    proposal.summary,
    "",
    "## Scope of Work",
    scopeLines,
    "",
    "## Milestones",
    milestoneLines,
    "",
    `## Timeline (${proposal.timeline.totalDuration})`,
    timelineLines,
    "",
    `## Estimated Investment (${proposal.priceRange.currency})`,
    `${formatCurrency(proposal.priceRange.minAmount, proposal.priceRange.currency)} – ${formatCurrency(
      proposal.priceRange.maxAmount,
      proposal.priceRange.currency
    )}`,
    proposal.priceRange.rationale,
  ].join("\n");
}

function AiProposalBody({
  defaultProjectTitle,
  defaultClientName,
  defaultRequirements,
  onClose,
}: {
  defaultProjectTitle?: string;
  defaultClientName?: string;
  defaultRequirements?: string;
  onClose: () => void;
}) {
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [proposal, setProposal] = React.useState<ProposalOutputDTO | null>(
    null
  );
  const [copied, setCopied] = React.useState(false);

  const form = useForm<ProposalInputValues>({
    resolver: zodResolver(proposalInputSchema),
    defaultValues: {
      projectTitle: defaultProjectTitle ?? "",
      clientName: defaultClientName ?? "",
      requirements: defaultRequirements ?? "",
      budgetHint: "",
    },
  });

  async function onSubmit(values: ProposalInputValues) {
    setServerError(null);
    const res = await generateProposalAction(values);
    if (!res.success) {
      setServerError(res.error);
      toast.error(res.error);
      return;
    }
    setProposal(res.data);
    toast.success("Structured AI proposal draft ready — review before sending.");
  }

  async function handleCopy() {
    if (!proposal) return;
    const md = formatProposalMarkdown(form.getValues(), proposal);
    await navigator.clipboard.writeText(md);
    setCopied(true);
    toast.success("Proposal draft copied to clipboard.");
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-5">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          {serverError && (
            <div
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
            >
              {serverError}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="clientName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Client / Company *</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. Northwind Café" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="projectTitle"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Project Title *</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g. Storefront & Pre-order Flow"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
            name="requirements"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Client Requirements *</FormLabel>
                <FormControl>
                  <Textarea
                    rows={4}
                    placeholder="Paste discovery call notes, feature list, target launch window, and integrations..."
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="budgetHint"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Budget / Pricing Guidance (Optional)</FormLabel>
                <FormControl>
                  <Input
                    placeholder="e.g. ₹1,00,000 – ₹1,50,000 or 4-week sprint"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Close
            </Button>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="mr-1.5 h-4 w-4" />
              )}
              {proposal ? "Regenerate draft" : "Generate proposal"}
            </Button>
          </DialogFooter>
        </form>
      </Form>

      {proposal ? (
        <div className="space-y-4 border-t border-border pt-4">
          {/* Mandatory Review Before Sending Warning */}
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
                  AI-generated draft — confirm scope boundaries, milestone
                  dates, and pricing before sharing with your client.
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 gap-1.5"
              onClick={handleCopy}
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-[color:var(--positive)]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? "Copied" : "Copy draft"}
            </Button>
          </div>

          <div className="space-y-4 rounded-md border border-border bg-secondary/20 p-4 text-sm">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                Summary
              </p>
              <p className="mt-1 leading-relaxed text-foreground">
                {proposal.summary}
              </p>
            </div>

            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                Scope ({proposal.scope.length} items)
              </p>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-foreground">
                {proposal.scope.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                  Milestones &amp; Timeline
                </p>
                <Badge variant="outline">{proposal.timeline.totalDuration}</Badge>
              </div>
              <div className="mt-2 space-y-2">
                {proposal.milestones.map((m, idx) => (
                  <div
                    key={idx}
                    className="rounded border border-border bg-card p-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">
                        {m.title}
                      </span>
                      <span className="font-mono text-xs text-muted-foreground">
                        {m.duration}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {m.deliverables}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded border border-border bg-card p-3">
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                Estimated Price Range ({proposal.priceRange.currency})
              </p>
              <p className="tabular-nums mt-1 font-display text-xl font-normal text-primary">
                {formatCurrency(
                  proposal.priceRange.minAmount,
                  proposal.priceRange.currency
                )}{" "}
                –{" "}
                {formatCurrency(
                  proposal.priceRange.maxAmount,
                  proposal.priceRange.currency
                )}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {proposal.priceRange.rationale}
              </p>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function AiProposalDialog({
  open,
  onOpenChange,
  defaultProjectTitle,
  defaultClientName,
  defaultRequirements,
}: AiProposalDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[660px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            AI Proposal Generator
          </DialogTitle>
          <DialogDescription>
            Turn client requirements into a Zod-validated proposal with scope,
            milestones, timeline, and price range.
          </DialogDescription>
        </DialogHeader>

        {open ? (
          <AiProposalBody
            key={`${defaultClientName ?? ""}-${defaultProjectTitle ?? ""}`}
            defaultProjectTitle={defaultProjectTitle}
            defaultClientName={defaultClientName}
            defaultRequirements={defaultRequirements}
            onClose={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
