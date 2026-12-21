import { revalidatePath } from "next/cache";
import {
  ApiHttpError,
  apiOk,
  parseJsonBody,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import {
  createFinanceDocumentSchema,
  listFinanceDocumentsQuerySchema,
} from "@/lib/validations/finances";
import {
  createFinanceDocument,
  listFinanceDocumentsPage,
} from "@/server/services/finances";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "finances.read");
    const url = new URL(request.url);
    const rawQuery = Object.fromEntries(url.searchParams.entries());
    const parsed = listFinanceDocumentsQuerySchema.safeParse(rawQuery);
    if (!parsed.success) {
      throw new ApiHttpError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message || "Invalid pagination parameters.",
        parsed.error.issues
      );
    }

    const data = await listFinanceDocumentsPage(parsed.data);
    return apiOk(request, data);
  });
}

export async function POST(request: Request) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "finances.manage");
    const data = await parseJsonBody(request, createFinanceDocumentSchema);
    const result = await createFinanceDocument(data, user.id);
    revalidatePath("/master/finances");
    if (data.projectId) {
      revalidatePath(`/master/finances/projects/${data.projectId}`);
    }
    return apiOk(request, result, 201);
  });
}
