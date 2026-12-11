"use client";

import type * as React from "react";
import { flushSync } from "react-dom";
import { syncFaviconForTheme } from "@/lib/favicon";

type SupportedTheme = "dark" | "light";

interface ViewTransitionHandle {
  ready: Promise<void>;
  finished: Promise<void>;
}

/**
 * Switches between dark and light themes with a circular radial clip-path wipe
 * originating from the clicked toggle or theme card.
 */
export function triggerAnimatedThemeChange({
  nextTheme,
  setTheme,
  event,
}: {
  nextTheme: SupportedTheme;
  setTheme: (theme: string) => void;
  event?: React.MouseEvent<HTMLElement>;
}) {
  if (typeof window === "undefined" || typeof document === "undefined") {
    setTheme(nextTheme);
    return;
  }

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  const root = document.documentElement;
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => ViewTransitionHandle;
  };

  const applyDomThemeSync = () => {
    flushSync(() => {
      setTheme(nextTheme);
    });
    root.classList.remove("light", "dark");
    root.classList.add(nextTheme);
    root.style.colorScheme = nextTheme;
    syncFaviconForTheme(nextTheme);
  };

  if (prefersReducedMotion) {
    applyDomThemeSync();
    return;
  }

  if (!doc.startViewTransition) {
    root.classList.add("theme-fade-fallback");
    applyDomThemeSync();
    window.setTimeout(() => {
      root.classList.remove("theme-fade-fallback");
    }, 450);
    return;
  }

  let originX = window.innerWidth / 2;
  let originY = window.innerHeight / 2;

  if (event) {
    if (event.clientX > 0 || event.clientY > 0) {
      originX = event.clientX;
      originY = event.clientY;
    } else if (event.currentTarget) {
      const rect = event.currentTarget.getBoundingClientRect();
      originX = rect.left + rect.width / 2;
      originY = rect.top + rect.height / 2;
    }
  }

  const maxRadius = Math.hypot(
    Math.max(originX, window.innerWidth - originX),
    Math.max(originY, window.innerHeight - originY)
  );

  root.classList.add("theme-transitioning");

  try {
    const transition = doc.startViewTransition(() => {
      applyDomThemeSync();
    });

    transition.ready
      .then(() => {
        root.animate(
          {
            clipPath: [
              `circle(0px at ${originX}px ${originY}px)`,
              `circle(${maxRadius}px at ${originX}px ${originY}px)`,
            ],
          },
          {
            duration: 640,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            pseudoElement: "::view-transition-new(root)",
          }
        );
      })
      .catch(() => {
        // Safe fallback if a rapid re-click interrupts an active transition
      });

    transition.finished
      .catch(() => undefined)
      .finally(() => {
        root.classList.remove("theme-transitioning");
      });
  } catch {
    root.classList.remove("theme-transitioning");
    applyDomThemeSync();
  }
}
