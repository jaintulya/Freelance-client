"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Activity,
  FileCheck2,
  FolderPlus,
  Loader2,
  MessageSquareText,
  ReceiptIndianRupee,
  RefreshCw,
  Send,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  createProjectCommentAction,
  deleteProjectCommentAction,
} from "@/actions/activity";
import {
  activityCommentSchema,
  type ActivityCommentValues,
} from "@/schemas/activity";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { cn, formatDateTime } from "@/lib/utils";
import type { ActivityItemDTO, ActivityType } from "@/types";

const ACTIVITY_META: Record<
  ActivityType,
  {
    label: string;
    badgeClass: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  comment: {
    label: "Comment",
    badgeClass: "border-transparent bg-primary text-primary-foreground",
    icon: MessageSquareText,
  },
  status_change: {
    label: "Status Change",
    badgeClass:
      "border-[color:var(--gold)]/40 bg-[color:var(--gold)]/14 text-primary",
    icon: RefreshCw,
  },
  payment_added: {
    label: "Payment Logged",
    badgeClass:
      "border-[color:var(--positive)]/40 bg-[color:var(--positive)]/14 text-[color:var(--positive)]",
    icon: ReceiptIndianRupee,
  },
  payment_updated: {
    label: "Payment Updated",
    badgeClass:
      "border-[color:var(--gold)]/45 bg-[color:var(--gold)]/16 text-primary",
    icon: ReceiptIndianRupee,
  },
  payment_deleted: {
    label: "Payment Removed",
    badgeClass: "border-destructive/45 bg-destructive/14 text-destructive",
    icon: ReceiptIndianRupee,
  },
  deliverable_added: {
    label: "Deliverable Added",
    badgeClass: "border-border bg-secondary text-secondary-foreground",
    icon: FileCheck2,
  },
  deliverable_status: {
    label: "Deliverable Review",
    badgeClass:
      "border-[color:var(--gold)]/40 bg-[color:var(--gold)]/14 text-primary",
    icon: FileCheck2,
  },
  project_created: {
    label: "Project Created",
    badgeClass:
      "border-[color:var(--positive)]/40 bg-[color:var(--positive)]/14 text-[color:var(--positive)]",
    icon: FolderPlus,
  },
};

interface ProjectActivityTabProps {
  projectId: string;
  initialActivities: ActivityItemDTO[];
  onActivitiesSync?: (activities: ActivityItemDTO[]) => void;
}

export function ProjectActivityTab({
  projectId,
  initialActivities,
  onActivitiesSync,
}: ProjectActivityTabProps) {
  const router = useRouter();
  const [activities, setActivities] =
    React.useState<ActivityItemDTO[]>(initialActivities);
  const [filter, setFilter] = React.useState<"all" | "comments" | "events">(
    "all"
  );
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  React.useEffect(() => {
    setActivities(initialActivities);
  }, [initialActivities]);

  const form = useForm<ActivityCommentValues>({
    resolver: zodResolver(activityCommentSchema),
    defaultValues: {
      message: "",
    },
  });

  const commentsCount = React.useMemo(
    () => activities.filter((a) => a.type === "comment").length,
    [activities]
  );
  const eventsCount = activities.length - commentsCount;

  const filtered = React.useMemo(() => {
    if (filter === "comments") {
      return activities.filter((a) => a.type === "comment");
    }
    if (filter === "events") {
      return activities.filter((a) => a.type !== "comment");
    }
    return activities;
  }, [activities, filter]);

  async function onSubmit(values: ActivityCommentValues) {
    const res = await createProjectCommentAction(projectId, values);
    if (!res.success) {
      toast.error(res.error);
      return;
    }

    const next = [res.data, ...activities];
    setActivities(next);
    onActivitiesSync?.(next);
    form.reset({ message: "" });
    toast.success("Comment added to activity feed.");
    router.refresh();
  }

  async function handleDeleteComment(id: string) {
    setDeletingId(id);
    try {
      const res = await deleteProjectCommentAction(id);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      const next = activities.filter((item) => item.id !== id);
      setActivities(next);
      onActivitiesSync?.(next);
      toast.success("Comment removed.");
      router.refresh();
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Add Comment Composer */}
      <Card>
        <CardHeader className="pb-3">
          <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
            Freelancer Notes &amp; Audit Feed
          </p>
          <CardTitle className="mt-0.5 text-lg">Post Project Comment</CardTitle>
          <CardDescription>
            Log client call recaps, scope clarifications, or internal notes
            alongside automated audit events.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">
              <FormField
                control={form.control}
                name="message"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Textarea
                        rows={3}
                        aria-label="Project comment"
                        placeholder="Add a note from a client call, milestone review, or delivery follow-up..."
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex justify-end">
                <Button type="submit" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting ? (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="mr-1.5 h-4 w-4" />
                  )}
                  Post comment
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>

      {/* Filter pills */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { key: "all", label: "All activity", count: activities.length },
            { key: "comments", label: "Comments", count: commentsCount },
            { key: "events", label: "System events", count: eventsCount },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={cn(
              "inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors",
              filter === tab.key
                ? "border-foreground bg-foreground text-background"
                : "border-border bg-card text-foreground hover:bg-secondary/60"
            )}
          >
            <span>{tab.label}</span>
            <span className="font-mono text-[11px] opacity-80">
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Feed */}
      {filtered.length === 0 ? (
        <Card className="border-dashed py-12">
          <CardHeader className="items-center text-center">
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-secondary">
              <Activity className="h-5 w-5" />
            </div>
            <CardTitle>No activity entries yet</CardTitle>
            <CardDescription className="max-w-md">
              Status transitions, payment logs, deliverable updates, and your
              project comments will appear here chronologically.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <Card>
          <CardContent className="divide-y divide-border p-0">
            {filtered.map((item) => {
              const meta = ACTIVITY_META[item.type];
              const Icon = meta.icon;
              return (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-4 p-4"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-secondary/50 text-foreground">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className={cn("text-[10px]", meta.badgeClass)}>
                          {meta.label}
                        </Badge>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {formatDateTime(item.createdAt)}
                        </span>
                      </div>
                      <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
                        {item.message}
                      </p>
                    </div>
                  </div>

                  {item.type === "comment" ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={deletingId === item.id}
                      onClick={() => handleDeleteComment(item.id)}
                      className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                      aria-label="Delete comment"
                    >
                      {deletingId === item.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </Button>
                  ) : null}
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
