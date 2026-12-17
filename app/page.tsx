import React from "react";
import { Metadata } from "next";
import { HeroSection } from "@/components/home/HeroSection";
import { WhatWeDoSection } from "@/components/home/WhatWeDoSection";
import { DifferentiatorsSection } from "@/components/home/DifferentiatorsSection";
import { IndustriesSection } from "@/components/home/IndustriesSection";
import { ServicesPreviewSection } from "@/components/home/ServicesPreviewSection";
import { ProductsPreviewSection } from "@/components/home/ProductsPreviewSection";
import { TestimonialsSection } from "@/components/home/TestimonialsSection";
import {
  FeaturedPortfolioSection,
  FeaturedPortfolioItem,
} from "@/components/home/FeaturedPortfolioSection";
import { HowToGetStartedSection } from "@/components/home/HowToGetStartedSection";
import { PricingExpectationsSection } from "@/components/home/PricingExpectationsSection";
import { FinalCtaSection } from "@/components/home/FinalCtaSection";
import { getPublishedPortfolioProjects } from "@/server/services/cms/portfolio";
import { PORTFOLIO_PROJECTS_DATA } from "@/config/portfolio-data";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "MegaScript Digital | Modern Digital Engineering & Growth Partner",
  description:
    "We engineer resilient websites, custom web applications, and mobile digital solutions across East Africa. Fast, secure, and revenue-driving digital platforms.",
  openGraph: {
    title: "MegaScript Digital | Modern Digital Engineering & Growth Partner",
    description:
      "Resilient corporate websites, custom web applications, and mobile digital solutions built for East African businesses.",
    url: "https://megascriptdigital.co.ke",
    siteName: "MegaScript Digital",
    locale: "en_KE",
    type: "website",
  },
};

function buildMonogram(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 3) {
    return (words[0][0] + words[1][0] + words[2][0]).toUpperCase();
  }
  if (words.length === 2) {
    return (words[0].slice(0, 2) + words[1][0]).toUpperCase();
  }
  return name.replace(/[^a-zA-Z0-9]/g, "").slice(0, 3).toUpperCase() || "MSD";
}

const FALLBACK_FEATURED_SLUGS = [
  "lucky-house-safaris",
  "luminary-mtaji-partners",
  "skrach-art",
  "abwa-world",
] as const;

function getFallbackFeaturedPortfolio(): FeaturedPortfolioItem[] {
  return FALLBACK_FEATURED_SLUGS.map((slug) => {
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
}

export default async function HomePage() {
  let featuredProjects: FeaturedPortfolioItem[] = getFallbackFeaturedPortfolio();

  try {
    const dbFeatured = await getPublishedPortfolioProjects({ featuredOnly: true });
    const topFour = dbFeatured.slice(0, 4);
    if (topFour.length > 0) {
      featuredProjects = topFour.map((proj) => {
        const staticRef = PORTFOLIO_PROJECTS_DATA[proj.slug];
        return {
          slug: proj.slug,
          businessName: proj.businessName,
          industry: proj.industry,
          monogram: staticRef?.monogram || buildMonogram(proj.businessName),
          businessDescription: proj.businessDescription,
          deliveredWork: proj.deliveredWork,
          externalUrl: proj.externalUrl ?? staticRef?.externalUrl ?? null,
        };
      });
    }
  } catch (error) {
    console.error("Failed to fetch featured portfolio projects:", error);
  }

  return (
    <main id="main-content" className="flex flex-col w-full min-h-screen">
      {/* 01. Hero Section (Sheet 035) */}
      <HeroSection />

      {/* 02. What We Do Section (Sheet 036) */}
      <WhatWeDoSection />

      {/* 03. What Makes Us Different (Sheet 037) */}
      <DifferentiatorsSection />

      {/* 04. Who We Work With / Industries (Sheet 038) */}
      <IndustriesSection />

      {/* 05. Services Preview (Sheet 039) */}
      <ServicesPreviewSection />

      {/* 06. Featured Products Preview (Sheet 040) */}
      <ProductsPreviewSection />

      {/* 07. Client Testimonials Carousel (Sheet 041) */}
      <TestimonialsSection />

      {/* 08. Four Featured Portfolio Entries (Sheet 042) */}
      <FeaturedPortfolioSection projects={featuredProjects} />

      {/* 09. How to Get Started (Sheet 043) */}
      <HowToGetStartedSection />

      {/* 10. Transparent Pricing & Expectations (Sheet 044) */}
      <PricingExpectationsSection />

      {/* 11. Final CTA & Conversion Handoff (Sheet 045) */}
      <FinalCtaSection />
    </main>
  );
}
