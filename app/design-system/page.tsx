import type { Metadata } from "next";
import { DesignSystemShowcase } from "@/components/design-system/design-system-showcase";

export const metadata: Metadata = {
  title: "Design System · FreelanceFlow Vault",
  description:
    "Vault design tokens, Fraunces/Manrope/DM Mono typography scale, and base UI components for FreelanceFlow.",
};

export default function DesignSystemPage() {
  return <DesignSystemShowcase />;
}
