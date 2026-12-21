import { revalidatePath } from "next/cache";
import {
  apiOk,
  parseJsonBody,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { updateFinancePaymentSchema } from "@/lib/validations/finances";
import {
  deleteFinancePayment,
  updateFinancePayment,
} from "@/server/services/finances";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "finances.manage");
    const data = await parseJsonBody(request, updateFinancePaymentSchema);
    const result = await updateFinancePayment(params.id, data, user.id);
    revalidatePath("/master/finances");
    revalidatePath(`/master/finances/projects/${result.projectId}`);
    return apiOk(request, result);
  });
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "finances.manage");
    const result = await deleteFinancePayment(params.id, user.id);
    revalidatePath("/master/finances");
    revalidatePath(`/master/finances/projects/${result.projectId}`);
    return apiOk(request, { deleted: true, id: params.id, projectId: result.projectId });
  });
}
