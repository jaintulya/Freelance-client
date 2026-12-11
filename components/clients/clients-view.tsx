"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  FolderOpen,
  LayoutGrid,
  List,
  Mail,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { ClientFormDialog } from "@/components/clients/client-form-dialog";
import { DeleteClientDialog } from "@/components/clients/delete-client-dialog";
import { MorphLink } from "@/components/layout/morph-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn, formatCurrency, formatDate, getInitials } from "@/lib/utils";
import type { ClientListItemDTO, ProjectStatus } from "@/types";

interface ClientsViewProps {
  clients: ClientListItemDTO[];
  initialSearch: string;
  initialBalance: string;
}

const BALANCE_CHIPS = [
  { id: "all", label: "All" },
  { id: "outstanding", label: "Owes money" },
  { id: "settled", label: "Paid up" },
] as const;

function getStatusDotColor(status: ProjectStatus, outstandingAmount: number) {
  if (status === "Cancelled") return "#D98A73";
  if (status === "Completed") {
    return outstandingAmount > 0 ? "#D98A73" : "#86B79A";
  }
  if (status === "In Progress") return "#D9B876";
  return "#8E8A83";
}

export function ClientsView({
  clients,
  initialSearch,
  initialBalance,
}: ClientsViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const prefersReducedMotion = useReducedMotion();

  const [viewMode, setViewMode] = React.useState<"card" | "table">("card");
  const [searchValue, setSearchValue] = React.useState(initialSearch);
  const [balanceFilter, setBalanceFilter] = React.useState(initialBalance);
  const [selectedClientId, setSelectedClientId] = React.useState<string | null>(
    clients[0]?.id ?? null
  );

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingClient, setEditingClient] =
    React.useState<ClientListItemDTO | null>(null);
  const [deletingClient, setDeletingClient] =
    React.useState<ClientListItemDTO | null>(null);

  React.useEffect(() => {
    if (clients.length === 0) {
      setSelectedClientId(null);
      return;
    }
    if (!selectedClientId || !clients.some((c) => c.id === selectedClientId)) {
      setSelectedClientId(clients[0].id);
    }
  }, [clients, selectedClientId]);

  const updateUrlParams = React.useCallback(
    (nextSearch: string, nextBalance: string) => {
      const params = new URLSearchParams(searchParams.toString());
      if (nextSearch.trim()) params.set("search", nextSearch.trim());
      else params.delete("search");

      if (nextBalance && nextBalance !== "all") params.set("balance", nextBalance);
      else params.delete("balance");

      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname);
    },
    [pathname, router, searchParams]
  );

  React.useEffect(() => {
    const timer = setTimeout(() => {
      if (searchValue !== initialSearch) {
        updateUrlParams(searchValue, balanceFilter);
      }
    }, 240);
    return () => clearTimeout(timer);
  }, [searchValue, initialSearch, balanceFilter, updateUrlParams]);

  function handleBalanceChange(value: string) {
    setBalanceFilter(value);
    updateUrlParams(searchValue, value);
  }

  function clearFilters() {
    setSearchValue("");
    setBalanceFilter("all");
    router.replace(pathname);
  }

  const totalBilled = clients.reduce((sum, c) => sum + c.billedTotal, 0);
  const totalPaid = clients.reduce((sum, c) => sum + c.paidTotal, 0);
  const totalOutstanding = clients.reduce(
    (sum, c) => sum + c.outstandingTotal,
    0
  );

  const selectedClient =
    clients.find((c) => c.id === selectedClientId) ?? clients[0] ?? null;

  const hasFilters = Boolean(searchValue.trim()) || balanceFilter !== "all";

  return (
    <div className="relative space-y-7">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_800px_500px_at_85%_6%,rgba(184,142,61,0.08),transparent_70%)] dark:bg-[radial-gradient(ellipse_800px_500px_at_85%_6%,rgba(217,184,118,0.13),transparent_70%)]"
      />

      {/* Editorial Header matching 02_Clients.html */}
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="vault-eyebrow text-primary">
            {clients.length} client{clients.length === 1 ? "" : "s"} · Directory
          </p>
          <h1 className="mt-3 font-display text-[36px] font-light leading-[1.03] tracking-[-0.03em] text-foreground sm:text-[48px] xl:text-[54px]">
            The people who{" "}
            <em className="font-normal italic text-primary">pay you.</em>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label="Layout toggle"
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
              Vault Split
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              aria-pressed={viewMode === "table"}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors",
                viewMode === "table"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <List className="h-3.5 w-3.5" />
              Table
            </button>
          </div>

          <Button
            type="button"
            variant="accent"
            onClick={() => {
              setEditingClient(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add client
          </Button>
        </div>
      </header>

      {/* Key Numbers Summary */}
      <section
        aria-label="Client financial totals"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <Card className="p-5 sm:px-6">
          <p className="vault-eyebrow">Clients Listed</p>
          <p className="mt-2.5 font-display text-[34px] font-light leading-none tabular-nums text-foreground">
            {String(clients.length).padStart(2, "0")}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            {clients.filter((c) => c.activeProjectCount > 0).length} with active
            projects
          </p>
        </Card>

        <Card className="p-5 sm:px-6">
          <p className="vault-eyebrow">Total Billed</p>
          <p className="mt-2.5 font-display text-[34px] font-light leading-none tabular-nums text-foreground">
            {formatCurrency(totalBilled)}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            Agreed project fees
          </p>
        </Card>

        <Card className="p-5 sm:px-6">
          <p className="vault-eyebrow">Paid to Date</p>
          <p className="mt-2.5 font-display text-[34px] font-light leading-none tabular-nums text-[color:var(--positive)]">
            {formatCurrency(totalPaid)}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            Recorded payments
          </p>
        </Card>

        <Card className="p-5 sm:px-6">
          <p className="vault-eyebrow">Waiting to be Paid</p>
          <p
            className={cn(
              "mt-2.5 font-display text-[34px] font-light leading-none tabular-nums",
              totalOutstanding > 0 ? "text-primary" : "text-foreground"
            )}
          >
            {formatCurrency(totalOutstanding)}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            {clients.filter((c) => c.outstandingTotal > 0).length} client(s) with
            balance due
          </p>
        </Card>
      </section>

      {/* Search & Filter Chips matching 02_Clients.html */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            placeholder="Search by name, company, email, phone, or notes..."
            className="min-h-[50px] rounded-full pl-11 pr-5"
            aria-label="Search clients"
          />
        </div>

        <div
          role="group"
          aria-label="Filter by balance"
          className="flex flex-wrap items-center gap-2"
        >
          {BALANCE_CHIPS.map((chip) => {
            const active = balanceFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleBalanceChange(chip.id)}
                className={cn(
                  "min-h-[46px] cursor-pointer rounded-full border px-5 text-[13.5px] font-semibold transition-all hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-[color:var(--border-gold)] bg-transparent text-foreground hover:bg-primary/10"
                )}
              >
                {chip.label}
              </button>
            );
          })}

          {hasFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={clearFilters}
              className="shrink-0"
            >
              <X className="h-3.5 w-3.5" />
              Clear
            </Button>
          )}
        </div>
      </div>

      {/* Empty State */}
      {clients.length === 0 ? (
        <Card className="border-dashed py-14 text-center">
          <CardContent className="mx-auto flex max-w-md flex-col items-center gap-3 pt-2">
            <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[color:var(--border-gold-soft)] bg-primary/10 text-primary">
              <Users className="h-5 w-5" />
            </div>
            <h2 className="font-display text-2xl font-normal">
              {hasFilters ? "No clients match your search" : "No clients yet"}
            </h2>
            <p className="text-sm text-muted-foreground">
              {hasFilters
                ? "Try adjusting your search keywords or balance filter."
                : "Add your first client to link projects, track deliverables, and monitor billed vs. paid balances."}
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
                    setEditingClient(null);
                    setFormOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4" />
                  Add first client
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      ) : viewMode === "card" ? (
        /* Master-Detail Vault Split View matching 02_Clients.html */
        <div className="flex flex-col items-start gap-5 lg:flex-row">
          <section
            aria-label="Client list"
            className="grid w-full min-w-0 flex-1 grid-cols-1 gap-4 sm:grid-cols-2"
          >
            {clients.map((client, idx) => {
              const selected = selectedClient?.id === client.id;
              const paidPct =
                client.billedTotal > 0
                  ? Math.min(
                      100,
                      Math.round((client.paidTotal / client.billedTotal) * 100)
                    )
                  : 100;

              return (
                <motion.button
                  key={client.id}
                  type="button"
                  onClick={() => setSelectedClientId(client.id)}
                  aria-pressed={selected}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.3,
                    delay: Math.min(idx * 0.04, 0.24),
                    ease: [0.2, 0.7, 0.2, 1],
                  }}
                  className={cn(
                    "vault-surface flex min-h-[192px] w-full cursor-pointer flex-col justify-between rounded-[20px] border p-6 text-left transition-all duration-200 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    selected
                      ? "border-primary shadow-[0_22px_32px_-22px_rgba(217,184,118,0.5)]"
                      : "border-border hover:border-[color:var(--border-gold)]"
                  )}
                >
                  <div className="flex items-center gap-3.5">
                    <div
                      aria-hidden="true"
                      className="flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-full font-display text-[19px] font-medium text-[#3F2E0E]"
                      style={{
                        background:
                          "radial-gradient(circle at 30% 25%, #F1DDA6, #C9A45C)",
                      }}
                    >
                      {getInitials(client.name)}
                    </div>
                    <div className="min-w-0">
                      <h2 className="truncate font-display text-[20px] font-normal leading-tight text-foreground">
                        {client.name}
                      </h2>
                      <p className="mt-0.5 truncate text-[13.5px] text-muted-foreground">
                        {client.company || "Independent client"}
                      </p>
                    </div>
                  </div>

                  <div className="w-full pt-5">
                    <div className="flex items-center justify-between gap-2 font-mono text-[12px] tabular-nums">
                      <span className="text-muted-foreground">
                        {client.projectCount} project
                        {client.projectCount === 1 ? "" : "s"}
                      </span>
                      <span
                        className={
                          client.outstandingTotal > 0
                            ? "text-destructive"
                            : "text-[color:var(--positive)]"
                        }
                      >
                        {client.outstandingTotal > 0
                          ? `${formatCurrency(client.outstandingTotal)} due`
                          : "All paid"}
                      </span>
                    </div>

                    <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-border">
                      <div
                        className="h-full rounded-full bg-primary transition-[width] duration-500"
                        style={{ width: `${paidPct}%` }}
                      />
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </section>

          {/* Right Detail Vault Aside */}
          {selectedClient && (
            <aside
              aria-live="polite"
              aria-label="Selected client overview"
              className="w-full shrink-0 lg:sticky lg:top-24 lg:w-[376px] xl:w-[404px]"
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={selectedClient.id}
                  initial={prefersReducedMotion ? false : { opacity: 0, x: 18 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, x: -12 }}
                  transition={{ duration: 0.28, ease: [0.2, 0.7, 0.2, 1] }}
                  className="vault-hero-surface rounded-[24px] border border-[color:var(--border-gold-soft)] p-6 sm:p-8"
                >
                  {/* Shared-element morph source targeting /clients/[id] */}
                  <div
                    style={{
                      viewTransitionName: `client-hero-${selectedClient.id}`,
                    }}
                    className="flex items-center gap-4"
                  >
                    <div
                      aria-hidden="true"
                      className="flex h-[68px] w-[68px] shrink-0 items-center justify-center rounded-full font-display text-[26px] font-medium text-[#3F2E0E]"
                      style={{
                        background:
                          "radial-gradient(circle at 30% 25%, #F7E6B8, #C9A45C)",
                      }}
                    >
                      {getInitials(selectedClient.name)}
                    </div>
                    <div className="min-w-0">
                      <h2 className="truncate font-display text-[28px] font-light leading-[1.08] tracking-[-0.02em] text-foreground">
                        {selectedClient.name}
                      </h2>
                      <p className="mt-1 truncate text-sm text-muted-foreground">
                        {selectedClient.company || "Independent client"}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 space-y-1 font-mono text-[12.5px] text-muted-foreground">
                    {selectedClient.email && (
                      <a
                        href={`mailto:${selectedClient.email}`}
                        className="flex items-center gap-2 truncate hover:text-foreground hover:underline underline-offset-4"
                      >
                        <Mail className="h-3.5 w-3.5 shrink-0 text-primary" />
                        <span className="truncate">{selectedClient.email}</span>
                      </a>
                    )}
                    {selectedClient.phone && (
                      <div className="flex items-center gap-2">
                        <Phone className="h-3.5 w-3.5 shrink-0 text-primary" />
                        <span>{selectedClient.phone}</span>
                      </div>
                    )}
                    {!selectedClient.email && !selectedClient.phone && (
                      <p className="text-xs italic text-muted-foreground/75">
                        No email or phone added yet.
                      </p>
                    )}
                  </div>

                  <div className="mt-6 grid grid-cols-2 gap-3">
                    <div className="rounded-[16px] border border-[color:var(--border-gold-soft)] bg-background/40 p-3.5">
                      <p className="vault-eyebrow">Billed</p>
                      <p className="mt-1.5 font-display text-[24px] font-light leading-none tabular-nums text-foreground">
                        {formatCurrency(selectedClient.billedTotal)}
                      </p>
                    </div>
                    <div className="rounded-[16px] border border-[color:var(--border-gold-soft)] bg-background/40 p-3.5">
                      <p className="vault-eyebrow">Due</p>
                      <p
                        className={cn(
                          "mt-1.5 font-display text-[24px] font-light leading-none tabular-nums",
                          selectedClient.outstandingTotal > 0
                            ? "text-destructive"
                            : "text-[color:var(--positive)]"
                        )}
                      >
                        {selectedClient.outstandingTotal > 0
                          ? formatCurrency(selectedClient.outstandingTotal)
                          : "Nil"}
                      </p>
                    </div>
                  </div>

                  <div className="mt-7">
                    <div className="flex items-center justify-between">
                      <h3 className="vault-eyebrow text-primary">
                        Projects & payments
                      </h3>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {selectedClient.projectCount} total
                      </span>
                    </div>

                    {!selectedClient.recentProjects ||
                    selectedClient.recentProjects.length === 0 ? (
                      <div className="mt-3 flex items-center gap-2.5 rounded-[14px] border border-dashed border-border px-3.5 py-4 text-xs text-muted-foreground">
                        <FolderOpen className="h-4 w-4 shrink-0" />
                        <span>No linked projects yet for this client.</span>
                      </div>
                    ) : (
                      <ul className="mt-2.5 divide-y divide-border/80">
                        {selectedClient.recentProjects.map((proj) => (
                          <li key={proj.id}>
                            <Link
                              href={`/projects/${proj.id}`}
                              className="group flex items-start gap-3 py-3 transition-colors hover:text-primary"
                            >
                              <span
                                aria-hidden="true"
                                className="mt-2 h-2 w-2 shrink-0 rounded-full"
                                style={{
                                  backgroundColor: getStatusDotColor(
                                    proj.status,
                                    proj.outstandingAmount
                                  ),
                                }}
                              />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-[14px] font-semibold text-foreground group-hover:text-primary">
                                  {proj.title}
                                </p>
                                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                  {proj.status} · Due {formatDate(proj.deadline)}
                                </p>
                              </div>
                              <div className="shrink-0 text-right font-mono text-[12.5px] tabular-nums">
                                <div className="text-foreground">
                                  {formatCurrency(proj.agreedAmount)}
                                </div>
                                {proj.outstandingAmount > 0 && (
                                  <div className="text-[11px] text-destructive">
                                    {formatCurrency(proj.outstandingAmount)} due
                                  </div>
                                )}
                              </div>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {selectedClient.notes && (
                    <p className="mt-5 line-clamp-2 rounded-[14px] border border-border/80 bg-background/40 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
                      {selectedClient.notes}
                    </p>
                  )}

                  <div className="mt-6 flex items-center gap-2 pt-1">
                    <Button asChild variant="default" className="flex-1">
                      <MorphLink href={`/clients/${selectedClient.id}`}>
                        Open full profile
                        <ArrowUpRight className="h-4 w-4" />
                      </MorphLink>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label={`Edit ${selectedClient.name}`}
                      onClick={() => {
                        setEditingClient(selectedClient);
                        setFormOpen(true);
                      }}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label={`Delete ${selectedClient.name}`}
                      className="text-destructive hover:border-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => setDeletingClient(selectedClient)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </motion.div>
              </AnimatePresence>
            </aside>
          )}
        </div>
      ) : (
        /* Table Layout View */
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Client</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Projects</TableHead>
                <TableHead className="text-right">Billed</TableHead>
                <TableHead className="text-right">Paid</TableHead>
                <TableHead className="text-right">Outstanding</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {clients.map((client) => (
                <TableRow key={client.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div
                        aria-hidden="true"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-display text-xs font-medium text-[#3F2E0E]"
                        style={{
                          background:
                            "radial-gradient(circle at 30% 25%, #F1DDA6, #C9A45C)",
                        }}
                      >
                        {getInitials(client.name)}
                      </div>
                      <div className="min-w-0">
                        <MorphLink
                          href={`/clients/${client.id}`}
                          className="block truncate font-semibold text-foreground hover:text-primary hover:underline underline-offset-4"
                        >
                          {client.name}
                        </MorphLink>
                        <div className="truncate text-xs text-muted-foreground">
                          {client.company || "Independent client"}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-xs text-foreground">
                      {client.email || "—"}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {client.phone || "—"}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      <Badge variant="secondary" className="tabular-nums">
                        {client.projectCount}
                      </Badge>
                      {client.activeProjectCount > 0 && (
                        <span className="font-mono text-[11px] text-muted-foreground">
                          ({client.activeProjectCount} active)
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="tabular-nums text-right font-medium">
                    {formatCurrency(client.billedTotal)}
                  </TableCell>
                  <TableCell className="tabular-nums text-right font-medium text-[color:var(--positive)]">
                    {formatCurrency(client.paidTotal)}
                  </TableCell>
                  <TableCell
                    className={cn(
                      "tabular-nums text-right font-semibold",
                      client.outstandingTotal > 0
                        ? "text-destructive"
                        : "text-muted-foreground"
                    )}
                  >
                    {formatCurrency(client.outstandingTotal)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1">
                      <Button asChild variant="ghost" size="sm">
                        <MorphLink href={`/clients/${client.id}`}>
                          View
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </MorphLink>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        aria-label={`Edit ${client.name}`}
                        onClick={() => {
                          setEditingClient(client);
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
                        aria-label={`Delete ${client.name}`}
                        onClick={() => setDeletingClient(client)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      <ClientFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        client={editingClient}
      />

      <DeleteClientDialog
        client={deletingClient}
        open={Boolean(deletingClient)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setDeletingClient(null);
        }}
      />
    </div>
  );
}
