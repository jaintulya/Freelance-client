"use client";

import * as React from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { AlertTriangle, ArrowLeft, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface RouteErrorFallbackProps {
  error: Error & { digest?: string };
  reset: () => void;
  eyebrow?: string;
  title?: string;
  description?: string;
  backHref?: string;
  backLabel?: string;
}

export function RouteErrorFallback({
  error,
  reset,
  eyebrow = "Route Recovery",
  title = "Something went wrong loading this view",
  description = "An unexpected error interrupted rendering. You can retry the request or return to a safe page.",
  backHref = "/dashboard",
  backLabel = "Back to Dashboard",
}: RouteErrorFallbackProps) {
  const prefersReducedMotion = useReducedMotion();

  React.useEffect(() => {
    console.error("Route boundary caught error:", error);
  }, [error]);

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="flex min-h-[50vh] items-center justify-center px-4 py-10"
    >
      <Card
        role="alert"
        aria-live="assertive"
        className="w-full max-w-lg border-destructive/40"
      >
        <CardHeader className="space-y-2 border-b border-border pb-4">
          <p className="vault-eyebrow text-destructive">{eyebrow}</p>
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-destructive/30 bg-destructive/12 text-destructive">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="font-display text-2xl font-normal">
                {title}
              </CardTitle>
              <CardDescription className="mt-1">{description}</CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-2 pt-4">
          <p className="rounded-[14px] border border-border bg-background/60 px-3.5 py-2.5 font-mono text-xs text-foreground">
            {error?.message || "Unexpected application error."}
          </p>
          {error?.digest ? (
            <p className="font-mono text-[11px] text-muted-foreground">
              Reference ID: {error.digest}
            </p>
          ) : null}
        </CardContent>

        <CardFooter className="flex flex-wrap items-center gap-2.5 border-t border-border pt-4">
          <Button type="button" onClick={reset}>
            <RotateCcw className="h-4 w-4" />
            Try again
          </Button>
          <Button asChild variant="outline">
            <Link href={backHref}>
              <ArrowLeft className="h-4 w-4" />
              {backLabel}
            </Link>
          </Button>
        </CardFooter>
      </Card>
    </motion.div>
  );
}
