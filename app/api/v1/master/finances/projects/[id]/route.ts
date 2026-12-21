import { FinanceProjectStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import {
  ApiHttpError,
  apiOk,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import {
  updateFinanceProjectSchema,
  updateFinanceProjectStatusSchema,
} from "@/lib/validations/finances";
import {
  deleteFinanceProject,
  getFinanceProjectById,
  updateFinanceProject,
  updateFinanceProjectStatus,
} from "@/server/services/finances";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "finances.read");
    const project = await getFinanceProjectById(params.id);
    if (!project) {
      throw new ApiHttpError(404, "NOT_FOUND", "Finance project not found.");
    }
    return apiOk(request, project);
  });
}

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

    const keys =
      typeof raw === "object" && raw !== null ? Object.keys(raw) : [];

    if (keys.length === 1 && keys[0] === "status") {
      const parsed = updateFinanceProjectStatusSchema.safeParse(raw);
      if (!parsed.success) {
        throw new ApiHttpError(
          400,
          "VALIDATION_ERROR",
          parsed.error.issues[0]?.message || "Invalid project status.",
          parsed.error.issues
        );
      }
      await updateFinanceProjectStatus(
        params.id,
        parsed.data.status as FinanceProjectStatus,
        user.id
      );
    } else {
      const parsed = updateFinanceProjectSchema.safeParse(raw);
      if (!parsed.success) {
        throw new ApiHttpError(
          400,
          "VALIDATION_ERROR",
          parsed.error.issues[0]?.message || "Invalid project details.",
          parsed.error.issues
        );
      }
      await updateFinanceProject(params.id, parsed.data, user.id);
    }

    revalidatePath("/master/finances");
    revalidatePath(`/master/finances/projects/${params.id}`);
    return apiOk(request, { updated: true, id: params.id });
  });
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "finances.manage");
    await deleteFinanceProject(params.id, user.id);
    revalidatePath("/master/finances");
    return apiOk(request, { deleted: true, id: params.id });
  });
}
