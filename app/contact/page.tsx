import React from "react";
import { Metadata } from "next";
import { Container } from "@/components/ui/Container";
import { ContactHero } from "@/components/contact/ContactHero";
import { SmartEnquiryWizard } from "@/components/contact/wizard/SmartEnquiryWizard";
import { ContactDirectChannels } from "@/components/contact/ContactDirectChannels";
import { ContactFaq } from "@/components/contact/ContactFaq";

export const metadata: Metadata = {
  title: "Contact Us | Start a Project or Enquiry",
  description:
    "Get in touch with MegaScript Digital. We build websites, web applications, mobile apps, and custom digital systems with transparent scoping and a 24-business-hour response time.",
  alternates: {
    canonical: "/contact",
  },
  openGraph: {
    title: "Contact MegaScript Digital | Start a Project",
    description:
      "Share your software, website, or digital systems requirements with our technical team. 24-business-hour SLA and transparent architectural feedback.",
    url: "https://megascriptdigital.co.ke/contact",
    siteName: "MegaScript Digital",
    locale: "en_KE",
    type: "website",
  },
};

export default function ContactPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    name: "Contact MegaScript Digital",
    description:
      "Contact MegaScript Digital for website development, web applications, mobile apps, and software systems.",
    url: "https://megascriptdigital.co.ke/contact",
    mainEntity: {
      "@type": "Organization",
      name: "MegaScript Digital",
      url: "https://megascriptdigital.co.ke",
      email: "info@megascriptdigital.co.ke",
      address: {
        "@type": "PostalAddress",
        addressLocality: "Nairobi",
        addressCountry: "KE",
      },
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <main className="min-h-screen bg-background text-foreground">
        {/* Editorial Hero */}
        <ContactHero />

        {/* Form & Direct Channels */}
        <section className="py-12 sm:py-16">
          <Container>
            {/* Primary Wizard Section */}
            <div className="w-full max-w-5xl mx-auto">
              <SmartEnquiryWizard />
            </div>

            {/* Direct Channels & Guarantees (Below Wizard) */}
            <div className="w-full max-w-5xl mx-auto mt-14 sm:mt-20 pt-12 sm:pt-16 border-t border-surface-border/60">
              <ContactDirectChannels />
            </div>
          </Container>
        </section>

        {/* Commercial FAQs */}
        <ContactFaq />
      </main>
    </>
  );
}
