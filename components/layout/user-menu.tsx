"use client";

import * as React from "react";
import Link from "next/link";
import { LogOut, SlidersHorizontal, User as UserIcon } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { logoutSessionAction } from "@/actions/auth";
import { getInitials } from "@/lib/utils";
import type { UserDTO } from "@/types";

export function UserMenu({ user }: { user: UserDTO }) {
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
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex min-h-9 cursor-pointer items-center gap-2.5 rounded-full border border-border bg-card/80 px-2.5 py-1 text-left transition-colors hover:border-[var(--border-gold)] hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Open user menu"
        >
          <Avatar className="h-7 w-7 border border-primary/50 bg-primary/10">
            <AvatarFallback className="bg-transparent font-display text-[12px] font-normal text-primary">
              {getInitials(user.name)}
            </AvatarFallback>
          </Avatar>
          <div className="hidden pr-1 leading-tight sm:block">
            <div className="text-xs font-semibold text-foreground">
              {user.name}
            </div>
            <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              {user.roleTitle}
            </div>
          </div>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>
          <div className="text-sm font-semibold text-foreground">
            {user.name}
          </div>
          <div className="truncate font-mono text-[11px] font-normal text-muted-foreground">
            {user.email}
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled className="text-xs text-muted-foreground">
          <UserIcon className="h-3.5 w-3.5" />
          <span>{user.roleTitle}</span>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/profile" className="cursor-pointer">
            <UserIcon className="h-3.5 w-3.5" />
            <span>My profile</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/settings" className="cursor-pointer">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Settings &amp; theme</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={handleSignOut}
          disabled={signingOut}
          className="text-destructive focus:bg-destructive/10 focus:text-destructive"
        >
          <LogOut className="h-4 w-4" />
          <span>{signingOut ? "Signing out..." : "Sign out"}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
