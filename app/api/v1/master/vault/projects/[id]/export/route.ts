import { z } from "zod";
import {
  ApiHttpError,
  apiOk,
  parseJsonBody,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { checkRateLimit } from "@/lib/rate-limit";
import { exportVaultProjectSchema } from "@/lib/validations/vault";
import { exportVaultProject } from "@/server/services/vault";

export const dynamic = "force-dynamic";

const exportRequestSchema = exportVaultProjectSchema.extend({
  confirmReveal: z.boolean().optional(),
});

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    const data = await parseJsonBody(request, exportRequestSchema);
    const { user } = await requireApiPermission(request, "vault.read");

    if (data.includeSecrets) {
      await requireApiPermission(request, "vault.reveal");

      const headerConfirm =
        request.headers.get("x-vault-reveal-confirm")?.toLowerCase() === "true";
      if (!headerConfirm && data.confirmReveal !== true) {
        throw new ApiHttpError(
          400,
          "REVEAL_CONFIRMATION_REQUIRED",
          "Exporting vault secrets requires explicit confirmation (header X-Vault-Reveal-Confirm: true or body confirmReveal: true)."
        );
      }

      const rate = checkRateLimit(
        `vault-export-secrets:${user.id}`,
        10,
        10 * 60 * 1000
      );
      if (!rate.success) {
        throw new ApiHttpError(
          429,
          "RATE_LIMITED",
          "Too many secret vault exports. Please wait before trying again.",
          { retryAfterMs: rate.resetMs }
        );
      }
    }

    const exported = await exportVaultProject(
      params.id,
      { format: data.format, includeSecrets: data.includeSecrets },
      user.id
    );

    return apiOk(request, exported);
  });
}
