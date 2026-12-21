import { PublishStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  apiOk,
  parseJsonBody,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { updateServiceStatus } from "@/server/services/cms/services";

export const dynamic = "force-dynamic";

const schema = z.object({
  status: z.nativeEnum(PublishStatus),
});

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "services.manage");
    const { status } = await parseJsonBody(request, schema);
    const service = await updateServiceStatus(user.id, params.id, status);
    revalidatePath("/master/content/services");
    revalidatePath("/services");
    return apiOk(request, { service });
  });
}
