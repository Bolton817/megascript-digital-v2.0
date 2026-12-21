import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  apiOk,
  parseJsonBody,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { bulkImportEntriesSchema } from "@/lib/validations/vault";
import { bulkImportVaultEntries } from "@/server/services/vault";

export const dynamic = "force-dynamic";

const payloadSchema = z.object({
  items: bulkImportEntriesSchema,
});

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "vault.manage");
    const { items } = await parseJsonBody(request, payloadSchema);
    const entries = await bulkImportVaultEntries(params.id, items, user.id);
    revalidatePath("/master/vault");
    revalidatePath(`/master/vault/${params.id}`);
    return apiOk(request, { entries }, 201);
  });
}
