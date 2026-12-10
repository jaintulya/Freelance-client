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
  Loader2,
  MailCheck,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { registerSchema, type RegisterInput } from "@/schemas/auth";
import {
  requestRegistrationOtpAction,
  resendRegistrationOtpAction,
  verifyRegistrationOtpAction,
} from "@/actions/auth";
import { GoogleSignInButton } from "@/components/auth/google-sign-in-button";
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

export default function RegisterPage() {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const [step, setStep] = React.useState<"details" | "otp">("details");
  const [pendingEmail, setPendingEmail] = React.useState<string>("");
  const [otpCode, setOtpCode] = React.useState<string>("");
  const [cooldown, setCooldown] = React.useState<number>(0);
  const [verifyingOtp, setVerifyingOtp] = React.useState(false);
  const [resendingOtp, setResendingOtp] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [showPassword, setShowPassword] = React.useState(false);

  const form = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      roleTitle: "Freelance developer",
      password: "",
      confirmPassword: "",
    },
  });

  const watchedPassword = form.watch("password") ?? "";

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  async function onSubmitDetails(values: RegisterInput) {
    setServerError(null);
    const result = await requestRegistrationOtpAction(values);

    if (!result.success) {
      setServerError(result.error);
      toast.error(result.error);
      return;
    }

    setPendingEmail(result.data.email);
    setCooldown(result.data.cooldownSeconds);
    setOtpCode("");
    setStep("otp");
    toast.success("6-digit verification code sent", {
      description: `Valid for 5 minutes · check ${result.data.email}`,
    });
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setServerError(null);

    if (!/^\d{6}$/.test(otpCode)) {
      setServerError("Enter all 6 digits from your verification email.");
      return;
    }

    setVerifyingOtp(true);
    try {
      const result = await verifyRegistrationOtpAction({
        email: pendingEmail,
        otp: otpCode,
      });

      if (!result.success) {
        setServerError(result.error);
        toast.error(result.error);
        return;
      }

      toast.success("Email verified! Let's personalize your studio.");
      router.push(result.data.redirectTo);
      router.refresh();
    } finally {
      setVerifyingOtp(false);
    }
  }

  async function handleResendOtp() {
    if (cooldown > 0 || resendingOtp || !pendingEmail) return;
    setServerError(null);
    setResendingOtp(true);

    try {
      const result = await resendRegistrationOtpAction({
        email: pendingEmail,
      });
      if (!result.success) {
        setServerError(result.error);
        toast.error(result.error);
        return;
      }
      setCooldown(result.data.cooldownSeconds);
      setOtpCode("");
      toast.success("Fresh 6-digit verification code sent (valid 5 min)");
    } finally {
      setResendingOtp(false);
    }
  }

  const lowerErr = (serverError ?? "").toLowerCase();
  const alreadyExistsError = lowerErr.includes("already registered");

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.2, 0.7, 0.2, 1] }}
      className="w-full"
    >
      <div className="vault-surface rounded-[24px] border border-[var(--border-gold-soft)] p-7 shadow-[0_28px_72px_rgba(0,0,0,0.32)] sm:p-[38px]">
        <AnimatePresence mode="wait">
          {step === "details" ? (
            <motion.div
              key="register-details"
              initial={prefersReducedMotion ? false : { opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, x: -12 }}
              transition={{ duration: 0.24 }}
            >
              <div className="space-y-2.5">
                <p className="vault-eyebrow text-primary">New studio account</p>
                <h1 className="font-display text-[32px] font-light leading-[1.06] tracking-[-0.025em] text-foreground sm:text-[36px]">
                  Open your{" "}
                  <em className="font-normal italic text-primary">
                    private vault
                  </em>
                </h1>
              </div>

              <div className="mt-5 space-y-4">
                <GoogleSignInButton
                  mode="signup"
                  onErrorMessage={setServerError}
                />

                <div className="flex items-center gap-3">
                  <span className="h-px flex-1 bg-border" />
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                    or verify with email OTP
                  </span>
                  <span className="h-px flex-1 bg-border" />
                </div>
              </div>

              <Form {...form}>
                <form
                  onSubmit={form.handleSubmit(onSubmitDetails)}
                  className="mt-4 space-y-4"
                >
                  {serverError && (
                    <div
                      role="alert"
                      className="space-y-1.5 rounded-[14px] border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
                    >
                      <p>{serverError}</p>
                      {alreadyExistsError && (
                        <div className="flex flex-wrap gap-3 pt-0.5 text-xs font-semibold">
                          <Link
                            href="/login"
                            className="underline underline-offset-4 hover:opacity-80"
                          >
                            Go to Sign in →
                          </Link>
                          {!lowerErr.includes("google") && (
                            <Link
                              href="/forgot-password"
                              className="underline underline-offset-4 hover:opacity-80"
                            >
                              Forgot password? →
                            </Link>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem className="space-y-1.5">
                          <FormLabel className="text-[13px] font-semibold text-foreground">
                            Full Name
                          </FormLabel>
                          <FormControl>
                            <Input
                              autoComplete="name"
                              placeholder="Tulya Jain"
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
                        <FormItem className="space-y-1.5">
                          <FormLabel className="text-[13px] font-semibold text-foreground">
                            Specialty
                          </FormLabel>
                          <FormControl>
                            <Input
                              placeholder="Product Designer"
                              className="min-h-[48px]"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem className="space-y-1.5">
                        <FormLabel className="text-[13px] font-semibold text-foreground">
                          Work Email
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="email"
                            autoComplete="email"
                            placeholder="you@studio.com"
                            className="min-h-[48px]"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="password"
                      render={({ field }) => (
                        <FormItem className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <FormLabel className="text-[13px] font-semibold text-foreground">
                              Password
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
                      control={form.control}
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

                  <PasswordStrengthChecklist password={watchedPassword} />

                  <button
                    type="submit"
                    disabled={form.formState.isSubmitting}
                    className="vault-gold-sheen mt-2 flex min-h-[54px] w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] bg-[linear-gradient(160deg,#E7CF98,#C9A45C)] px-6 font-sans text-[16px] font-bold text-[#17140D] shadow-[0_14px_28px_-14px_rgba(217,184,118,0.65)] transition-all hover:-translate-y-0.5 hover:shadow-[0_18px_32px_-12px_rgba(217,184,118,0.7)] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-60"
                  >
                    {form.formState.isSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Sending 6-digit code...
                      </>
                    ) : (
                      <>
                        Continue &amp; send code
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </form>
              </Form>

              <p className="mt-5 text-[14px] text-muted-foreground">
                Already have an account?{" "}
                <Link
                  href="/login"
                  className="font-semibold text-primary underline underline-offset-4 transition-colors hover:text-primary/80"
                >
                  Sign in
                </Link>
              </p>
            </motion.div>
          ) : (
            <motion.div
              key="register-otp"
              initial={prefersReducedMotion ? false : { opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, x: 14 }}
              transition={{ duration: 0.24 }}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="vault-eyebrow text-primary">
                    Email verification
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setServerError(null);
                      setStep("details");
                    }}
                    className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:text-foreground"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Edit email
                  </button>
                </div>

                <h1 className="font-display text-[32px] font-light leading-[1.06] tracking-[-0.025em] text-foreground sm:text-[36px]">
                  Confirm your{" "}
                  <em className="font-normal italic text-primary">
                    email code
                  </em>
                </h1>

                <div className="flex items-start gap-2.5 rounded-[14px] border border-[var(--border-gold-soft)] bg-background/60 px-3.5 py-2.5 text-[13px] text-muted-foreground">
                  <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <p className="leading-relaxed">
                    Sent a 6-digit code to{" "}
                    <span className="font-semibold text-foreground">
                      {pendingEmail}
                    </span>
                    . Valid for <strong className="text-foreground">5 minutes</strong> (max 3 attempts).
                  </p>
                </div>
              </div>

              <form onSubmit={handleVerifyOtp} className="mt-6 space-y-5">
                {serverError && (
                  <div
                    role="alert"
                    className="rounded-[14px] border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
                  >
                    {serverError}
                  </div>
                )}

                <div className="space-y-2">
                  <label
                    htmlFor="otp-code-input"
                    className="block font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground"
                  >
                    6-Digit Verification Code
                  </label>
                  <Input
                    id="otp-code-input"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoFocus
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) =>
                      setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    placeholder="000000"
                    className="min-h-[60px] text-center font-mono text-2xl font-medium tracking-[0.48em] placeholder:tracking-[0.48em]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={verifyingOtp || otpCode.length < 6}
                  className="vault-gold-sheen flex min-h-[54px] w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] bg-[linear-gradient(160deg,#E7CF98,#C9A45C)] px-6 font-sans text-[16px] font-bold text-[#17140D] shadow-[0_14px_28px_-14px_rgba(217,184,118,0.65)] transition-all hover:-translate-y-0.5 hover:shadow-[0_18px_32px_-12px_rgba(217,184,118,0.7)] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-60"
                >
                  {verifyingOtp ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Verifying vault access...
                    </>
                  ) : (
                    <>
                      Verify &amp; open vault
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>

              <div className="mt-5 flex items-center justify-between gap-3 rounded-[14px] border border-border bg-background/40 px-4 py-3 text-xs">
                <span className="text-muted-foreground">
                  Didn&apos;t receive the email?
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={cooldown > 0 || resendingOtp}
                  onClick={handleResendOtp}
                  className="h-8 gap-1.5 px-3 text-xs"
                >
                  <RefreshCw
                    className={`h-3 w-3 ${resendingOtp ? "animate-spin" : ""}`}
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
