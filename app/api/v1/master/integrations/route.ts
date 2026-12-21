import {
  apiOk,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { listAllIntegrations } from "@/server/services/integrations";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "integrations.read");
    const integrations = await listAllIntegrations();
    return apiOk(request, { integrations });
  });
}
