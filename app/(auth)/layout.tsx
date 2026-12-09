import * as React from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/layout/brand-logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { GoldCoinHero } from "@/components/three/gold-coin-hero";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-background text-foreground">
      {/* Ambient radial Vault gold halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_780px_580px_at_28%_45%,rgba(184,142,61,0.12),transparent_70%)] dark:bg-[radial-gradient(ellipse_800px_600px_at_28%_45%,rgba(217,184,118,0.17),transparent_70%)]"
      />

      <div className="relative mx-auto grid min-h-screen max-w-[1440px] lg:grid-cols-12">
        {/* Left Showcase Column */}
        <section className="flex flex-col justify-between px-5 pt-6 pb-4 sm:px-10 sm:pt-8 lg:col-span-7 lg:px-14 lg:py-11">
          <div className="flex items-center justify-between">
            <Link
              href="/"
              className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <BrandLogo />
            </Link>
            <div className="lg:hidden">
              <ThemeToggle />
            </div>
          </div>

          <div className="hidden flex-1 items-center justify-center py-6 md:flex">
            <GoldCoinHero size="hero" />
          </div>

          <div className="hidden max-w-[560px] space-y-4 md:block">
            <h2 className="font-display text-4xl font-light leading-[1.04] tracking-[-0.03em] text-foreground xl:text-[54px]">
              Every client, task and rupee,{" "}
              <em className="font-normal italic text-primary">
                in one place.
              </em>
            </h2>
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
              The Vault · Private Freelance Studio Ledger
            </p>
          </div>
        </section>

        {/* Right Form Column */}
        <section className="flex flex-col justify-between px-5 pt-2 pb-10 sm:px-8 lg:col-span-5 lg:px-12 lg:py-11">
          <div className="hidden items-center justify-end lg:flex">
            <ThemeToggle />
          </div>

          <div className="mx-auto flex w-full max-w-[432px] flex-1 items-center justify-center">
            {children}
          </div>

          <div className="hidden lg:block" aria-hidden="true" />
        </section>
      </div>
    </div>
  );
}
