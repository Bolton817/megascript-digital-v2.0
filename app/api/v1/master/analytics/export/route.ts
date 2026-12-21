import { NextResponse } from "next/server";
import {
  apiOk,
  getAdminApiSecurityHeaders,
  parseIntQueryParam,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { exportAnalyticsData } from "@/server/services/export";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "analytics.export");
    const url = new URL(request.url);
    const format = url.searchParams.get("format") === "json" ? "json" : "csv";
    const timeframeDays = parseIntQueryParam(
      url.searchParams.get("days"),
      30,
      1,
      365
    );

    const exported = await exportAnalyticsData({
      actorId: user.id,
      hasExportPermission: true,
      format,
      timeframeDays,
    });

    if (url.searchParams.get("envelope") === "1") {
      return apiOk(request, exported);
    }

    return new NextResponse(exported.content, {
      status: 200,
      headers: {
        "Content-Type": exported.contentType,
        "Content-Disposition": `attachment; filename="${exported.filename}"`,
        ...getAdminApiSecurityHeaders(request),
      },
    });
  });
}
