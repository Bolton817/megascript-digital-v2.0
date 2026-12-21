import { NextResponse } from "next/server";
import {
  apiOk,
  getAdminApiSecurityHeaders,
  parseIntQueryParam,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { exportLeadsData } from "@/server/services/export";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "leads.export");
    const url = new URL(request.url);

    const format = url.searchParams.get("format") === "json" ? "json" : "csv";
    const anonymize =
      url.searchParams.get("anonymize") === "1" ||
      url.searchParams.get("anonymize") === "true";
    const status = url.searchParams.get("status") || undefined;
    const rawDays = url.searchParams.get("timeframeDays");
    const timeframeDays = rawDays
      ? parseIntQueryParam(rawDays, 30, 1, 3650)
      : undefined;

    const exported = await exportLeadsData({
      actorId: user.id,
      hasExportPermission: true,
      format,
      anonymize,
      status,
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
