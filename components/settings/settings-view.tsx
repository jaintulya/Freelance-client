"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertTriangle,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { logoutSessionAction } from "@/actions/auth";
import { saveOnboardingProfileAction } from "@/actions/onboarding";
import {
  deleteAccountAction,
  updatePasswordInSettingsAction,
  type SettingsPageDataDTO,
} from "@/actions/settings";
import { PasswordStrengthChecklist } from "@/components/auth/password-checklist";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  changePasswordSchema,
  onboardingSchema,
  type ChangePasswordInput,
  type OnboardingInput,
} from "@/schemas/auth";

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

export function SettingsView({
  initialData,
  initialTab = "profile",
}: {
  initialData: SettingsPageDataDTO;
  initialTab?: "profile" | "security";
}) {
  const router = useRouter();
  const [hasPassword, setHasPassword] = React.useState(initialData.hasPassword);
  const [authProviders, setAuthProviders] = React.useState(
    initialData.authProviders
  );
  const [customService, setCustomService] = React.useState("");
  const [showPasswords, setShowPasswords] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = React.useState("");
  const [deletingAccount, setDeletingAccount] = React.useState(false);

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

  const passwordForm = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmNewPassword: "",
    },
  });

  const selectedServices = profileForm.watch("services");
  const selectedExperience = profileForm.watch("experienceLevel");
  const selectedCurrency = profileForm.watch("preferredCurrency");
  const watchedNewPassword = passwordForm.watch("newPassword") ?? "";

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
    if (current.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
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

  async function onSavePassword(values: ChangePasswordInput) {
    if (hasPassword && !(values.currentPassword ?? "").trim()) {
      passwordForm.setError("currentPassword", {
        message: "Enter your current password to verify it is you.",
      });
      return;
    }

    const result = await updatePasswordInSettingsAction(values);
    if (!result.success) {
      toast.error(result.error);
      return;
    }

    setHasPassword(result.data.hasPassword);
    setAuthProviders(result.data.authProviders);
    passwordForm.reset({
      currentPassword: "",
      newPassword: "",
      confirmNewPassword: "",
    });
    toast.success(
      result.data.mode === "set"
        ? "Backup password set! You can now sign in with email + password too."
        : "Password updated cleanly."
    );
    router.refresh();
  }

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await logoutSessionAction();
    } finally {
      window.location.assign("/login");
    }
  }

  async function handleDeleteAccount(e: React.FormEvent) {
    e.preventDefault();
    if (deletingAccount) return;

    if (deleteConfirmText.trim() !== "DELETE") {
      toast.error("Type DELETE in uppercase to confirm account deletion.");
      return;
    }

    setDeletingAccount(true);
    try {
      const result = await deleteAccountAction({
        confirmText: deleteConfirmText.trim(),
      });
      if (!result.success) {
        toast.error(result.error);
        setDeletingAccount(false);
        return;
      }

      toast.success("Account permanently deleted.");
      window.location.assign(result.data.redirectTo);
    } catch {
      toast.error("Unable to delete account right now.");
      setDeletingAccount(false);
    }
  }

  return (
    <div className="relative space-y-7">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_760px_460px_at_85%_4%,rgba(184,142,61,0.08),transparent_70%)] dark:bg-[radial-gradient(ellipse_760px_460px_at_85%_4%,rgba(217,184,118,0.12),transparent_70%)]"
      />

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="vault-eyebrow text-primary">Account &amp; Studio</p>
          <h1 className="font-display text-[32px] font-light leading-[1.06] tracking-[-0.025em] text-foreground sm:text-[42px]">
            Profile &amp;{" "}
            <em className="font-normal italic text-primary">security</em>
          </h1>
          <p className="text-[14px] text-muted-foreground">
            Manage your freelance studio identity ({initialData.email}) and
            Vault login credentials.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          disabled={signingOut}
          onClick={() => void handleSignOut()}
          className="gap-2 border-destructive/35 text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          <LogOut className="h-4 w-4" />
          {signingOut ? "Signing out..." : "Sign out"}
        </Button>
      </header>

      <Tabs
        defaultValue={initialTab === "security" ? "security" : "profile"}
        className="space-y-6"
      >
        <TabsList>
          <TabsTrigger value="profile" className="gap-2">
            <UserCheck className="h-3.5 w-3.5" />
            Studio Profile
          </TabsTrigger>
          <TabsTrigger value="security" className="gap-2">
            <ShieldCheck className="h-3.5 w-3.5" />
            Password &amp; Security
          </TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Studio identity &amp; rates</CardTitle>
              <CardDescription>
                Used across Invoices, progress summaries, and your sidebar card.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...profileForm}>
                <form
                  onSubmit={profileForm.handleSubmit(onSaveProfile)}
                  className="space-y-6"
                >
                  <div className="grid gap-5 sm:grid-cols-3">
                    <FormField
                      control={profileForm.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Your Name</FormLabel>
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
                          <FormLabel>What do you do?</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="e.g. Web Developer, UI Designer"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={profileForm.control}
                      name="studioName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Studio / Business Name</FormLabel>
                          <FormControl>
                            <Input placeholder="Acme Studio (optional)" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={profileForm.control}
                    name="services"
                    render={() => (
                      <FormItem className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <FormLabel>Core Freelance Services</FormLabel>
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
                            placeholder="Add custom service"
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
                                  profileForm.setValue(
                                    "experienceLevel",
                                    level,
                                    { shouldValidate: true }
                                  )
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
                        "Save studio profile"
                      )}
                    </Button>
                  </div>
                </form>
              </Form>
            </CardContent>
          </Card>

          <Card className="border-destructive/35 bg-destructive/[0.03]">
            <CardHeader>
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-destructive/35 bg-destructive/10 text-destructive">
                  <AlertTriangle className="h-4 w-4" />
                </div>
                <div>
                  <CardTitle className="text-destructive">
                    Delete account permanently
                  </CardTitle>
                  <CardDescription className="mt-1">
                    Permanently erases your profile, clients, projects, tasks,
                    deliverables, payment records, and activity history. This
                    action cannot be undone.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => void handleDeleteAccount(e)}
                className="max-w-md space-y-4"
              >
                <div className="space-y-2">
                  <label
                    htmlFor="delete-confirm-input"
                    className="block font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground"
                  >
                    Type <span className="font-bold text-destructive">DELETE</span>{" "}
                    to confirm
                  </label>
                  <Input
                    id="delete-confirm-input"
                    type="text"
                    autoComplete="off"
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    placeholder="DELETE"
                    className="border-destructive/35 focus-visible:ring-destructive"
                  />
                </div>

                <Button
                  type="submit"
                  variant="destructive"
                  disabled={
                    deleteConfirmText.trim() !== "DELETE" || deletingAccount
                  }
                  className="gap-2"
                >
                  {deletingAccount ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Deleting permanently...
                    </>
                  ) : (
                    <>
                      <Trash2 className="h-4 w-4" />
                      Delete account permanently
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security" className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle>
                    {hasPassword ? "Change Vault password" : "Set a backup password"}
                  </CardTitle>
                  <CardDescription className="mt-1">
                    {hasPassword
                      ? "Verify your current password, then choose a new 8+ char password with a capital letter and number."
                      : "You signed in with Google. Set a password below (no OTP needed) if you also want to log in with email + password."}
                  </CardDescription>
                </div>

                <div className="flex flex-wrap gap-2">
                  {authProviders.includes("google") && (
                    <Badge variant="outline" className="border-primary/45 text-primary">
                      Google Sign-In
                    </Badge>
                  )}
                  {hasPassword ? (
                    <Badge variant="outline" className="border-[color:var(--positive)]/45 text-[color:var(--positive)]">
                      Password Active
                    </Badge>
                  ) : (
                    <Badge variant="outline">Google-Only (No Password)</Badge>
                  )}
                </div>
              </div>
            </CardHeader>

            <CardContent>
              <Form {...passwordForm}>
                <form
                  onSubmit={passwordForm.handleSubmit(onSavePassword)}
                  className="max-w-lg space-y-5"
                >
                  {hasPassword && (
                    <FormField
                      control={passwordForm.control}
                      name="currentPassword"
                      render={({ field }) => (
                        <FormItem>
                          <div className="flex items-center justify-between">
                            <FormLabel>Current Password</FormLabel>
                            <button
                              type="button"
                              onClick={() => setShowPasswords((prev) => !prev)}
                              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                            >
                              {showPasswords ? (
                                <>
                                  <EyeOff className="h-3.5 w-3.5" /> Hide
                                </>
                              ) : (
                                <>
                                  <Eye className="h-3.5 w-3.5" /> Show
                                </>
                              )}
                            </button>
                          </div>
                          <FormControl>
                            <Input
                              type={showPasswords ? "text" : "password"}
                              autoComplete="current-password"
                              placeholder="Enter current password"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}

                  <div className="space-y-4">
                    <FormField
                      control={passwordForm.control}
                      name="newPassword"
                      render={({ field }) => (
                        <FormItem>
                          <div className="flex items-center justify-between">
                            <FormLabel>New Password</FormLabel>
                            {!hasPassword && (
                              <button
                                type="button"
                                onClick={() => setShowPasswords((prev) => !prev)}
                                className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                                aria-label={
                                  showPasswords ? "Hide passwords" : "Show passwords"
                                }
                              >
                                {showPasswords ? (
                                  <>
                                    <EyeOff className="h-3.5 w-3.5" /> Hide
                                  </>
                                ) : (
                                  <>
                                    <Eye className="h-3.5 w-3.5" /> Show
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                          <FormControl>
                            <Input
                              type={showPasswords ? "text" : "password"}
                              autoComplete="new-password"
                              placeholder="Create a strong password"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={passwordForm.control}
                      name="confirmNewPassword"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Confirm New Password</FormLabel>
                          <FormControl>
                            <Input
                              type={showPasswords ? "text" : "password"}
                              autoComplete="new-password"
                              placeholder="Re-enter your new password"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <PasswordStrengthChecklist password={watchedNewPassword} />

                  <div className="pt-2">
                    <Button
                      type="submit"
                      disabled={passwordForm.formState.isSubmitting}
                      className="gap-2"
                    >
                      {passwordForm.formState.isSubmitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Updating...
                        </>
                      ) : (
                        <>
                          <KeyRound className="h-4 w-4" />
                          {hasPassword ? "Update password" : "Set backup password"}
                        </>
                      )}
                    </Button>
                  </div>
                </form>
              </Form>
            </CardContent>
          </Card>

          <Card className="border-destructive/35 bg-destructive/[0.03]">
            <CardHeader>
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-destructive/35 bg-destructive/10 text-destructive">
                  <AlertTriangle className="h-4 w-4" />
                </div>
                <div>
                  <CardTitle className="text-destructive">
                    Delete account permanently
                  </CardTitle>
                  <CardDescription className="mt-1">
                    Permanently erases your profile, clients, projects, tasks,
                    deliverables, payment records, and activity history. This
                    action cannot be undone.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => void handleDeleteAccount(e)}
                className="max-w-md space-y-4"
              >
                <div className="space-y-2">
                  <label
                    htmlFor="delete-confirm-input"
                    className="block font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground"
                  >
                    Type <span className="font-bold text-destructive">DELETE</span>{" "}
                    to confirm
                  </label>
                  <Input
                    id="delete-confirm-input"
                    type="text"
                    autoComplete="off"
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    placeholder="DELETE"
                    className="border-destructive/35 focus-visible:ring-destructive"
                  />
                </div>

                <Button
                  type="submit"
                  variant="destructive"
                  disabled={
                    deleteConfirmText.trim() !== "DELETE" || deletingAccount
                  }
                  className="gap-2"
                >
                  {deletingAccount ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Deleting permanently...
                    </>
                  ) : (
                    <>
                      <Trash2 className="h-4 w-4" />
                      Delete account permanently
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
