"use client";

import * as React from "react";
import Link, { type LinkProps } from "next/link";
import { useRouter } from "next/navigation";
import { useReducedMotion } from "framer-motion";

type DocumentWithViewTransition = Document & {
  startViewTransition?: (cb: () => void | Promise<void>) => {
    finished: Promise<void>;
  };
};

export interface MorphLinkProps
  extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkProps>,
    LinkProps {
  children: React.ReactNode;
}

export function MorphLink({
  href,
  onClick,
  replace,
  scroll,
  prefetch,
  children,
  ...rest
}: MorphLinkProps) {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented) return;
    if (
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      rest.target === "_blank"
    ) {
      return;
    }

    const doc =
      typeof document !== "undefined"
        ? (document as DocumentWithViewTransition)
        : null;

    if (
      !prefersReducedMotion &&
      doc &&
      typeof doc.startViewTransition === "function"
    ) {
      e.preventDefault();
      const targetHref = typeof href === "string" ? href : String(href);
      doc.startViewTransition(() => {
        React.startTransition(() => {
          if (replace) {
            router.replace(targetHref, { scroll });
          } else {
            router.push(targetHref, { scroll });
          }
        });
      });
    }
  };

  return (
    <Link
      href={href}
      replace={replace}
      scroll={scroll}
      prefetch={prefetch}
      onClick={handleClick}
      {...rest}
    >
      {children}
    </Link>
  );
}
