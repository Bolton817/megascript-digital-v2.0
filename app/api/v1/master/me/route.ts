import {
  apiOk,
  requireApiAuth,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { getUserRolesAndPermissions } from "@/features/auth/rbac";
import { INACTIVITY_TIMEOUT_MS } from "@/features/auth/session";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withApiErrorHandling(request, async () => {
    const { session, user } = await requireApiAuth(request, {
      isQualifyingActivity: false,
    });
    const roleInfo = await getUserRolesAndPermissions(user.id);
    const permissions = Array.from(roleInfo.permissions).sort();

    return apiOk(request, {
      user,
      session: {
        id: session.id,
        lastActivityAt: session.lastActivityAt,
        expiresAt: session.expiresAt,
        inactivityTimeoutSeconds: Math.round(INACTIVITY_TIMEOUT_MS / 1000),
      },
      roles: roleInfo.roles,
      permissions,
      isSuperAdmin: roleInfo.isSuperAdmin,
      capabilities: {
        canAccessVault:
          roleInfo.isSuperAdmin || roleInfo.permissions.has("vault.read"),
        canRevealVault:
          roleInfo.isSuperAdmin || roleInfo.permissions.has("vault.reveal"),
        canAccessFinances:
          roleInfo.isSuperAdmin || roleInfo.permissions.has("finances.read"),
        canManageUsers:
          roleInfo.isSuperAdmin || roleInfo.permissions.has("users.manage"),
      },
    });
  });
}
