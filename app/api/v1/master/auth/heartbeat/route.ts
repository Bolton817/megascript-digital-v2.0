import {
  apiOk,
  requireApiAuth,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { INACTIVITY_TIMEOUT_MS } from "@/features/auth/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return withApiErrorHandling(request, async () => {
    const { session } = await requireApiAuth(request, {
      isQualifyingActivity: true,
    });

    return apiOk(request, {
      valid: true,
      lastActivityAt: session.lastActivityAt,
      expiresAt: session.expiresAt,
      inactivityTimeoutSeconds: Math.round(INACTIVITY_TIMEOUT_MS / 1000),
    });
  });
}
