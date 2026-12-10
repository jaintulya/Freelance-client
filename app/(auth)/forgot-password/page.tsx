"use client";

import * as React from "react";
import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  MailCheck,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import {
  forgotPasswordResetSchema,
  type ForgotPasswordResetInput,
} from "@/schemas/auth";
import {
  requestPasswordResetOtpAction,
  resendPasswordResetOtpAction,
  verifyResetOtpAndChangePasswordAction,
} from "@/actions/auth";
import { PasswordStrengthChecklist } from "@/components/auth/password-checklist";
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
import { Skeleton } from "@/components/ui/skeleton";

const EMAIL_FORMAT_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Prevents React StrictMode double-mount in dev from calling requestPasswordResetOtpAction twice.
const autoOtpDispatchTimestamps = new Map<string, number>();

function ForgotPasswordInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const prefersReducedMotion = useReducedMotion();

  const queryEmail = (searchParams.get("email") ?? "").trim().toLowerCase();
  const hasValidQueryEmail = EMAIL_FORMAT_REGEX.test(queryEmail);

  const [status, setStatus] = React.useState<"sending" | "ready" | "blocked">(
    hasValidQueryEmail ? "sending" : "blocked"
  );
  const [cooldown, setCooldown] = React.useState(0);
  const [resending, setResending] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(
    hasValidQueryEmail
      ? null
      : "Enter your email on the Sign in page first to receive a password reset OTP."
  );
  const [showPassword, setShowPassword] = React.useState(false);

  const resetForm = useForm<ForgotPasswordResetInput>({
    resolver: zodResolver(forgotPasswordResetSchema),
    defaultValues: {
      email: queryEmail,
      otp: "",
      password: "",
      confirmPassword: "",
    },
  });

  const watchedNewPassword = resetForm.watch("password") ?? "";

  React.useEffect(() => {
    if (!hasValidQueryEmail) {
      setStatus("blocked");
      setServerError(
        "Enter your email on the Sign in page first to receive a password reset OTP."
      );
      return;
    }

    const now = Date.now();
    const lastRun = autoOtpDispatchTimestamps.get(queryEmail) ?? 0;
    if (now - lastRun < 4000) {
      return;
    }
    autoOtpDispatchTimestamps.set(queryEmail, now);

    let active = true;
    setStatus("sending");
    setServerError(null);
    resetForm.reset({
      email: queryEmail,
      otp: "",
      password: "",
      confirmPassword: "",
    });

    void requestPasswordResetOtpAction({ email: queryEmail }).then((result) => {
      if (!active) return;

      if (!result.success) {
        setServerError(result.error);
        setStatus("blocked");
        toast.error(result.error);
        return;
      }

      setCooldown(result.data.cooldownSeconds);
      setStatus("ready");
      toast.success("6-digit reset code sent", {
        description: `Valid for 5 minutes · check ${result.data.email}`,
      });
    });

    return () => {
      active = false;
    };
  }, [hasValidQueryEmail, queryEmail, resetForm]);

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  async function onResetSubmit(values: ForgotPasswordResetInput) {
    setServerError(null);
    const result = await verifyResetOtpAndChangePasswordAction({
      ...values,
      email: queryEmail,
    });

    if (!result.success) {
      setServerError(result.error);
      toast.error(result.error);
      return;
    }

    toast.success("Password updated! Please sign in.");
    router.push(result.data.redirectTo);
    router.refresh();
  }

  async function handleResend() {
    if (cooldown > 0 || resending || !hasValidQueryEmail) return;
    setServerError(null);
    setResending(true);

    try {
      const result = await resendPasswordResetOtpAction({
        email: queryEmail,
      });
      if (!result.success) {
        setServerError(result.error);
        toast.error(result.error);
        return;
      }
      setCooldown(result.data.cooldownSeconds);
      resetForm.setValue("otp", "");
      toast.success("Fresh 6-digit reset code sent (valid 5 min)");
    } finally {
      setResending(false);
    }
  }

  const lowerErr = (serverError ?? "").toLowerCase();
  const isGoogleOnly = lowerErr.includes("google sign-in");
  const isNotFound = lowerErr.includes("no account found");

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.2, 0.7, 0.2, 1] }}
      className="w-full"
    >
      <div className="vault-surface rounded-[24px] border border-[var(--border-gold-soft)] p-7 shadow-[0_28px_72px_rgba(0,0,0,0.32)] sm:p-[38px]">
        {status === "sending" ? (
          <div className="space-y-4 py-8 text-center">
            <Loader2 className="mx-auto h-7 w-7 animate-spin text-primary" />
            <div className="space-y-1.5">
              <p className="vault-eyebrow text-primary">Account recovery</p>
              <h1 className="font-display text-[28px] font-light text-foreground">
                Sending verification code...
              </h1>
              <p className="text-sm text-muted-foreground">
                Dispatching a 5-minute OTP to{" "}
                <span className="font-semibold text-foreground">
                  {queryEmail}
                </span>
                .
              </p>
            </div>
          </div>
        ) : status === "blocked" ? (
          <div className="space-y-5">
            <div className="space-y-2.5">
              <p className="vault-eyebrow text-primary">Account recovery</p>
              <h1 className="font-display text-[32px] font-light leading-[1.06] tracking-[-0.025em] text-foreground sm:text-[36px]">
                Unable to send{" "}
                <em className="font-normal italic text-primary">reset code</em>
              </h1>
            </div>

            {serverError && (
              <div
                role="alert"
                className="rounded-[14px] border border-destructive/40 bg-destructive/10 px-4 py-3.5 text-sm font-medium text-destructive"
              >
                {serverError}
              </div>
            )}

            <div className="flex flex-col gap-3 pt-1">
              <Link
                href="/login"
                className="vault-gold-sheen flex min-h-[50px] w-full items-center justify-center gap-2 rounded-[14px] bg-[linear-gradient(160deg,#E7CF98,#C9A45C)] px-6 font-sans text-[15px] font-bold text-[#17140D] shadow-[0_14px_28px_-14px_rgba(217,184,118,0.65)] transition-all hover:-translate-y-0.5"
              >
                <ArrowLeft className="h-4 w-4" />
                {isGoogleOnly
                  ? "Back to Sign in (Continue with Google)"
                  : "Back to Sign in"}
              </Link>

              {isNotFound && (
                <Link
                  href="/register"
                  className="text-center text-sm font-semibold text-primary underline underline-offset-4 hover:text-primary/80"
                >
                  Create a free account →
                </Link>
              )}
            </div>
          </div>
        ) : (
          <div>
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="vault-eyebrow text-primary">Verify &amp; reset</p>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:text-foreground"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Sign in
                </Link>
              </div>

              <h1 className="font-display text-[32px] font-light leading-[1.06] tracking-[-0.025em] text-foreground sm:text-[36px]">
                Choose a{" "}
                <em className="font-normal italic text-primary">new password</em>
              </h1>

              <div className="flex items-start gap-2.5 rounded-[14px] border border-[var(--border-gold-soft)] bg-background/60 px-3.5 py-2.5 text-[13px] text-muted-foreground">
                <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <p className="leading-relaxed">
                  Sent a 6-digit code to{" "}
                  <span className="font-semibold text-foreground">
                    {queryEmail}
                  </span>
                  . Valid for <strong className="text-foreground">5 minutes</strong>{" "}
                  (max 3 attempts).
                </p>
              </div>
            </div>

            <Form {...resetForm}>
              <form
                onSubmit={resetForm.handleSubmit(onResetSubmit)}
                className="mt-5 space-y-4"
              >
                {serverError && (
                  <div
                    role="alert"
                    className="rounded-[14px] border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
                  >
                    {serverError}
                  </div>
                )}

                <FormField
                  control={resetForm.control}
                  name="otp"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <FormLabel className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                        6-Digit OTP Code
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={6}
                          placeholder="000000"
                          className="min-h-[54px] text-center font-mono text-xl font-medium tracking-[0.45em] placeholder:tracking-[0.45em]"
                          value={field.value}
                          onChange={(e) =>
                            field.onChange(
                              e.target.value.replace(/\D/g, "").slice(0, 6)
                            )
                          }
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={resetForm.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <FormLabel className="text-[13px] font-semibold text-foreground">
                          New Password
                        </FormLabel>
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={
                            showPassword ? "Hide passwords" : "Show passwords"
                          }
                          className="text-muted-foreground transition-colors hover:text-foreground"
                        >
                          {showPassword ? (
                            <EyeOff className="h-3.5 w-3.5" />
                          ) : (
                            <Eye className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                      <FormControl>
                        <Input
                          type={showPassword ? "text" : "password"}
                          autoComplete="new-password"
                          placeholder="Create a strong password"
                          className="min-h-[48px]"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={resetForm.control}
                  name="confirmPassword"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <FormLabel className="text-[13px] font-semibold text-foreground">
                        Confirm Password
                      </FormLabel>
                      <FormControl>
                        <Input
                          type={showPassword ? "text" : "password"}
                          autoComplete="new-password"
                          placeholder="Re-enter your new password"
                          className="min-h-[48px]"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <PasswordStrengthChecklist password={watchedNewPassword} />

                <button
                  type="submit"
                  disabled={resetForm.formState.isSubmitting}
                  className="vault-gold-sheen mt-2 flex min-h-[54px] w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] bg-[linear-gradient(160deg,#E7CF98,#C9A45C)] px-6 font-sans text-[16px] font-bold text-[#17140D] shadow-[0_14px_28px_-14px_rgba(217,184,118,0.65)] transition-all hover:-translate-y-0.5 hover:shadow-[0_18px_32px_-12px_rgba(217,184,118,0.7)] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-60"
                >
                  {resetForm.formState.isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Updating password...
                    </>
                  ) : (
                    <>
                      <KeyRound className="h-4 w-4" />
                      Update password
                    </>
                  )}
                </button>
              </form>
            </Form>

            <div className="mt-5 flex items-center justify-between gap-3 rounded-[14px] border border-border bg-background/40 px-4 py-3 text-xs">
              <span className="text-muted-foreground">Need another code?</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={cooldown > 0 || resending}
                onClick={handleResend}
                className="h-8 gap-1.5 px-3 text-xs"
              >
                <RefreshCw
                  className={`h-3 w-3 ${resending ? "animate-spin" : ""}`}
                />
                {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense
      fallback={<Skeleton className="h-[520px] w-full rounded-[24px]" />}
    >
      <ForgotPasswordInner />
    </Suspense>
  );
}
