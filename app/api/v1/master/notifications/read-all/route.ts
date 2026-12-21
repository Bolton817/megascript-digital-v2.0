import {
  apiOk,
  requireApiAuth,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { getUserRolesAndPermissions } from "@/features/auth/rbac";
import { markAllNotificationsAsRead } from "@/server/services/notifications";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiAuth(request);
    const roleInfo = await getUserRolesAndPermissions(user.id);
    const result = await markAllNotificationsAsRead({
      userId: user.id,
      roles: roleInfo.roles,
      isSuperAdmin: roleInfo.isSuperAdmin,
    });
    return apiOk(request, result);
  });
}
