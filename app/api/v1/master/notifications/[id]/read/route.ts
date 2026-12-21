import {
  apiOk,
  requireApiAuth,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { markNotificationAsRead } from "@/server/services/notifications";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    await requireApiAuth(request);
    const notification = await markNotificationAsRead(params.id);
    return apiOk(request, { notification });
  });
}
