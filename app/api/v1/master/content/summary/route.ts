import {
  apiOk,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { getContentHubSummary } from "@/server/services/cms/summary";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "content.read");
    const summary = await getContentHubSummary();
    return apiOk(request, summary);
  });
}
