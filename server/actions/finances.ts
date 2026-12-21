"use server";

import { revalidatePath } from "next/cache";
import { FinanceDocumentStatus, FinanceProjectStatus } from "@prisma/client";
import { requirePermission } from "@/features/auth/rbac";
import {
  createFinanceDocumentSchema,
  createFinanceProjectSchema,
  listFinanceDocumentsQuerySchema,
  listFinancePaymentsQuerySchema,
  recordFinancePaymentSchema,
  updateFinanceDocumentSchema,
  updateFinanceDocumentStatusSchema,
  updateFinancePaymentSchema,
  updateFinanceProfileSchema,
  updateFinanceProjectSchema,
  updateFinanceProjectStatusSchema,
} from "@/lib/validations/finances";
import {
  createFinanceDocument,
  createFinanceProject,
  deleteFinanceDocument,
  deleteFinancePayment,
  deleteFinanceProject,
  listFinanceDocumentsPage,
  listFinancePaymentsPage,
  recordFinancePayment,
  updateFinanceDocument,
  updateFinanceDocumentStatus,
  updateFinancePayment,
  updateFinanceProfile,
  updateFinanceProject,
  updateFinanceProjectStatus,
} from "@/server/services/finances";

function formatError(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export async function createFinanceProjectAction(rawInput: unknown) {
  try {
    const { user } = await requirePermission("finances.manage", {
      isQualifyingActivity: true,
    });
    const parsed = createFinanceProjectSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false as const,
        error: parsed.error.issues[0]?.message || "Invalid project details.",
      };
    }

    const project = await createFinanceProject(parsed.data, user.id);
    revalidatePath("/master/finances");
    return { success: true as const, project };
  } catch (err) {
    return {
      success: false as const,
      error: formatError(err, "Failed to create project record."),
    };
  }
}

export async function updateFinanceProjectAction(
  projectId: string,
  rawInput: unknown
) {
  try {
    const { user } = await requirePermission("finances.manage", {
      isQualifyingActivity: true,
    });
    const parsed = updateFinanceProjectSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false as const,
        error: parsed.error.issues[0]?.message || "Invalid project details.",
      };
    }

    await updateFinanceProject(projectId, parsed.data, user.id);
    revalidatePath("/master/finances");
    revalidatePath(`/master/finances/projects/${projectId}`);
    return { success: true as const };
  } catch (err) {
    return {
      success: false as const,
      error: formatError(err, "Failed to update project record."),
    };
  }
}

export async function updateFinanceProjectStatusAction(
  projectId: string,
  rawStatus: unknown
) {
  try {
    const { user } = await requirePermission("finances.manage", {
      isQualifyingActivity: true,
    });
    const parsed = updateFinanceProjectStatusSchema.safeParse({ status: rawStatus });
    if (!parsed.success) {
      return { success: false as const, error: "Invalid project status." };
    }

    await updateFinanceProjectStatus(
      projectId,
      parsed.data.status as FinanceProjectStatus,
      user.id
    );
    revalidatePath("/master/finances");
    revalidatePath(`/master/finances/projects/${projectId}`);
    return { success: true as const };
  } catch (err) {
    return {
      success: false as const,
      error: formatError(err, "Failed to update project status."),
    };
  }
}

export async function deleteFinanceProjectAction(projectId: string) {
  try {
    const { user } = await requirePermission("finances.manage", {
      isQualifyingActivity: true,
    });
    await deleteFinanceProject(projectId, user.id);
    revalidatePath("/master/finances");
    return { success: true as const };
  } catch (err) {
    return {
      success: false as const,
      error: formatError(err, "Failed to delete project record."),
    };
  }
}

export async function recordFinancePaymentAction(rawInput: unknown) {
  try {
    const { user } = await requirePermission("finances.manage", {
      isQualifyingActivity: true,
    });
    const parsed = recordFinancePaymentSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false as const,
        error: parsed.error.issues[0]?.message || "Invalid payment details.",
      };
    }

    const result = await recordFinancePayment(parsed.data, user.id);
    revalidatePath("/master/finances");
    revalidatePath(`/master/finances/projects/${parsed.data.projectId}`);
    return { success: true as const, ...result };
  } catch (err) {
    return {
      success: false as const,
      error: formatError(err, "Failed to record payment."),
    };
  }
}

export async function deleteFinancePaymentAction(paymentId: string) {
  try {
    const { user } = await requirePermission("finances.manage", {
      isQualifyingActivity: true,
    });
    const result = await deleteFinancePayment(paymentId, user.id);
    revalidatePath("/master/finances");
    revalidatePath(`/master/finances/projects/${result.projectId}`);
    return { success: true as const };
  } catch (err) {
    return {
      success: false as const,
      error: formatError(err, "Failed to delete payment record."),
    };
  }
}

export async function createFinanceDocumentAction(rawInput: unknown) {
  try {
    const { user } = await requirePermission("finances.manage", {
      isQualifyingActivity: true,
    });
    const parsed = createFinanceDocumentSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false as const,
        error: parsed.error.issues[0]?.message || "Invalid document details.",
      };
    }

    const result = await createFinanceDocument(parsed.data, user.id);
    revalidatePath("/master/finances");
    if (parsed.data.projectId) {
      revalidatePath(`/master/finances/projects/${parsed.data.projectId}`);
    }
    return { success: true as const, ...result };
  } catch (err) {
    return {
      success: false as const,
      error: formatError(err, "Failed to create document."),
    };
  }
}

export async function updateFinanceDocumentStatusAction(
  documentId: string,
  rawStatus: unknown,
  projectId?: string | null
) {
  try {
    const { user } = await requirePermission("finances.manage", {
      isQualifyingActivity: true,
    });
    const parsed = updateFinanceDocumentStatusSchema.safeParse({ status: rawStatus });
    if (!parsed.success) {
      return { success: false as const, error: "Invalid document status." };
    }

    await updateFinanceDocumentStatus(
      documentId,
      parsed.data.status as FinanceDocumentStatus,
      user.id
    );
    revalidatePath("/master/finances");
    if (projectId) revalidatePath(`/master/finances/projects/${projectId}`);
    return { success: true as const };
  } catch (err) {
    return {
      success: false as const,
      error: formatError(err, "Failed to update document status."),
    };
  }
}

export async function deleteFinanceDocumentAction(
  documentId: string,
  projectId?: string | null
) {
  try {
    const { user } = await requirePermission("finances.manage", {
      isQualifyingActivity: true,
    });
    await deleteFinanceDocument(documentId, user.id);
    revalidatePath("/master/finances");
    if (projectId) revalidatePath(`/master/finances/projects/${projectId}`);
    return { success: true as const };
  } catch (err) {
    return {
      success: false as const,
      error: formatError(err, "Failed to delete document."),
    };
  }
}

export async function updateFinanceProfileAction(rawInput: unknown) {
  try {
    const { user } = await requirePermission("finances.manage", {
      isQualifyingActivity: true,
    });
    const parsed = updateFinanceProfileSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false as const,
        error: parsed.error.issues[0]?.message || "Invalid billing profile details.",
      };
    }

    const profile = await updateFinanceProfile(parsed.data, user.id);
    revalidatePath("/master/finances");
    return { success: true as const, profile };
  } catch (err) {
    return {
      success: false as const,
      error: formatError(err, "Failed to update billing profile."),
    };
  }
}

export async function updateFinancePaymentAction(
  paymentId: string,
  rawInput: unknown
) {
  try {
    const { user } = await requirePermission("finances.manage", {
      isQualifyingActivity: true,
    });
    const parsed = updateFinancePaymentSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false as const,
        error: parsed.error.issues[0]?.message || "Invalid payment details.",
      };
    }

    const result = await updateFinancePayment(paymentId, parsed.data, user.id);
    revalidatePath("/master/finances");
    revalidatePath(`/master/finances/projects/${result.projectId}`);
    return { success: true as const, ...result };
  } catch (err) {
    return {
      success: false as const,
      error: formatError(err, "Failed to update payment."),
    };
  }
}

export async function updateFinanceDocumentAction(
  documentId: string,
  rawInput: unknown
) {
  try {
    const { user } = await requirePermission("finances.manage", {
      isQualifyingActivity: true,
    });
    const parsed = updateFinanceDocumentSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false as const,
        error: parsed.error.issues[0]?.message || "Invalid document details.",
      };
    }

    const result = await updateFinanceDocument(documentId, parsed.data, user.id);
    revalidatePath("/master/finances");
    if (result.projectId) {
      revalidatePath(`/master/finances/projects/${result.projectId}`);
    }
    return { success: true as const, ...result };
  } catch (err) {
    return {
      success: false as const,
      error: formatError(err, "Failed to update document."),
    };
  }
}

export async function listFinancePaymentsPageAction(rawParams: unknown) {
  try {
    await requirePermission("finances.read", {
      isQualifyingActivity: true,
    });
    const parsed = listFinancePaymentsQuerySchema.safeParse(rawParams ?? {});
    if (!parsed.success) {
      return {
        success: false as const,
        error: parsed.error.issues[0]?.message || "Invalid pagination parameters.",
      };
    }
    const data = await listFinancePaymentsPage(parsed.data);
    return { success: true as const, data };
  } catch (err) {
    return {
      success: false as const,
      error: formatError(err, "Failed to load payments."),
    };
  }
}

export async function listFinanceDocumentsPageAction(rawParams: unknown) {
  try {
    await requirePermission("finances.read", {
      isQualifyingActivity: true,
    });
    const parsed = listFinanceDocumentsQuerySchema.safeParse(rawParams ?? {});
    if (!parsed.success) {
      return {
        success: false as const,
        error: parsed.error.issues[0]?.message || "Invalid pagination parameters.",
      };
    }
    const data = await listFinanceDocumentsPage(parsed.data);
    return { success: true as const, data };
  } catch (err) {
    return {
      success: false as const,
      error: formatError(err, "Failed to load documents."),
    };
  }
}
