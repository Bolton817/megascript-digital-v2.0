import { revalidatePath } from "next/cache";
import {
  ApiHttpError,
  apiOk,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { checkRateLimit } from "@/lib/rate-limit";
import { rotateVaultEncryptionKeys } from "@/server/services/vault";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "vault.manage");
    await requireApiPermission(request, "vault.reveal");

    const rate = checkRateLimit(
      `vault-rotate-keys:${user.id}`,
      5,
      60 * 60 * 1000
    );
    if (!rate.success) {
      throw new ApiHttpError(
        429,
        "RATE_LIMITED",
        "Key rotation rate limit reached. Please wait before retrying.",
        { retryAfterMs: rate.resetMs }
      );
    }

    const result = await rotateVaultEncryptionKeys(user.id);
    revalidatePath("/master/vault");
    return apiOk(request, result);
  });
}
