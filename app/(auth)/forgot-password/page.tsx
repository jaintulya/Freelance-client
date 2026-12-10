"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  MailCheck,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import {
  forgotPasswordRequestSchema,
  forgotPasswordResetSchema,
  type ForgotPasswordRequestInput,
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

export default function ForgotPasswordPage() {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const [step, setStep] = React.useState<"email" | "reset">("email");
  const [targetEmail, setTargetEmail] = React.useState("");
  const [cooldown, setCooldown] = React.useState(0);
  const [resending, setResending] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [showPassword, setShowPassword] = React.useState(false);

  const emailForm = useForm<ForgotPasswordRequestInput>({
    resolver: zodResolver(forgotPasswordRequestSchema),
    defaultValues: { email: "" },
  });

  const resetForm = useForm<ForgotPasswordResetInput>({
    resolver: zodResolver(forgotPasswordResetSchema),
    defaultValues: {
      email: "",
      otp: "",
      password: "",
      confirmPassword: "",
    },
  });

  const watchedNewPassword = resetForm.watch("password") ?? "";

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  async function onRequestOtp(values: ForgotPasswordRequestInput) {
    setServerError(null);
    const result = await requestPasswordResetOtpAction(values);

    if (!result.success) {
      setServerError(result.error);
      toast.error(result.error);
      return;
    }

    setTargetEmail(result.data.email);
    setCooldown(result.data.cooldownSeconds);
    resetForm.reset({
      email: result.data.email,
      otp: "",
      password: "",
      confirmPassword: "",
    });
    setStep("reset");
    toast.success("6-digit reset code sent", {
      description: `Valid for 5 minutes · check ${result.data.email}`,
    });
  }

  async function onResetSubmit(values: ForgotPasswordResetInput) {
    setServerError(null);
    const result = await verifyResetOtpAndChangePasswordAction({
      ...values,
      email: targetEmail,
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
    if (cooldown > 0 || resending || !targetEmail) return;
    setServerError(null);
    setResending(true);

    try {
      const result = await resendPasswordResetOtpAction({
        email: targetEmail,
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
        <AnimatePresence mode="wait">
          {step === "email" ? (
            <motion.div
              key="forgot-email"
              initial={prefersReducedMotion ? false : { opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, x: -12 }}
              transition={{ duration: 0.24 }}
            >
              <div className="space-y-2.5">
                <p className="vault-eyebrow text-primary">Account recovery</p>
                <h1 className="font-display text-[32px] font-light leading-[1.06] tracking-[-0.025em] text-foreground sm:text-[36px]">
                  Reset your{" "}
                  <em className="font-normal italic text-primary">password</em>
                </h1>
                <p className="text-[14px] leading-relaxed text-muted-foreground">
                  Enter your registered email to receive a 6-digit reset code
                  valid for 5 minutes.
                </p>
              </div>

              <Form {...emailForm}>
                <form
                  onSubmit={emailForm.handleSubmit(onRequestOtp)}
                  className="mt-6 space-y-5"
                >
                  {serverError && (
                    <div
                      role="alert"
                      className="space-y-1.5 rounded-[14px] border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
                    >
                      <p>{serverError}</p>
                      {isGoogleOnly && (
                        <Link
                          href="/login"
                          className="inline-block text-xs font-semibold underline underline-offset-4 hover:opacity-80"
                        >
                          Back to Sign in (Continue with Google) →
                        </Link>
                      )}
                      {isNotFound && (
                        <Link
                          href="/register"
                          className="inline-block text-xs font-semibold underline underline-offset-4 hover:opacity-80"
                        >
                          Create a free account →
                        </Link>
                      )}
                    </div>
                  )}

                  <FormField
                    control={emailForm.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem className="space-y-2">
                        <FormLabel className="text-[14px] font-semibold text-foreground">
                          Registered Email
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="email"
                            autoComplete="email"
                            placeholder="you@studio.com"
                            className="min-h-[52px]"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <button
                    type="submit"
                    disabled={emailForm.formState.isSubmitting}
                    className="vault-gold-sheen flex min-h-[54px] w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] bg-[linear-gradient(160deg,#E7CF98,#C9A45C)] px-6 font-sans text-[16px] font-bold text-[#17140D] shadow-[0_14px_28px_-14px_rgba(217,184,118,0.65)] transition-all hover:-translate-y-0.5 hover:shadow-[0_18px_32px_-12px_rgba(217,184,118,0.7)] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-60"
                  >
                    {emailForm.formState.isSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Sending reset code...
                      </>
                    ) : (
                      <>
                        Send 6-digit OTP
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </form>
              </Form>

              <p className="mt-6 text-[14px] text-muted-foreground">
                Remembered your password?{" "}
                <Link
                  href="/login"
                  className="font-semibold text-primary underline underline-offset-4 transition-colors hover:text-primary/80"
                >
                  Back to Sign in
                </Link>
              </p>
            </motion.div>
          ) : (
            <motion.div
              key="forgot-reset"
              initial={prefersReducedMotion ? false : { opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, x: 14 }}
              transition={{ duration: 0.24 }}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="vault-eyebrow text-primary">Verify &amp; reset</p>
                  <button
                    type="button"
                    onClick={() => {
                      setServerError(null);
                      setStep("email");
                    }}
                    className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:text-foreground"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Change email
                  </button>
                </div>

                <h1 className="font-display text-[32px] font-light leading-[1.06] tracking-[-0.025em] text-foreground sm:text-[36px]">
                  Choose a{" "}
                  <em className="font-normal italic text-primary">
                    new password
                  </em>
                </h1>

                <div className="flex items-start gap-2.5 rounded-[14px] border border-[var(--border-gold-soft)] bg-background/60 px-3.5 py-2.5 text-[13px] text-muted-foreground">
                  <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <p className="leading-relaxed">
                    Sent a 6-digit code to{" "}
                    <span className="font-semibold text-foreground">
                      {targetEmail}
                    </span>
                    . Valid for <strong className="text-foreground">5 minutes</strong> (max 3 attempts).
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

                  <div className="grid gap-4 sm:grid-cols-2">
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
                                showPassword
                                  ? "Hide passwords"
                                  : "Show passwords"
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
                              placeholder="8+ chars, A–Z, 0–9"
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
                            Confirm
                          </FormLabel>
                          <FormControl>
                            <Input
                              type={showPassword ? "text" : "password"}
                              autoComplete="new-password"
                              placeholder="Re-enter"
                              className="min-h-[48px]"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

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
                <span className="text-muted-foreground">
                  Need another code?
                </span>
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
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
