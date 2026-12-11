"use client";

import * as React from "react";
import { Loader2, LogOut } from "lucide-react";
import { logoutSessionAction } from "@/actions/auth";
import { Button } from "@/components/ui/button";

/**
 * Signs the current user out and lands cleanly on the public landing page.
 */
export function SignOutButton({
  className,
}: {
  className?: string;
}) {
  const [signingOut, setSigningOut] = React.useState(false);

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await logoutSessionAction();
    } finally {
      window.location.assign("/");
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      disabled={signingOut}
      onClick={() => void handleSignOut()}
      className={className}
    >
      {signingOut ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <LogOut className="h-4 w-4" />
      )}
      {signingOut ? "Signing out..." : "Sign out"}
    </Button>
  );
}
