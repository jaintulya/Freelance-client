"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  Calendar,
  FolderKanban,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { AiProposalDialog } from "@/components/ai/ai-proposal-dialog";
import { MorphLink } from "@/components/layout/morph-link";
import { DeleteProjectDialog } from "@/components/projects/delete-project-dialog";
import {
  PriorityBadge,
  PROJECT_STATUS_META,
  ProjectStatusBadge,
} from "@/components/projects/project-badges";
import { ProjectFormDialog } from "@/components/projects/project-form-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PROJECT_PRIORITIES, PROJECT_STATUSES } from "@/schemas/project";
import {
  cn,
  formatCurrency,
  formatDate,
  getDaysRemaining,
} from "@/lib/utils";
import type {
  ProjectListItemDTO,
  ProjectsPageDataDTO,
  ProjectStatus,
} from "@/types";

interface ProjectsViewProps {
  data: ProjectsPageDataDTO;
  initialFilters: {
    search: string;
    status: string;
    clientId: string;
    priority: string;
  };
}

export function ProjectsView({ data, initialFilters }: ProjectsViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const prefersReducedMotion = useReducedMotion();

  const [viewMode, setViewMode] = React.useState<"card" | "list">("card");
  const [searchValue, setSearchValue] = React.useState(initialFilters.search);
  const [statusFilter, setStatusFilter] = React.useState(initialFilters.status);
  const [clientFilter, setClientFilter] = React.useState(
    initialFilters.clientId
  );
  const [priorityFilter, setPriorityFilter] = React.useState(
    initialFilters.priority
  );

  const [formOpen, setFormOpen] = React.useState(false);
  const [aiProposalOpen, setAiProposalOpen] = React.useState(false);
  const [editingProject, setEditingProject] =
    React.useState<ProjectListItemDTO | null>(null);
  const [deletingProject, setDeletingProject] =
    React.useState<ProjectListItemDTO | null>(null);

  const pushFilters = React.useCallback(
    (next: {
      search: string;
      status: string;
      clientId: string;
      priority: string;
    }) => {
      const params = new URLSearchParams(searchParams.toString());
      if (next.search.trim()) params.set("search", next.search.trim());
      else params.delete("search");

      if (next.status && next.status !== "all") params.set("status", next.status);
      else params.delete("status");

      if (next.clientId && next.clientId !== "all")
        params.set("client", next.clientId);
      else params.delete("client");

      if (next.priority && next.priority !== "all")
        params.set("priority", next.priority);
      else params.delete("priority");

      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname);
    },
    [pathname, router, searchParams]
  );

  React.useEffect(() => {
    const timer = setTimeout(() => {
      if (searchValue !== initialFilters.search) {
        pushFilters({
          search: searchValue,
          status: statusFilter,
          clientId: clientFilter,
          priority: priorityFilter,
        });
      }
    }, 240);
    return () => clearTimeout(timer);
  }, [
    searchValue,
    initialFilters.search,
    statusFilter,
    clientFilter,
    priorityFilter,
    pushFilters,
  ]);

  function onStatusChange(val: string) {
    setStatusFilter(val);
    pushFilters({
      search: searchValue,
      status: val,
      clientId: clientFilter,
      priority: priorityFilter,
    });
  }

  function onClientChange(val: string) {
    setClientFilter(val);
    pushFilters({
      search: searchValue,
      status: statusFilter,
      clientId: val,
      priority: priorityFilter,
    });
  }

  function onPriorityChange(val: string) {
    setPriorityFilter(val);
    pushFilters({
      search: searchValue,
      status: statusFilter,
      clientId: clientFilter,
      priority: val,
    });
  }

  function clearFilters() {
    setSearchValue("");
    setStatusFilter("all");
    setClientFilter("all");
    setPriorityFilter("all");
    router.replace(pathname);
  }

  const hasFilters =
    Boolean(searchValue.trim()) ||
    statusFilter !== "all" ||
    clientFilter !== "all" ||
    priorityFilter !== "all";

  const totalCount = Math.max(data.counts.total, 1);

  return (
    <div className="relative space-y-7">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_820px_500px_at_60%_0%,rgba(184,142,61,0.08),transparent_70%)] dark:bg-[radial-gradient(ellipse_820px_500px_at_60%_0%,rgba(217,184,118,0.13),transparent_70%)]"
      />

      {/* Editorial Header */}
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="vault-eyebrow text-primary">
            Project portfolio · {data.projects.length} shown of{" "}
            {data.counts.total}
          </p>
          <h1 className="mt-3 font-display text-[36px] font-light leading-[1.03] tracking-[-0.03em] text-foreground sm:text-[48px] xl:text-[54px]">
            Active work &amp;{" "}
            <em className="font-normal italic text-primary">commitments.</em>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label="Projects view toggle"
            className="inline-flex min-h-11 items-center gap-1 rounded-full border border-[color:var(--border-gold-soft)] bg-card/80 p-1"
          >
            <button
              type="button"
              onClick={() => setViewMode("card")}
              aria-pressed={viewMode === "card"}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors",
                viewMode === "card"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Cards
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              aria-pressed={viewMode === "list"}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors",
                viewMode === "list"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={() => setAiProposalOpen(true)}
          >
            <Sparkles className="h-4 w-4 text-primary" />
            AI Proposal
          </Button>

          <Button
            type="button"
            variant="accent"
            onClick={() => {
              setEditingProject(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            New project
          </Button>
        </div>
      </header>

      {/* Status Distribution Strip */}
      <Card aria-label="Project status overview" className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-normal tracking-[-0.015em]">
            All <em className="italic text-primary">{data.counts.total}</em>{" "}
            project{data.counts.total === 1 ? "" : "s"}
          </h2>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => onStatusChange("all")}
              className={cn(
                "cursor-pointer rounded-full px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors",
                statusFilter === "all"
                  ? "bg-primary font-medium text-primary-foreground"
                  : "border border-border text-muted-foreground hover:border-[color:var(--border-gold)] hover:text-foreground"
              )}
            >
              All ({data.counts.total})
            </button>
            {PROJECT_STATUSES.map((st: ProjectStatus) => (
              <button
                key={st}
                type="button"
                onClick={() => onStatusChange(st)}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors",
                  statusFilter === st
                    ? "bg-primary font-medium text-primary-foreground"
                    : "border border-border text-muted-foreground hover:border-[color:var(--border-gold)] hover:text-foreground"
                )}
              >
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: PROJECT_STATUS_META[st].color }}
                />
                {st} ({data.counts[st]})
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 flex h-2.5 w-full overflow-hidden rounded-full bg-border">
          {PROJECT_STATUSES.map((st) => {
            const count = data.counts[st];
            if (count === 0) return null;
            return (
              <div
                key={st}
                style={{
                  width: `${(count / totalCount) * 100}%`,
                  backgroundColor: PROJECT_STATUS_META[st].color,
                }}
                title={`${st}: ${count}`}
              />
            );
          })}
        </div>
      </Card>

      {/* Filter Toolbar */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            placeholder="Search projects by title or description..."
            className="min-h-[48px] rounded-full pl-11 pr-5"
            aria-label="Search projects"
          />
        </div>

        <Select value={statusFilter} onValueChange={onStatusChange}>
          <SelectTrigger aria-label="Filter by status">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {PROJECT_STATUSES.map((st) => (
              <SelectItem key={st} value={st}>
                {st}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={clientFilter} onValueChange={onClientChange}>
          <SelectTrigger aria-label="Filter by client">
            <SelectValue placeholder="Client" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All clients</SelectItem>
            {data.clients.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
                {c.company ? ` (${c.company})` : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="flex items-center gap-2">
          <Select value={priorityFilter} onValueChange={onPriorityChange}>
            <SelectTrigger aria-label="Filter by priority">
              <SelectValue placeholder="Priority" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All priorities</SelectItem>
              {PROJECT_PRIORITIES.map((pr) => (
                <SelectItem key={pr} value={pr}>
                  {pr}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {hasFilters && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={clearFilters}
              aria-label="Reset filters"
              title="Reset filters"
              className="shrink-0"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {/* Empty State */}
      {data.projects.length === 0 ? (
        <Card className="border-dashed py-14 text-center">
          <CardContent className="mx-auto flex max-w-md flex-col items-center gap-3 pt-2">
            <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[color:var(--border-gold-soft)] bg-primary/10 text-primary">
              <FolderKanban className="h-5 w-5" />
            </div>
            <h2 className="font-display text-2xl font-normal">
              {hasFilters ? "No matching projects" : "No projects yet"}
            </h2>
            <p className="text-sm text-muted-foreground">
              {hasFilters
                ? "Try clearing your status, client, priority, or search filters."
                : "Create your first project to organize milestones, deliverables, and client billing."}
            </p>
            <div className="pt-2">
              {hasFilters ? (
                <Button type="button" variant="outline" onClick={clearFilters}>
                  Reset filters
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={() => {
                    setEditingProject(null);
                    setFormOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4" />
                  Create first project
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      ) : viewMode === "card" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.projects.map((project, idx) => {
            const daysLeft = getDaysRemaining(project.deadline);
            const active = !["Completed", "Cancelled"].includes(project.status);
            const isOverdue = active && daysLeft !== null && daysLeft < 0;

            return (
              <motion.div
                key={project.id}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.28,
                  delay: Math.min(idx * 0.04, 0.24),
                  ease: [0.2, 0.7, 0.2, 1],
                }}
              >
                <Card className="flex h-full flex-col justify-between transition-all duration-200 hover:-translate-y-1 hover:border-[color:var(--border-gold)]">
                  <CardContent className="flex flex-1 flex-col justify-between gap-4 p-6">
                    <div>
                      <div className="flex items-start justify-between gap-2.5">
                        <div
                          style={{
                            viewTransitionName: `project-hero-${project.id}`,
                          }}
                          className="min-w-0"
                        >
                          <Link
                            href={`/clients/${project.clientId}`}
                            className="vault-eyebrow text-primary hover:underline underline-offset-4"
                          >
                            {project.clientCompany || project.clientName}
                          </Link>
                          <MorphLink
                            href={`/projects/${project.id}`}
                            className="mt-1.5 block font-display text-[22px] font-normal leading-snug tracking-[-0.015em] text-foreground transition-colors hover:text-primary"
                          >
                            {project.title}
                          </MorphLink>
                        </div>
                        <ProjectStatusBadge status={project.status} />
                      </div>

                      {project.description && (
                        <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                          {project.description}
                        </p>
                      )}

                      <div className="mt-3.5 flex flex-wrap items-center gap-2">
                        <PriorityBadge priority={project.priority} />
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 font-mono text-[11px]",
                            isOverdue
                              ? "font-semibold text-destructive"
                              : "text-muted-foreground"
                          )}
                        >
                          <Calendar className="h-3 w-3" />
                          {formatDate(project.deadline)}
                          {isOverdue &&
                            daysLeft !== null &&
                            ` (${Math.abs(daysLeft)}d late)`}
                          {active &&
                            !isOverdue &&
                            daysLeft !== null &&
                            ` (in ${daysLeft}d)`}
                        </span>
                      </div>

                      {/* Progress Bar */}
                      <div className="mt-4">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                            Progress
                          </span>
                          <span className="tabular-nums font-mono font-medium text-foreground">
                            {project.progress}%
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-border">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${project.progress}%`,
                              backgroundColor:
                                PROJECT_STATUS_META[project.status].color,
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3.5 border-t border-border/80 pt-4">
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div>
                          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                            Agreed
                          </span>
                          <div className="tabular-nums mt-0.5 font-semibold text-foreground">
                            {formatCurrency(project.agreedAmount)}
                          </div>
                        </div>
                        <div>
                          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                            Paid
                          </span>
                          <div className="tabular-nums mt-0.5 font-semibold text-[color:var(--positive)]">
                            {formatCurrency(project.paidAmount)}
                          </div>
                        </div>
                        <div>
                          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                            Due
                          </span>
                          <div
                            className={cn(
                              "tabular-nums mt-0.5 font-semibold",
                              project.outstandingAmount > 0
                                ? "text-destructive"
                                : "text-muted-foreground"
                            )}
                          >
                            {formatCurrency(project.outstandingAmount)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <Button asChild variant="outline" size="sm">
                          <MorphLink href={`/projects/${project.id}`}>
                            Open workspace
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </MorphLink>
                        </Button>

                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            aria-label={`Edit ${project.title}`}
                            onClick={() => {
                              setEditingProject(project);
                              setFormOpen(true);
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                            aria-label={`Delete ${project.title}`}
                            onClick={() => setDeletingProject(project)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Project &amp; Client</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Deadline</TableHead>
                <TableHead>Progress</TableHead>
                <TableHead className="text-right">Agreed</TableHead>
                <TableHead className="text-right">Due</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.projects.map((project) => {
                const daysLeft = getDaysRemaining(project.deadline);
                const active = !["Completed", "Cancelled"].includes(
                  project.status
                );
                const isOverdue = active && daysLeft !== null && daysLeft < 0;

                return (
                  <TableRow key={project.id}>
                    <TableCell>
                      <MorphLink
                        href={`/projects/${project.id}`}
                        className="font-semibold text-foreground hover:text-primary hover:underline underline-offset-4"
                      >
                        {project.title}
                      </MorphLink>
                      <div className="text-xs text-muted-foreground">
                        <Link
                          href={`/clients/${project.clientId}`}
                          className="hover:text-foreground hover:underline"
                        >
                          {project.clientCompany || project.clientName}
                        </Link>
                      </div>
                    </TableCell>
                    <TableCell>
                      <ProjectStatusBadge status={project.status} />
                    </TableCell>
                    <TableCell>
                      <PriorityBadge priority={project.priority} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap font-mono text-xs">
                      <span
                        className={
                          isOverdue
                            ? "font-semibold text-destructive"
                            : "text-muted-foreground"
                        }
                      >
                        {formatDate(project.deadline)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-border">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${project.progress}%`,
                              backgroundColor:
                                PROJECT_STATUS_META[project.status].color,
                            }}
                          />
                        </div>
                        <span className="tabular-nums font-mono text-xs">
                          {project.progress}%
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="tabular-nums text-right font-medium">
                      {formatCurrency(project.agreedAmount)}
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
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button asChild variant="ghost" size="sm">
                          <MorphLink href={`/projects/${project.id}`}>
                            Open
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </MorphLink>
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          aria-label={`Edit ${project.title}`}
                          onClick={() => {
                            setEditingProject(project);
                            setFormOpen(true);
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                          aria-label={`Delete ${project.title}`}
                          onClick={() => setDeletingProject(project)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}

      <ProjectFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        clients={data.clients}
        project={editingProject}
      />

      <DeleteProjectDialog
        project={deletingProject}
        open={Boolean(deletingProject)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setDeletingProject(null);
        }}
      />

      <AiProposalDialog
        open={aiProposalOpen}
        onOpenChange={setAiProposalOpen}
      />
    </div>
  );
}
