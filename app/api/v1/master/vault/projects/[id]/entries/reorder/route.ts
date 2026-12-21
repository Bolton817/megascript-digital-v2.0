import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  apiOk,
  parseJsonBody,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { reorderVaultEntriesSchema } from "@/lib/validations/vault";
import { reorderVaultEntries } from "@/server/services/vault";

export const dynamic = "force-dynamic";

const payloadSchema = z.object({
  orderedIds: reorderVaultEntriesSchema,
});

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "vault.manage");
    const { orderedIds } = await parseJsonBody(request, payloadSchema);
    await reorderVaultEntries(params.id, orderedIds, user.id);
    revalidatePath(`/master/vault/${params.id}`);
    return apiOk(request, { reordered: true, projectId: params.id });
  });
}
