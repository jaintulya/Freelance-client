"use client";

import * as React from "react";
import Link, { type LinkProps } from "next/link";

export interface MorphLinkProps
  extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkProps>,
    LinkProps {
  children: React.ReactNode;
}

/**
 * Navigational link tuned for instant route transitions without blocking on full-viewport ViewTransition snapshots.
 */
export function MorphLink({
  href,
  prefetch = true,
  children,
  ...rest
}: MorphLinkProps) {
  return (
    <Link href={href} prefetch={prefetch} {...rest}>
      {children}
    </Link>
  );
}
