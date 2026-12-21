import { revalidatePath } from "next/cache";
import {
  ApiHttpError,
  apiOk,
  parseJsonBody,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import {
  listFinancePaymentsQuerySchema,
  recordFinancePaymentSchema,
} from "@/lib/validations/finances";
import {
  listFinancePaymentsPage,
  recordFinancePayment,
} from "@/server/services/finances";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "finances.read");
    const url = new URL(request.url);
    const rawQuery = Object.fromEntries(url.searchParams.entries());
    const parsed = listFinancePaymentsQuerySchema.safeParse(rawQuery);
    if (!parsed.success) {
      throw new ApiHttpError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message || "Invalid pagination parameters.",
        parsed.error.issues
      );
    }

    const data = await listFinancePaymentsPage(parsed.data);
    return apiOk(request, data);
  });
}

export async function POST(request: Request) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "finances.manage");
    const data = await parseJsonBody(request, recordFinancePaymentSchema);
    const result = await recordFinancePayment(data, user.id);
    revalidatePath("/master/finances");
    revalidatePath(`/master/finances/projects/${data.projectId}`);
    return apiOk(request, result, 201);
  });
}
