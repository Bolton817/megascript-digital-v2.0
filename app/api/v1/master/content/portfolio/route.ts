import {
  apiOk,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { getAllPortfolioProjects } from "@/server/services/cms/portfolio";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "content.read");
    const projects = await getAllPortfolioProjects();
    return apiOk(request, { projects });
  });
}
