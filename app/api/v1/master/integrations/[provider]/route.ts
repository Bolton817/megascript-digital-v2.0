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
  disconnectIntegration,
  getIntegrationDetails,
  saveIntegrationCredentials,
} from "@/server/services/integrations";

export const dynamic = "force-dynamic";

function parseProvider(raw: string): SupportedProvider {
  const key = raw.toUpperCase() as SupportedProvider;
  if (!(key in PROVIDER_REGISTRY)) {
    throw new ApiHttpError(
      400,
      "INVALID_PROVIDER",
      `Unsupported integration provider '${raw}'.`
    );
  }
  return key;
}

const saveSchema = z.object({
  accountAssetLabel: z.string().trim().max(200).optional(),
  scopes: z.string().trim().max(1000).optional(),
  credentialsPayload: z.string().min(1, "credentialsPayload is required."),
});

export async function GET(
  request: Request,
  { params }: { params: { provider: string } }
) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "integrations.read");
    const provider = parseProvider(params.provider);
    const details = await getIntegrationDetails(provider);
    return apiOk(request, { details });
  });
}

export async function PUT(
  request: Request,
  { params }: { params: { provider: string } }
) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "integrations.manage");
    const provider = parseProvider(params.provider);
    const data = await parseJsonBody(request, saveSchema);
    const saved = await saveIntegrationCredentials(provider, data, user.id);
    return apiOk(request, { integration: saved });
  });
}

export async function DELETE(
  request: Request,
  { params }: { params: { provider: string } }
) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "integrations.manage");
    const provider = parseProvider(params.provider);
    await disconnectIntegration(provider, user.id);
    return apiOk(request, { disconnected: true, provider });
  });
}
