import { db } from "@/server/db";

export interface PublicBusinessSettings {
  brandName: string;
  publicEmail: string;
  phone: string | null;
  whatsapp: string | null;
  location: string | null;
  hours: string | null;
  pricingMinKsh: number;
  pricingMaxKsh: number;
}

export const DEFAULT_PUBLIC_BUSINESS_SETTINGS: PublicBusinessSettings = {
  brandName: "MegaScript Digital",
  publicEmail: "info@megascriptdigital.co.ke",
  phone: null,
  whatsapp: null,
  location: null,
  hours: null,
  pricingMinKsh: 35000,
  pricingMaxKsh: 125000,
};

/**
 * Loads public-safe business contact and pricing settings from SiteSettings.
 * Omits unconfigured phone/whatsapp/location/hours fields rather than inventing placeholders.
 */
export async function getPublicBusinessSettings(): Promise<PublicBusinessSettings> {
  try {
    const settings = await db.siteSettings.findUnique({
      where: { id: "singleton" },
      select: {
        brandName: true,
        publicEmail: true,
        phone: true,
        whatsapp: true,
        location: true,
        hours: true,
        pricingMinKsh: true,
        pricingMaxKsh: true,
      },
    });

    if (!settings) {
      return { ...DEFAULT_PUBLIC_BUSINESS_SETTINGS };
    }

    return {
      brandName: settings.brandName?.trim() || DEFAULT_PUBLIC_BUSINESS_SETTINGS.brandName,
      publicEmail: settings.publicEmail?.trim() || DEFAULT_PUBLIC_BUSINESS_SETTINGS.publicEmail,
      phone: settings.phone?.trim() || null,
      whatsapp: settings.whatsapp?.trim() || null,
      location: settings.location?.trim() || null,
      hours: settings.hours?.trim() || null,
      pricingMinKsh: settings.pricingMinKsh ?? DEFAULT_PUBLIC_BUSINESS_SETTINGS.pricingMinKsh,
      pricingMaxKsh: settings.pricingMaxKsh ?? DEFAULT_PUBLIC_BUSINESS_SETTINGS.pricingMaxKsh,
    };
  } catch {
    return { ...DEFAULT_PUBLIC_BUSINESS_SETTINGS };
  }
}
