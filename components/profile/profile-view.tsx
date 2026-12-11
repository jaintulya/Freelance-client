"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Check,
  Loader2,
  Plus,
  Settings,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { saveOnboardingProfileAction } from "@/actions/onboarding";
import type { SettingsPageDataDTO } from "@/actions/settings";
import { MorphLink } from "@/components/layout/morph-link";
import { SignOutButton } from "@/components/layout/sign-out-button";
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
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { getInitials } from "@/lib/utils";
import { onboardingSchema, type OnboardingInput } from "@/schemas/auth";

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

/**
 * Freelancer Identity & Studio Profile editor at /profile.
 */
export function ProfileView({
  initialData,
}: {
  initialData: SettingsPageDataDTO;
}) {
  const router = useRouter();
  const [customService, setCustomService] = React.useState("");

  const defaultExperience = EXPERIENCE_LEVELS.includes(
    initialData.experienceLevel
  )
    ? initialData.experienceLevel
    : "Mid-Senior (3–6 yrs)";

  const profileForm = useForm<OnboardingInput>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      name: initialData.name || "",
      roleTitle: initialData.roleTitle || "",
      studioName: initialData.studioName || "",
      services: initialData.services ?? [],
      experienceLevel: defaultExperience,
      preferredCurrency: initialData.preferredCurrency || "INR",
      typicalProjectRate: initialData.typicalProjectRate || "",
      bio: initialData.bio || "",
    },
  });

  const watchedName = profileForm.watch("name") || initialData.name;
  const watchedRole = profileForm.watch("roleTitle") || initialData.roleTitle;
  const watchedStudio = profileForm.watch("studioName");
  const selectedServices = profileForm.watch("services");
  const selectedExperience = profileForm.watch("experienceLevel");
  const selectedCurrency = profileForm.watch("preferredCurrency");

  const allAvailableServices = React.useMemo(() => {
    const merged = [...SERVICE_PRESETS];
    for (const service of selectedServices) {
      if (!merged.some((item) => item.toLowerCase() === service.toLowerCase())) {
        merged.push(service);
      }
    }
    return merged;
  }, [selectedServices]);

  function toggleService(service: string) {
    const current = profileForm.getValues("services");
    if (current.includes(service)) {
      profileForm.setValue(
        "services",
        current.filter((item) => item !== service),
        { shouldValidate: true }
      );
      return;
    }
    if (current.length >= 10) {
      toast.error("Maximum 10 core services allowed.");
      return;
    }
    profileForm.setValue("services", [...current, service], {
      shouldValidate: true,
    });
  }

  function addCustomService() {
    const cleaned = customService.trim();
    if (!cleaned) return;
    if (cleaned.length > 60) {
      toast.error("Keep service name under 60 characters.");
      return;
    }
    const current = profileForm.getValues("services");
    if (current.some((item) => item.toLowerCase() === cleaned.toLowerCase())) {
      setCustomService("");
      return;
    }
    if (current.length >= 10) {
      toast.error("Maximum 10 services allowed.");
      return;
    }
    profileForm.setValue("services", [...current, cleaned], {
      shouldValidate: true,
    });
    setCustomService("");
  }

  async function onSaveProfile(values: OnboardingInput) {
    const result = await saveOnboardingProfileAction(values);
    if (!result.success) {
      toast.error(result.error);
      return;
    }

    toast.success("Studio profile updated");
    router.refresh();
  }

  return (
    <div className="relative space-y-7">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_760px_460px_at_85%_4%,rgba(37,99,235,0.07),transparent_70%)] dark:bg-[radial-gradient(ellipse_760px_460px_at_85%_4%,rgba(217,184,118,0.12),transparent_70%)]"
      />

      {/* Editorial Header */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="vault-eyebrow text-primary">
            Identity &amp; Positioning · Freelancer Profile
          </p>
          <h1 className="mt-3 font-display text-[34px] font-light leading-[1.05] tracking-[-0.03em] text-foreground sm:text-[44px]">
            Your studio{" "}
            <em className="font-normal italic text-primary">profile.</em>
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Manage how your freelance studio appears across your ledger, dashboard, and client invoices.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button asChild variant="outline">
            <MorphLink href="/settings">
              <Settings className="h-4 w-4" />
              Settings &amp; Theme
            </MorphLink>
          </Button>
          <SignOutButton />
        </div>
      </header>

      {/* Identity Overview Banner */}
      <Card variant="hero" className="p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div
              aria-hidden="true"
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[image:var(--surface-gold)] font-display text-2xl font-medium text-primary-foreground shadow-sm"
            >
              {getInitials(watchedName || "FF")}
            </div>
            <div className="min-w-0 space-y-1">
              <h2 className="truncate font-display text-2xl font-normal leading-tight text-foreground">
                {watchedName || "Independent Freelancer"}
              </h2>
              <p className="truncate text-sm text-muted-foreground">
                {watchedRole || "Freelance specialist"}
                {watchedStudio ? ` · ${watchedStudio}` : ""}
              </p>
              <p className="truncate font-mono text-xs text-muted-foreground">
                {initialData.email}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {initialData.authProviders.includes("google") && (
              <Badge variant="outline" className="border-primary/45 text-primary">
                Google Sign-In
              </Badge>
            )}
            {initialData.hasPassword ? (
              <Badge
                variant="outline"
                className="border-[color:var(--positive)]/45 text-[color:var(--positive)]"
              >
                Password Active
              </Badge>
            ) : (
              <Badge variant="outline">Google-Only Account</Badge>
            )}
          </div>
        </div>
      </Card>

      {/* Studio Profile Editor */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-2xl font-normal">
            <UserCheck className="h-5 w-5 text-primary" />
            Studio Details &amp; Services
          </CardTitle>
          <CardDescription>
            Signed in as{" "}
            <span className="font-mono text-foreground">{initialData.email}</span>
            . Keep your freelance positioning, billing currency, and services current.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...profileForm}>
            <form
              onSubmit={profileForm.handleSubmit(onSaveProfile)}
              className="space-y-6"
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <FormField
                  control={profileForm.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full Name</FormLabel>
                      <FormControl>
                        <Input placeholder="Alex Morgan" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={profileForm.control}
                  name="roleTitle"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Your Craft / Role Title</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Full-Stack Product Engineer"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={profileForm.control}
                name="studioName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Studio / Business Name (optional)</FormLabel>
                    <FormControl>
                      <Input placeholder="Northbound Studio" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={profileForm.control}
                name="services"
                render={() => (
                  <FormItem className="space-y-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <FormLabel>Services You Offer</FormLabel>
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
                            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-2 text-[13px] font-medium transition-all ${
                              active
                                ? "border-primary bg-primary/15 text-primary"
                                : "border-border bg-background/50 text-muted-foreground hover:border-[var(--border-gold-soft)] hover:text-foreground"
                            }`}
                          >
                            {active && <Check className="h-3.5 w-3.5" />}
                            {service}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex gap-2 pt-1">
                      <Input
                        value={customService}
                        onChange={(e) => setCustomService(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addCustomService();
                          }
                        }}
                        placeholder="Add custom service (e.g. Shopify Headless)..."
                        className="h-10 max-w-sm"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={addCustomService}
                        className="h-10 gap-1"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add
                      </Button>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={profileForm.control}
                name="experienceLevel"
                render={() => (
                  <FormItem className="space-y-3">
                    <FormLabel>Experience Level</FormLabel>
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      {EXPERIENCE_LEVELS.map((level) => {
                        const active = selectedExperience === level;
                        return (
                          <button
                            key={level}
                            type="button"
                            onClick={() =>
                              profileForm.setValue("experienceLevel", level, {
                                shouldValidate: true,
                              })
                            }
                            aria-pressed={active}
                            className={`cursor-pointer rounded-[14px] border px-3.5 py-3 text-left text-[13px] font-medium transition-all ${
                              active
                                ? "border-primary bg-primary/12 text-foreground"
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

              <div className="grid gap-5 sm:grid-cols-2">
                <FormField
                  control={profileForm.control}
                  name="preferredCurrency"
                  render={() => (
                    <FormItem className="space-y-2.5">
                      <FormLabel>Preferred Billing Currency</FormLabel>
                      <div className="grid grid-cols-4 gap-2">
                        {CURRENCY_OPTIONS.map((currency) => {
                          const active = selectedCurrency === currency.code;
                          return (
                            <button
                              key={currency.code}
                              type="button"
                              onClick={() =>
                                profileForm.setValue(
                                  "preferredCurrency",
                                  currency.code,
                                  { shouldValidate: true }
                                )
                              }
                              aria-pressed={active}
                              className={`cursor-pointer rounded-[12px] border py-2.5 font-mono text-xs font-medium transition-all ${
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
                  control={profileForm.control}
                  name="typicalProjectRate"
                  render={({ field }) => (
                    <FormItem className="space-y-2.5">
                      <FormLabel>Typical Project Rate</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="₹75,000 – ₹2,50,000 / project"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={profileForm.control}
                name="bio"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Client-Facing Studio Bio</FormLabel>
                    <FormControl>
                      <Textarea rows={3} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex justify-end border-t border-border pt-5">
                <Button
                  type="submit"
                  disabled={profileForm.formState.isSubmitting}
                >
                  {profileForm.formState.isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving profile...
                    </>
                  ) : (
                    "Save Profile Changes"
                  )}
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
