"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDownLeft, ArrowUpRight, Link2, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  createDeliverableAction,
  updateDeliverableAction,
} from "@/actions/deliverable";
import {
  DELIVERABLE_SIDES,
  DELIVERABLE_STATUSES,
  deliverableFormSchema,
  type DeliverableFormValues,
} from "@/schemas/deliverable";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn, toDateInputValue } from "@/lib/utils";
import type { DeliverableItemDTO, DeliverableSide } from "@/types";

interface DeliverableFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  deliverable?: DeliverableItemDTO | null;
  defaultSide?: DeliverableSide;
  onSaved?: (deliverable: DeliverableItemDTO) => void;
}

function DeliverableFormBody({
  projectId,
  deliverable,
  defaultSide = "my_side",
  onSuccess,
  onCancel,
}: {
  projectId: string;
  deliverable?: DeliverableItemDTO | null;
  defaultSide?: DeliverableSide;
  onSuccess: (saved: DeliverableItemDTO) => void;
  onCancel: () => void;
}) {
  const [serverError, setServerError] = React.useState<string | null>(null);
  const isEditing = Boolean(deliverable);

  const form = useForm<DeliverableFormValues>({
    resolver: zodResolver(deliverableFormSchema),
    defaultValues: {
      title: deliverable?.title ?? "",
      description: deliverable?.description ?? "",
      side: deliverable?.side ?? defaultSide,
      submissionDate: deliverable?.submissionDate
        ? toDateInputValue(deliverable.submissionDate)
        : "",
      status: deliverable?.status ?? "Pending",
      attachments:
        deliverable?.attachments.map((a) => ({
          label: a.label,
          url: a.url,
        })) ?? [],
      note: "",
    },
  });

  const watchedSide = form.watch("side");
  const isFromClient = watchedSide === "from_client";

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "attachments",
  });

  async function onSubmit(values: DeliverableFormValues) {
    setServerError(null);
    const res = deliverable
      ? await updateDeliverableAction(deliverable.id, values)
      : await createDeliverableAction(projectId, values);

    if (!res.success) {
      setServerError(res.error);
      toast.error(res.error);
      return;
    }

    toast.success(
      deliverable ? "Deliverable updated." : "Deliverable created."
    );
    onSuccess(res.data);
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        {serverError && (
          <div
            role="alert"
            className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {serverError}
          </div>
        )}

        <FormField
          control={form.control}
          name="side"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Who Owes This Item?</FormLabel>
              <div className="grid grid-cols-2 gap-2.5">
                {DELIVERABLE_SIDES.map((option) => {
                  const active = field.value === option;
                  const fromClient = option === "from_client";
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => field.onChange(option)}
                      className={cn(
                        "flex cursor-pointer flex-col items-start gap-1 rounded-[14px] border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        active
                          ? "border-primary bg-primary/12 text-foreground"
                          : "border-border bg-background/50 text-muted-foreground hover:border-[color:var(--border-gold)]"
                      )}
                    >
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                        {fromClient ? (
                          <ArrowDownLeft className="h-3.5 w-3.5 text-primary" />
                        ) : (
                          <ArrowUpRight className="h-3.5 w-3.5 text-[color:var(--positive)]" />
                        )}
                        {fromClient ? "From Client" : "My Side"}
                      </span>
                      <span className="text-[11px] leading-snug text-muted-foreground">
                        {fromClient
                          ? "I asked client for this — did they send it?"
                          : "Client expects this work from me."}
                      </span>
                    </button>
                  );
                })}
              </div>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                {isFromClient
                  ? "Client Input Title (Optional)"
                  : "Deliverable Title (Optional)"}
              </FormLabel>
              <FormControl>
                <Input
                  placeholder={
                    isFromClient
                      ? "e.g. Brand Logo SVG, Hosting Login, Content Doc"
                      : "e.g. Responsive Figma Prototype v2"
                  }
                  {...field}
                  value={field.value ?? ""}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Description</FormLabel>
              <FormControl>
                <Textarea
                  rows={3}
                  placeholder={
                    isFromClient
                      ? "What assets, access, or content did you request from the client?"
                      : "Summarize the artifact, handoff scope, or client review criteria..."
                  }
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="status"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Status</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {DELIVERABLE_STATUSES.map((st) => (
                      <SelectItem key={st} value={st}>
                        {st}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="submissionDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Submission Date</FormLabel>
                <FormControl>
                  <Input
                    type="date"
                    {...field}
                    value={field.value ?? ""}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {/* Attachment links */}
        <div className="space-y-2.5 rounded-md border border-border bg-secondary/20 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
              <Link2 className="h-3.5 w-3.5" />
              Attachment Links ({fields.length})
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 gap-1 px-2.5 text-xs"
              onClick={() => append({ label: "", url: "" })}
            >
              <Plus className="h-3.5 w-3.5" />
              Add link
            </Button>
          </div>

          {fields.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Add Figma, Loom, GitHub PR, Google Drive, or staging links — or
              attach them later directly on the card.
            </p>
          ) : (
            <div className="space-y-2">
              {fields.map((item, idx) => (
                <div
                  key={item.id}
                  className="grid items-start gap-2 sm:grid-cols-[1fr_1.4fr_auto]"
                >
                  <FormField
                    control={form.control}
                    name={`attachments.${idx}.label`}
                    render={({ field }) => (
                      <FormItem className="space-y-1">
                        <FormControl>
                          <Input
                            aria-label={`Attachment ${idx + 1} label`}
                            placeholder="Label (e.g. Figma)"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name={`attachments.${idx}.url`}
                    render={({ field }) => (
                      <FormItem className="space-y-1">
                        <FormControl>
                          <Input
                            type="url"
                            aria-label={`Attachment ${idx + 1} URL`}
                            placeholder="https://..."
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-10 w-10 text-muted-foreground hover:text-destructive"
                    onClick={() => remove(idx)}
                    aria-label="Remove attachment link"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>

        <FormField
          control={form.control}
          name="note"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                {isEditing
                  ? "History Note (Optional)"
                  : "Initial Status Note (Optional)"}
              </FormLabel>
              <FormControl>
                <Textarea
                  rows={2}
                  placeholder={
                    isEditing
                      ? "Add a note when changing status or recording a revision..."
                      : "e.g. Shared v1 staging preview and design tokens with stakeholder"
                  }
                  {...field}
                  value={field.value ?? ""}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <DialogFooter className="pt-2">
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            {isEditing ? "Save changes" : "Create deliverable"}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}

export function DeliverableFormDialog({
  open,
  onOpenChange,
  projectId,
  deliverable,
  defaultSide = "my_side",
  onSaved,
}: DeliverableFormDialogProps) {
  const router = useRouter();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[580px]">
        <DialogHeader>
          <DialogTitle>
            {deliverable ? "Edit Deliverable" : "New Deliverable Item"}
          </DialogTitle>
          <DialogDescription>
            {deliverable
              ? "Update details, direction, links, and status."
              : "Track work you owe the client (My Side) or files/access you asked the client to share (From Client)."}
          </DialogDescription>
        </DialogHeader>

        {open ? (
          <DeliverableFormBody
            key={deliverable?.id ?? `new-${defaultSide}`}
            projectId={projectId}
            deliverable={deliverable}
            defaultSide={defaultSide}
            onSuccess={(saved) => {
              onOpenChange(false);
              onSaved?.(saved);
              router.refresh();
            }}
            onCancel={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
