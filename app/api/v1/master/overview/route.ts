import {
  apiOk,
  parseIntQueryParam,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { getOperationsOverview } from "@/server/services/overview";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "dashboard.read");
    const url = new URL(request.url);
    const days = parseIntQueryParam(url.searchParams.get("days"), 30, 1, 365);
    const data = await getOperationsOverview(days);
    return apiOk(request, data);
  });
}
