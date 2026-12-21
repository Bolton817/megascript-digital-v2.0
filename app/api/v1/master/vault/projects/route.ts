import { VaultProjectStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import {
  apiOk,
  parseJsonBody,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { createVaultProjectSchema } from "@/lib/validations/vault";
import { getVaultEncryptionStatus } from "@/server/services/security/vault-encryption";
import {
  createVaultProject,
  listVaultProjects,
} from "@/server/services/vault";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "vault.read");
    const url = new URL(request.url);
    const search = url.searchParams.get("search") || undefined;
    const rawStatus = url.searchParams.get("status");
    const status =
      rawStatus &&
      Object.values(VaultProjectStatus).includes(
        rawStatus as VaultProjectStatus
      )
        ? (rawStatus as VaultProjectStatus)
        : undefined;

    const projects = await listVaultProjects({ search, status });
    const encryption = getVaultEncryptionStatus();

    return apiOk(request, { projects, encryption });
  });
}

export async function POST(request: Request) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "vault.manage");
    const data = await parseJsonBody(request, createVaultProjectSchema);
    const project = await createVaultProject(data, user.id);
    revalidatePath("/master/vault");
    return apiOk(request, { project }, 201);
  });
}
