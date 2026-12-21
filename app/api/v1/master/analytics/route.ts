import {
  ApiHttpError,
  apiOk,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import {
  TimeframeOption,
  getAnalyticsDashboardReport,
} from "@/server/services/analytics/dashboard";

export const dynamic = "force-dynamic";

const ALLOWED_TIMEFRAMES: readonly TimeframeOption[] = ["24h", "7d", "30d", "90d"];

export async function GET(request: Request) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "analytics.read");
    const url = new URL(request.url);
    const rawTimeframe = url.searchParams.get("timeframe") || "30d";

    if (!ALLOWED_TIMEFRAMES.includes(rawTimeframe as TimeframeOption)) {
      throw new ApiHttpError(
        400,
        "INVALID_TIMEFRAME",
        `Timeframe must be one of: ${ALLOWED_TIMEFRAMES.join(", ")}.`
      );
    }

    const report = await getAnalyticsDashboardReport(rawTimeframe as TimeframeOption);
    return apiOk(request, report);
  });
}
