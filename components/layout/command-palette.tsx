"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  Coins,
  Command,
  Folder,
  FolderPlus,
  LayoutGrid,
  Loader2,
  Search,
  SlidersHorizontal,
  Sparkles,
  User as UserIcon,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import { toast } from "sonner";
import {
  getCommandPaletteDataAction,
  type CommandPaletteData,
} from "@/actions/search";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

const ClientFormDialog = dynamic(
  () =>
    import("@/components/clients/client-form-dialog").then(
      (mod) => mod.ClientFormDialog
    ),
  { ssr: false }
);
const PaymentFormDialog = dynamic(
  () =>
    import("@/components/payments/payment-form-dialog").then(
      (mod) => mod.PaymentFormDialog
    ),
  { ssr: false }
);
const ProjectFormDialog = dynamic(
  () =>
    import("@/components/projects/project-form-dialog").then(
      (mod) => mod.ProjectFormDialog
    ),
  { ssr: false }
);
import { isVaultSoundMuted, setVaultSoundMuted } from "@/lib/vault-sound";
import { cn, formatCurrency } from "@/lib/utils";

interface PaletteItem {
  id: string;
  group: "Actions" | "Navigate" | "Clients" | "Projects";
  label: string;
  subtitle?: string;
  keywords: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [indexData, setIndexData] = React.useState<CommandPaletteData | null>(
    null
  );
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [muted, setMuted] = React.useState(false);

  // Dialog triggers
  const [newProjectOpen, setNewProjectOpen] = React.useState(false);
  const [newPaymentOpen, setNewPaymentOpen] = React.useState(false);
  const [newClientOpen, setNewClientOpen] = React.useState(false);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await getCommandPaletteDataAction();
      if (res.success) {
        setIndexData(res.data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    setMuted(isVaultSoundMuted());
  }, []);

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => {
          const next = !prev;
          if (next) {
            setQuery("");
            setActiveIndex(0);
            void loadData();
          }
          return next;
        });
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [loadData]);

  function openPalette() {
    setQuery("");
    setActiveIndex(0);
    setOpen(true);
    void loadData();
  }

  const allItems: PaletteItem[] = React.useMemo(() => {
    const actions: PaletteItem[] = [
      {
        id: "act-new-project",
        group: "Actions",
        label: "New project",
        subtitle: "Create a project linked to a client",
        keywords: "create add project scope budget deadline",
        icon: FolderPlus,
        onSelect: () => {
          setOpen(false);
          setNewProjectOpen(true);
        },
      },
      {
        id: "act-record-payment",
        group: "Actions",
        label: "Record payment",
        subtitle: "Drop a deposit into The Vault",
        keywords: "add money log payment advance milestone final",
        icon: Coins,
        onSelect: () => {
          setOpen(false);
          setNewPaymentOpen(true);
        },
      },
      {
        id: "act-new-client",
        group: "Actions",
        label: "New client",
        subtitle: "Add a contact to your directory",
        keywords: "add create client customer studio",
        icon: UserPlus,
        onSelect: () => {
          setOpen(false);
          setNewClientOpen(true);
        },
      },
      {
        id: "act-theme-settings",
        group: "Actions",
        label: "Appearance & Theme Settings",
        subtitle: "Switch between Vault Dark and Daylight Studio themes in Settings",
        keywords: "theme dark light daylight mode appearance color settings",
        icon: SlidersHorizontal,
        onSelect: () => {
          setOpen(false);
          router.push("/settings");
        },
      },
      {
        id: "act-vaulta",
        group: "Actions",
        label: "Search with Vaulta AI (Search only)",
        subtitle: "Look up clients, project rates, paid totals & due balances",
        keywords: "ai vaulta search clients projects rates due assistant",
        icon: Sparkles,
        onSelect: () => {
          setOpen(false);
          window.dispatchEvent(new CustomEvent("open-vaulta-ai"));
        },
      },
      {
        id: "act-sound",
        group: "Actions",
        label: muted ? "Unmute Vault coin chime" : "Mute Vault coin chime",
        subtitle: "Toggle audio feedback when saving payments",
        keywords: "sound audio mute unmute chime coin",
        icon: muted ? Volume2 : VolumeX,
        onSelect: () => {
          const next = !muted;
          setMuted(next);
          setVaultSoundMuted(next);
          toast(next ? "Vault chime muted" : "Vault chime enabled");
          setOpen(false);
        },
      },
    ];

    const nav: PaletteItem[] = [
      {
        id: "nav-dashboard",
        group: "Navigate",
        label: "Dashboard",
        subtitle: "Earnings odometer, active overview & nudges",
        keywords: "home overview earnings dashboard",
        icon: LayoutGrid,
        onSelect: () => {
          setOpen(false);
          router.push("/dashboard");
        },
      },
      {
        id: "nav-clients",
        group: "Navigate",
        label: "Clients",
        subtitle: "Directory & billed balances",
        keywords: "clients directory profiles",
        icon: Users,
        onSelect: () => {
          setOpen(false);
          router.push("/clients");
        },
      },
      {
        id: "nav-projects",
        group: "Navigate",
        label: "Projects",
        subtitle: "Workspaces, Kanban boards & deliverables",
        keywords: "projects tasks milestones deliverables",
        icon: Folder,
        onSelect: () => {
          setOpen(false);
          router.push("/projects");
        },
      },
      {
        id: "nav-payments",
        group: "Navigate",
        label: "Payments",
        subtitle: "Received vs. outstanding ledger",
        keywords: "payments money invoices ledger",
        icon: Coins,
        onSelect: () => {
          setOpen(false);
          router.push("/payments");
        },
      },
      {
        id: "nav-reports",
        group: "Navigate",
        label: "Reports",
        subtitle: "Filtered analytics & CSV exports",
        keywords: "reports analytics csv export",
        icon: BarChart3,
        onSelect: () => {
          setOpen(false);
          router.push("/reports");
        },
      },
      {
        id: "nav-profile",
        group: "Navigate",
        label: "My Profile",
        subtitle: "Studio identity, services, billing currency & bio",
        keywords: "profile studio bio rate currency identity",
        icon: UserIcon,
        onSelect: () => {
          setOpen(false);
          router.push("/profile");
        },
      },
      {
        id: "nav-settings",
        group: "Navigate",
        label: "Settings & Theme",
        subtitle: "Appearance theme, password security & account controls",
        keywords: "settings theme appearance dark light password security",
        icon: SlidersHorizontal,
        onSelect: () => {
          setOpen(false);
          router.push("/settings");
        },
      },
      {
        id: "nav-design-system",
        group: "Navigate",
        label: "Design System",
        subtitle: "Vault tokens & component kit",
        keywords: "design system tokens ui kit",
        icon: Sparkles,
        onSelect: () => {
          setOpen(false);
          router.push("/design-system");
        },
      },
    ];

    const clientItems: PaletteItem[] = (indexData?.clients ?? []).map((c) => ({
      id: `cl-${c.id}`,
      group: "Clients",
      label: c.name,
      subtitle: [c.company, c.email].filter(Boolean).join(" · "),
      keywords: `${c.name} ${c.company} ${c.email}`,
      icon: Users,
      onSelect: () => {
        setOpen(false);
        router.push(`/clients/${c.id}`);
      },
    }));

    const projectItems: PaletteItem[] = (indexData?.paymentOptions ?? []).map(
      (p) => ({
        id: `pj-${p.id}`,
        group: "Projects",
        label: p.title,
        subtitle: `${p.clientCompany || p.clientName} · ${p.status} · ${formatCurrency(p.agreedAmount)}`,
        keywords: `${p.title} ${p.clientName} ${p.clientCompany} ${p.status}`,
        icon: Folder,
        onSelect: () => {
          setOpen(false);
          router.push(`/projects/${p.id}`);
        },
      })
    );

    return [...actions, ...nav, ...clientItems, ...projectItems];
  }, [indexData, muted, router]);

  const filteredItems = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return allItems.filter(
        (item) =>
          item.group === "Actions" ||
          item.group === "Navigate" ||
          item.group === "Clients" ||
          item.group === "Projects"
      ).slice(0, 18);
    }
    return allItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.subtitle?.toLowerCase().includes(q) ?? false) ||
        item.keywords.toLowerCase().includes(q)
    );
  }, [allItems, query]);

  React.useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  function handleInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (filteredItems.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % filteredItems.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex(
        (prev) => (prev - 1 + filteredItems.length) % filteredItems.length
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      filteredItems[activeIndex]?.onSelect();
    }
  }

  const grouped = React.useMemo(() => {
    const order: PaletteItem["group"][] = [
      "Actions",
      "Clients",
      "Projects",
      "Navigate",
    ];
    return order
      .map((grp) => ({
        group: grp,
        items: filteredItems.filter((item) => item.group === grp),
      }))
      .filter((entry) => entry.items.length > 0);
  }, [filteredItems]);

  return (
    <>
      <button
        type="button"
        onClick={openPalette}
        aria-label="Open command palette (Ctrl+K or Cmd+K)"
        className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-border bg-card/80 px-3 text-xs text-muted-foreground transition-colors hover:border-[color:var(--border-gold)] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Search className="h-3.5 w-3.5 text-primary" />
        <span className="hidden sm:inline">Search Vault…</span>
        <kbd className="hidden items-center gap-0.5 rounded-full border border-border bg-background/60 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground md:inline-flex">
          <Command className="h-2.5 w-2.5" />K
        </kbd>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[600px] overflow-hidden p-0">
          <DialogTitle className="sr-only">Vault Command Palette</DialogTitle>
          <DialogDescription className="sr-only">
            Search clients, projects, navigation pages, or trigger quick actions.
          </DialogDescription>

          <div className="flex items-center gap-3 border-b border-border px-5 py-3.5">
            <Search className="h-4 w-4 shrink-0 text-primary" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder="Search clients, projects, or run an action..."
              aria-label="Command search"
              className="w-full bg-transparent text-[15px] font-medium text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
            {loading && (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
            )}
          </div>

          <div
            data-lenis-prevent
            role="listbox"
            aria-label="Command palette results"
            className="max-h-[380px] overflow-y-auto p-2.5"
          >
            {filteredItems.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground">
                No matching clients, projects, or commands.
              </div>
            ) : (
              grouped.map((section) => (
                <div key={section.group} className="mb-3 last:mb-0">
                  <p className="vault-eyebrow px-3 py-1.5 text-[10px]">
                    {section.group}
                  </p>
                  <div className="space-y-0.5">
                    {section.items.map((item) => {
                      const flatIdx = filteredItems.indexOf(item);
                      const isActive = flatIdx === activeIndex;
                      const Icon = item.icon;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          onMouseEnter={() => setActiveIndex(flatIdx)}
                          onClick={item.onSelect}
                          className={cn(
                            "flex w-full cursor-pointer items-center gap-3 rounded-[14px] px-3 py-2.5 text-left transition-colors focus-visible:outline-none",
                            isActive
                              ? "bg-primary/14 text-primary"
                              : "text-foreground hover:bg-foreground/[0.04]"
                          )}
                        >
                          <div
                            className={cn(
                              "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border",
                              isActive
                                ? "border-primary/50 bg-primary/15 text-primary"
                                : "border-border bg-card text-muted-foreground"
                            )}
                          >
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold">
                              {item.label}
                            </p>
                            {item.subtitle && (
                              <p className="truncate text-xs text-muted-foreground">
                                {item.subtitle}
                              </p>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="flex items-center justify-between border-t border-border bg-background/50 px-5 py-2.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
            <span>↑↓ Navigate · Enter Select</span>
            <span>Esc Close</span>
          </div>
        </DialogContent>
      </Dialog>

      {newClientOpen && (
        <ClientFormDialog
          open={newClientOpen}
          onOpenChange={setNewClientOpen}
        />
      )}

      {newProjectOpen && (
        <ProjectFormDialog
          open={newProjectOpen}
          onOpenChange={setNewProjectOpen}
          clients={indexData?.clientOptions ?? []}
        />
      )}

      {newPaymentOpen && (
        <PaymentFormDialog
          open={newPaymentOpen}
          onOpenChange={setNewPaymentOpen}
          projects={indexData?.paymentOptions ?? []}
        />
      )}
    </>
  );
}
