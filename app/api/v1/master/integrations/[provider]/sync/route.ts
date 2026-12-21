import {
  ApiHttpError,
  apiOk,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import {
  PROVIDER_REGISTRY,
  SupportedProvider,
  triggerIntegrationSync,
} from "@/server/services/integrations";

export const dynamic = "force-dynamic";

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

    const result = await triggerIntegrationSync(key);
    return apiOk(request, result);
  });
}
