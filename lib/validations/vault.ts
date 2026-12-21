import { z } from "zod";

// Client-safe literal union types mirroring Prisma enums without bundling @prisma/client runtime
export const VAULT_PROJECT_STATUSES = [
  "ACTIVE",
  "MAINTENANCE",
  "HANDED_OVER",
  "ARCHIVED",
] as const;

export type VaultProjectStatusValue = (typeof VAULT_PROJECT_STATUSES)[number];

export const VAULT_PROJECT_STATUS_LABELS: Record<VaultProjectStatusValue, string> = {
  ACTIVE: "Active",
  MAINTENANCE: "Maintenance",
  HANDED_OVER: "Handed Over",
  ARCHIVED: "Archived",
};

export const VAULT_ENTRY_CATEGORIES = [
  "DOMAIN",
  "HOSTING",
  "EMAIL",
  "DATABASE",
  "CMS_ADMIN",
  "API_KEY",
  "DNS",
  "OTHER",
] as const;

export type VaultEntryCategoryValue = (typeof VAULT_ENTRY_CATEGORIES)[number];

export const VAULT_ENTRY_CATEGORY_LABELS: Record<VaultEntryCategoryValue, string> = {
  DOMAIN: "Domain & Registrar",
  HOSTING: "Hosting & Server",
  EMAIL: "Email Accounts",
  DATABASE: "Database & Supabase",
  CMS_ADMIN: "CMS & Admin Logins",
  API_KEY: "API Keys & Tokens",
  DNS: "DNS & Cloudflare",
  OTHER: "Other",
};

export const VAULT_TEMPLATE_KEYS = [
  "NONE",
  "STANDARD_WEBSITE",
  "FULLSTACK_SUPABASE",
] as const;

export type VaultTemplateKey = (typeof VAULT_TEMPLATE_KEYS)[number];

export interface VaultTemplateSlot {
  key: string;
  category: VaultEntryCategoryValue;
  isSecret: boolean;
  hint?: string;
}

export const VAULT_STARTER_TEMPLATES: Record<
  VaultTemplateKey,
  { label: string; description: string; slots: VaultTemplateSlot[] }
> = {
  NONE: {
    label: "Blank Project File",
    description: "Start empty and add variables as needed.",
    slots: [],
  },
  STANDARD_WEBSITE: {
    label: "Standard Client Website",
    description: "Pre-fills domain, hosting, business email, and website admin slots.",
    slots: [
      { key: "Domain Name", category: "DOMAIN", isSecret: false },
      { key: "Domain Registrar URL", category: "DOMAIN", isSecret: false },
      { key: "Registrar Email", category: "DOMAIN", isSecret: false },
      { key: "Registrar Password", category: "DOMAIN", isSecret: true },
      { key: "Hosting Panel URL", category: "HOSTING", isSecret: false },
      { key: "Hosting Email", category: "HOSTING", isSecret: false },
      { key: "Hosting Password", category: "HOSTING", isSecret: true },
      { key: "Business Email", category: "EMAIL", isSecret: false },
      { key: "Business Email Password", category: "EMAIL", isSecret: true },
      { key: "Website Admin URL", category: "CMS_ADMIN", isSecret: false },
      { key: "Website Admin Email", category: "CMS_ADMIN", isSecret: false },
      { key: "Website Admin Password", category: "CMS_ADMIN", isSecret: true },
    ],
  },
  FULLSTACK_SUPABASE: {
    label: "Full-Stack Web App (Hosting + Supabase)",
    description: "Pre-fills registrar, Netlify/Vercel hosting, Supabase, and admin slots.",
    slots: [
      { key: "Domain Name", category: "DOMAIN", isSecret: false },
      { key: "Registrar Account", category: "DOMAIN", isSecret: false },
      { key: "Registrar Password", category: "DOMAIN", isSecret: true },
      { key: "Hosting Account (Netlify/Vercel)", category: "HOSTING", isSecret: false },
      { key: "Hosting Password", category: "HOSTING", isSecret: true },
      { key: "Supabase Account Email", category: "DATABASE", isSecret: false },
      { key: "Supabase Account Password", category: "DATABASE", isSecret: true },
      { key: "Supabase Project URL", category: "DATABASE", isSecret: false },
      { key: "Supabase DB Password", category: "DATABASE", isSecret: true },
      { key: "Supabase Service Role Key", category: "API_KEY", isSecret: true },
      { key: "Admin Email", category: "CMS_ADMIN", isSecret: false },
      { key: "Admin Password", category: "CMS_ADMIN", isSecret: true },
    ],
  },
};

const SECRET_KEY_REGEX =
  /password|passwd|pwd|secret|token|api[\s_-]?key|private[\s_-]?key|access[\s_-]?key|service[\s_-]?role|auth[\s_-]?key|pin\b|otp|recovery|passphrase|connection[\s_-]?string|database[\s_-]?url|db[\s_-]?url|jwt/i;

/**
 * Automatically determines whether a variable name likely represents a secret/credential.
 */
export function detectSecretKey(key: string): boolean {
  if (!key) return false;
  return SECRET_KEY_REGEX.test(key.trim());
}

/**
 * Suggests an appropriate category based on keywords in the variable name.
 */
export function guessEntryCategory(key: string): VaultEntryCategoryValue {
  const lower = (key || "").toLowerCase();
  if (/dns|nameserver|cloudflare|\bmx\b|\btxt\b|cname/.test(lower)) return "DNS";
  if (/domain|registrar|whois|\bssl\b/.test(lower)) return "DOMAIN";
  if (/host|cpanel|netlify|vercel|vps|server|\bftp\b|\bssh\b/.test(lower)) return "HOSTING";
  if (/email|mail|smtp|imap|gmail|zoho|brevo/.test(lower)) return "EMAIL";
  if (/supabase|postgres|mysql|mongo|database|\bdb\b|redis/.test(lower)) return "DATABASE";
  if (/admin|\bwp\b|wordpress|cms|dashboard|login|master/.test(lower)) return "CMS_ADMIN";
  if (/api|key|token|webhook|secret|stripe|mpesa/.test(lower)) return "API_KEY";
  return "OTHER";
}

export interface ParsedVaultImportLine {
  key: string;
  value: string;
  isSecret: boolean;
  category: VaultEntryCategoryValue;
}

function stripSurroundingQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

/**
 * Parses multi-line `KEY=VALUE` or `KEY: VALUE` text into vault entries,
 * ignoring blank lines and `#` comments while preserving URLs containing `://`.
 */
export function parseKeyValueLines(raw: string): ParsedVaultImportLine[] {
  if (!raw || typeof raw !== "string") return [];

  const results: ParsedVaultImportLine[] = [];
  const lines = raw.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    const eqIndex = line.indexOf("=");
    const protoIndex = line.indexOf("://");

    // Find the first ':' that is NOT part of '://'
    let colonIndex = -1;
    let searchFrom = 0;
    while (searchFrom < line.length) {
      const idx = line.indexOf(":", searchFrom);
      if (idx === -1) break;
      if (line.slice(idx, idx + 3) === "://") {
        searchFrom = idx + 3;
        continue;
      }
      colonIndex = idx;
      break;
    }

    let splitIndex = -1;
    // Prefer '=' if it appears before any '://' or before a non-URL ':'
    if (eqIndex > 0 && (protoIndex === -1 || eqIndex < protoIndex)) {
      if (colonIndex === -1 || eqIndex < colonIndex) {
        splitIndex = eqIndex;
      } else {
        splitIndex = colonIndex;
      }
    } else if (colonIndex > 0) {
      splitIndex = colonIndex;
    } else if (eqIndex > 0) {
      splitIndex = eqIndex;
    }

    if (splitIndex <= 0) continue;

    const key = line.slice(0, splitIndex).trim();
    const rawVal = line.slice(splitIndex + 1);
    const value = stripSurroundingQuotes(rawVal);

    if (!key) continue;

    results.push({
      key: key.slice(0, 120),
      value,
      isSecret: detectSecretKey(key),
      category: guessEntryCategory(key),
    });
  }

  return results;
}

const optionalTrimmedString = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Must be at most ${max} characters`)
    .optional()
    .or(z.literal(""));

const optionalEmailString = z
  .string()
  .trim()
  .email("Enter a valid email address")
  .max(200)
  .optional()
  .or(z.literal(""));

const optionalDateString = z
  .string()
  .trim()
  .refine(
    (val) => {
      if (!val) return true;
      return !Number.isNaN(Date.parse(val));
    },
    { message: "Enter a valid date" }
  )
  .optional()
  .nullable()
  .or(z.literal(""));

export const createVaultProjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Project name is required")
    .max(120, "Project name must be at most 120 characters"),
  clientName: optionalTrimmedString(120),
  clientEmail: optionalEmailString,
  primaryDomain: optionalTrimmedString(200),
  status: z.enum(VAULT_PROJECT_STATUSES).default("ACTIVE"),
  notes: optionalTrimmedString(5000),
  template: z.enum(VAULT_TEMPLATE_KEYS).default("NONE"),
});

export type CreateVaultProjectInput = z.infer<typeof createVaultProjectSchema>;

export const updateVaultProjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Project name is required")
    .max(120, "Project name must be at most 120 characters"),
  clientName: optionalTrimmedString(120),
  clientEmail: optionalEmailString,
  primaryDomain: optionalTrimmedString(200),
  status: z.enum(VAULT_PROJECT_STATUSES).default("ACTIVE"),
  notes: optionalTrimmedString(5000),
});

export type UpdateVaultProjectInput = z.infer<typeof updateVaultProjectSchema>;

export const createVaultEntrySchema = z.object({
  key: z
    .string()
    .trim()
    .min(1, "Variable name is required")
    .max(120, "Variable name must be at most 120 characters"),
  category: z.enum(VAULT_ENTRY_CATEGORIES).default("OTHER"),
  isSecret: z.boolean().default(false),
  value: z.string().max(10000, "Value is too long").default(""),
  hint: optionalTrimmedString(300),
  expiresAt: optionalDateString,
});

export type CreateVaultEntryInput = z.infer<typeof createVaultEntrySchema>;

export const updateVaultEntrySchema = z.object({
  key: z
    .string()
    .trim()
    .min(1, "Variable name is required")
    .max(120, "Variable name must be at most 120 characters"),
  category: z.enum(VAULT_ENTRY_CATEGORIES).default("OTHER"),
  isSecret: z.boolean().default(false),
  // undefined means keep existing stored value unchanged
  value: z.string().max(10000, "Value is too long").optional(),
  hint: optionalTrimmedString(300),
  expiresAt: optionalDateString,
});

export type UpdateVaultEntryInput = z.infer<typeof updateVaultEntrySchema>;

export const bulkImportEntriesSchema = z
  .array(
    z.object({
      key: z.string().trim().min(1).max(120),
      value: z.string().max(10000).default(""),
      category: z.enum(VAULT_ENTRY_CATEGORIES).default("OTHER"),
      isSecret: z.boolean().default(false),
      hint: optionalTrimmedString(300),
    })
  )
  .min(1, "Add at least one valid entry to import")
  .max(100, "You can import at most 100 entries at once");

export type BulkImportEntryItem = z.infer<typeof bulkImportEntriesSchema>[number];

export const reorderVaultEntriesSchema = z
  .array(z.string().min(1))
  .min(1, "At least one entry ID is required")
  .max(500, "Cannot reorder more than 500 entries at once");

export const VAULT_EXPORT_FORMATS = ["markdown", "csv", "json"] as const;

export type VaultExportFormat = (typeof VAULT_EXPORT_FORMATS)[number];

export const exportVaultProjectSchema = z.object({
  format: z.enum(VAULT_EXPORT_FORMATS),
  includeSecrets: z.boolean().default(false),
});

export type ExportVaultProjectInput = z.infer<typeof exportVaultProjectSchema>;
