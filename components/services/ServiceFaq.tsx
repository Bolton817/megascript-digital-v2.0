"use client";

import React, { useState } from "react";
import { Container } from "@/components/ui/Container";
import { Section } from "@/components/ui/Section";
import { IllustratedFeatureImage } from "@/components/ui/IllustratedFeatureImage";
import { ChevronDown, HelpCircle } from "lucide-react";

interface FaqItem {
  question: string;
  answer: string;
}

interface ServiceFaqProps {
  faqs: FaqItem[];
  serviceName: string;
}

export function ServiceFaq({ faqs, serviceName }: ServiceFaqProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(0); // First FAQ open by default

  const toggle = (idx: number) => {
    setOpenIndex((current) => (current === idx ? null : idx));
  };

  return (
    <Section spacing="lg" variant="default" id="faqs">
      <Container size="lg">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-4 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-mono font-medium">
              <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Commercial &amp; Technical Clarity</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
              Frequently Asked Questions About {serviceName}
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Straightforward answers regarding process, asset ownership, commercial boundaries, and delivery expectations.
            </p>
            <IllustratedFeatureImage
              assetId="faq-3d-blue-question-mark-thinker"
              sizes="220px"
              className="w-full max-w-[220px] mx-auto lg:mx-0 pt-4"
              parallax={{ mode: "section", distance: 24 }}
            />
          </div>

          <div className="lg:col-span-8 rounded-3xl border border-border bg-surface p-6 sm:p-8 shadow-card divide-y divide-border">
          {faqs.map((faq, idx) => {
            const isOpen = openIndex === idx;
            const contentId = `faq-content-${idx}`;
            const headerId = `faq-header-${idx}`;

            return (
              <div key={idx} className="py-4 sm:py-5 first:pt-0 last:pb-0">
                <button
                  type="button"
                  id={headerId}
                  aria-expanded={isOpen}
                  aria-controls={contentId}
                  onClick={() => toggle(idx)}
                  className="w-full flex items-center justify-between text-left gap-4 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-xl p-1"
                >
                  <span className="font-display text-base sm:text-lg font-bold text-foreground group-hover:text-primary transition-colors">
                    {faq.question}
                  </span>
                  <div
                    className={`p-2 rounded-xl bg-surface-muted text-muted-foreground group-hover:text-foreground transition-transform duration-200 shrink-0 ${
                      isOpen ? "rotate-180 bg-primary/10 text-primary" : ""
                    }`}
                  >
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  </div>
                </button>

                {isOpen && (
                  <div
                    id={contentId}
                    role="region"
                    aria-labelledby={headerId}
                    className="pt-3 pr-6 text-xs sm:text-sm text-muted-foreground leading-relaxed pl-1"
                  >
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
          </div>
        </div>
      </Container>
    </Section>
  );
}
