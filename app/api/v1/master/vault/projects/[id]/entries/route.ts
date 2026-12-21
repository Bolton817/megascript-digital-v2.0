import { revalidatePath } from "next/cache";
import {
  apiOk,
  parseJsonBody,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { createVaultEntrySchema } from "@/lib/validations/vault";
import { createVaultEntry } from "@/server/services/vault";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "vault.manage");
    const data = await parseJsonBody(request, createVaultEntrySchema);
    const entry = await createVaultEntry(params.id, data, user.id);
    revalidatePath("/master/vault");
    revalidatePath(`/master/vault/${params.id}`);
    return apiOk(request, { entry }, 201);
  });
}
