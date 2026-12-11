"use client";

import * as React from "react";
import { ArrowDownLeft, ArrowUpRight, FileCheck2, Plus } from "lucide-react";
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
import type {
  DeliverableItemDTO,
  DeliverableSide,
  DeliverableStatus,
} from "@/types";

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
  const [sideFilter, setSideFilter] = React.useState<
    DeliverableSide | "all"
  >("all");
  const [statusFilter, setStatusFilter] = React.useState<
    DeliverableStatus | "all"
  >("all");

  const [formOpen, setFormOpen] = React.useState(false);
  const [defaultSide, setDefaultSide] =
    React.useState<DeliverableSide>("my_side");
  const [editingDeliverable, setEditingDeliverable] =
    React.useState<DeliverableItemDTO | null>(null);
  const [statusTarget, setStatusTarget] =
    React.useState<DeliverableItemDTO | null>(null);
  const [deleteTarget, setDeleteTarget] =
    React.useState<DeliverableItemDTO | null>(null);

  React.useEffect(() => {
    setDeliverables(initialDeliverables);
  }, [initialDeliverables]);

  const sideCounts = React.useMemo(() => {
    let mySide = 0;
    let fromClient = 0;
    for (const item of deliverables) {
      if (item.side === "from_client") fromClient += 1;
      else mySide += 1;
    }
    return { my_side: mySide, from_client: fromClient };
  }, [deliverables]);

  const sideScopedDeliverables = React.useMemo(() => {
    if (sideFilter === "all") return deliverables;
    return deliverables.filter((d) => d.side === sideFilter);
  }, [deliverables, sideFilter]);

  const counts = React.useMemo(() => {
    const map: Record<DeliverableStatus, number> = {
      Pending: 0,
      Submitted: 0,
      Approved: 0,
      "Revision Required": 0,
    };
    for (const item of sideScopedDeliverables) {
      map[item.status] += 1;
    }
    return map;
  }, [sideScopedDeliverables]);

  const filtered = React.useMemo(() => {
    if (statusFilter === "all") return sideScopedDeliverables;
    return sideScopedDeliverables.filter((d) => d.status === statusFilter);
  }, [sideScopedDeliverables, statusFilter]);

  function openNewWithSide(side: DeliverableSide) {
    setEditingDeliverable(null);
    setDefaultSide(side);
    setFormOpen(true);
  }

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
      {/* Header + Counts per direction & status */}
      <section className="flex flex-col gap-4 rounded-md border border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
              Two-Way Handoff &amp; Client Assets Ledger
            </p>
            <p className="mt-1 text-sm text-foreground">
              Track work you deliver (<strong>My Side</strong>) and assets,
              logins, or content requested from the client (
              <strong>From Client</strong>).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => openNewWithSide("from_client")}
            >
              <ArrowDownLeft className="mr-1.5 h-3.5 w-3.5 text-primary" />
              Request from client
            </Button>
            <Button size="sm" onClick={() => openNewWithSide("my_side")}>
              <ArrowUpRight className="mr-1.5 h-3.5 w-3.5" />
              Add my deliverable
            </Button>
          </div>
        </div>

        {/* Two-sided Filter Strip */}
        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
          <button
            type="button"
            onClick={() => setSideFilter("all")}
            className={cn(
              "inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors",
              sideFilter === "all"
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background text-foreground hover:bg-secondary/60"
            )}
          >
            <span>All Handoffs</span>
            <span className="font-mono text-[11px] opacity-80">
              {deliverables.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSideFilter("my_side")}
            className={cn(
              "inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors",
              sideFilter === "my_side"
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background text-foreground hover:bg-secondary/60"
            )}
          >
            <ArrowUpRight className="h-3.5 w-3.5" />
            <span>My Side (To Client)</span>
            <span className="font-mono text-[11px] opacity-80">
              {sideCounts.my_side}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSideFilter("from_client")}
            className={cn(
              "inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors",
              sideFilter === "from_client"
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background text-foreground hover:bg-secondary/60"
            )}
          >
            <ArrowDownLeft className="h-3.5 w-3.5" />
            <span>From Client (Requested)</span>
            <span className="font-mono text-[11px] opacity-80">
              {sideCounts.from_client}
            </span>
          </button>
        </div>

        {/* Status counts filter bar */}
        <div className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-3">
          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            className={cn(
              "inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors",
              statusFilter === "all"
                ? "border-foreground bg-foreground text-background"
                : "border-border bg-background text-foreground hover:bg-secondary/60"
            )}
          >
            <span>All statuses</span>
            <span className="font-mono text-[11px] opacity-80">
              {sideScopedDeliverables.length}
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
                  "inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors",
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
            <CardTitle>No handoffs or client requests yet</CardTitle>
            <CardDescription className="max-w-lg">
              Use <strong>My Side</strong> for work the client expects from you
              (Figma, code, staging link) and <strong>From Client</strong> for
              assets you asked them to share (logos, domain access, copy).
            </CardDescription>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-3">
              <Button
                variant="outline"
                onClick={() => openNewWithSide("from_client")}
              >
                <ArrowDownLeft className="mr-1.5 h-4 w-4 text-primary" />
                Request from client
              </Button>
              <Button onClick={() => openNewWithSide("my_side")}>
                <Plus className="mr-1.5 h-4 w-4" />
                Add my deliverable
              </Button>
            </div>
          </CardHeader>
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="border-dashed py-10">
          <CardHeader className="items-center text-center">
            <CardTitle className="text-base">
              No matching deliverables found
            </CardTitle>
            <CardDescription>
              No items match the current side/status filter combination.
            </CardDescription>
            <div className="pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSideFilter("all");
                  setStatusFilter("all");
                }}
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
        defaultSide={defaultSide}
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
