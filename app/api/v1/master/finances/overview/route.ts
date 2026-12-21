import {
  apiOk,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { getFinanceOverview } from "@/server/services/finances";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "finances.read");
    const overview = await getFinanceOverview();
    return apiOk(request, overview);
  });
}
