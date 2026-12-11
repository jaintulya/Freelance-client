"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Mail,
  Pencil,
  Phone,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { updateProjectStatusAction } from "@/actions/project";
import { ProjectActivityTab } from "@/components/activity/project-activity-tab";
import { AiProgressDialog } from "@/components/ai/ai-progress-dialog";
import { ProjectDeliverablesTab } from "@/components/deliverables/project-deliverables-tab";
import { InvoiceShareControl } from "@/components/invoices/invoice-share-control";
import { MorphLink } from "@/components/layout/morph-link";
import { ProjectPaymentsTab } from "@/components/payments/project-payments-tab";
import { DeleteProjectDialog } from "@/components/projects/delete-project-dialog";
import { GoldSealStamp } from "@/components/projects/gold-seal-stamp";
import {
  PriorityBadge,
  ProjectStatusBadge,
} from "@/components/projects/project-badges";
import { ProjectFormDialog } from "@/components/projects/project-form-dialog";
import { WorkspaceProgressRing } from "@/components/projects/workspace-progress-ring";
import { ProjectTasksTab } from "@/components/tasks/project-tasks-tab";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { computePaymentSummary } from "@/lib/payment-helpers";
import {
  cn,
  formatCurrency,
  formatDate,
  getDaysRemaining,
} from "@/lib/utils";
import { PROJECT_STATUSES } from "@/schemas/project";
import type { ProjectStatus, ProjectWorkspaceDTO } from "@/types";

export function ProjectWorkspace({
  workspace,
  initialTab = "overview",
}: {
  workspace: ProjectWorkspaceDTO;
  initialTab?: string;
}) {
  const router = useRouter();
  const {
    project,
    clients,
    tasks,
    deliverables,
    payments,
    activities,
    paymentsCount,
  } = workspace;

  const validTabs = ["overview", "tasks", "deliverables", "payments", "activity"];
  const [activeTab, setActiveTab] = React.useState(
    validTabs.includes(initialTab) ? initialTab : "overview"
  );
  const [liveStatus, setLiveStatus] = React.useState<ProjectStatus>(
    project.status
  );
  const [justStamped, setJustStamped] = React.useState(false);
  const [liveProgress, setLiveProgress] = React.useState(project.progress);
  const [liveTaskCounts, setLiveTaskCounts] = React.useState({
    done: tasks.filter((t) => t.status === "Completed").length,
    total: tasks.length,
  });
  const [livePaidAmount, setLivePaidAmount] = React.useState(project.paidAmount);
  const [liveDiscountAmount, setLiveDiscountAmount] = React.useState(() =>
    payments.reduce((sum, p) => sum + p.discountAmount, 0)
  );
  const [livePaymentsCount, setLivePaymentsCount] =
    React.useState(paymentsCount);
  const [liveActivitiesCount, setLiveActivitiesCount] = React.useState(
    activities.length
  );
  const [editOpen, setEditOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [aiProgressOpen, setAiProgressOpen] = React.useState(false);
  const [updatingStatus, setUpdatingStatus] = React.useState(false);

  React.useEffect(() => {
    setLiveStatus(project.status);
  }, [project.status]);

  React.useEffect(() => {
    setLiveProgress(project.progress);
  }, [project.progress]);

  const handleTaskStatsSync = React.useCallback((done: number, total: number) => {
    setLiveTaskCounts((prev) =>
      prev.done === done && prev.total === total ? prev : { done, total }
    );
  }, []);

  React.useEffect(() => {
    setLiveTaskCounts({
      done: tasks.filter((t) => t.status === "Completed").length,
      total: tasks.length,
    });
  }, [tasks]);

  React.useEffect(() => {
    setLivePaidAmount(project.paidAmount);
    setLiveDiscountAmount(
      payments.reduce((sum, p) => sum + p.discountAmount, 0)
    );
    setLivePaymentsCount(paymentsCount);
  }, [project.paidAmount, payments, paymentsCount]);

  React.useEffect(() => {
    setLiveActivitiesCount(activities.length);
  }, [activities.length]);

  const liveFinancials = computePaymentSummary(
    project.agreedAmount,
    livePaidAmount,
    liveStatus,
    liveDiscountAmount
  );

  const daysLeft = getDaysRemaining(project.deadline);
  const isActive = !["Completed", "Cancelled"].includes(liveStatus);
  const isOverdue = isActive && daysLeft !== null && daysLeft < 0;

  const paidWidthPct = liveFinancials.progressPercent;

  async function handleQuickStatus(nextStatus: ProjectStatus) {
    const previous = liveStatus;
    setUpdatingStatus(true);
    setLiveStatus(nextStatus);
    if (nextStatus === "Completed" && previous !== "Completed") {
      setJustStamped(true);
    } else if (nextStatus !== "Completed") {
      setJustStamped(false);
    }

    try {
      const res = await updateProjectStatusAction(project.id, nextStatus);
      if (!res.success) {
        setLiveStatus(previous);
        setJustStamped(false);
        toast.error(res.error);
        return;
      }
      toast.success(
        nextStatus === "Completed"
          ? "Project sealed as Completed"
          : `Project status set to "${nextStatus}"`
      );
      router.refresh();
    } finally {
      setUpdatingStatus(false);
    }
  }

  return (
    <div className="relative space-y-7">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_800px_500px_at_60%_0%,rgba(37,99,235,0.07),transparent_70%)] dark:bg-[radial-gradient(ellipse_800px_500px_at_60%_0%,rgba(217,184,118,0.14),transparent_70%)]"
      />

      {/* Pill Back & Workspace Action Toolbar matching 03_Project_workspace.html */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <MorphLink
          href="/projects"
          className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border bg-card/60 px-4 py-1.5 font-mono text-[11.5px] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:border-[color:var(--border-gold)] hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to projects
        </MorphLink>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={liveStatus}
            disabled={updatingStatus}
            onValueChange={(v) => handleQuickStatus(v as ProjectStatus)}
          >
            <SelectTrigger
              aria-label="Quick change project status"
              className="min-h-10 w-[156px] rounded-full bg-card/80 text-xs font-semibold"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PROJECT_STATUSES.map((st) => (
                <SelectItem key={st} value={st}>
                  {st}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <InvoiceShareControl
            projectId={project.id}
            projectTitle={project.title}
            clientName={project.clientName}
            clientCompany={project.clientCompany}
            clientEmail={project.clientEmail}
            clientPhone={project.clientPhone}
            agreedAmount={project.agreedAmount}
            paidAmount={liveFinancials.paidAmount}
            discountAmount={liveFinancials.discountAmount}
            outstandingAmount={liveFinancials.outstandingAmount}
            overpaidAmount={liveFinancials.overpaidAmount}
            buttonLabel="Generate Invoice"
          />

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setAiProgressOpen(true)}
          >
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            AI Summary
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setEditOpen(true)}
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </Button>

          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </Button>
        </div>
      </div>

      {/* Editorial Workspace Hero matching 03_Project_workspace.html */}
      <header className="flex flex-wrap items-center justify-between gap-7">
        <div
          style={{ viewTransitionName: `project-hero-${project.id}` }}
          className="min-w-[260px] flex-1 space-y-3.5"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <MorphLink
              href={`/clients/${project.clientId}`}
              className="vault-eyebrow text-primary hover:underline underline-offset-4"
            >
              {project.clientCompany || project.clientName} &nbsp;/&nbsp; Due{" "}
              {formatDate(project.deadline)}
            </MorphLink>
            <ProjectStatusBadge status={liveStatus} />
            <PriorityBadge priority={project.priority} />
          </div>

          <h1 className="max-w-3xl font-display text-[38px] font-light leading-[1.0] tracking-[-0.03em] text-foreground sm:text-[54px] xl:text-[66px]">
            {project.title}
          </h1>
        </div>

        <div className="flex items-center gap-4">
          <GoldSealStamp
            visible={liveStatus === "Completed"}
            justStamped={justStamped}
          />
          <WorkspaceProgressRing
            progress={liveProgress}
            doneCount={liveTaskCounts.done}
            totalCount={liveTaskCounts.total}
          />
        </div>
      </header>

      {/* 3 Money Cards matching 03_Project_workspace.html lines 460-473 */}
      <section aria-label="Financial summary" className="grid gap-4 md:grid-cols-4">
        <Card className="p-6 sm:px-7">
          <p className="vault-eyebrow">Agreed</p>
          <p className="mt-3 font-display text-[36px] font-light leading-none tracking-[-0.03em] tabular-nums text-foreground">
            {formatCurrency(project.agreedAmount)}
          </p>
          <p className="mt-2 font-mono text-xs tabular-nums text-muted-foreground">
            Budget: {formatCurrency(project.budget)}
          </p>
        </Card>

        <Card className="p-6 sm:px-7">
          <p className="vault-eyebrow">Paid</p>
          <p className="mt-3 font-display text-[36px] font-light leading-none tracking-[-0.03em] tabular-nums text-primary">
            {formatCurrency(liveFinancials.paidAmount)}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            {livePaymentsCount} recorded payment
            {livePaymentsCount === 1 ? "" : "s"}
          </p>
        </Card>

        <Card className="flex flex-col justify-between p-6 sm:px-7 md:col-span-2">
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="vault-eyebrow">
                {liveFinancials.isOverpaid
                  ? `Overpaid by ${formatCurrency(liveFinancials.overpaidAmount)}`
                  : `Outstanding ${formatCurrency(liveFinancials.outstandingAmount)}`}
              </p>
              <span
                className={cn(
                  "font-mono text-xs tabular-nums",
                  isOverdue ? "font-semibold text-destructive" : "text-muted-foreground"
                )}
              >
                {paidWidthPct}% collected
              </span>
            </div>
            <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-border">
              <div
                className="h-full rounded-full bg-[image:var(--surface-progress)] transition-[width] duration-700"
                style={{ width: `${paidWidthPct}%` }}
              />
            </div>
          </div>

          <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
            {formatDate(project.startDate)} -&gt; {formatDate(project.deadline)}
          </p>
        </Card>
      </section>

      {/* Workspace Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="tasks">Tasks ({liveTaskCounts.total})</TabsTrigger>
          <TabsTrigger value="deliverables">
            Deliverables ({deliverables.length})
          </TabsTrigger>
          <TabsTrigger value="payments">
            Payments ({livePaymentsCount})
          </TabsTrigger>
          <TabsTrigger value="activity">
            Activity ({liveActivitiesCount})
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Overview */}
        <TabsContent value="overview" className="mt-6">
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <Card>
                <CardHeader>
                  <CardTitle>Project Brief &amp; Scope</CardTitle>
                  <CardDescription>
                    Recorded objectives, timeline, and delivery commitments.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {project.description ? (
                    <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
                      {project.description}
                    </p>
                  ) : (
                    <p className="text-sm italic text-muted-foreground">
                      No project description recorded yet. Click &ldquo;Edit&rdquo;
                      to add scope details.
                    </p>
                  )}

                  <div className="grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
                    <div>
                      <p className="vault-eyebrow">Start Date</p>
                      <p className="mt-1.5 flex items-center gap-2 text-sm font-semibold text-foreground">
                        <Calendar className="h-4 w-4 text-primary" />
                        {formatDate(project.startDate)}
                      </p>
                    </div>
                    <div>
                      <p className="vault-eyebrow">Target Deadline</p>
                      <p
                        className={cn(
                          "mt-1.5 flex items-center gap-2 text-sm font-semibold",
                          isOverdue ? "text-destructive" : "text-foreground"
                        )}
                      >
                        <Calendar className="h-4 w-4" />
                        {formatDate(project.deadline)}
                        {isOverdue &&
                          daysLeft !== null &&
                          ` (${Math.abs(daysLeft)} days late)`}
                        {isActive &&
                          !isOverdue &&
                          daysLeft !== null &&
                          ` (in ${daysLeft} days)`}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Client Contact</CardTitle>
                  <CardDescription>
                    Stakeholder linked to this project.
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="font-display text-xl font-normal text-foreground">
                      {project.clientName}
                    </div>
                    {project.clientCompany && (
                      <div className="text-sm text-muted-foreground">
                        {project.clientCompany}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 font-mono text-xs text-muted-foreground">
                      {project.clientEmail && (
                        <span className="inline-flex items-center gap-1.5">
                          <Mail className="h-3.5 w-3.5 text-primary" />
                          {project.clientEmail}
                        </span>
                      )}
                      {project.clientPhone && (
                        <span className="inline-flex items-center gap-1.5">
                          <Phone className="h-3.5 w-3.5 text-primary" />
                          {project.clientPhone}
                        </span>
                      )}
                    </div>
                  </div>
                  <Button asChild variant="outline" size="sm">
                    <MorphLink href={`/clients/${project.clientId}`}>
                      Open client profile
                    </MorphLink>
                  </Button>
                </CardContent>
              </Card>
            </div>

            {/* Single Signature Gold / Hero Callout Card */}
            <div className="space-y-5">
              <Card
                variant={isOverdue || liveFinancials.outstandingAmount > 0 ? "gold" : "hero"}
                className={cn(
                  "p-6",
                  isOverdue || liveFinancials.outstandingAmount > 0
                    ? "text-primary-foreground"
                    : "text-foreground"
                )}
              >
                <p
                  className={cn(
                    "font-mono text-[11px] font-medium uppercase tracking-[0.14em]",
                    isOverdue || liveFinancials.outstandingAmount > 0
                      ? "text-primary-foreground/75"
                      : "text-primary"
                  )}
                >
                  {isOverdue ? "Deadline Attention" : "Workspace Summary"}
                </p>
                <h2 className="mt-2 font-display text-2xl font-normal leading-tight">
                  {isOverdue && daysLeft !== null
                    ? `${Math.abs(daysLeft)} day(s) past deadline`
                    : liveFinancials.outstandingAmount > 0
                      ? `${formatCurrency(liveFinancials.outstandingAmount)} pending`
                      : "Timeline & billing clear"}
                </h2>
                <p
                  className={cn(
                    "mt-2.5 text-sm leading-relaxed",
                    isOverdue || liveFinancials.outstandingAmount > 0
                      ? "text-primary-foreground/85"
                      : "text-muted-foreground"
                  )}
                >
                  Agreed value is{" "}
                  <strong className="tabular-nums">
                    {formatCurrency(project.agreedAmount)}
                  </strong>{" "}
                  with{" "}
                  <strong className="tabular-nums">
                    {formatCurrency(liveFinancials.paidAmount)}
                  </strong>{" "}
                  received so far.
                </p>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* Tab 2: Tasks & Milestones Kanban */}
        <TabsContent value="tasks" className="mt-6">
          <ProjectTasksTab
            projectId={project.id}
            initialTasks={tasks}
            onProgressSync={setLiveProgress}
            onStatsSync={handleTaskStatsSync}
          />
        </TabsContent>

        {/* Tab 3: Deliverables */}
        <TabsContent value="deliverables" className="mt-6">
          <ProjectDeliverablesTab
            projectId={project.id}
            initialDeliverables={deliverables}
          />
        </TabsContent>

        {/* Tab 4: Payments */}
        <TabsContent value="payments" className="mt-6">
          <ProjectPaymentsTab
            project={project}
            initialPayments={payments}
            onPaymentsSync={(nextPayments) => {
              setLivePaidAmount(
                nextPayments.reduce((sum, item) => sum + item.amount, 0)
              );
              setLiveDiscountAmount(
                nextPayments.reduce(
                  (sum, item) => sum + item.discountAmount,
                  0
                )
              );
              setLivePaymentsCount(nextPayments.length);
            }}
          />
        </TabsContent>

        {/* Tab 5: Activity Log & Comments */}
        <TabsContent value="activity" className="mt-6">
          <ProjectActivityTab
            projectId={project.id}
            initialActivities={activities}
            onActivitiesSync={(nextActivities) =>
              setLiveActivitiesCount(nextActivities.length)
            }
          />
        </TabsContent>
      </Tabs>

      <AiProgressDialog
        open={aiProgressOpen}
        onOpenChange={setAiProgressOpen}
        projectId={project.id}
        projectTitle={project.title}
      />

      <ProjectFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        clients={clients}
        project={project}
      />

      <DeleteProjectDialog
        project={{ id: project.id, title: project.title }}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        redirectOnDelete
      />
    </div>
  );
}
