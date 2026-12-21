import { revalidatePath } from "next/cache";
import {
  ApiHttpError,
  apiOk,
  parseJsonBody,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { updateVaultProjectSchema } from "@/lib/validations/vault";
import { isVaultEncryptionConfigured } from "@/server/services/security/vault-encryption";
import {
  deleteVaultProject,
  getVaultProjectById,
  updateVaultProject,
} from "@/server/services/vault";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "vault.read");
    const project = await getVaultProjectById(params.id);
    if (!project) {
      throw new ApiHttpError(404, "NOT_FOUND", "Vault project not found.");
    }
    return apiOk(request, {
      project,
      encryptionReady: isVaultEncryptionConfigured(),
    });
  });
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "vault.manage");
    const data = await parseJsonBody(request, updateVaultProjectSchema);
    const project = await updateVaultProject(params.id, data, user.id);
    revalidatePath("/master/vault");
    revalidatePath(`/master/vault/${params.id}`);
    return apiOk(request, { project });
  });
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "vault.manage");
    await deleteVaultProject(params.id, user.id);
    revalidatePath("/master/vault");
    return apiOk(request, { deleted: true, id: params.id });
  });
}
