"use client";

import React from "react";
import Link from "next/link";
import gsap from "gsap";
import {
  ArrowRight,
  Zap,
  Clock,
  Lock,
  ChevronDown,
} from "lucide-react";
import { Container } from "@/components/ui/Container";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { IllustratedFeatureImage } from "@/components/ui/IllustratedFeatureImage";
import { useScrollAnimation } from "@/lib/motion/useScrollAnimation";
import { motionPresets } from "@/lib/motion/presets";

export function HeroSection() {
  const leftColRef = useScrollAnimation((ctx: gsap.Context) => {
    const headline = ctx.selector?.("h1");
    const chips = ctx.selector?.(".trust-chip");
    const ctas = ctx.selector?.(".hero-cta-group");

    if (headline) {
      motionPresets.textEntrance(headline, { delay: 0.05 });
    }
    if (ctas && ctas.length > 0) {
      motionPresets.reveal(ctas, { delay: 0.2, y: 14 });
    }
    if (chips && chips.length > 0) {
      motionPresets.stagger(chips, { delay: 0.35, y: 14 });
    }
  });

  return (
    <section className="relative overflow-hidden pt-20 pb-16 sm:pt-24 sm:pb-24 border-b border-surface-border bg-gradient-to-b from-surface-subtle/40 via-background to-background">
      {/* Precision Blueprint Grid Overlay */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.035] dark:opacity-[0.06]"
        style={{
          backgroundImage: `linear-gradient(to right, rgb(var(--foreground)) 1px, transparent 1px), linear-gradient(to bottom, rgb(var(--foreground)) 1px, transparent 1px)`,
          backgroundSize: "40px 40px",
        }}
        aria-hidden="true"
      />

      {/* Subtle Brand Accent Ambient Glow */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] max-w-full h-[320px] bg-primary/10 dark:bg-primary/15 blur-[100px] rounded-full" />
      </div>

      <Container size="lg" className="relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          {/* Left Column: Immediate Content & Coordinated Entrances */}
          <div ref={leftColRef} className="lg:col-span-7 space-y-7 text-left">
            <div className="inline-flex items-center gap-2">
              <Badge variant="primary" dot className="px-3.5 py-1 text-xs font-semibold uppercase tracking-wider">
                Creative Technology &bull; Digital Engineering
              </Badge>
            </div>

            <h1 className="text-3xl sm:text-5xl lg:text-[3.4rem] font-extrabold tracking-tight text-foreground font-display leading-[1.12]">
              We build clear, resilient <span className="text-primary">websites</span>, web applications, and <span className="text-foreground">mobile systems</span>.
            </h1>

            <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-xl font-normal">
              MegaScript Digital combines disciplined visual design with high-performance software engineering. We create digital systems that explain what you do clearly, attract high-value clients, and operate without friction.
            </p>

            <div className="hero-cta-group flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-1">
              <Link href="/contact" className="w-full sm:w-auto">
                <Button size="lg" variant="primary" className="w-full sm:w-auto shadow-sm" rightIcon={<ArrowRight className="h-4 w-4" />}>
                  Start a Project
                </Button>
              </Link>
              <Link href="/services" className="w-full sm:w-auto">
                <Button size="lg" variant="secondary" className="w-full sm:w-auto">
                  Explore Capabilities
                </Button>
              </Link>
            </div>

            <div className="pt-6 border-t border-surface-border/80 grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="trust-chip flex items-center gap-2 text-xs font-medium text-foreground/80">
                <Lock className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                <span>100% Client Owned</span>
              </div>
              <div className="trust-chip flex items-center gap-2 text-xs font-medium text-foreground/80">
                <Clock className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                <span>2–6 Wk Delivery Guide</span>
              </div>
              <div className="trust-chip flex items-center gap-2 text-xs font-medium text-foreground/80">
                <Zap className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                <span>Sub-2.5s LCP Target</span>
              </div>
            </div>
          </div>

          {/* Right Column: Curated Transparent Feature Visual */}
          <div className="lg:col-span-5 relative flex items-center justify-center">
            <div
              className="absolute inset-4 rounded-full bg-primary/10 dark:bg-primary/20 blur-3xl pointer-events-none"
              aria-hidden="true"
            />
            <IllustratedFeatureImage
              assetId="website-development-robot-hand-glass"
              priority
              sizes="(max-width: 1024px) 90vw, 440px"
              className="relative z-10 w-full max-w-[440px] mx-auto"
              parallax={{ mode: "hero", distance: 40 }}
            />
          </div>
        </div>

        {/* Directional Visual Indicator into What We Do */}
        <div className="pt-12 flex justify-center">
          <a
            href="#what-we-do"
            aria-label="Scroll to What We Do"
            className="flex flex-col items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition-colors group"
          >
            <span className="font-mono text-[10px] tracking-wider uppercase font-semibold">Explore Engineering Scope</span>
            <ChevronDown className="h-4 w-4 animate-bounce text-primary/60 group-hover:text-primary transition-colors" />
          </a>
        </div>
      </Container>
    </section>
  );
}
