import { FinanceDocumentStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import {
  ApiHttpError,
  apiOk,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import {
  updateFinanceDocumentSchema,
  updateFinanceDocumentStatusSchema,
} from "@/lib/validations/finances";
import {
  deleteFinanceDocument,
  updateFinanceDocument,
  updateFinanceDocumentStatus,
} from "@/server/services/finances";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "finances.manage");

    let raw: unknown;
    try {
      raw = await request.json();
    } catch {
      throw new ApiHttpError(400, "INVALID_JSON", "Request body must be valid JSON.");
    }

    const obj =
      typeof raw === "object" && raw !== null
        ? (raw as Record<string, unknown>)
        : {};
    const keys = Object.keys(obj);

    if (
      keys.every((k) => k === "status" || k === "projectId") &&
      keys.includes("status")
    ) {
      const parsed = updateFinanceDocumentStatusSchema.safeParse({
        status: obj.status,
      });
      if (!parsed.success) {
        throw new ApiHttpError(
          400,
          "VALIDATION_ERROR",
          parsed.error.issues[0]?.message || "Invalid document status.",
          parsed.error.issues
        );
      }
      await updateFinanceDocumentStatus(
        params.id,
        parsed.data.status as FinanceDocumentStatus,
        user.id
      );
      revalidatePath("/master/finances");
      if (typeof obj.projectId === "string" && obj.projectId) {
        revalidatePath(`/master/finances/projects/${obj.projectId}`);
      }
      return apiOk(request, { updated: true, id: params.id });
    }

    const parsed = updateFinanceDocumentSchema.safeParse(raw);
    if (!parsed.success) {
      throw new ApiHttpError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message || "Invalid document details.",
        parsed.error.issues
      );
    }

    const result = await updateFinanceDocument(params.id, parsed.data, user.id);
    revalidatePath("/master/finances");
    if (result.projectId) {
      revalidatePath(`/master/finances/projects/${result.projectId}`);
    }
    return apiOk(request, result);
  });
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "finances.manage");
    await deleteFinanceDocument(params.id, user.id);
    revalidatePath("/master/finances");
    return apiOk(request, { deleted: true, id: params.id });
  });
}
