/**
 * Smart Project Enquiry Wizard - Type Definitions
 * MegaScript Digital Corporate Systems
 */

export type EnquiryIntent = "services" | "product" | "partnership" | "other";

export type ServiceId =
  | "web-development"
  | "web-app"
  | "mobile-app"
  | "graphic-design"
  | "video-editing"
  | "google-maps"
  | "business-coaching";

export type ProductId = "fortress" | "leaseflow" | "uzadigital" | "fmscheduler";

export type CurrencyCode = "KES" | "USD" | "EUR" | "GBP" | "TZS" | "UGX";

export interface QuestionOption {
  value: string;
  label: string;
  description?: string;
  badge?: string;
}

export type QuestionInputType =
  | "radio"
  | "checkbox"
  | "select"
  | "text"
  | "textarea";

export interface WizardQuestion {
  id: string;
  label: string;
  description?: string;
  type: QuestionInputType;
  options?: QuestionOption[];
  placeholder?: string;
  required?: boolean;
  conditional?: {
    fieldId: string;
    operator: "equals" | "includes" | "notEquals";
    value: any;
  };
}

export interface ServiceDefinition {
  id: ServiceId;
  name: string;
  shortName: string;
  tagline: string;
  iconName: string; // Lucide icon identifier
  accentColor: string;
  questions: WizardQuestion[];
}

export interface ProductDefinition {
  id: ProductId;
  name: string;
  tagline: string;
  description: string;
  badge: string;
  iconName: string;
}

export interface UploadedAttachment {
  id: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  storagePath: string;
  storageProvider?: string;
}

export interface ExternalResourceLink {
  id: string;
  platform: string;
  url: string;
}

export interface WizardFormState {
  intent: EnquiryIntent;
  selectedServices: ServiceId[];
  selectedProduct: string;
  business: {
    brandName: string;
    industry: string;
    location: string;
    targetAudience: string;
    onlinePresence: string[];
    onlineUrls: Record<string, string>;
    briefDescription: string;
  };
  serviceAnswers: Record<string, Record<string, any>>;
  materials: {
    files: UploadedAttachment[];
    externalLinks: ExternalResourceLink[];
    markdownBrief: string;
  };
  budget: {
    currency: CurrencyCode;
    budgetRange: string;
    urgency: string;
    targetLaunchDate?: string;
    consultationFormat: string;
  };
  contact: {
    fullName: string;
    workEmail: string;
    phone: string;
    position: string;
    organization: string;
    preferredChannel: string;
    privacyConsent: boolean;
    newsletterConsent: boolean;
  };
  // Anti-spam & Idempotency
  honeypot: string;
  sessionStartedAt: number;
  idempotencyKey: string;
}

export interface WizardStepDefinition {
  id: string;
  key: string;
  title: string;
  subtitle?: string;
  category: "intent" | "services" | "business" | "discovery" | "materials" | "budget" | "contact" | "review";
  serviceId?: ServiceId;
}
