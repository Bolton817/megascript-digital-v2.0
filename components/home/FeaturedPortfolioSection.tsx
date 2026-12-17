"use client";

import React, { useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ArrowRight, ExternalLink, ShieldCheck } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { Section } from "@/components/ui/Section";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useScrollAnimation } from "@/lib/motion/useScrollAnimation";
import { useMotionPreference } from "@/lib/motion/useMotionPreference";
import { PORTFOLIO_PROJECTS_DATA } from "@/config/portfolio-data";

export interface FeaturedPortfolioItem {
  slug: string;
  businessName: string;
  industry: string;
  monogram: string;
  businessDescription: string;
  deliveredWork: string;
  externalUrl: string | null;
}

const DEFAULT_FEATURED_PROJECTS: FeaturedPortfolioItem[] = [
  "lucky-house-safaris",
  "luminary-mtaji-partners",
  "skrach-art",
  "abwa-world",
].map((slug) => {
  const p = PORTFOLIO_PROJECTS_DATA[slug];
  return {
    slug: p.slug,
    businessName: p.businessName,
    industry: p.industry,
    monogram: p.monogram,
    businessDescription: p.businessDescription,
    deliveredWork: p.deliveredWork,
    externalUrl: p.externalUrl,
  };
});

interface FeaturedPortfolioSectionProps {
  projects?: FeaturedPortfolioItem[];
}

export function FeaturedPortfolioSection({
  projects = DEFAULT_FEATURED_PROJECTS,
}: FeaturedPortfolioSectionProps) {
  const shouldAnimate = useMotionPreference();
  const [scrollProgress, setScrollProgress] = useState(0);

  const displayProjects = projects.length > 0 ? projects : DEFAULT_FEATURED_PROJECTS;

  const sectionRef = useScrollAnimation((ctx) => {
    if (!shouldAnimate) return;

    const mm = gsap.matchMedia();

    // Desktop: Horizontal scrub sequence across the 4 portfolio projects
    mm.add("(min-width: 1024px)", () => {
      const track = ctx.selector?.(".portfolio-horizontal-track")?.[0];
      const section = ctx.selector?.(".portfolio-horizontal-container")?.[0];

      if (track && section) {
        gsap.to(track, {
          xPercent: -60,
          ease: "none",
          scrollTrigger: {
            trigger: section,
            pin: true,
            start: "top 15%",
            end: () => "+=" + window.innerHeight * 1.5,
            scrub: 1,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            onUpdate: (self) => setScrollProgress(self.progress),
          },
        });
      }
    });

    // Mobile: Natural responsive grid fallback without pinning
    mm.add("(max-width: 1023px)", () => {
      // Natural fluid scrolling, zero scroll hijacking
    });
  });

  return (
    <Section spacing="lg" variant="default" id="portfolio">
      <div ref={sectionRef}>
        <Container size="lg">
          {/* Header with Title and Link */}
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 sm:mb-12 gap-6">
            <div className="max-w-2xl">
              <Badge variant="outline" className="mb-3 text-xs font-semibold uppercase tracking-wider text-primary border-primary/20 bg-primary/5">
                Demonstrated Proof
              </Badge>
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground font-display">
                Featured Client Engagements
              </h2>
              <p className="mt-3 text-base sm:text-lg text-muted-foreground leading-relaxed">
                Explore selected systems delivered across East Africa. Tap or hover each card to inspect the business profile and delivered scope.
              </p>
            </div>

            <Link href="/portfolio" className="self-start md:self-auto">
              <Button variant="outline" size="sm" rightIcon={<ArrowRight className="h-4 w-4" />}>
                See All Portfolio Work
              </Button>
            </Link>
          </div>

          {/* Desktop Progress Bar Indicator */}
          <div className="hidden lg:block w-full max-w-xs mb-6">
            <div className="flex items-center justify-between text-[11px] font-mono text-muted-foreground mb-1.5">
              <span>EXPLORATION_DEPTH</span>
              <span className="font-bold text-primary">{Math.round(scrollProgress * 100)}%</span>
            </div>
            <div className="h-1 w-full bg-surface-border rounded-full overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-75"
                style={{ width: `${scrollProgress * 100}%` }}
              />
            </div>
          </div>
        </Container>

        {/* Horizontal Scroll Track Container */}
        <div className="portfolio-horizontal-container overflow-hidden py-4">
          <Container size="lg">
            <div className="portfolio-horizontal-track flex flex-col lg:flex-row gap-6 sm:gap-8 lg:w-[170%] transition-transform">
              {displayProjects.map((proj) => (
                <div
                  key={proj.slug}
                  className="portfolio-card w-full lg:w-[420px] shrink-0 p-8 sm:p-9 rounded-3xl bg-surface border border-surface-border shadow-xs hover:border-primary/40 hover:shadow-card transition-all duration-300 flex flex-col justify-between space-y-6"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="outline" className="text-xs font-medium">
                        {proj.industry}
                      </Badge>
                      {proj.externalUrl ? (
                        <a
                          href={proj.externalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-mono text-muted-foreground hover:text-primary transition-colors"
                        >
                          <span>Live Site</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      ) : (
                        <span className="text-[11px] text-muted-foreground font-mono">
                          Verified Client
                        </span>
                      )}
                    </div>

                    <div className="h-28 rounded-2xl bg-primary-subtle/50 border border-primary/15 flex items-center justify-center p-4">
                      <span className="text-3xl font-black font-display text-primary tracking-wider">
                        {proj.monogram}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-2xl font-bold text-foreground font-display">
                        {proj.businessName}
                      </h3>
                    </div>

                    <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                      {proj.businessDescription}
                    </p>

                    <div className="p-3 rounded-xl bg-surface-subtle border border-surface-border text-[11px] text-foreground/80 flex items-start gap-2">
                      <ShieldCheck className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                      <span className="leading-relaxed">{proj.deliveredWork}</span>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-surface-border flex items-center justify-between text-xs">
                    <span className="text-muted-foreground font-mono">Verified Client System</span>
                    <Link
                      href={`/portfolio/${proj.slug}`}
                      className="inline-flex items-center text-primary font-semibold hover:text-primary-hover gap-1"
                    >
                      <span>Scope details</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </Container>
        </div>
      </div>
    </Section>
  );
}
