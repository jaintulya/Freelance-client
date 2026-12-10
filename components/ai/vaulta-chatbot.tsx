"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowUp,
  ArrowUpRight,
  Loader2,
  MessageSquareText,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import { askVaultaAction } from "@/actions/vaulta";
import { cn } from "@/lib/utils";
import type { VaultaViewRecord } from "@/schemas/vaulta";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  highlights?: string[];
  viewRecords?: VaultaViewRecord[];
  followUps?: string[];
  isError?: boolean;
}

const STARTER_QUESTIONS = [
  "Show all my clients, projects, paid & due amounts",
  "How much total payout is due & from which clients?",
  "Any overdue tasks or upcoming deadlines this week?",
  "Kitna total earn hua aur kitna due baki hai?",
];

export function VaultaChatbot({ userName }: { userName?: string }) {
  const prefersReducedMotion = useReducedMotion();
  const [open, setOpen] = React.useState(false);
  const [input, setInput] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const listRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 100);
    return () => window.clearTimeout(t);
  }, [open]);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) {
        setOpen(false);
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
  }, [open]);

  React.useEffect(() => {
    if (!listRef.current) return;
    listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, loading, open]);

  async function sendQuestion(rawText: string) {
    const trimmed = rawText.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: trimmed,
    };

    const historyPayload = messages
      .filter((m) => !m.isError)
      .slice(-6)
      .map((m) => ({
        role: m.role,
        content: m.content,
      }));

    setMessages((prev) => [...prev, userMsg]);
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

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: res.data.answer,
          highlights: res.data.highlights,
          viewRecords: res.data.viewRecords,
          followUps: res.data.followUps,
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
            aria-label="Vaulta AI Search-Only Assistant"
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
            className="mb-3 flex h-[500px] max-h-[72vh] w-[min(410px,calc(100vw-2rem))] flex-col overflow-hidden rounded-[22px] border border-[var(--border-gold)] bg-card/95 shadow-[0_28px_72px_rgba(0,0,0,0.52)] backdrop-blur-xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-border bg-background/70 px-4 py-3.5">
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-primary/50 bg-[linear-gradient(160deg,#E7CF98,#C9A45C)] text-[#17140D] shadow-[0_6px_18px_rgba(217,184,118,0.35)]"
                >
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-[17px] font-normal leading-none text-foreground">
                      Vaulta
                    </h2>
                    <span className="inline-flex items-center gap-1 rounded-full border border-primary/35 bg-primary/10 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-primary">
                      Search Only
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                    Search clients, projects, rates &amp; due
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
                  aria-label="Close Vaulta AI search assistant"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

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
                      Hey {firstName} — I&apos;m <strong className="text-primary">Vaulta</strong>{" "}
                      <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                        (Search Only)
                      </span>
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      I&apos;m read-only for search: ask in English or Hinglish
                      to look up existing clients, project rates, paid totals,
                      remaining due, or deadlines. I won&apos;t add or modify any
                      records.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                      Quick search queries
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
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={cn(
                      "flex flex-col gap-2",
                      msg.role === "user" ? "items-end" : "items-start"
                    )}
                  >
                    <div
                      className={cn(
                        "max-w-[92%] rounded-[16px] px-3.5 py-2.5 leading-relaxed",
                        msg.role === "user"
                          ? "max-w-[85%] bg-[linear-gradient(160deg,#E7CF98,#C9A45C)] font-medium text-[#17140D]"
                          : msg.isError
                            ? "border border-destructive/40 bg-destructive/10 text-destructive"
                            : "w-full border border-border bg-background/70 text-foreground"
                      )}
                    >
                      <p className="whitespace-pre-line">{msg.content}</p>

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
                ))
              )}

              {loading && (
                <div className="inline-flex items-center gap-2 rounded-[14px] border border-border bg-background/70 px-3.5 py-2 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                  Searching your live records...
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
                placeholder="Search only (clients, projects, due)..."
                disabled={loading}
                className="min-w-0 flex-1 rounded-full border border-border bg-card/80 px-3.5 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || input.trim().length < 2}
                aria-label="Search with Vaulta"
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
        aria-label={open ? "Close Vaulta AI search" : "Open Vaulta AI search"}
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
            {open ? "Minimize" : "Search only"}
          </span>
        </span>
      </button>
    </div>
  );
}
