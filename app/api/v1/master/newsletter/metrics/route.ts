import {
  apiOk,
  parseIntQueryParam,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { getCampaignOutcomeAnalytics } from "@/server/services/newsletter/campaign-analytics";
import { getCampaignMetrics } from "@/server/services/newsletter/campaigns";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "newsletter.read");
    const url = new URL(request.url);
    const days = parseIntQueryParam(url.searchParams.get("days"), 90, 1, 365);

    const [metrics, outcomes] = await Promise.all([
      getCampaignMetrics(),
      getCampaignOutcomeAnalytics(days),
    ]);

    return apiOk(request, { metrics, outcomes });
  });
}
