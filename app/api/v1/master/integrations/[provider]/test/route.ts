import { z } from "zod";
import {
  ApiHttpError,
  apiOk,
  parseJsonBody,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import {
  PROVIDER_REGISTRY,
  SupportedProvider,
  testProviderCredentials,
} from "@/server/services/integrations";

export const dynamic = "force-dynamic";

const testSchema = z.object({
  credentials: z.record(z.unknown()),
  isMock: z.boolean().optional().default(false),
});

export async function POST(
  request: Request,
  { params }: { params: { provider: string } }
) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "integrations.manage");
    const key = params.provider.toUpperCase() as SupportedProvider;
    if (!(key in PROVIDER_REGISTRY)) {
      throw new ApiHttpError(
        400,
        "INVALID_PROVIDER",
        `Unsupported integration provider '${params.provider}'.`
      );
    }

    const { credentials, isMock } = await parseJsonBody(request, testSchema);
    const result = await testProviderCredentials(
      key,
      credentials as Record<string, unknown>,
      isMock
    );
    return apiOk(request, result);
  });
}
