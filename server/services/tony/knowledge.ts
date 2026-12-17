import { db } from "@/server/db";
import { PublishStatus } from "@prisma/client";
import {
  DEFAULT_PUBLIC_BUSINESS_SETTINGS,
  getPublicBusinessSettings,
  PublicBusinessSettings,
} from "@/server/services/site-settings";

export interface KnowledgeItemData {
  title: string;
  content: string;
  contentType: "SERVICE" | "PRODUCT" | "PORTFOLIO" | "FAQ" | "POLICY";
  route?: string;
  language?: string;
  status?: PublishStatus;
}

/**
 * Builds baseline agency facts & FAQs dynamically from SiteSettings (TDD Sheets 082, 083, 086).
 * Omits phone/WhatsApp/address if unconfigured rather than inventing values.
 */
export function buildBaselineKnowledgeItems(
  settings: PublicBusinessSettings = DEFAULT_PUBLIC_BUSINESS_SETTINGS
): KnowledgeItemData[] {
  const email = settings.publicEmail || "info@megascriptdigital.co.ke";
  const locationText = settings.location
    ? `Our office is located at ${settings.location}.`
    : "MegaScript Digital is based in Nairobi, Kenya, serving clients across East Africa and worldwide.";
  const hoursText = settings.hours
    ? ` Operating hours: ${settings.hours}.`
    : " Operating hours: Monday through Friday, 8:00 AM to 5:00 PM East Africa Time (EAT).";

  const contactChannels: string[] = [`email at ${email}`, "the online enquiry form at /contact"];
  if (settings.phone) contactChannels.push(`telephone at ${settings.phone}`);
  if (settings.whatsapp) contactChannels.push(`WhatsApp at ${settings.whatsapp}`);

  const swLocationText = settings.location
    ? `Ofisi yetu iko ${settings.location}.`
    : "MegaScript Digital iko Nairobi, Kenya, ikihudumia biashara Afrika Mashariki na kote ulimwenguni.";
  const swHoursText = settings.hours
    ? ` Saa za kazi: ${settings.hours}.`
    : " Saa za kazi: Jumatatu hadi Ijumaa, saa 2:00 asubuhi hadi saa 11:00 jioni (EAT).";
  const swChannels: string[] = [`barua pepe kupitia ${email}`, "fomu ya mawasiliano kwenye /contact"];
  if (settings.phone) swChannels.push(`simu kwa ${settings.phone}`);
  if (settings.whatsapp) swChannels.push(`WhatsApp kwa ${settings.whatsapp}`);

  return [
    {
      title: "Agency Overview & Capabilities",
      content: `${settings.brandName} is a digital engineering agency based in Nairobi, Kenya. We specialize in custom corporate websites, performant web applications, cross-platform mobile apps (iOS & Android), automated workflow systems, and digital visibility. We prioritize rigorous engineering, sub-second page performance, and clean accessible design.`,
      contentType: "POLICY",
      route: "/about",
      language: "en",
      status: PublishStatus.PUBLISHED,
    },
    {
      title: "Office Location & Business Hours",
      content: `${locationText}${hoursText} Consultations can be scheduled via /contact or ${email}.`,
      contentType: "POLICY",
      route: "/contact",
      language: "en",
      status: PublishStatus.PUBLISHED,
    },
    {
      title: "Standard Website Pricing Guide",
      content: `For standard business and corporate websites, ${settings.brandName}'s indicative pricing guide ranges between KSh ${settings.pricingMinKsh.toLocaleString()} and KSh ${settings.pricingMaxKsh.toLocaleString()}. This is an indicative guidance range, not a binding final quote. Final pricing depends on page count, bespoke UI requirements, integrations, content preparation, and custom features. A formal discovery consultation and written quote are required.`,
      contentType: "POLICY",
      route: "/#pricing",
      language: "en",
      status: PublishStatus.PUBLISHED,
    },
    {
      title: "Custom Web and Mobile Applications Pricing",
      content: `Custom web applications (client portals, management SaaS, internal workflow tools) and mobile applications are strictly scoped following a technical discovery phase. The standard KSh ${settings.pricingMinKsh.toLocaleString()} - ${settings.pricingMaxKsh.toLocaleString()} website range does NOT apply to custom software. Scope, architecture, API integrations, and database complexity dictate bespoke application pricing.`,
      contentType: "POLICY",
      route: "/services",
      language: "en",
      status: PublishStatus.PUBLISHED,
    },
    {
      title: "Standard Project Timelines",
      content: "Standard corporate website builds typically require 2 to 6 weeks from kickoff to launch. Web applications and mobile apps typically require 6 to 16 weeks depending on system architecture and discovery sprint outcomes.",
      contentType: "POLICY",
      route: "/#how-to-get-started",
      language: "en",
      status: PublishStatus.PUBLISHED,
    },
    {
      title: "Support and Human Escalation Channels",
      content: `Visitors can connect directly with our engineering and strategy team via ${contactChannels.join(", ")}. Enquiries submitted through official channels receive an initial human response within 2 business hours.`,
      contentType: "POLICY",
      route: "/contact",
      language: "en",
      status: PublishStatus.PUBLISHED,
    },
    {
      title: "Privacy & Data Handling Invariant",
      content: `${settings.brandName} never requests passwords, M-Pesa PINs, credit card numbers, or private credentials via chat. All conversations are processed in accordance with the Kenya Data Protection Act 2019 and our published Privacy Policy at /privacy-policy.`,
      contentType: "POLICY",
      route: "/privacy-policy",
      language: "en",
      status: PublishStatus.PUBLISHED,
    },
    // Kiswahili Baseline Items (Sheet 084)
    {
      title: "Muhtasari wa MegaScript Digital (Kiswahili)",
      content: `${settings.brandName} ni kampuni ya uhandisi wa kidijitali iliyoko jijini Nairobi, Kenya. Tunatengeneza tovuti za kisasa za kibiashara, mifumo ya wavuti, programu za simu za mkononi, na kuboresha mwonekano wa biashara mtandaoni. Tunazingatia usalama mkubwa, wepesi wa tovuti, na mifumo madhubuti.`,
      contentType: "POLICY",
      route: "/about",
      language: "sw",
      status: PublishStatus.PUBLISHED,
    },
    {
      title: "Makadirio ya Bei za Tovuti (Kiswahili)",
      content: `Kwa tovuti za kawaida za biashara, mwongozo wetu wa bei ni kuanzia KSh ${settings.pricingMinKsh.toLocaleString()} hadi KSh ${settings.pricingMaxKsh.toLocaleString()} kulingana na mahitaji. Hii ni bei ya mwongozo tu, si nukuu ya mwisho. Bei halisi inategemea muundo, idadi ya kurasa, na vipengele maalum. Mifumo maalum ya wavuti na programu za simu hupimwa kando baada ya kikao cha uchunguzi wa kiufundi.`,
      contentType: "POLICY",
      route: "/#pricing",
      language: "sw",
      status: PublishStatus.PUBLISHED,
    },
    {
      title: "Ofisi na Mawasiliano (Kiswahili)",
      content: `${swLocationText}${swHoursText} Wasiliana nasi kupitia ${swChannels.join(", ")}.`,
      contentType: "POLICY",
      route: "/contact",
      language: "sw",
      status: PublishStatus.PUBLISHED,
    },
  ];
}

export const BASELINE_KNOWLEDGE_ITEMS: KnowledgeItemData[] = buildBaselineKnowledgeItems();

/**
 * Synchronizes approved, published CMS models into KnowledgeItem records.
 * STRICT SECURITY INVARIANT (TDD Sheet 083):
 * - ONLY items with status: PUBLISHED are synchronized.
 * - NEVER index drafts, private leads, user accounts, API keys, or hidden notes.
 * - If a product outboundUrl is null, no URL is invented.
 */
export async function syncPublishedKnowledgeBase(): Promise<{
  syncedServices: number;
  syncedProducts: number;
  syncedPortfolio: number;
  syncedBaselines: number;
  totalKnowledgeItems: number;
}> {
  let syncedServices = 0;
  let syncedProducts = 0;
  let syncedPortfolio = 0;
  let syncedBaselines = 0;

  const settings = await getPublicBusinessSettings();
  const baselineItems = buildBaselineKnowledgeItems(settings);

  // 1. Sync Baselines
  for (const item of baselineItems) {
    const existing = await db.knowledgeItem.findFirst({
      where: {
        title: item.title,
        language: item.language || "en",
      },
    });

    if (existing) {
      await db.knowledgeItem.update({
        where: { id: existing.id },
        data: {
          content: item.content,
          contentType: item.contentType,
          route: item.route,
          status: item.status || PublishStatus.PUBLISHED,
        },
      });
    } else {
      await db.knowledgeItem.create({
        data: {
          title: item.title,
          content: item.content,
          contentType: item.contentType,
          route: item.route,
          language: item.language || "en",
          status: item.status || PublishStatus.PUBLISHED,
        },
      });
    }
    syncedBaselines++;
  }

  // 2. Sync Published Services
  const publishedServices = await db.service.findMany({
    where: { status: PublishStatus.PUBLISHED },
  });

  for (const s of publishedServices) {
    const title = `Service: ${s.name}`;
    const content = `${s.name} (${s.category}): ${s.shortDescription}${s.longDescription ? ` ${s.longDescription}` : ""}`;
    const route = `/services/${s.slug}`;

    const existing = await db.knowledgeItem.findFirst({
      where: { title, language: "en" },
    });

    if (existing) {
      await db.knowledgeItem.update({
        where: { id: existing.id },
        data: {
          content,
          contentType: "SERVICE",
          route,
          status: PublishStatus.PUBLISHED,
        },
      });
    } else {
      await db.knowledgeItem.create({
        data: {
          title,
          content,
          contentType: "SERVICE",
          route,
          language: "en",
          status: PublishStatus.PUBLISHED,
        },
      });
    }
    syncedServices++;
  }

  // 3. Sync Published Products
  const publishedProducts = await db.product.findMany({
    where: { status: PublishStatus.PUBLISHED },
  });

  for (const p of publishedProducts) {
    const title = `Product: ${p.name}`;
    const urlNotice = p.outboundUrl ? ` Official URL: ${p.outboundUrl}` : " (Dedicated website configured separately; no external URL confirmed yet).";
    const content = `${p.name} - ${p.tagline}. Overview: ${p.overview}. Target Audience: ${p.audience}.${urlNotice}`;
    const route = `/products/${p.slug}`;

    const existing = await db.knowledgeItem.findFirst({
      where: { title, language: "en" },
    });

    if (existing) {
      await db.knowledgeItem.update({
        where: { id: existing.id },
        data: {
          content,
          contentType: "PRODUCT",
          route,
          status: PublishStatus.PUBLISHED,
        },
      });
    } else {
      await db.knowledgeItem.create({
        data: {
          title,
          content,
          contentType: "PRODUCT",
          route,
          language: "en",
          status: PublishStatus.PUBLISHED,
        },
      });
    }
    syncedProducts++;
  }

  // 4. Sync Published Portfolio Projects
  const publishedPortfolio = await db.portfolioProject.findMany({
    where: { status: PublishStatus.PUBLISHED },
  });

  for (const proj of publishedPortfolio) {
    const title = `Portfolio: ${proj.businessName}`;
    const content = `Client: ${proj.businessName} (${proj.industry}). Solution: ${proj.businessDescription}. Scope Delivered: ${proj.deliveredWork}.${proj.externalUrl ? ` Project URL: ${proj.externalUrl}` : ""}`;
    const route = `/portfolio/${proj.slug}`;

    const existing = await db.knowledgeItem.findFirst({
      where: { title, language: "en" },
    });

    if (existing) {
      await db.knowledgeItem.update({
        where: { id: existing.id },
        data: {
          content,
          contentType: "PORTFOLIO",
          route,
          status: PublishStatus.PUBLISHED,
        },
      });
    } else {
      await db.knowledgeItem.create({
        data: {
          title,
          content,
          contentType: "PORTFOLIO",
          route,
          language: "en",
          status: PublishStatus.PUBLISHED,
        },
      });
    }
    syncedPortfolio++;
  }

  const totalKnowledgeItems = await db.knowledgeItem.count({
    where: { status: PublishStatus.PUBLISHED },
  });

  return {
    syncedServices,
    syncedProducts,
    syncedPortfolio,
    syncedBaselines,
    totalKnowledgeItems,
  };
}
