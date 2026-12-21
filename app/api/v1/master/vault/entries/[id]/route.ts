import { revalidatePath } from "next/cache";
import {
  apiOk,
  parseJsonBody,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { updateVaultEntrySchema } from "@/lib/validations/vault";
import {
  deleteVaultEntry,
  updateVaultEntry,
} from "@/server/services/vault";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "vault.manage");
    const data = await parseJsonBody(request, updateVaultEntrySchema);
    const entry = await updateVaultEntry(params.id, data, user.id);
    revalidatePath("/master/vault");
    revalidatePath(`/master/vault/${entry.projectId}`);
    return apiOk(request, { entry });
  });
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "vault.manage");
    const result = await deleteVaultEntry(params.id, user.id);
    revalidatePath("/master/vault");
    revalidatePath(`/master/vault/${result.projectId}`);
    return apiOk(request, {
      deleted: true,
      id: params.id,
      projectId: result.projectId,
    });
  });
}
