import {
  apiOk,
  requireApiAuth,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { revokeSession } from "@/features/auth/session";
import { logAuditEvent } from "@/server/services/audit";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return withApiErrorHandling(request, async () => {
    const { session, user } = await requireApiAuth(request, {
      isQualifyingActivity: false,
    });

    await revokeSession(session.token, "API_LOGOUT");

    await logAuditEvent({
      actorId: user.id,
      action: "API_SESSION_LOGOUT",
      targetType: "AUTH_SESSION",
      targetId: session.id,
      ipAddress:
        request.headers.get("x-forwarded-for") ||
        request.headers.get("x-real-ip") ||
        null,
    });

    const response = apiOk(request, { loggedOut: true });
    response.cookies.delete("__Secure-better-auth.session_token");
    response.cookies.delete("better-auth.session_token");
    return response;
  });
}
