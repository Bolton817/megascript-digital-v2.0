import {
  apiOk,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { listAdminUsers } from "@/features/auth/user-management";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "users.read");
    const users = await listAdminUsers(user.id);
    return apiOk(request, { users });
  });
}
