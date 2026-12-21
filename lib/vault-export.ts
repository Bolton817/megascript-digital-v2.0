import {
  VAULT_ENTRY_CATEGORIES,
  VAULT_ENTRY_CATEGORY_LABELS,
  VAULT_PROJECT_STATUS_LABELS,
  VaultEntryCategoryValue,
  VaultProjectStatusValue,
} from "./validations/vault";

export interface ExportableVaultEntry {
  key: string;
  category: VaultEntryCategoryValue;
  isSecret: boolean;
  value: string | null;
  hasValue: boolean;
  hint: string | null;
  expiresAt: Date | string | null;
}

export interface ExportableVaultProject {
  name: string;
  slug: string;
  clientName: string | null;
  clientEmail: string | null;
  primaryDomain: string | null;
  status: VaultProjectStatusValue;
  notes: string | null;
  updatedAt: Date | string;
  entries: ExportableVaultEntry[];
}

export interface VaultExportOptions {
  includeSecrets: boolean;
}

const REDACTED_MARKER = "[REDACTED — shared separately]";
const EMPTY_MARKER = "(Not set)";

function formatIsoDate(value: Date | string | null): string {
  if (!value) return "";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

function resolveDisplayValue(
  entry: ExportableVaultEntry,
  includeSecrets: boolean,
  emptyFallback = EMPTY_MARKER
): string {
  if (!entry.hasValue) {
    return emptyFallback;
  }
  if (entry.isSecret && !includeSecrets) {
    return REDACTED_MARKER;
  }
  return entry.value ?? "";
}

/**
 * Neutralizes spreadsheet formula injection (leading =, +, -, @, tab, CR)
 * and applies RFC-4180 CSV quoting.
 */
export function sanitizeCsvCell(value: string): string {
  let safe = value ?? "";
  if (safe.length > 0 && /^[=+\-@\t\r]/.test(safe)) {
    safe = `'${safe}`;
  }
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function escapeMarkdownCell(value: string): string {
  return value.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

/**
 * Formats a vault project file as a clean Markdown handover sheet or sensitive backup.
 */
export function formatVaultHandoverMarkdown(
  project: ExportableVaultProject,
  options: VaultExportOptions
): string {
  const { includeSecrets } = options;
  const lines: string[] = [];

  lines.push(`# ${project.name}`);
  lines.push("");
  if (includeSecrets) {
    lines.push(
      "> **WARNING: SENSITIVE ADMIN BACKUP — INCLUDES DECRYPTED SECRETS.** Store securely and delete after use."
    );
  } else {
    lines.push(
      "> **Redacted Client Handover Sheet.** Encrypted passwords and secret keys are intentionally omitted and should be shared separately via a secure channel."
    );
  }
  lines.push("");
  lines.push(`- **Status:** ${VAULT_PROJECT_STATUS_LABELS[project.status] ?? project.status}`);
  if (project.clientName) lines.push(`- **Client:** ${project.clientName}`);
  if (project.clientEmail) lines.push(`- **Client Email:** ${project.clientEmail}`);
  if (project.primaryDomain) lines.push(`- **Primary Domain:** ${project.primaryDomain}`);
  const updated = formatIsoDate(project.updatedAt);
  if (updated) lines.push(`- **Last Updated:** ${updated}`);
  lines.push("");

  if (project.notes && project.notes.trim()) {
    lines.push("## Operational Notes");
    lines.push("");
    lines.push(project.notes.trim());
    lines.push("");
  }

  let hasAnyCategory = false;
  for (const cat of VAULT_ENTRY_CATEGORIES) {
    const items = project.entries.filter((e) => e.category === cat);
    if (items.length === 0) continue;
    hasAnyCategory = true;

    lines.push(`## ${VAULT_ENTRY_CATEGORY_LABELS[cat]}`);
    lines.push("");
    lines.push("| Variable | Value | Encrypted | Renewal Date | Hint |");
    lines.push("| --- | --- | --- | --- | --- |");

    for (const entry of items) {
      const displayVal = resolveDisplayValue(entry, includeSecrets);
      lines.push(
        `| ${escapeMarkdownCell(entry.key)} | ${escapeMarkdownCell(displayVal)} | ${
          entry.isSecret ? "Yes" : "No"
        } | ${formatIsoDate(entry.expiresAt) || "—"} | ${escapeMarkdownCell(
          entry.hint || "—"
        )} |`
      );
    }
    lines.push("");
  }

  if (!hasAnyCategory) {
    lines.push("_No variables recorded for this project._");
    lines.push("");
  }

  return lines.join("\n");
}

/**
 * Formats a vault project file as an RFC-4180 CSV with formula-injection protection.
 */
export function formatVaultHandoverCsv(
  project: ExportableVaultProject,
  options: VaultExportOptions
): string {
  const { includeSecrets } = options;
  const rows: string[] = [
    ["Category", "Variable", "Value", "Encrypted", "RenewalDate", "Hint"].join(","),
  ];

  for (const entry of project.entries) {
    const value = resolveDisplayValue(entry, includeSecrets, "");
    const row = [
      sanitizeCsvCell(VAULT_ENTRY_CATEGORY_LABELS[entry.category] ?? entry.category),
      sanitizeCsvCell(entry.key),
      sanitizeCsvCell(value),
      entry.isSecret ? "Yes" : "No",
      sanitizeCsvCell(formatIsoDate(entry.expiresAt)),
      sanitizeCsvCell(entry.hint ?? ""),
    ];
    rows.push(row.join(","));
  }

  return rows.join("\n");
}

/**
 * Formats a vault project file as structured JSON backup (redacted or unredacted).
 */
export function formatVaultBackupJson(
  project: ExportableVaultProject,
  options: VaultExportOptions
): string {
  const { includeSecrets } = options;
  const payload = {
    exportedAt: new Date().toISOString(),
    redacted: !includeSecrets,
    project: {
      name: project.name,
      slug: project.slug,
      clientName: project.clientName,
      clientEmail: project.clientEmail,
      primaryDomain: project.primaryDomain,
      status: project.status,
      notes: project.notes,
      updatedAt: formatIsoDate(project.updatedAt) || null,
    },
    entries: project.entries.map((entry) => ({
      key: entry.key,
      category: entry.category,
      isSecret: entry.isSecret,
      hasValue: entry.hasValue,
      value: !entry.hasValue
        ? null
        : entry.isSecret && !includeSecrets
          ? REDACTED_MARKER
          : entry.value,
      renewalDate: formatIsoDate(entry.expiresAt) || null,
      hint: entry.hint,
    })),
  };

  return JSON.stringify(payload, null, 2);
}
