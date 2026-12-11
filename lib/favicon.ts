"use client";

/**
 * Updates all document favicon links in place so browser tabs stay synchronized
 * with the active Dark Vault or Light Royal Beige theme without removing SSR tags.
 */
export function syncFaviconForTheme(theme: "dark" | "light") {
  if (typeof document === "undefined") return;

  const targetHref =
    theme === "light"
      ? "/favicon-light.svg?v=royal"
      : "/favicon-dark.svg?v=vault";

  const iconLinks = Array.from(
    document.querySelectorAll<HTMLLinkElement>('link[rel*="icon"]')
  );

  if (iconLinks.length === 0) {
    const link = document.createElement("link");
    link.rel = "icon";
    link.type = "image/svg+xml";
    link.href = targetHref;
    document.head.appendChild(link);
    return;
  }

  for (const link of iconLinks) {
    if (link.type !== "image/svg+xml") {
      link.type = "image/svg+xml";
    }
    if (link.getAttribute("href") !== targetHref) {
      link.href = targetHref;
    }
  }
}
