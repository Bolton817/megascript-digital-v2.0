import { PrivacyRequestStatus } from "@prisma/client";
import { z } from "zod";
import {
  apiOk,
  parseJsonBody,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { updatePrivacyRequestStatus } from "@/server/services/privacy";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  status: z.nativeEnum(PrivacyRequestStatus),
  outcomeDetails: z.string().max(4000).optional(),
  assignedTo: z.string().max(200).optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "security.manage");
    const data = await parseJsonBody(request, patchSchema);
    const updated = await updatePrivacyRequestStatus({
      id: params.id,
      ...data,
      actorId: user.id,
    });
    return apiOk(request, { request: updated });
  });
}
