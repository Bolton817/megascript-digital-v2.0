import crypto from "crypto";
import { db } from "@/server/db";
import {
  ClientVaultEntry,
  VaultEntryCategory,
  VaultProjectStatus,
} from "@prisma/client";
import {
  encryptVaultSecret,
  decryptVaultSecret,
  getActiveVaultKeyVersion,
  isVaultEncryptionConfigured,
  maskVaultSecret,
  reencryptVaultSecret,
} from "@/server/services/security/vault-encryption";
import { logAuditEvent } from "@/server/services/audit";
import {
  BulkImportEntryItem,
  CreateVaultEntryInput,
  CreateVaultProjectInput,
  UpdateVaultEntryInput,
  UpdateVaultProjectInput,
  VAULT_STARTER_TEMPLATES,
  VaultExportFormat,
} from "@/lib/validations/vault";
import {
  ExportableVaultProject,
  formatVaultBackupJson,
  formatVaultHandoverCsv,
  formatVaultHandoverMarkdown,
} from "@/lib/vault-export";

export interface VaultProjectSummaryDTO {
  id: string;
  name: string;
  slug: string;
  clientName: string | null;
  clientEmail: string | null;
  primaryDomain: string | null;
  status: VaultProjectStatus;
  notes: string | null;
  entryCount: number;
  secretCount: number;
  expiringSoonCount: number;
  entryKeys: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface VaultEntrySafeDTO {
  id: string;
  projectId: string;
  key: string;
  category: VaultEntryCategory;
  isSecret: boolean;
  value: string | null;
  hasValue: boolean;
  maskedValue: string | null;
  hint: string | null;
  expiresAt: Date | null;
  displayOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface VaultProjectDetailDTO {
  id: string;
  name: string;
  slug: string;
  clientName: string | null;
  clientEmail: string | null;
  primaryDomain: string | null;
  status: VaultProjectStatus;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  entries: VaultEntrySafeDTO[];
}

function slugifyName(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return base || "project";
}

function parseOptionalDate(raw?: string | null): Date | null {
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();
  const parsed = new Date(
    /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? `${trimmed}T00:00:00.000Z` : trimmed
  );
  if (Number.isNaN(parsed.getTime())) {
    throw new Error("Invalid expiry date.");
  }
  return parsed;
}

function normalizeOptionalText(raw?: string | null): string | null {
  if (raw === undefined || raw === null) return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Converts a database vault entry into a safe DTO that NEVER exposes `encryptedValue`
 * or secret plaintext on page loads or mutations.
 */
function toSafeEntryDTO(entry: ClientVaultEntry): VaultEntrySafeDTO {
  if (entry.isSecret) {
    const hasValue = Boolean(entry.encryptedValue && entry.encryptedValue.length > 0);
    return {
      id: entry.id,
      projectId: entry.projectId,
      key: entry.key,
      category: entry.category,
      isSecret: true,
      value: null,
      hasValue,
      maskedValue: hasValue ? maskVaultSecret() : null,
      hint: entry.hint,
      expiresAt: entry.expiresAt,
      displayOrder: entry.displayOrder,
      createdAt: entry.createdAt,
      updatedAt: entry.updatedAt,
    };
  }

  const hasValue = Boolean(entry.plainValue && entry.plainValue.trim().length > 0);
  return {
    id: entry.id,
    projectId: entry.projectId,
    key: entry.key,
    category: entry.category,
    isSecret: false,
    value: entry.plainValue,
    hasValue,
    maskedValue: null,
    hint: entry.hint,
    expiresAt: entry.expiresAt,
    displayOrder: entry.displayOrder,
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
  };
}

/**
 * Lists vault project files with aggregate counts. Never selects `encryptedValue` or `plainValue`.
 */
export async function listVaultProjects(filters?: {
  search?: string;
  status?: VaultProjectStatus;
}): Promise<VaultProjectSummaryDTO[]> {
  const search = filters?.search?.trim();
  const status = filters?.status;

  const projects = await db.clientVaultProject.findMany({
    where: {
      ...(status ? { status } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { clientName: { contains: search, mode: "insensitive" } },
              { clientEmail: { contains: search, mode: "insensitive" } },
              { primaryDomain: { contains: search, mode: "insensitive" } },
              {
                entries: {
                  some: { key: { contains: search, mode: "insensitive" } },
                },
              },
            ],
          }
        : {}),
    },
    include: {
      entries: {
        select: {
          key: true,
          isSecret: true,
          expiresAt: true,
        },
      },
    },
    orderBy: [{ updatedAt: "desc" }],
  });

  const soonThreshold = Date.now() + 30 * 24 * 60 * 60 * 1000;

  return projects.map((project) => {
    const entryCount = project.entries.length;
    const secretCount = project.entries.filter((e) => e.isSecret).length;
    const expiringSoonCount = project.entries.filter(
      (e) => e.expiresAt !== null && e.expiresAt.getTime() <= soonThreshold
    ).length;

    return {
      id: project.id,
      name: project.name,
      slug: project.slug,
      clientName: project.clientName,
      clientEmail: project.clientEmail,
      primaryDomain: project.primaryDomain,
      status: project.status,
      notes: project.notes,
      entryCount,
      secretCount,
      expiringSoonCount,
      entryKeys: project.entries.map((e) => e.key),
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
    };
  });
}

/**
 * Loads a single vault project file with safe DTO entries (secrets remain masked).
 */
export async function getVaultProjectById(
  projectId: string
): Promise<VaultProjectDetailDTO | null> {
  const project = await db.clientVaultProject.findUnique({
    where: { id: projectId },
    include: {
      entries: {
        orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
      },
    },
  });

  if (!project) return null;

  return {
    id: project.id,
    name: project.name,
    slug: project.slug,
    clientName: project.clientName,
    clientEmail: project.clientEmail,
    primaryDomain: project.primaryDomain,
    status: project.status,
    notes: project.notes,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
    entries: project.entries.map(toSafeEntryDTO),
  };
}

/**
 * Creates a new standalone vault project file and optionally seeds empty starter template slots.
 */
export async function createVaultProject(
  input: CreateVaultProjectInput,
  actorId: string
): Promise<VaultProjectDetailDTO> {
  const baseSlug = slugifyName(input.name);
  const existing = await db.clientVaultProject.findUnique({
    where: { slug: baseSlug },
    select: { id: true },
  });
  const slug = existing
    ? `${baseSlug}-${crypto.randomBytes(3).toString("hex")}`
    : baseSlug;

  const templateSlots = VAULT_STARTER_TEMPLATES[input.template]?.slots ?? [];

  const created = await db.clientVaultProject.create({
    data: {
      name: input.name.trim(),
      slug,
      clientName: normalizeOptionalText(input.clientName),
      clientEmail: normalizeOptionalText(input.clientEmail),
      primaryDomain: normalizeOptionalText(input.primaryDomain),
      status: input.status as VaultProjectStatus,
      notes: normalizeOptionalText(input.notes),
      createdById: actorId,
      ...(templateSlots.length > 0
        ? {
            entries: {
              create: templateSlots.map((slot, index) => ({
                key: slot.key,
                category: slot.category as VaultEntryCategory,
                isSecret: slot.isSecret,
                plainValue: null,
                encryptedValue: null,
                hint: slot.hint ?? null,
                displayOrder: index,
              })),
            },
          }
        : {}),
    },
    include: {
      entries: {
        orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
      },
    },
  });

  await logAuditEvent({
    actorId,
    action: "VAULT_PROJECT_CREATED",
    targetType: "CLIENT_VAULT_PROJECT",
    targetId: created.id,
    metadata: {
      name: created.name,
      template: input.template,
      slotCount: templateSlots.length,
    },
  });

  return {
    id: created.id,
    name: created.name,
    slug: created.slug,
    clientName: created.clientName,
    clientEmail: created.clientEmail,
    primaryDomain: created.primaryDomain,
    status: created.status,
    notes: created.notes,
    createdAt: created.createdAt,
    updatedAt: created.updatedAt,
    entries: created.entries.map(toSafeEntryDTO),
  };
}

/**
 * Updates metadata for an existing vault project file.
 */
export async function updateVaultProject(
  projectId: string,
  input: UpdateVaultProjectInput,
  actorId: string
): Promise<VaultProjectSummaryDTO> {
  const updated = await db.clientVaultProject.update({
    where: { id: projectId },
    data: {
      name: input.name.trim(),
      clientName: normalizeOptionalText(input.clientName),
      clientEmail: normalizeOptionalText(input.clientEmail),
      primaryDomain: normalizeOptionalText(input.primaryDomain),
      status: input.status as VaultProjectStatus,
      notes: normalizeOptionalText(input.notes),
    },
    include: {
      entries: {
        select: { key: true, isSecret: true, expiresAt: true },
      },
    },
  });

  await logAuditEvent({
    actorId,
    action: "VAULT_PROJECT_UPDATED",
    targetType: "CLIENT_VAULT_PROJECT",
    targetId: updated.id,
    metadata: {
      name: updated.name,
      status: updated.status,
    },
  });

  const soonThreshold = Date.now() + 30 * 24 * 60 * 60 * 1000;
  return {
    id: updated.id,
    name: updated.name,
    slug: updated.slug,
    clientName: updated.clientName,
    clientEmail: updated.clientEmail,
    primaryDomain: updated.primaryDomain,
    status: updated.status,
    notes: updated.notes,
    entryCount: updated.entries.length,
    secretCount: updated.entries.filter((e) => e.isSecret).length,
    expiringSoonCount: updated.entries.filter(
      (e) => e.expiresAt !== null && e.expiresAt.getTime() <= soonThreshold
    ).length,
    entryKeys: updated.entries.map((e) => e.key),
    createdAt: updated.createdAt,
    updatedAt: updated.updatedAt,
  };
}

/**
 * Permanently deletes a vault project file and cascades to all its variables.
 */
export async function deleteVaultProject(
  projectId: string,
  actorId: string
): Promise<void> {
  const existing = await db.clientVaultProject.findUnique({
    where: { id: projectId },
    select: { id: true, name: true },
  });
  if (!existing) {
    throw new Error("Project file not found.");
  }

  await db.clientVaultProject.delete({
    where: { id: projectId },
  });

  await logAuditEvent({
    actorId,
    action: "VAULT_PROJECT_DELETED",
    targetType: "CLIENT_VAULT_PROJECT",
    targetId: existing.id,
    metadata: { name: existing.name },
  });
}

/**
 * Creates a single variable inside a vault project, strictly separating plaintext and ciphertext columns.
 */
export async function createVaultEntry(
  projectId: string,
  input: CreateVaultEntryInput,
  actorId: string
): Promise<VaultEntrySafeDTO> {
  const project = await db.clientVaultProject.findUnique({
    where: { id: projectId },
    select: { id: true },
  });
  if (!project) {
    throw new Error("Project file not found.");
  }

  const maxOrderAgg = await db.clientVaultEntry.aggregate({
    where: { projectId },
    _max: { displayOrder: true },
  });
  const nextOrder = (maxOrderAgg._max.displayOrder ?? -1) + 1;

  const isSecret = Boolean(input.isSecret);
  const rawValue = input.value ?? "";
  const plainValue = isSecret ? null : rawValue.length > 0 ? rawValue : null;
  const encryptedValue =
    isSecret && rawValue.length > 0 ? encryptVaultSecret(rawValue) : null;
  const activeKeyVersion = getActiveVaultKeyVersion();

  const [created] = await db.$transaction([
    db.clientVaultEntry.create({
      data: {
        projectId,
        key: input.key.trim(),
        category: input.category as VaultEntryCategory,
        isSecret,
        plainValue,
        encryptedValue,
        keyVersion: activeKeyVersion,
        hint: normalizeOptionalText(input.hint),
        expiresAt: parseOptionalDate(input.expiresAt),
        displayOrder: nextOrder,
      },
    }),
    db.clientVaultProject.update({
      where: { id: projectId },
      data: { updatedAt: new Date() },
    }),
  ]);

  await logAuditEvent({
    actorId,
    action: "VAULT_ENTRY_CREATED",
    targetType: "CLIENT_VAULT_ENTRY",
    targetId: created.id,
    metadata: {
      projectId,
      key: created.key,
      category: created.category,
      isSecret: created.isSecret,
    },
  });

  return toSafeEntryDTO(created);
}

/**
 * Updates an existing variable and handles all 4 transitions between secret and non-secret storage.
 */
export async function updateVaultEntry(
  entryId: string,
  input: UpdateVaultEntryInput,
  actorId: string
): Promise<VaultEntrySafeDTO> {
  const existing = await db.clientVaultEntry.findUnique({
    where: { id: entryId },
  });
  if (!existing) {
    throw new Error("Variable entry not found.");
  }

  const nextIsSecret = Boolean(input.isSecret);
  let plainValue: string | null = null;
  let encryptedValue: string | null = null;

  let nextKeyVersion = existing.keyVersion;
  if (existing.isSecret && nextIsSecret) {
    if (input.value !== undefined) {
      encryptedValue = input.value.length > 0 ? encryptVaultSecret(input.value) : null;
      nextKeyVersion = getActiveVaultKeyVersion();
    } else {
      encryptedValue = existing.encryptedValue;
    }
    plainValue = null;
  } else if (!existing.isSecret && nextIsSecret) {
    const source =
      input.value !== undefined ? input.value : (existing.plainValue ?? "");
    encryptedValue = source.length > 0 ? encryptVaultSecret(source) : null;
    nextKeyVersion = getActiveVaultKeyVersion();
    plainValue = null;
  } else if (existing.isSecret && !nextIsSecret) {
    const source =
      input.value !== undefined
        ? input.value
        : existing.encryptedValue
          ? decryptVaultSecret(existing.encryptedValue)
          : "";
    plainValue = source.length > 0 ? source : null;
    encryptedValue = null;
  } else {
    if (input.value !== undefined) {
      plainValue = input.value.length > 0 ? input.value : null;
    } else {
      plainValue = existing.plainValue;
    }
    encryptedValue = null;
  }

  const [updated] = await db.$transaction([
    db.clientVaultEntry.update({
      where: { id: entryId },
      data: {
        key: input.key.trim(),
        category: input.category as VaultEntryCategory,
        isSecret: nextIsSecret,
        plainValue,
        encryptedValue,
        keyVersion: nextKeyVersion,
        hint: normalizeOptionalText(input.hint),
        expiresAt: parseOptionalDate(input.expiresAt),
      },
    }),
    db.clientVaultProject.update({
      where: { id: existing.projectId },
      data: { updatedAt: new Date() },
    }),
  ]);

  await logAuditEvent({
    actorId,
    action: "VAULT_ENTRY_UPDATED",
    targetType: "CLIENT_VAULT_ENTRY",
    targetId: updated.id,
    metadata: {
      projectId: existing.projectId,
      key: updated.key,
      category: updated.category,
      isSecret: updated.isSecret,
    },
  });

  return toSafeEntryDTO(updated);
}

/**
 * Deletes a single variable from a vault project file.
 */
export async function deleteVaultEntry(
  entryId: string,
  actorId: string
): Promise<{ projectId: string }> {
  const existing = await db.clientVaultEntry.findUnique({
    where: { id: entryId },
    select: { id: true, projectId: true, key: true, isSecret: true },
  });
  if (!existing) {
    throw new Error("Variable entry not found.");
  }

  await db.$transaction([
    db.clientVaultEntry.delete({ where: { id: entryId } }),
    db.clientVaultProject.update({
      where: { id: existing.projectId },
      data: { updatedAt: new Date() },
    }),
  ]);

  await logAuditEvent({
    actorId,
    action: "VAULT_ENTRY_DELETED",
    targetType: "CLIENT_VAULT_ENTRY",
    targetId: existing.id,
    metadata: {
      projectId: existing.projectId,
      key: existing.key,
      isSecret: existing.isSecret,
    },
  });

  return { projectId: existing.projectId };
}

/**
 * Bulk imports parsed key-value entries into a vault project file within a transaction.
 */
export async function bulkImportVaultEntries(
  projectId: string,
  items: BulkImportEntryItem[],
  actorId: string
): Promise<VaultEntrySafeDTO[]> {
  const project = await db.clientVaultProject.findUnique({
    where: { id: projectId },
    select: { id: true },
  });
  if (!project) {
    throw new Error("Project file not found.");
  }

  const maxOrderAgg = await db.clientVaultEntry.aggregate({
    where: { projectId },
    _max: { displayOrder: true },
  });
  let nextOrder = (maxOrderAgg._max.displayOrder ?? -1) + 1;

  const activeKeyVersion = getActiveVaultKeyVersion();
  const prepared = items.map((item) => {
    const isSecret = Boolean(item.isSecret);
    const rawValue = item.value ?? "";
    const plainValue = isSecret ? null : rawValue.length > 0 ? rawValue : null;
    const encryptedValue =
      isSecret && rawValue.length > 0 ? encryptVaultSecret(rawValue) : null;

    return {
      projectId,
      key: item.key.trim(),
      category: item.category as VaultEntryCategory,
      isSecret,
      plainValue,
      encryptedValue,
      keyVersion: activeKeyVersion,
      hint: normalizeOptionalText(item.hint),
      displayOrder: nextOrder++,
    };
  });

  const createdEntries = await db.$transaction(async (tx) => {
    const rows: ClientVaultEntry[] = [];
    for (const data of prepared) {
      const created = await tx.clientVaultEntry.create({ data });
      rows.push(created);
    }
    await tx.clientVaultProject.update({
      where: { id: projectId },
      data: { updatedAt: new Date() },
    });
    return rows;
  });

  const secretCount = prepared.filter((p) => p.isSecret).length;

  await logAuditEvent({
    actorId,
    action: "VAULT_ENTRIES_BULK_IMPORTED",
    targetType: "CLIENT_VAULT_PROJECT",
    targetId: projectId,
    metadata: {
      projectId,
      count: createdEntries.length,
      secretCount,
    },
  });

  return createdEntries.map(toSafeEntryDTO);
}

/**
 * Decrypts and returns a single secret entry on demand, writing an immutable audit log
 * entry that NEVER contains the decrypted value.
 */
export async function revealVaultEntrySecret(
  entryId: string,
  actorId: string
): Promise<{ value: string }> {
  const entry = await db.clientVaultEntry.findUnique({
    where: { id: entryId },
    include: {
      project: {
        select: { id: true, name: true },
      },
    },
  });
  if (!entry) {
    throw new Error("Variable entry not found.");
  }

  let value = "";
  if (entry.isSecret) {
    if (!entry.encryptedValue) {
      return { value: "" };
    }
    value = decryptVaultSecret(entry.encryptedValue);
  } else {
    value = entry.plainValue ?? "";
  }

  await logAuditEvent({
    actorId,
    action: "VAULT_SECRET_REVEALED",
    targetType: "CLIENT_VAULT_ENTRY",
    targetId: entry.id,
    metadata: {
      projectId: entry.projectId,
      projectName: entry.project.name,
      key: entry.key,
    },
  });

  return { value };
}

/**
 * Persists a new manual displayOrder for all entries in a vault project file.
 * Rejects missing, duplicate, or foreign entry IDs.
 */
export async function reorderVaultEntries(
  projectId: string,
  orderedIds: string[],
  actorId: string
): Promise<void> {
  const existing = await db.clientVaultEntry.findMany({
    where: { projectId },
    select: { id: true },
  });

  const existingIds = new Set(existing.map((e) => e.id));
  const seen = new Set<string>();
  if (orderedIds.length !== existing.length) {
    throw new Error("Reorder list does not match current project variables.");
  }
  for (const id of orderedIds) {
    if (!existingIds.has(id) || seen.has(id)) {
      throw new Error("Invalid or duplicate variable ID in reorder request.");
    }
    seen.add(id);
  }

  await db.$transaction([
    ...orderedIds.map((id, index) =>
      db.clientVaultEntry.update({
        where: { id },
        data: { displayOrder: index },
      })
    ),
    db.clientVaultProject.update({
      where: { id: projectId },
      data: { updatedAt: new Date() },
    }),
  ]);

  await logAuditEvent({
    actorId,
    action: "VAULT_ENTRIES_REORDERED",
    targetType: "CLIENT_VAULT_PROJECT",
    targetId: projectId,
    metadata: { count: orderedIds.length },
  });
}

/**
 * Exports a vault project file as a redacted handover sheet or sensitive decrypted backup.
 * Always writes an audit log entry without logging secret values.
 */
export async function exportVaultProject(
  projectId: string,
  options: { format: VaultExportFormat; includeSecrets: boolean },
  actorId: string
): Promise<{ filename: string; mimeType: string; content: string }> {
  const project = await db.clientVaultProject.findUnique({
    where: { id: projectId },
    include: {
      entries: {
        orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
      },
    },
  });

  if (!project) {
    throw new Error("Project file not found.");
  }

  const exportable: ExportableVaultProject = {
    name: project.name,
    slug: project.slug,
    clientName: project.clientName,
    clientEmail: project.clientEmail,
    primaryDomain: project.primaryDomain,
    status: project.status,
    notes: project.notes,
    updatedAt: project.updatedAt,
    entries: project.entries.map((entry) => {
      if (entry.isSecret) {
        const hasValue = Boolean(entry.encryptedValue && entry.encryptedValue.length > 0);
        const value =
          options.includeSecrets && entry.encryptedValue
            ? decryptVaultSecret(entry.encryptedValue)
            : null;
        return {
          key: entry.key,
          category: entry.category,
          isSecret: true,
          value,
          hasValue,
          hint: entry.hint,
          expiresAt: entry.expiresAt,
        };
      }
      const hasValue = Boolean(entry.plainValue && entry.plainValue.trim().length > 0);
      return {
        key: entry.key,
        category: entry.category,
        isSecret: false,
        value: entry.plainValue,
        hasValue,
        hint: entry.hint,
        expiresAt: entry.expiresAt,
      };
    }),
  };

  let content: string;
  let ext: string;
  let mimeType: string;

  if (options.format === "markdown") {
    content = formatVaultHandoverMarkdown(exportable, {
      includeSecrets: options.includeSecrets,
    });
    ext = "md";
    mimeType = "text/markdown;charset=utf-8";
  } else if (options.format === "csv") {
    content = formatVaultHandoverCsv(exportable, {
      includeSecrets: options.includeSecrets,
    });
    ext = "csv";
    mimeType = "text/csv;charset=utf-8";
  } else {
    content = formatVaultBackupJson(exportable, {
      includeSecrets: options.includeSecrets,
    });
    ext = "json";
    mimeType = "application/json;charset=utf-8";
  }

  const suffix = options.includeSecrets ? "backup-sensitive" : "handover";
  const filename = `${project.slug}-${suffix}.${ext}`;

  await logAuditEvent({
    actorId,
    action: "VAULT_PROJECT_EXPORTED",
    targetType: "CLIENT_VAULT_PROJECT",
    targetId: project.id,
    metadata: {
      projectName: project.name,
      format: options.format,
      includeSecrets: options.includeSecrets,
      entryCount: project.entries.length,
    },
  });

  return { filename, mimeType, content };
}

/**
 * Re-encrypts all stored vault secrets under the active encryption key and key version.
 * Prepares all payloads in memory first so a single decryption failure aborts atomically.
 */
export async function rotateVaultEncryptionKeys(actorId: string): Promise<{
  rotatedCount: number;
  activeKeyVersion: number;
}> {
  if (!isVaultEncryptionConfigured()) {
    throw new Error(
      "Active vault encryption key is not configured or uses an invalid placeholder."
    );
  }

  const activeKeyVersion = getActiveVaultKeyVersion();
  const entries = await db.clientVaultEntry.findMany({
    where: {
      isSecret: true,
      encryptedValue: { not: null },
    },
    select: {
      id: true,
      encryptedValue: true,
    },
  });

  const prepared: Array<{ id: string; encryptedValue: string; keyVersion: number }> = [];
  for (const entry of entries) {
    if (!entry.encryptedValue) continue;
    const rotated = reencryptVaultSecret(entry.encryptedValue);
    prepared.push({
      id: entry.id,
      encryptedValue: rotated.encryptedValue,
      keyVersion: rotated.keyVersion,
    });
  }

  if (prepared.length > 0) {
    await db.$transaction(
      prepared.map((item) =>
        db.clientVaultEntry.update({
          where: { id: item.id },
          data: {
            encryptedValue: item.encryptedValue,
            keyVersion: item.keyVersion,
          },
        })
      )
    );
  }

  await logAuditEvent({
    actorId,
    action: "VAULT_KEYS_ROTATED",
    targetType: "CLIENT_VAULT_SYSTEM",
    targetId: null,
    metadata: {
      source: "admin-ui",
      rotatedCount: prepared.length,
      activeKeyVersion,
    },
  });

  return {
    rotatedCount: prepared.length,
    activeKeyVersion,
  };
}
