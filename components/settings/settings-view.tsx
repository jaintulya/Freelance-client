"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertTriangle,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Moon,
  Palette,
  ShieldCheck,
  Sun,
  Trash2,
  User,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteAccountAction,
  updatePasswordInSettingsAction,
  type SettingsPageDataDTO,
} from "@/actions/settings";
import { PasswordStrengthChecklist } from "@/components/auth/password-checklist";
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
import { cn } from "@/lib/utils";
import {
  changePasswordSchema,
  type ChangePasswordInput,
} from "@/schemas/auth";

type ThemeChoice = "dark" | "light";

const THEME_PRESETS: Array<{
  id: ThemeChoice;
  title: string;
  subtitle: string;
  description: string;
  swatchBg: string;
  swatchCard: string;
  swatchText: string;
  swatchMuted: string;
  swatchAccent: string;
  swatchBorder: string;
}> = [
  {
    id: "dark",
    title: "Vault Dark",
    subtitle: "Obsidian & Burnished Gold",
    description:
      "Deep charcoal surfaces with warm gold callouts, high-contrast ledger figures, and rich metallic sheen.",
    swatchBg: "#0E0E10",
    swatchCard: "#161618",
    swatchText: "#F2EEE6",
    swatchMuted: "#8E8A83",
    swatchAccent: "#D9B876",
    swatchBorder: "#3A3326",
  },
  {
    id: "light",
    title: "Daylight Studio",
    subtitle: "Crisp White & Royal Sapphire",
    description:
      "Clean daylight surfaces with sharp slate typography and high-contrast royal blue accents built for bright rooms.",
    swatchBg: "#F6F8FC",
    swatchCard: "#FFFFFF",
    swatchText: "#0F172A",
    swatchMuted: "#475569",
    swatchAccent: "#1E40AF",
    swatchBorder: "#BFDBFE",
  },
];

/**
 * Application Settings page (/settings): Appearance & Theme, Security, and Account Danger Zone.
 */
export function SettingsView({
  initialData,
  initialSection = "appearance",
}: {
  initialData: SettingsPageDataDTO;
  initialSection?: "appearance" | "security";
}) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  const [hasPassword, setHasPassword] = React.useState(initialData.hasPassword);
  const [authProviders, setAuthProviders] = React.useState(
    initialData.authProviders
  );
  const [showPasswords, setShowPasswords] = React.useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = React.useState("");
  const [deletingAccount, setDeletingAccount] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    if (initialSection === "security") {
      const target = document.getElementById("settings-security");
      target?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [initialSection]);

  const activeTheme: ThemeChoice =
    mounted && resolvedTheme === "light" ? "light" : "dark";

  const passwordForm = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmNewPassword: "",
    },
  });

  const watchedNewPassword = passwordForm.watch("newPassword") ?? "";

  function applyThemeChoice(nextTheme: ThemeChoice) {
    if (nextTheme === activeTheme) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const docWithTransition =
      typeof document !== "undefined"
        ? (document as Document & {
            startViewTransition?: (cb: () => void) => void;
          })
        : null;

    if (docWithTransition?.startViewTransition && !prefersReducedMotion) {
      docWithTransition.startViewTransition(() => setTheme(nextTheme));
    } else {
      setTheme(nextTheme);
    }

    toast.success(
      nextTheme === "light"
        ? "Switched to Daylight Studio theme"
        : "Switched to Vault Dark theme"
    );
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
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_760px_460px_at_85%_4%,rgba(37,99,235,0.07),transparent_70%)] dark:bg-[radial-gradient(ellipse_760px_460px_at_85%_4%,rgba(217,184,118,0.12),transparent_70%)]"
      />

      {/* Editorial Header */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="vault-eyebrow text-primary">
            Preferences · Theme &amp; Security
          </p>
          <h1 className="mt-3 font-display text-[34px] font-light leading-[1.05] tracking-[-0.03em] text-foreground sm:text-[44px]">
            Workspace{" "}
            <em className="font-normal italic text-primary">settings.</em>
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Customize your FreelanceFlow color theme, sign-in password, and account controls.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button asChild variant="outline">
            <MorphLink href="/profile">
              <User className="h-4 w-4" />
              My Profile
            </MorphLink>
          </Button>
          <SignOutButton />
        </div>
      </header>

      {/* Appearance & Theme Selector */}
      <Card id="settings-appearance">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-2xl font-normal">
                <Palette className="h-5 w-5 text-primary" />
                Appearance &amp; Theme
              </CardTitle>
              <CardDescription className="mt-1">
                Switch between Vault Dark (obsidian + gold) and Daylight Studio (clean white + royal sapphire). Applies across every page and component.
              </CardDescription>
            </div>
            <Badge variant="outline" className="border-primary/40 text-primary">
              {activeTheme === "light" ? "Daylight Studio" : "Vault Dark"}
            </Badge>
          </div>
        </CardHeader>

        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2">
            {THEME_PRESETS.map((preset) => {
              const selected = activeTheme === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyThemeChoice(preset.id)}
                  aria-pressed={selected}
                  className={cn(
                    "group relative flex cursor-pointer flex-col gap-4 rounded-[18px] border p-4 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    selected
                      ? "border-primary bg-primary/5 shadow-[0_14px_30px_-18px_var(--accent-shadow)] ring-1 ring-primary/40"
                      : "border-border bg-background/50 hover:border-[var(--border-gold-soft)] hover:bg-card"
                  )}
                >
                  {/* Visual Mini Preview */}
                  <div
                    aria-hidden="true"
                    className="rounded-[12px] border p-3.5 transition-transform duration-200 group-hover:scale-[1.01]"
                    style={{
                      backgroundColor: preset.swatchBg,
                      borderColor: preset.swatchBorder,
                    }}
                  >
                    <div
                      className="rounded-[10px] border p-3"
                      style={{
                        backgroundColor: preset.swatchCard,
                        borderColor: preset.swatchBorder,
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="h-2.5 w-20 rounded-full"
                          style={{ backgroundColor: preset.swatchText }}
                        />
                        <span
                          className="rounded-full px-2.5 py-0.5 text-[10px] font-bold"
                          style={{
                            backgroundColor: preset.swatchAccent,
                            color: preset.id === "light" ? "#FFFFFF" : "#17140D",
                          }}
                        >
                          Active
                        </span>
                      </div>
                      <div className="mt-2.5 space-y-1.5">
                        <div
                          className="h-2 w-32 rounded-full opacity-50"
                          style={{ backgroundColor: preset.swatchMuted }}
                        />
                        <div
                          className="h-1.5 w-full overflow-hidden rounded-full opacity-25"
                          style={{ backgroundColor: preset.swatchMuted }}
                        />
                        <div
                          className="h-1.5 w-2/3 rounded-full"
                          style={{ backgroundColor: preset.swatchAccent }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Label + Description */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        {preset.id === "dark" ? (
                          <Moon className="h-4 w-4 text-primary" />
                        ) : (
                          <Sun className="h-4 w-4 text-primary" />
                        )}
                        <span className="font-display text-lg font-normal text-foreground">
                          {preset.title}
                        </span>
                      </div>
                      <p className="mt-0.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-primary">
                        {preset.subtitle}
                      </p>
                      <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                        {preset.description}
                      </p>
                    </div>

                    <span
                      className={cn(
                        "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors",
                        selected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border text-transparent"
                      )}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Password & Security */}
      <Card id="settings-security">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-2xl font-normal">
                <ShieldCheck className="h-5 w-5 text-primary" />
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
                <Badge
                  variant="outline"
                  className="border-[color:var(--positive)]/45 text-[color:var(--positive)]"
                >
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
                          placeholder="Re-enter new password"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <PasswordStrengthChecklist password={watchedNewPassword} />

              <div className="flex justify-end border-t border-border pt-5">
                <Button
                  type="submit"
                  disabled={passwordForm.formState.isSubmitting}
                >
                  {passwordForm.formState.isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving password...
                    </>
                  ) : (
                    <>
                      <KeyRound className="h-4 w-4" />
                      {hasPassword ? "Update Password" : "Set Password"}
                    </>
                  )}
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>

      {/* Danger Zone: Permanent Account Deletion */}
      <Card className="border-destructive/40 bg-destructive/5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl font-normal text-destructive">
            <AlertTriangle className="h-5 w-5" />
            Delete account permanently
          </CardTitle>
          <CardDescription>
            This permanently deletes your FreelanceFlow account along with all
            clients, projects, tasks, deliverables, payments, and activity
            history. This action cannot be undone.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleDeleteAccount}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1 space-y-1.5">
              <label
                htmlFor="delete-confirm-input"
                className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground"
              >
                Type <span className="font-bold text-destructive">DELETE</span>{" "}
                to confirm
              </label>
              <Input
                id="delete-confirm-input"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="Type DELETE"
                className="max-w-xs border-destructive/40 focus-visible:ring-destructive"
              />
            </div>

            <Button
              type="submit"
              variant="destructive"
              disabled={deletingAccount || deleteConfirmText.trim() !== "DELETE"}
              className="gap-1.5"
            >
              {deletingAccount ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Deleting...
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
    </div>
  );
}
