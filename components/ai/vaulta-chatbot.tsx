"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  ArrowUp,
  ArrowUpRight,
  Check,
  CheckCircle2,
  HelpCircle,
  Info,
  Loader2,
  MessageSquareText,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  askVaultaAction,
  confirmVaultaOperationsAction,
} from "@/actions/vaulta";
import {
  playVaultCoinChime,
  unlockVaultAudio,
} from "@/lib/vault-sound";
import { cn } from "@/lib/utils";
import type {
  VaultaOperation,
  VaultaPendingActionItem,
  VaultaViewRecord,
} from "@/schemas/vaulta";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  needsClarification?: boolean;
  highlights?: string[];
  executedActions?: string[];
  viewRecords?: VaultaViewRecord[];
  followUps?: string[];
  pendingOperations?: VaultaOperation[];
  pendingActions?: VaultaPendingActionItem[];
  confirmationState?: "pending" | "executing" | "confirmed" | "cancelled";
  isError?: boolean;
}

const STARTER_QUESTIONS = [
  "Show all my clients, projects, paid & due amounts",
  "Naya client bana aur project + task add kar",
  "Pending tasks & deliverables search karo",
  "Record payment ya kisi item ko update/delete karein",
];

const SHORT_APPROVAL_RE =
  /^(yes|yeah|yep|ok|okay|confirm|ha|haan|haa|kar\s*do|kr\s*do|kardo|apply|proceed)\.?$/i;
const SHORT_CANCEL_RE =
  /^(no|nope|cancel|stop|mat\s*kar|mat\s*karo|nhi|nahi|abort)\.?$/i;

export function VaultaChatbot({ userName }: { userName?: string }) {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const [open, setOpen] = React.useState(false);
  const [infoHovered, setInfoHovered] = React.useState(false);
  const [infoPinned, setInfoPinned] = React.useState(false);
  const [input, setInput] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const listRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const showFreeTierInfo = infoHovered || infoPinned;

  React.useEffect(() => {
    if (!open) {
      setInfoHovered(false);
      setInfoPinned(false);
      return;
    }
    const t = window.setTimeout(() => inputRef.current?.focus(), 100);
    return () => window.clearTimeout(t);
  }, [open]);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) {
        if (infoPinned) {
          setInfoPinned(false);
        } else {
          setOpen(false);
        }
      }
    };
    const onOpenEvent = (e: Event) => {
      const custom = e as CustomEvent<{ preset?: string }>;
      setOpen(true);
      if (custom.detail?.preset) {
        setInput(custom.detail.preset);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("open-vaulta-ai", onOpenEvent);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("open-vaulta-ai", onOpenEvent);
    };
  }, [open, infoPinned]);

  React.useEffect(() => {
    if (!listRef.current) return;
    listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, loading, open]);

  async function handleConfirmPending(messageId: string, silentUserEcho = false) {
    const targetMsg = messages.find((m) => m.id === messageId);
    if (
      !targetMsg ||
      targetMsg.confirmationState !== "pending" ||
      !targetMsg.pendingOperations?.length
    ) {
      return;
    }

    unlockVaultAudio();
    const opsToRun = targetMsg.pendingOperations;

    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId ? { ...m, confirmationState: "executing" } : m
      )
    );
    if (!silentUserEcho) {
      setInput("");
    }
    setLoading(true);

    try {
      const res = await confirmVaultaOperationsAction({ operations: opsToRun });

      if (!res.success) {
        setMessages((prev) => [
          ...prev.map((m) =>
            m.id === messageId ? { ...m, confirmationState: "pending" as const } : m
          ),
          {
            id: `e-${Date.now()}`,
            role: "assistant",
            content: res.error,
            isError: true,
          },
        ]);
        return;
      }

      if (res.data.didRecordPayment) {
        playVaultCoinChime();
      }
      if (res.data.mutated) {
        if (res.data.executedActions?.length) {
          toast.success("Vault updated", {
            description: res.data.executedActions[0],
          });
        }
        router.refresh();
      }

      setMessages((prev) => [
        ...prev.map((m) =>
          m.id === messageId ? { ...m, confirmationState: "confirmed" as const } : m
        ),
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: res.data.answer,
          executedActions: res.data.executedActions,
          viewRecords: res.data.viewRecords,
          highlights: res.data.highlights,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleCancelPending(messageId: string, userEcho?: string) {
    setMessages((prev) => [
      ...prev.map((m) =>
        m.id === messageId && m.confirmationState === "pending"
          ? { ...m, confirmationState: "cancelled" as const }
          : m
      ),
      ...(userEcho
        ? [
            {
              id: `u-${Date.now()}`,
              role: "user" as const,
              content: userEcho,
            },
          ]
        : []),
      {
        id: `a-${Date.now() + 1}`,
        role: "assistant",
        content: "Cancelled — koi change save nahi kiya gaya.",
      },
    ]);
    if (userEcho) setInput("");
  }

  async function sendQuestion(rawText: string) {
    const trimmed = rawText.trim();
    if (!trimmed || loading) return;

    unlockVaultAudio();

    const activePending = [...messages]
      .reverse()
      .find(
        (m) =>
          m.role === "assistant" &&
          m.confirmationState === "pending" &&
          (m.pendingOperations?.length ?? 0) > 0
      );

    if (activePending) {
      if (SHORT_APPROVAL_RE.test(trimmed)) {
        setMessages((prev) => [
          ...prev,
          { id: `u-${Date.now()}`, role: "user", content: trimmed },
        ]);
        setInput("");
        await handleConfirmPending(activePending.id, true);
        return;
      }
      if (SHORT_CANCEL_RE.test(trimmed)) {
        handleCancelPending(activePending.id, trimmed);
        return;
      }
    }

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: trimmed,
    };

    const historyPayload = messages
      .filter((m) => !m.isError)
      .slice(-8)
      .map((m) => ({
        role: m.role,
        content: m.content,
      }));

    // If user asks a new query/modification instead of confirming an old card, retire pending buttons cleanly
    setMessages((prev) => [
      ...prev.map((m) =>
        m.confirmationState === "pending"
          ? { ...m, confirmationState: "cancelled" as const }
          : m
      ),
      userMsg,
    ]);
    setInput("");
    setLoading(true);

    try {
      const res = await askVaultaAction({
        question: trimmed,
        history: historyPayload,
      });

      if (!res.success) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: "assistant",
            content: res.error,
            isError: true,
          },
        ]);
        return;
      }

      const hasPending =
        (res.data.pendingOperations?.length ?? 0) > 0 &&
        (res.data.pendingActions?.length ?? 0) > 0;

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: res.data.answer,
          needsClarification: res.data.needsClarification,
          highlights: res.data.highlights,
          executedActions: res.data.executedActions,
          viewRecords: res.data.viewRecords,
          followUps: res.data.followUps,
          pendingOperations: res.data.pendingOperations,
          pendingActions: res.data.pendingActions,
          confirmationState: hasPending ? "pending" : undefined,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    void sendQuestion(input);
  }

  const firstName = (userName || "there").trim().split(/\s+/)[0] || "there";

  return (
    <div className="fixed bottom-22 right-4 z-40 md:bottom-6 md:right-6">
      <AnimatePresence>
        {open && (
          <motion.section
            key="vaulta-panel"
            aria-label="Vaulta AI Assistant"
            initial={
              prefersReducedMotion
                ? false
                : { opacity: 0, y: 16, scale: 0.96 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReducedMotion
                ? undefined
                : { opacity: 0, y: 14, scale: 0.96 }
            }
            transition={{ duration: 0.22, ease: [0.2, 0.7, 0.2, 1] }}
            className="relative mb-3 flex h-[540px] max-h-[78vh] w-[min(430px,calc(100vw-2rem))] flex-col overflow-hidden rounded-[22px] border border-[var(--border-gold)] bg-card/95 shadow-[0_28px_72px_rgba(0,0,0,0.52)] backdrop-blur-xl"
          >
            {/* Header */}
            <div className="relative z-20 flex items-center justify-between border-b border-border bg-background/85 px-4 py-3.5">
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-primary/50 bg-[linear-gradient(160deg,#E7CF98,#C9A45C)] text-[#17140D] shadow-[0_6px_18px_rgba(217,184,118,0.35)]"
                >
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h2 className="font-display text-[17px] font-normal leading-none text-foreground">
                      Vaulta
                    </h2>
                    <span className="inline-flex items-center gap-1 rounded-full border border-primary/35 bg-primary/10 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-primary">
                      Search · CRUD
                    </span>

                    {/* Free AI Tier Notice (Hover or Click) */}
                    <button
                      type="button"
                      onMouseEnter={() => setInfoHovered(true)}
                      onMouseLeave={() => setInfoHovered(false)}
                      onFocus={() => setInfoHovered(true)}
                      onBlur={() => setInfoHovered(false)}
                      onClick={() => setInfoPinned((prev) => !prev)}
                      aria-expanded={showFreeTierInfo}
                      aria-label="Free AI tier usage notice"
                      title="Free AI tier info — click or hover"
                      className={cn(
                        "inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        showFreeTierInfo
                          ? "border-primary bg-primary/20 text-primary"
                          : "border-border bg-card text-muted-foreground hover:border-primary/60 hover:text-primary"
                      )}
                    >
                      <Info className="h-3 w-3" />
                    </button>
                  </div>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                    Search, add, update &amp; delete with confirmation
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setMessages([])}
                    title="Clear chat"
                    aria-label="Clear chat"
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close Vaulta AI assistant"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Free AI Tier Info Callout */}
            <AnimatePresence>
              {showFreeTierInfo && (
                <motion.div
                  initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.16 }}
                  onMouseEnter={() => setInfoHovered(true)}
                  onMouseLeave={() => setInfoHovered(false)}
                  role="note"
                  className="absolute inset-x-3 top-[66px] z-30 rounded-[14px] border border-[color:var(--border-gold)] bg-card/98 p-3.5 text-xs shadow-[0_18px_40px_rgba(0,0,0,0.55)] backdrop-blur-md"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-primary">
                        Free AI Version Notice
                      </p>
                      <p className="leading-relaxed text-foreground">
                        Vaulta uses a <strong>free AI version</strong>, so daily
                        or per-minute rate limits or busy spikes (429/503) can
                        be reached.{" "}
                        <strong className="text-primary">
                          Don&apos;t depend completely on AI
                        </strong>{" "}
                        — you can always add, edit &amp; delete clients,
                        projects, tasks, deliverables &amp; payments directly from
                        the app pages.
                      </p>
                    </div>
                    {infoPinned && (
                      <button
                        type="button"
                        onClick={() => {
                          setInfoPinned(false);
                          setInfoHovered(false);
                        }}
                        aria-label="Dismiss AI notice"
                        className="shrink-0 cursor-pointer rounded-full p-1 text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Messages */}
            <div
              ref={listRef}
              data-lenis-prevent
              className="flex-1 space-y-3.5 overflow-y-auto px-4 py-4 text-[13.5px]"
            >
              {messages.length === 0 ? (
                <div className="space-y-4">
                  <div className="rounded-[16px] border border-[var(--border-gold-soft)] bg-background/60 p-3.5">
                    <p className="text-sm font-medium text-foreground">
                      Hey {firstName} — I&apos;m{" "}
                      <strong className="text-primary">Vaulta</strong>
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      Search anything across your ledger,{" "}
                      <strong className="text-foreground">
                        add, update, or delete
                      </strong>{" "}
                      clients, projects, tasks, deliverables &amp; payments. Every
                      change asks for your{" "}
                      <strong className="text-primary">
                        explicit confirmation
                      </strong>{" "}
                      first!
                    </p>
                  </div>

                  <div className="space-y-2">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                      Try asking or instructing
                    </p>
                    <div className="flex flex-col gap-1.5">
                      {STARTER_QUESTIONS.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => void sendQuestion(q)}
                          className="cursor-pointer rounded-[12px] border border-border bg-background/50 px-3 py-2 text-left text-xs font-medium text-foreground transition-colors hover:border-[var(--border-gold)] hover:bg-primary/10"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                messages.map((msg) => {
                  const hasDeleteAction = msg.pendingActions?.some(
                    (a) => a.actionKind === "delete"
                  );

                  return (
                    <div
                      key={msg.id}
                      className={cn(
                        "flex flex-col gap-2",
                        msg.role === "user" ? "items-end" : "items-start"
                      )}
                    >
                      <div
                        className={cn(
                          "max-w-[94%] rounded-[16px] px-3.5 py-2.5 leading-relaxed",
                          msg.role === "user"
                            ? "max-w-[85%] bg-[linear-gradient(160deg,#E7CF98,#C9A45C)] font-medium text-[#17140D]"
                            : msg.isError
                              ? "border border-destructive/40 bg-destructive/10 text-destructive"
                              : msg.needsClarification
                                ? "w-full border border-primary/50 bg-primary/5 text-foreground"
                                : "w-full border border-border bg-background/70 text-foreground"
                        )}
                      >
                        {msg.needsClarification && msg.role === "assistant" && (
                          <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-2.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.1em] text-primary">
                            <HelpCircle className="h-3 w-3" />
                            Clarification Needed
                          </div>
                        )}

                        <p className="whitespace-pre-line">{msg.content}</p>

                        {/* Mandatory Pre-Execution Confirmation Card */}
                        {msg.pendingActions && msg.pendingActions.length > 0 && (
                          <div
                            className={cn(
                              "mt-3 space-y-2.5 rounded-[14px] border p-3 text-xs",
                              hasDeleteAction
                                ? "border-destructive/50 bg-destructive/10"
                                : "border-[color:var(--border-gold)] bg-card/90"
                            )}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={cn(
                                  "inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em]",
                                  hasDeleteAction
                                    ? "text-destructive"
                                    : "text-primary"
                                )}
                              >
                                {hasDeleteAction ? (
                                  <Trash2 className="h-3.5 w-3.5" />
                                ) : (
                                  <ShieldCheck className="h-3.5 w-3.5" />
                                )}
                                Confirm Changes ({msg.pendingActions.length})
                              </span>

                              {msg.confirmationState === "confirmed" && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[color:var(--positive)]/15 px-2 py-0.5 text-[10px] font-semibold text-[color:var(--positive)]">
                                  <Check className="h-3 w-3" /> Applied
                                </span>
                              )}
                              {msg.confirmationState === "cancelled" && (
                                <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
                                  Cancelled
                                </span>
                              )}
                            </div>

                            <div className="space-y-2">
                              {msg.pendingActions.map((act, i) => (
                                <div
                                  key={i}
                                  className="rounded-lg border border-border/80 bg-background/60 p-2.5"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold text-foreground">
                                      {act.title}
                                    </span>
                                    <span
                                      className={cn(
                                        "rounded px-1.5 py-0.5 font-mono text-[9px] uppercase",
                                        act.actionKind === "delete"
                                          ? "bg-destructive/15 text-destructive"
                                          : act.actionKind === "update"
                                            ? "bg-primary/15 text-primary"
                                            : "bg-[color:var(--positive)]/15 text-[color:var(--positive)]"
                                      )}
                                    >
                                      {act.actionKind} · {act.entity}
                                    </span>
                                  </div>

                                  {act.changes.length > 0 && (
                                    <ul className="mt-1.5 space-y-0.5 text-[11px] text-muted-foreground">
                                      {act.changes.map((c, idx) => (
                                        <li key={idx}>• {c}</li>
                                      ))}
                                    </ul>
                                  )}

                                  {act.warning && (
                                    <div className="mt-1.5 flex items-start gap-1.5 rounded bg-destructive/15 px-2 py-1 text-[11px] font-medium text-destructive">
                                      <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                                      <span>{act.warning}</span>
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>

                            {(msg.confirmationState === "pending" ||
                              msg.confirmationState === "executing") && (
                              <div className="flex flex-wrap gap-2 pt-1">
                                <button
                                  type="button"
                                  disabled={
                                    loading ||
                                    msg.confirmationState === "executing"
                                  }
                                  onClick={() =>
                                    void handleConfirmPending(msg.id)
                                  }
                                  className={cn(
                                    "flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-opacity disabled:opacity-50",
                                    hasDeleteAction
                                      ? "bg-destructive text-destructive-foreground hover:opacity-90"
                                      : "bg-[linear-gradient(160deg,#E7CF98,#C9A45C)] text-[#17140D] hover:opacity-95"
                                  )}
                                >
                                  {msg.confirmationState === "executing" ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <Check className="h-3.5 w-3.5" />
                                  )}
                                  {hasDeleteAction
                                    ? "Confirm Delete"
                                    : "Confirm & Apply"}
                                </button>

                                <button
                                  type="button"
                                  disabled={
                                    loading ||
                                    msg.confirmationState === "executing"
                                  }
                                  onClick={() => handleCancelPending(msg.id)}
                                  className="cursor-pointer rounded-full border border-border bg-background/70 px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground disabled:opacity-50"
                                >
                                  Cancel
                                </button>
                              </div>
                            )}
                          </div>
                        )}

                        {msg.executedActions &&
                          msg.executedActions.length > 0 && (
                            <ul className="mt-2.5 space-y-1 rounded-[12px] border border-[color:var(--positive)]/35 bg-[color:var(--positive)]/10 px-3 py-2 text-xs text-[color:var(--positive)]">
                              {msg.executedActions.map((act, idx) => (
                                <li
                                  key={idx}
                                  className="flex items-start gap-1.5 font-medium"
                                >
                                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                  <span>{act}</span>
                                </li>
                              ))}
                            </ul>
                          )}

                        {msg.highlights && msg.highlights.length > 0 && (
                          <ul className="mt-2.5 space-y-1 border-t border-border/70 pt-2 text-xs text-muted-foreground">
                            {msg.highlights.map((item, idx) => (
                              <li key={idx} className="flex items-start gap-1.5">
                                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        )}

                        {msg.viewRecords && msg.viewRecords.length > 0 && (
                          <div className="mt-2.5 grid gap-1.5 border-t border-border/70 pt-2.5">
                            {msg.viewRecords.map((rec, idx) => {
                              const card = (
                                <div className="flex items-center justify-between gap-2 rounded-[12px] border border-border bg-card/85 px-3 py-2 transition-colors hover:border-[var(--border-gold-soft)]">
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-primary">
                                        {rec.kind}
                                      </span>
                                      <p className="truncate text-xs font-semibold text-foreground">
                                        {rec.title}
                                      </p>
                                    </div>
                                    {rec.subtitle && (
                                      <p className="truncate text-[11px] text-muted-foreground">
                                        {rec.subtitle}
                                      </p>
                                    )}
                                  </div>
                                  <div className="flex shrink-0 items-center gap-1.5">
                                    {rec.metric && (
                                      <span className="font-mono text-[11px] font-medium text-primary">
                                        {rec.metric}
                                      </span>
                                    )}
                                    {rec.href && (
                                      <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground" />
                                    )}
                                  </div>
                                </div>
                              );
                              return rec.href && rec.href.startsWith("/") ? (
                                <Link key={idx} href={rec.href}>
                                  {card}
                                </Link>
                              ) : (
                                <div key={idx}>{card}</div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {msg.followUps && msg.followUps.length > 0 && (
                        <div className="flex max-w-[92%] flex-wrap gap-1.5">
                          {msg.followUps.map((f) => (
                            <button
                              key={f}
                              type="button"
                              disabled={loading}
                              onClick={() => void sendQuestion(f)}
                              className="cursor-pointer rounded-full border border-border bg-background/40 px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:border-[var(--border-gold-soft)] hover:text-primary disabled:opacity-50"
                            >
                              {f}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}

              {loading && (
                <div className="inline-flex items-center gap-2 rounded-[14px] border border-border bg-background/70 px-3.5 py-2 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                  Working on your Vault request...
                </div>
              )}
            </div>

            {/* Composer */}
            <form
              onSubmit={handleFormSubmit}
              className="flex items-center gap-2 border-t border-border bg-background/70 px-3 py-2.5"
            >
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Search or add/update/delete anything..."
                disabled={loading}
                className="min-w-0 flex-1 rounded-full border border-border bg-card/80 px-3.5 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || input.trim().length < 1}
                aria-label="Send to Vaulta AI"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[linear-gradient(160deg,#E7CF98,#C9A45C)] text-[#17140D] shadow-[0_6px_16px_-6px_rgba(217,184,118,0.7)] transition-transform hover:scale-105 disabled:pointer-events-none disabled:opacity-45"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Floating Launcher Pill */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={open ? "Close Vaulta AI" : "Open Vaulta AI"}
        className={cn(
          "group ml-auto flex cursor-pointer items-center gap-2.5 rounded-full border px-4 py-2.5 shadow-[0_14px_34px_rgba(0,0,0,0.45)] backdrop-blur-xl transition-all hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          open
            ? "border-primary bg-card text-primary"
            : "border-[var(--border-gold)] bg-card/95 text-foreground hover:border-primary"
        )}
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[linear-gradient(160deg,#E7CF98,#C9A45C)] text-[#17140D]">
          {open ? (
            <X className="h-3.5 w-3.5" />
          ) : (
            <MessageSquareText className="h-3.5 w-3.5" />
          )}
        </span>
        <span className="text-left leading-tight">
          <span className="block text-xs font-semibold">Vaulta AI</span>
          <span className="block font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">
            {open ? "Minimize" : "Vault Copilot"}
          </span>
        </span>
      </button>
    </div>
  );
}
