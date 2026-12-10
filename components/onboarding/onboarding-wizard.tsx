"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  Plus,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import {
  aiPolishOnboardingProfileAction,
  saveOnboardingProfileAction,
  type OnboardingProfileDTO,
} from "@/actions/onboarding";
import { logoutSessionAction } from "@/actions/auth";
import { onboardingSchema, type OnboardingInput } from "@/schemas/auth";
import { BrandLogo } from "@/components/layout/brand-logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const SERVICE_PRESETS = [
  "Web App Development",
  "UI/UX & Product Design",
  "Next.js & React",
  "Mobile Apps",
  "Brand Identity",
  "Landing Pages",
  "AI & Automation",
  "Design Systems",
  "API & Backend",
  "Technical Consulting",
];

const EXPERIENCE_LEVELS = [
  "Emerging (0–2 yrs)",
  "Established (2–4 yrs)",
  "Mid-Senior (3–6 yrs)",
  "Principal (7+ yrs)",
];

const CURRENCY_OPTIONS = [
  { code: "INR", label: "INR · ₹" },
  { code: "USD", label: "USD · $" },
  { code: "EUR", label: "EUR · €" },
  { code: "GBP", label: "GBP · £" },
];

interface OnboardingWizardProps {
  initialProfile: OnboardingProfileDTO;
  isEditMode?: boolean;
}

export function OnboardingWizard({
  initialProfile,
  isEditMode = false,
}: OnboardingWizardProps) {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [customService, setCustomService] = React.useState("");
  const [roughNotes, setRoughNotes] = React.useState("");
  const [aiPolishing, setAiPolishing] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await logoutSessionAction();
    } finally {
      window.location.assign("/login");
    }
  }

  const defaultExperience = EXPERIENCE_LEVELS.includes(
    initialProfile.experienceLevel
  )
    ? initialProfile.experienceLevel
    : "Mid-Senior (3–6 yrs)";

  const form = useForm<OnboardingInput>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      name: initialProfile.name || "",
      roleTitle: initialProfile.roleTitle || "Full-Stack Freelancer",
      studioName: initialProfile.studioName || "",
      services:
        initialProfile.services.length > 0 ? initialProfile.services : [],
      experienceLevel: defaultExperience,
      preferredCurrency: initialProfile.preferredCurrency || "INR",
      typicalProjectRate: initialProfile.typicalProjectRate || "",
      bio: initialProfile.bio || "",
    },
  });

  const selectedServices = form.watch("services");
  const selectedExperience = form.watch("experienceLevel");
  const selectedCurrency = form.watch("preferredCurrency");

  const allAvailableServices = React.useMemo(() => {
    const merged = [...SERVICE_PRESETS];
    for (const s of selectedServices) {
      if (!merged.some((item) => item.toLowerCase() === s.toLowerCase())) {
        merged.push(s);
      }
    }
    return merged;
  }, [selectedServices]);

  function toggleService(service: string) {
    const current = form.getValues("services");
    const exists = current.includes(service);
    if (exists) {
      form.setValue(
        "services",
        current.filter((item) => item !== service),
        { shouldValidate: true }
      );
      return;
    }
    if (current.length >= 10) {
      toast.error("Select up to 10 core services.");
      return;
    }
    form.setValue("services", [...current, service], { shouldValidate: true });
  }

  function addCustomService() {
    const cleaned = customService.trim();
    if (!cleaned) return;
    if (cleaned.length > 60) {
      toast.error("Keep service name under 60 characters.");
      return;
    }
    const current = form.getValues("services");
    if (current.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
      setCustomService("");
      return;
    }
    if (current.length >= 10) {
      toast.error("Maximum 10 services allowed.");
      return;
    }
    form.setValue("services", [...current, cleaned], { shouldValidate: true });
    setCustomService("");
  }

  async function handleAiPolish() {
    if (roughNotes.trim().length < 10) {
      toast.error(
        "Type a quick sentence about what you build first (at least 10 characters)."
      );
      return;
    }
    setAiPolishing(true);
    try {
      const result = await aiPolishOnboardingProfileAction({
        roughWorkNotes: roughNotes,
        preferredCurrency: selectedCurrency,
      });

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      form.setValue("roleTitle", result.data.roleTitle, {
        shouldValidate: true,
      });
      if (
        result.data.studioNameSuggestion &&
        !form.getValues("studioName").trim()
      ) {
        form.setValue("studioName", result.data.studioNameSuggestion, {
          shouldValidate: true,
        });
      }
      if (result.data.services.length > 0) {
        form.setValue("services", result.data.services, {
          shouldValidate: true,
        });
      }
      if (result.data.typicalProjectRate) {
        form.setValue("typicalProjectRate", result.data.typicalProjectRate, {
          shouldValidate: true,
        });
      }
      form.setValue("bio", result.data.bio, { shouldValidate: true });

      toast.success("AI draft applied", {
        description:
          "Review your title, services, and bio below before saving.",
      });
    } finally {
      setAiPolishing(false);
    }
  }

  async function onSubmit(values: OnboardingInput) {
    setServerError(null);
    const result = await saveOnboardingProfileAction(values);
    if (!result.success) {
      setServerError(result.error);
      toast.error(result.error);
      return;
    }

    toast.success(
      isEditMode
        ? "Studio profile updated"
        : "Your Vault is calibrated and ready"
    );
    router.push(result.data.redirectTo);
    router.refresh();
  }

  return (
    <div className="relative min-h-screen bg-background text-foreground">
      {/* Ambient radial gold halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_820px_540px_at_50%_0%,rgba(184,142,61,0.12),transparent_70%)] dark:bg-[radial-gradient(ellipse_860px_560px_at_50%_0%,rgba(217,184,118,0.15),transparent_72%)]"
      />

      <div className="relative mx-auto max-w-[920px] px-5 pt-7 pb-16 sm:px-8 sm:pt-10">
        {/* Top bar */}
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link
              href={isEditMode ? "/dashboard" : "/onboarding"}
              className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <BrandLogo />
            </Link>
            {(isEditMode || initialProfile.onboardingCompleted) && (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:border-[var(--border-gold-soft)] hover:text-foreground"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Dashboard
              </Link>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <button
              type="button"
              disabled={signingOut}
              onClick={() => void handleSignOut()}
              className="rounded-full border border-border px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:border-destructive/50 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            >
              {signingOut ? "Signing out..." : "Sign out"}
            </button>
          </div>
        </header>

        <motion.main
          initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, ease: [0.2, 0.7, 0.2, 1] }}
          className="mt-8 space-y-6"
        >
          {/* Editorial intro */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="vault-eyebrow text-primary">
                {isEditMode
                  ? "Studio preferences"
                  : "Step 01 · Your Vault Identity"}
              </p>
              <span className="font-mono text-[11px] text-muted-foreground">
                Signed in as {initialProfile.email}
              </span>
            </div>
            <h1 className="font-display text-[34px] font-light leading-[1.06] tracking-[-0.028em] text-foreground sm:text-[46px]">
              Tell us about the{" "}
              <em className="font-normal italic text-primary">
                work you deliver
              </em>
            </h1>
            <p className="max-w-[640px] text-[15px] leading-relaxed text-muted-foreground">
              Your craft, billing currency, and studio summary calibrate every
              AI proposal, dashboard currency label, and client profile inside
              FreelanceFlow.
            </p>
          </div>

          {/* Optional AI Bio Assist Card */}
          <section className="rounded-[20px] border border-[var(--border-gold-soft)] bg-card/60 p-5 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <div className="flex-1 space-y-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary" />
                  <label
                    htmlFor="ai-rough-notes"
                    className="font-mono text-[11px] uppercase tracking-[0.14em] text-primary"
                  >
                    Optional AI Studio Assist
                  </label>
                </div>
                <Textarea
                  id="ai-rough-notes"
                  rows={2}
                  value={roughNotes}
                  onChange={(e) => setRoughNotes(e.target.value)}
                  placeholder="Describe your freelance work in a sentence or two (e.g. I build Next.js SaaS MVPs, Stripe billing, and design systems for seed founders)"
                  className="min-h-[68px] resize-none bg-background/70"
                />
              </div>

              <Button
                type="button"
                variant="outline"
                disabled={aiPolishing}
                onClick={handleAiPolish}
                className="h-11 shrink-0 gap-2 rounded-[14px] border-[var(--border-gold-soft)] px-5 font-semibold"
              >
                {aiPolishing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    Polishing...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 text-primary" />
                    Polish with AI
                  </>
                )}
              </Button>
            </div>
          </section>

          {/* Main Onboarding Form */}
          <section className="vault-surface rounded-[24px] border border-border p-6 shadow-[0_24px_64px_rgba(0,0,0,0.28)] sm:p-9">
            <Form {...form}>
              <form
                onSubmit={form.handleSubmit(onSubmit)}
                className="space-y-7"
              >
                {serverError && (
                  <div
                    role="alert"
                    className="rounded-[14px] border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
                  >
                    {serverError}
                  </div>
                )}

                {/* Row 1: Name, Role, Studio */}
                <div className="grid gap-5 sm:grid-cols-3">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem className="space-y-2">
                        <FormLabel className="text-[13px] font-semibold">
                          Your Name
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Riya Shah"
                            className="min-h-[48px]"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="roleTitle"
                    render={({ field }) => (
                      <FormItem className="space-y-2">
                        <FormLabel className="text-[13px] font-semibold">
                          Primary Specialty
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Full-Stack Product Engineer"
                            className="min-h-[48px]"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="studioName"
                    render={({ field }) => (
                      <FormItem className="space-y-2">
                        <FormLabel className="text-[13px] font-semibold">
                          Studio / Practice{" "}
                          <span className="font-normal text-muted-foreground">
                            (optional)
                          </span>
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Shah Digital Studio"
                            className="min-h-[48px]"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {/* Row 2: Services Chips + Custom Input */}
                <FormField
                  control={form.control}
                  name="services"
                  render={() => (
                    <FormItem className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <FormLabel className="text-[13px] font-semibold">
                          Core Freelance Services
                        </FormLabel>
                        <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                          {selectedServices.length}/10 selected
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {allAvailableServices.map((service) => {
                          const active = selectedServices.includes(service);
                          return (
                            <button
                              key={service}
                              type="button"
                              onClick={() => toggleService(service)}
                              aria-pressed={active}
                              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-2 text-[13px] font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                                active
                                  ? "border-primary bg-primary/15 text-primary"
                                  : "border-border bg-background/50 text-muted-foreground hover:border-[var(--border-gold-soft)] hover:text-foreground"
                              }`}
                            >
                              {active && <Check className="h-3.5 w-3.5" />}
                              <span>{service}</span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex max-w-[420px] gap-2 pt-1">
                        <Input
                          value={customService}
                          onChange={(e) => setCustomService(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              addCustomService();
                            }
                          }}
                          placeholder="Add another specialty (e.g. Webflow)"
                          className="h-10 text-sm"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          onClick={addCustomService}
                          className="h-10 shrink-0 gap-1.5 px-3.5 text-xs"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add
                        </Button>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Row 3: Experience Level */}
                <FormField
                  control={form.control}
                  name="experienceLevel"
                  render={() => (
                    <FormItem className="space-y-3">
                      <FormLabel className="text-[13px] font-semibold">
                        Experience Level
                      </FormLabel>
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                        {EXPERIENCE_LEVELS.map((level) => {
                          const active = selectedExperience === level;
                          return (
                            <button
                              key={level}
                              type="button"
                              onClick={() =>
                                form.setValue("experienceLevel", level, {
                                  shouldValidate: true,
                                })
                              }
                              aria-pressed={active}
                              className={`cursor-pointer rounded-[14px] border px-3.5 py-3 text-left text-[13px] font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                                active
                                  ? "border-primary bg-primary/12 text-foreground shadow-[inset_0_0_0_1px_rgba(217,184,118,0.28)]"
                                  : "border-border bg-background/40 text-muted-foreground hover:border-[var(--border-gold-soft)] hover:text-foreground"
                              }`}
                            >
                              {level}
                            </button>
                          );
                        })}
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Row 4: Currency + Project Rate */}
                <div className="grid gap-5 sm:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="preferredCurrency"
                    render={() => (
                      <FormItem className="space-y-2.5">
                        <FormLabel className="text-[13px] font-semibold">
                          Primary Billing Currency
                        </FormLabel>
                        <div className="grid grid-cols-4 gap-2">
                          {CURRENCY_OPTIONS.map((currency) => {
                            const active = selectedCurrency === currency.code;
                            return (
                              <button
                                key={currency.code}
                                type="button"
                                onClick={() =>
                                  form.setValue(
                                    "preferredCurrency",
                                    currency.code,
                                    { shouldValidate: true }
                                  )
                                }
                                aria-pressed={active}
                                className={`cursor-pointer rounded-[12px] border py-2.5 font-mono text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                                  active
                                    ? "border-primary bg-primary/15 text-primary"
                                    : "border-border bg-background/40 text-muted-foreground hover:border-[var(--border-gold-soft)] hover:text-foreground"
                                }`}
                              >
                                {currency.label}
                              </button>
                            );
                          })}
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="typicalProjectRate"
                    render={({ field }) => (
                      <FormItem className="space-y-2.5">
                        <FormLabel className="text-[13px] font-semibold">
                          Typical Project Scope{" "}
                          <span className="font-normal text-muted-foreground">
                            (optional)
                          </span>
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder={
                              selectedCurrency === "INR"
                                ? "₹75,000 – ₹2,50,000 / project"
                                : "$3,000 – $9,500 / project"
                            }
                            className="min-h-[48px]"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {/* Row 5: Client-Facing Studio Bio */}
                <FormField
                  control={form.control}
                  name="bio"
                  render={({ field }) => (
                    <FormItem className="space-y-2">
                      <FormLabel className="text-[13px] font-semibold">
                        Client-Facing Studio Bio
                      </FormLabel>
                      <FormControl>
                        <Textarea
                          rows={3}
                          placeholder="Independent full-stack engineer partnering with founders to ship clean product architecture, fast React frontends, and predictable launch milestones."
                          className="min-h-[96px] resize-y"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Single Gold-Filled CTA */}
                <div className="flex flex-col-reverse items-center justify-between gap-4 border-t border-border pt-6 sm:flex-row">
                  <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                    You can update this anytime from Studio Profile
                  </p>
                  <button
                    type="submit"
                    disabled={form.formState.isSubmitting}
                    className="vault-gold-sheen flex min-h-[54px] w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] bg-[linear-gradient(160deg,#E7CF98,#C9A45C)] px-8 font-sans text-[16px] font-bold text-[#17140D] shadow-[0_14px_28px_-14px_rgba(217,184,118,0.65)] transition-all hover:-translate-y-0.5 hover:shadow-[0_18px_32px_-12px_rgba(217,184,118,0.7)] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-60 sm:w-auto"
                  >
                    {form.formState.isSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Saving vault profile...
                      </>
                    ) : (
                      <>
                        {isEditMode
                          ? "Save studio profile"
                          : "Enter your Vault workspace"}
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            </Form>
          </section>
        </motion.main>
      </div>
    </div>
  );
}
