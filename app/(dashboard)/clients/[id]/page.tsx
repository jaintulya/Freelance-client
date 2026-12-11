import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Building2,
  FolderOpen,
  Mail,
  Phone,
  ReceiptIndianRupee,
} from "lucide-react";
import { getClientProfile } from "@/actions/client";
import { ClientProfileActions } from "@/components/clients/client-profile-actions";
import { MorphLink } from "@/components/layout/morph-link";
import { ProjectStatusBadge } from "@/components/projects/project-badges";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  cn,
  formatCurrency,
  formatDate,
  getInitials,
} from "@/lib/utils";

export default async function ClientProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await getClientProfile(id);

  if (!result.success) {
    return (
      <div className="space-y-6">
        <MorphLink
          href="/clients"
          className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[color:var(--border-gold)] px-4 py-1.5 text-sm font-semibold text-foreground transition-colors hover:bg-primary/10"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Clients
        </MorphLink>

        <Card className="border-dashed py-12 text-center">
          <CardContent className="mx-auto max-w-md space-y-3 pt-2">
            <h1 className="font-display text-2xl font-normal">
              Client not found
            </h1>
            <p className="text-sm text-muted-foreground">{result.error}</p>
            <div className="pt-2">
              <Button asChild variant="outline">
                <Link href="/clients">Return to Client Directory</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const { client, projects, payments } = result.data;

  return (
    <div className="relative space-y-7">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_780px_480px_at_85%_8%,rgba(37,99,235,0.07),transparent_70%)] dark:bg-[radial-gradient(ellipse_780px_480px_at_85%_8%,rgba(217,184,118,0.12),transparent_70%)]"
      />

      {/* Breadcrumb Pill & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <MorphLink
          href="/clients"
          className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[color:var(--border-gold)] px-4 py-1.5 text-sm font-semibold text-foreground transition-colors hover:bg-primary/10"
        >
          <ArrowLeft className="h-4 w-4" />
          All clients
        </MorphLink>

        <ClientProfileActions client={client} />
      </div>

      {/* Vault Shared-Element Client Header */}
      <header
        style={{ viewTransitionName: `client-hero-${client.id}` }}
        className="vault-hero-surface flex flex-col gap-5 rounded-[24px] border border-[color:var(--border-gold-soft)] p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8"
      >
        <div className="flex items-start gap-5">
          <div
            aria-hidden="true"
            className="flex h-[68px] w-[68px] shrink-0 items-center justify-center rounded-full font-display text-[26px] font-medium text-[#3F2E0E]"
            style={{
              background:
                "radial-gradient(circle at 30% 25%, #F7E6B8, #C9A45C)",
            }}
          >
            {getInitials(client.name)}
          </div>

          <div className="min-w-0">
            <p className="vault-eyebrow text-primary">
              Client profile · Added {formatDate(client.createdAt)}
            </p>
            <h1 className="mt-1.5 font-display text-[32px] font-light leading-[1.06] tracking-[-0.025em] text-foreground sm:text-[42px]">
              {client.name}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
              {client.company && (
                <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                  <Building2 className="h-4 w-4 text-primary" />
                  {client.company}
                </span>
              )}
              {client.email && (
                <a
                  href={`mailto:${client.email}`}
                  className="inline-flex items-center gap-1.5 font-mono text-[13px] hover:text-foreground hover:underline underline-offset-4"
                >
                  <Mail className="h-3.5 w-3.5 text-primary" />
                  {client.email}
                </a>
              )}
              {client.phone && (
                <span className="inline-flex items-center gap-1.5 font-mono text-[13px]">
                  <Phone className="h-3.5 w-3.5 text-primary" />
                  {client.phone}
                </span>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Financial Totals Row */}
      <section
        aria-label="Client billing summary"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <Card className="p-5 sm:px-6">
          <p className="vault-eyebrow">Projects</p>
          <p className="mt-2.5 font-display text-[34px] font-light leading-none tabular-nums text-foreground">
            {String(client.projectCount).padStart(2, "0")}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            {client.activeProjectCount} currently active
          </p>
        </Card>

        <Card className="p-5 sm:px-6">
          <p className="vault-eyebrow">Total Billed</p>
          <p className="mt-2.5 font-display text-[34px] font-light leading-none tabular-nums text-foreground">
            {formatCurrency(client.billedTotal)}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            Sum of agreed project fees
          </p>
        </Card>

        <Card className="p-5 sm:px-6">
          <p className="vault-eyebrow">Total Paid</p>
          <p className="mt-2.5 font-display text-[34px] font-light leading-none tabular-nums text-[color:var(--positive)]">
            {formatCurrency(client.paidTotal)}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            Across {payments.length} payment record
            {payments.length === 1 ? "" : "s"}
          </p>
        </Card>

        <Card className="p-5 sm:px-6">
          <p className="vault-eyebrow">Outstanding</p>
          <p
            className={cn(
              "mt-2.5 font-display text-[34px] font-light leading-none tabular-nums",
              client.outstandingTotal > 0
                ? "text-destructive"
                : "text-[color:var(--positive)]"
            )}
          >
            {formatCurrency(client.outstandingTotal)}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            {client.outstandingTotal > 0
              ? "Remaining receivable"
              : "All settled"}
          </p>
        </Card>
      </section>

      {/* Main Content Split */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Client Projects */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>Projects ({projects.length})</CardTitle>
                <CardDescription>
                  Engagements linked to {client.name}.
                </CardDescription>
              </div>
              <Badge variant="outline" className="font-mono">
                {client.activeProjectCount} active
              </Badge>
            </CardHeader>
            <CardContent>
              {projects.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-[16px] border border-dashed border-border py-10 text-center">
                  <FolderOpen className="h-6 w-6 text-muted-foreground" />
                  <p className="mt-2 text-sm font-medium text-foreground">
                    No projects for this client yet
                  </p>
                  <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                    Projects created for {client.name} will appear here with
                    progress and billing totals.
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Project</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Deadline</TableHead>
                      <TableHead className="text-right">Agreed</TableHead>
                      <TableHead className="text-right">Paid</TableHead>
                      <TableHead className="text-right">Due</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {projects.map((project) => (
                      <TableRow key={project.id}>
                        <TableCell>
                          <Link
                            href={`/projects/${project.id}`}
                            className="font-semibold text-foreground hover:text-primary hover:underline underline-offset-4"
                          >
                            {project.title}
                          </Link>
                          <div className="mt-1.5 flex items-center gap-2">
                            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-border">
                              <div
                                className="h-full rounded-full bg-primary"
                                style={{ width: `${project.progress}%` }}
                              />
                            </div>
                            <span className="tabular-nums font-mono text-[11px] text-muted-foreground">
                              {project.progress}%
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <ProjectStatusBadge status={project.status} />
                        </TableCell>
                        <TableCell className="whitespace-nowrap font-mono text-xs text-muted-foreground">
                          {formatDate(project.deadline)}
                        </TableCell>
                        <TableCell className="tabular-nums text-right font-medium">
                          {formatCurrency(project.agreedAmount)}
                        </TableCell>
                        <TableCell className="tabular-nums text-right text-[color:var(--positive)]">
                          {formatCurrency(project.paidAmount)}
                        </TableCell>
                        <TableCell
                          className={cn(
                            "tabular-nums text-right font-semibold",
                            project.outstandingAmount > 0
                              ? "text-destructive"
                              : "text-muted-foreground"
                          )}
                        >
                          {formatCurrency(project.outstandingAmount)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {/* Payment History */}
          <Card>
            <CardHeader>
              <CardTitle>Payment History ({payments.length})</CardTitle>
              <CardDescription>
                Recorded advance, milestone, and final settlements.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {payments.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-[16px] border border-dashed border-border py-10 text-center">
                  <ReceiptIndianRupee className="h-6 w-6 text-muted-foreground" />
                  <p className="mt-2 text-sm font-medium text-foreground">
                    No payments recorded yet
                  </p>
                  <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                    Payment entries logged against {client.name}&apos;s projects
                    will appear here.
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Project</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Method</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payments.map((payment) => (
                      <TableRow key={payment.id}>
                        <TableCell className="whitespace-nowrap font-mono text-xs text-muted-foreground">
                          {formatDate(payment.date)}
                        </TableCell>
                        <TableCell>
                          <Link
                            href={`/projects/${payment.projectId}?tab=payments`}
                            className="font-medium text-foreground hover:text-primary hover:underline underline-offset-4"
                          >
                            {payment.projectTitle}
                          </Link>
                          {payment.note && (
                            <div className="text-xs text-muted-foreground">
                              {payment.note}
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="capitalize">
                            {payment.type}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {payment.method}
                        </TableCell>
                        <TableCell className="tabular-nums text-right font-semibold text-foreground">
                          {formatCurrency(payment.amount)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Sidebar: Receivables Card (Single Gold Accent when balance due) + Notes */}
        <div className="space-y-5">
          <Card
            variant={client.outstandingTotal > 0 ? "gold" : "hero"}
            className={cn(
              "p-6",
              client.outstandingTotal > 0
                ? "text-primary-foreground"
                : "text-foreground"
            )}
          >
            <p
              className={cn(
                "font-mono text-[11px] font-medium uppercase tracking-[0.14em]",
                client.outstandingTotal > 0
                  ? "text-primary-foreground/75"
                  : "text-primary"
              )}
            >
              {client.outstandingTotal > 0
                ? "Receivables Status"
                : "Account Clear"}
            </p>
            <h2 className="mt-2 font-display text-2xl font-normal leading-tight">
              {client.outstandingTotal > 0
                ? `${formatCurrency(client.outstandingTotal)} awaiting settlement`
                : "No open balance"}
            </h2>
            <p
              className={cn(
                "mt-2.5 text-sm leading-relaxed",
                client.outstandingTotal > 0
                  ? "text-primary-foreground/85"
                  : "text-muted-foreground"
              )}
            >
              {client.outstandingTotal > 0
                ? `${client.name} has ${
                    projects.filter((p) => p.outstandingAmount > 0).length
                  } project(s) with pending payments out of ${formatCurrency(
                    client.billedTotal
                  )} billed.`
                : `All ${formatCurrency(
                    client.billedTotal
                  )} billed across ${client.projectCount} project(s) has been settled.`}
            </p>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Client Notes</CardTitle>
              <CardDescription>
                Communication &amp; billing context.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {client.notes ? (
                <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
                  {client.notes}
                </p>
              ) : (
                <p className="text-sm italic text-muted-foreground">
                  No notes added yet. Click &ldquo;Edit client&rdquo; to save
                  contact preferences or contract terms.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
