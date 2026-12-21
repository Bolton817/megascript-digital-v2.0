import {
  apiOk,
  parseIntQueryParam,
  requireApiAuth,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { getUserRolesAndPermissions } from "@/features/auth/rbac";
import { getAdminNotifications } from "@/server/services/notifications";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiAuth(request);
    const roleInfo = await getUserRolesAndPermissions(user.id);
    const url = new URL(request.url);

    const limit = parseIntQueryParam(url.searchParams.get("limit"), 25, 1, 100);
    const unreadOnly = url.searchParams.get("unreadOnly") === "1" ||
      url.searchParams.get("unreadOnly") === "true";

    const data = await getAdminNotifications({
      userId: user.id,
      roles: roleInfo.roles,
      isSuperAdmin: roleInfo.isSuperAdmin,
      limit,
      unreadOnly,
    });

    return apiOk(request, data);
  });
}
