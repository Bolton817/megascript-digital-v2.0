import { revalidatePath } from "next/cache";
import {
  apiOk,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { rollbackContentRevision } from "@/server/services/cms/revision";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "content.rollback");
    const result = await rollbackContentRevision(user.id, params.id);
    revalidatePath("/master/content");
    return apiOk(request, result);
  });
}
