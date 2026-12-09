"use client";

import * as React from "react";
import { FileCheck2, Plus } from "lucide-react";
import { DELIVERABLE_STATUSES } from "@/schemas/deliverable";
import { DeliverableCard } from "@/components/deliverables/deliverable-card";
import { DeliverableFormDialog } from "@/components/deliverables/deliverable-form-dialog";
import { DELIVERABLE_STATUS_META } from "@/components/deliverables/deliverable-status-badge";
import { DeleteDeliverableDialog } from "@/components/deliverables/delete-deliverable-dialog";
import { StatusChangeDialog } from "@/components/deliverables/status-change-dialog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { DeliverableItemDTO, DeliverableStatus } from "@/types";

interface ProjectDeliverablesTabProps {
  projectId: string;
  initialDeliverables: DeliverableItemDTO[];
}

export function ProjectDeliverablesTab({
  projectId,
  initialDeliverables,
}: ProjectDeliverablesTabProps) {
  const [deliverables, setDeliverables] =
    React.useState<DeliverableItemDTO[]>(initialDeliverables);
  const [statusFilter, setStatusFilter] = React.useState<
    DeliverableStatus | "all"
  >("all");

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingDeliverable, setEditingDeliverable] =
    React.useState<DeliverableItemDTO | null>(null);
  const [statusTarget, setStatusTarget] =
    React.useState<DeliverableItemDTO | null>(null);
  const [deleteTarget, setDeleteTarget] =
    React.useState<DeliverableItemDTO | null>(null);

  React.useEffect(() => {
    setDeliverables(initialDeliverables);
  }, [initialDeliverables]);

  const counts = React.useMemo(() => {
    const map: Record<DeliverableStatus, number> = {
      Pending: 0,
      Submitted: 0,
      Approved: 0,
      "Revision Required": 0,
    };
    for (const item of deliverables) {
      map[item.status] += 1;
    }
    return map;
  }, [deliverables]);

  const filtered = React.useMemo(() => {
    if (statusFilter === "all") return deliverables;
    return deliverables.filter((d) => d.status === statusFilter);
  }, [deliverables, statusFilter]);

  function handleSaved(saved: DeliverableItemDTO) {
    setDeliverables((prev) => {
      const exists = prev.some((item) => item.id === saved.id);
      if (exists) {
        return prev.map((item) => (item.id === saved.id ? saved : item));
      }
      return [saved, ...prev];
    });
  }

  function handleDeleted(deletedId: string) {
    setDeliverables((prev) => prev.filter((item) => item.id !== deletedId));
  }

  return (
    <div className="space-y-5">
      {/* Header + Counts per status */}
      <section className="flex flex-col gap-4 rounded-md border border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
              Handoff &amp; Review Ledger
            </p>
            <p className="mt-1 text-sm text-foreground">
              Track deliverable submission dates, shared links, and client
              approval notes.
            </p>
          </div>
          <Button
            size="sm"
            onClick={() => {
              setEditingDeliverable(null);
              setFormOpen(true);
            }}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Add deliverable
          </Button>
        </div>

        {/* Status counts filter bar */}
        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            className={cn(
              "inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors",
              statusFilter === "all"
                ? "border-foreground bg-foreground text-background"
                : "border-border bg-background text-foreground hover:bg-secondary/60"
            )}
          >
            <span>All</span>
            <span className="font-mono text-[11px] opacity-80">
              {deliverables.length}
            </span>
          </button>

          {DELIVERABLE_STATUSES.map((status) => {
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors",
                  active
                    ? "border-foreground bg-foreground text-background"
                    : "border-border bg-background text-foreground hover:bg-secondary/60"
                )}
              >
                <span
                  className={cn(
                    "h-2 w-2 rounded-full",
                    DELIVERABLE_STATUS_META[status].dotClass
                  )}
                />
                <span>{status}</span>
                <span className="font-mono text-[11px] opacity-80">
                  {counts[status]}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Deliverables grid or empty state */}
      {deliverables.length === 0 ? (
        <Card className="border-dashed py-12">
          <CardHeader className="items-center text-center">
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-secondary">
              <FileCheck2 className="h-5 w-5" />
            </div>
            <CardTitle>No deliverables logged yet</CardTitle>
            <CardDescription className="max-w-md">
              Add your first deliverable with staging or design links, mark its
              submission date, and track approval or revision rounds.
            </CardDescription>
            <div className="pt-2">
              <Button
                onClick={() => {
                  setEditingDeliverable(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="mr-1.5 h-4 w-4" />
                Add deliverable
              </Button>
            </div>
          </CardHeader>
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="border-dashed py-10">
          <CardHeader className="items-center text-center">
            <CardTitle className="text-base">
              No {statusFilter} deliverables
            </CardTitle>
            <CardDescription>
              There are currently 0 deliverables in &ldquo;{statusFilter}
              &rdquo;.
            </CardDescription>
            <div className="pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setStatusFilter("all")}
              >
                Show all ({deliverables.length})
              </Button>
            </div>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {filtered.map((item) => (
            <DeliverableCard
              key={item.id}
              deliverable={item}
              onUpdated={handleSaved}
              onChangeStatus={(d) => setStatusTarget(d)}
              onEdit={(d) => {
                setEditingDeliverable(d);
                setFormOpen(true);
              }}
              onDelete={(d) => setDeleteTarget(d)}
            />
          ))}
        </div>
      )}

      {/* Dialogs */}
      <DeliverableFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditingDeliverable(null);
        }}
        projectId={projectId}
        deliverable={editingDeliverable}
        onSaved={handleSaved}
      />

      <StatusChangeDialog
        open={Boolean(statusTarget)}
        onOpenChange={(open) => {
          if (!open) setStatusTarget(null);
        }}
        deliverable={statusTarget}
        onUpdated={handleSaved}
      />

      <DeleteDeliverableDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        deliverable={deleteTarget}
        onDeleted={handleDeleted}
      />
    </div>
  );
}
