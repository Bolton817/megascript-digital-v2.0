import {
  ApiHttpError,
  apiOk,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { checkRateLimit } from "@/lib/rate-limit";
import { revealVaultEntrySecret } from "@/server/services/vault";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "vault.reveal");

    const rate = checkRateLimit(`vault-reveal:${user.id}`, 30, 10 * 60 * 1000);
    if (!rate.success) {
      throw new ApiHttpError(
        429,
        "RATE_LIMITED",
        "Too many secret reveal requests. Please wait before trying again.",
        { retryAfterMs: rate.resetMs }
      );
    }

    const headerConfirm =
      request.headers.get("x-vault-reveal-confirm")?.toLowerCase() === "true";

    let bodyConfirm = false;
    if (!headerConfirm) {
      try {
        const body = (await request.json()) as { confirmReveal?: unknown };
        bodyConfirm = body?.confirmReveal === true;
      } catch {
        bodyConfirm = false;
      }
    }

    if (!headerConfirm && !bodyConfirm) {
      throw new ApiHttpError(
        400,
        "REVEAL_CONFIRMATION_REQUIRED",
        "Revealing a vault secret requires explicit step-up confirmation (header X-Vault-Reveal-Confirm: true or body confirmReveal: true)."
      );
    }

    const result = await revealVaultEntrySecret(params.id, user.id);
    return apiOk(request, { value: result.value });
  });
}
