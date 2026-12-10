"use client";

import * as React from "react";
import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { loginSchema, type LoginInput } from "@/schemas/auth";
import { loginAction, logoutSessionAction } from "@/actions/auth";
import { GoogleSignInButton } from "@/components/auth/google-sign-in-button";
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

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const prefersReducedMotion = useReducedMotion();
  const rawCallback = searchParams.get("callbackUrl") || "/dashboard";
  const isStale = searchParams.get("stale") === "1";
  const justReset = searchParams.get("reset") === "1";
  const justDeleted = searchParams.get("deleted") === "1";
  const safeCallbackUrl =
    rawCallback.startsWith("/") &&
    !rawCallback.startsWith("//") &&
    !rawCallback.startsWith("/onboarding")
      ? rawCallback
      : "/dashboard";
  const callbackUrl = safeCallbackUrl;
  const [serverError, setServerError] = React.useState<string | null>(
    isStale ? "Your previous session expired. Please sign in again." : null
  );
  const [showPassword, setShowPassword] = React.useState(false);

  React.useEffect(() => {
    if (!isStale) return;
    void logoutSessionAction();
  }, [isStale]);

  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const watchedEmail = (form.watch("email") ?? "").trim();
  const hasValidEmail = EMAIL_FORMAT_REGEX.test(watchedEmail);

  function handleForgotPasswordClick() {
    if (!watchedEmail) {
      form.setError("email", {
        type: "manual",
        message: "Enter your email first to send a password reset code.",
      });
      form.setFocus("email");
      toast.error("Enter your email address first.");
      return;
    }

    if (!hasValidEmail) {
      form.setError("email", {
        type: "manual",
        message: "Enter a valid email address first.",
      });
      form.setFocus("email");
      toast.error("Enter a valid email address first.");
      return;
    }

    router.push(
      `/forgot-password?email=${encodeURIComponent(watchedEmail.toLowerCase())}`
    );
  }

  async function onSubmit(values: LoginInput) {
    setServerError(null);
    const result = await loginAction(values);

    if (!result.success) {
      setServerError(result.error);
      toast.error(result.error);
      return;
    }

    const destination =
      result.data.redirectTo === "/onboarding" ? "/onboarding" : callbackUrl;

    toast.success("Welcome back to FreelanceFlow");
    window.location.assign(destination);
  }

  const lowerErr = (serverError ?? "").toLowerCase();
  const showRegisterHint = lowerErr.includes("no account found");
  const showResetHint =
    lowerErr.includes("locked") || lowerErr.includes("incorrect password");

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.2, 0.7, 0.2, 1] }}
      className="w-full"
    >
      <div className="vault-surface rounded-[24px] border border-[var(--border-gold-soft)] p-7 shadow-[0_28px_72px_rgba(0,0,0,0.32)] sm:p-[38px]">
        <div className="space-y-2.5">
          <p className="vault-eyebrow text-primary">Welcome back</p>
          <h1 className="font-display text-[32px] font-light leading-[1.06] tracking-[-0.025em] text-foreground sm:text-[38px]">
            Sign in to your{" "}
            <em className="font-normal italic text-primary">workspace</em>
          </h1>
        </div>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="mt-6 space-y-5"
          >
            {justDeleted && !serverError && (
              <div
                role="status"
                className="flex items-center gap-2.5 rounded-[14px] border border-[var(--border-gold-soft)] bg-background/60 px-4 py-3 text-sm font-medium text-muted-foreground"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                <span>
                  Your account and workspace data have been permanently deleted.
                </span>
              </div>
            )}

            {justReset && !serverError && (
              <div
                role="status"
                className="flex items-center gap-2.5 rounded-[14px] border border-[color:var(--positive)]/40 bg-[color:var(--positive)]/10 px-4 py-3 text-sm font-medium text-[color:var(--positive)]"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  Password updated successfully. Sign in with your new password.
                </span>
              </div>
            )}

            {serverError && (
              <div
                role="alert"
                className="space-y-1.5 rounded-[14px] border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
              >
                <p>{serverError}</p>
                {showRegisterHint && (
                  <Link
                    href="/register"
                    className="inline-block text-xs font-semibold underline underline-offset-4 hover:opacity-80"
                  >
                    Create a free account →
                  </Link>
                )}
                {showResetHint && (
                  <button
                    type="button"
                    onClick={handleForgotPasswordClick}
                    className="inline-block cursor-pointer text-left text-xs font-semibold underline underline-offset-4 hover:opacity-80"
                  >
                    Forgot password? Reset via 6-digit OTP →
                  </button>
                )}
              </div>
            )}

            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem className="space-y-2">
                  <FormLabel className="text-[14px] font-semibold text-foreground">
                    Email
                  </FormLabel>
                  <FormControl>
                    <Input
                      type="email"
                      autoComplete="email"
                      placeholder="name@example.com"
                      className="min-h-[52px]"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem className="space-y-2">
                  <div className="flex items-center justify-between">
                    <FormLabel className="text-[14px] font-semibold text-foreground">
                      Password
                    </FormLabel>
                    <button
                      type="button"
                      onClick={handleForgotPasswordClick}
                      aria-disabled={!hasValidEmail}
                      title={
                        hasValidEmail
                          ? `Send reset OTP to ${watchedEmail}`
                          : "Enter your email above first"
                      }
                      className={`text-[13px] underline underline-offset-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        hasValidEmail
                          ? "cursor-pointer text-muted-foreground hover:text-primary"
                          : "cursor-not-allowed text-muted-foreground/45"
                      }`}
                    >
                      Forgot password?
                    </button>
                  </div>
                  <FormControl>
                    <div className="relative">
                      <Input
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        placeholder="Your password"
                        className="min-h-[52px] pr-11"
                        {...field}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <button
              type="submit"
              disabled={form.formState.isSubmitting}
              className="vault-gold-sheen flex min-h-[54px] w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] bg-[linear-gradient(160deg,#E7CF98,#C9A45C)] px-6 font-sans text-[16px] font-bold text-[#17140D] shadow-[0_14px_28px_-14px_rgba(217,184,118,0.65)] transition-all hover:-translate-y-0.5 hover:shadow-[0_18px_32px_-12px_rgba(217,184,118,0.7)] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-60"
            >
              {form.formState.isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing you in...
                </>
              ) : (
                <>
                  Sign in
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </Form>

        <div className="my-5 flex items-center gap-3">
          <span className="h-px flex-1 bg-border" />
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            or
          </span>
          <span className="h-px flex-1 bg-border" />
        </div>

        <GoogleSignInButton
          mode="signin"
          callbackUrl={callbackUrl}
          onErrorMessage={setServerError}
        />

        <p className="mt-6 text-[14px] text-muted-foreground">
          New here?{" "}
          <Link
            href="/register"
            className="font-semibold text-primary underline underline-offset-4 transition-colors hover:text-primary/80"
          >
            Create a free account
          </Link>
        </p>
      </div>
    </motion.div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={<Skeleton className="h-[520px] w-full rounded-[24px]" />}
    >
      <LoginFormInner />
    </Suspense>
  );
}
