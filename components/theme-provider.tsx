"use client";

import * as React from "react";
import { MotionConfig } from "framer-motion";
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes";
import { syncFaviconForTheme } from "@/lib/favicon";

function FaviconSync() {
  const { resolvedTheme } = useTheme();

  React.useEffect(() => {
    const isLight =
      resolvedTheme === "light" ||
      document.documentElement.classList.contains("light");
    syncFaviconForTheme(isLight ? "light" : "dark");
  }, [resolvedTheme]);

  React.useEffect(() => {
    const root = document.documentElement;
    const syncFromDom = () => {
      syncFaviconForTheme(root.classList.contains("light") ? "light" : "dark");
    };

    syncFromDom();
    const observer = new MutationObserver(syncFromDom);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });

    return () => observer.disconnect();
  }, []);

  return null;
}

export function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider {...props}>
      <FaviconSync />
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </NextThemesProvider>
  );
}
