"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/features/auth/rbac";
import {
  bulkImportEntriesSchema,
  createVaultEntrySchema,
  createVaultProjectSchema,
  exportVaultProjectSchema,
  reorderVaultEntriesSchema,
  updateVaultEntrySchema,
  updateVaultProjectSchema,
} from "@/lib/validations/vault";
import {
  bulkImportVaultEntries,
  createVaultEntry,
  createVaultProject,
  deleteVaultEntry,
  deleteVaultProject,
  exportVaultProject,
  reorderVaultEntries,
  revealVaultEntrySecret,
  rotateVaultEncryptionKeys,
  updateVaultEntry,
  updateVaultProject,
  VaultEntrySafeDTO,
  VaultProjectDetailDTO,
  VaultProjectSummaryDTO,
} from "@/server/services/vault";

function formatError(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

export async function createVaultProjectAction(
  rawInput: unknown
): Promise<
  | { success: true; project: VaultProjectDetailDTO }
  | { success: false; error: string }
> {
  try {
    const { user } = await requirePermission("vault.manage", {
      isQualifyingActivity: true,
    });
    const parsed = createVaultProjectSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid project details.",
      };
    }

    const project = await createVaultProject(parsed.data, user.id);
    revalidatePath("/master/vault");
    return { success: true, project };
  } catch (err) {
    return { success: false, error: formatError(err, "Failed to create project file.") };
  }
}

export async function updateVaultProjectAction(
  projectId: string,
  rawInput: unknown
): Promise<
  | { success: true; project: VaultProjectSummaryDTO }
  | { success: false; error: string }
> {
  try {
    const { user } = await requirePermission("vault.manage", {
      isQualifyingActivity: true,
    });
    const parsed = updateVaultProjectSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid project details.",
      };
    }

    const project = await updateVaultProject(projectId, parsed.data, user.id);
    revalidatePath("/master/vault");
    revalidatePath(`/master/vault/${projectId}`);
    return { success: true, project };
  } catch (err) {
    return { success: false, error: formatError(err, "Failed to update project file.") };
  }
}

export async function deleteVaultProjectAction(
  projectId: string
): Promise<{ success: true } | { success: false; error: string }> {
  try {
    const { user } = await requirePermission("vault.manage", {
      isQualifyingActivity: true,
    });
    await deleteVaultProject(projectId, user.id);
    revalidatePath("/master/vault");
    return { success: true };
  } catch (err) {
    return { success: false, error: formatError(err, "Failed to delete project file.") };
  }
}

export async function createVaultEntryAction(
  projectId: string,
  rawInput: unknown
): Promise<
  | { success: true; entry: VaultEntrySafeDTO }
  | { success: false; error: string }
> {
  try {
    const { user } = await requirePermission("vault.manage", {
      isQualifyingActivity: true,
    });
    const parsed = createVaultEntrySchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid variable details.",
      };
    }

    const entry = await createVaultEntry(projectId, parsed.data, user.id);
    revalidatePath("/master/vault");
    revalidatePath(`/master/vault/${projectId}`);
    return { success: true, entry };
  } catch (err) {
    return { success: false, error: formatError(err, "Failed to add variable.") };
  }
}

export async function updateVaultEntryAction(
  entryId: string,
  rawInput: unknown
): Promise<
  | { success: true; entry: VaultEntrySafeDTO }
  | { success: false; error: string }
> {
  try {
    const { user } = await requirePermission("vault.manage", {
      isQualifyingActivity: true,
    });
    const parsed = updateVaultEntrySchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid variable details.",
      };
    }

    const entry = await updateVaultEntry(entryId, parsed.data, user.id);
    revalidatePath("/master/vault");
    revalidatePath(`/master/vault/${entry.projectId}`);
    return { success: true, entry };
  } catch (err) {
    return { success: false, error: formatError(err, "Failed to update variable.") };
  }
}

export async function deleteVaultEntryAction(
  entryId: string
): Promise<{ success: true; projectId: string } | { success: false; error: string }> {
  try {
    const { user } = await requirePermission("vault.manage", {
      isQualifyingActivity: true,
    });
    const result = await deleteVaultEntry(entryId, user.id);
    revalidatePath("/master/vault");
    revalidatePath(`/master/vault/${result.projectId}`);
    return { success: true, projectId: result.projectId };
  } catch (err) {
    return { success: false, error: formatError(err, "Failed to delete variable.") };
  }
}

export async function bulkImportVaultEntriesAction(
  projectId: string,
  rawItems: unknown
): Promise<
  | { success: true; entries: VaultEntrySafeDTO[] }
  | { success: false; error: string }
> {
  try {
    const { user } = await requirePermission("vault.manage", {
      isQualifyingActivity: true,
    });
    const parsed = bulkImportEntriesSchema.safeParse(rawItems);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid import entries.",
      };
    }

    const entries = await bulkImportVaultEntries(projectId, parsed.data, user.id);
    revalidatePath("/master/vault");
    revalidatePath(`/master/vault/${projectId}`);
    return { success: true, entries };
  } catch (err) {
    return { success: false, error: formatError(err, "Failed to import variables.") };
  }
}

export async function revealVaultEntryAction(
  entryId: string
): Promise<{ success: true; value: string } | { success: false; error: string }> {
  try {
    const { user } = await requirePermission("vault.reveal", {
      isQualifyingActivity: true,
    });
    const result = await revealVaultEntrySecret(entryId, user.id);
    return { success: true, value: result.value };
  } catch (err) {
    return { success: false, error: formatError(err, "Failed to reveal secret.") };
  }
}

export async function reorderVaultEntriesAction(
  projectId: string,
  orderedIds: unknown
): Promise<{ success: true } | { success: false; error: string }> {
  try {
    const { user } = await requirePermission("vault.manage", {
      isQualifyingActivity: true,
    });
    const parsed = reorderVaultEntriesSchema.safeParse(orderedIds);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid reorder payload.",
      };
    }

    await reorderVaultEntries(projectId, parsed.data, user.id);
    revalidatePath(`/master/vault/${projectId}`);
    return { success: true };
  } catch (err) {
    return { success: false, error: formatError(err, "Failed to reorder variables.") };
  }
}

export async function exportVaultProjectAction(
  projectId: string,
  rawOptions: unknown
): Promise<
  | { success: true; filename: string; mimeType: string; content: string }
  | { success: false; error: string }
> {
  try {
    const parsed = exportVaultProjectSchema.safeParse(rawOptions);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid export options.",
      };
    }

    const { user } = await requirePermission("vault.read", {
      isQualifyingActivity: true,
    });
    if (parsed.data.includeSecrets) {
      await requirePermission("vault.reveal", {
        isQualifyingActivity: true,
      });
    }

    const exported = await exportVaultProject(projectId, parsed.data, user.id);
    return { success: true, ...exported };
  } catch (err) {
    return { success: false, error: formatError(err, "Failed to export project file.") };
  }
}

export async function rotateVaultKeysAction(): Promise<
  | { success: true; rotatedCount: number; activeKeyVersion: number }
  | { success: false; error: string }
> {
  try {
    const { user } = await requirePermission("vault.manage", {
      isQualifyingActivity: true,
    });
    await requirePermission("vault.reveal", {
      isQualifyingActivity: true,
    });

    const result = await rotateVaultEncryptionKeys(user.id);
    revalidatePath("/master/vault");
    return { success: true, ...result };
  } catch (err) {
    return { success: false, error: formatError(err, "Failed to rotate encryption keys.") };
  }
}
