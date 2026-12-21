import { NextRequest, NextResponse } from "next/server";
import { ForbiddenError, UnauthorizedError } from "@/features/auth/rbac";
import {
  getCorsHeadersForRequest,
  requireApiPermission,
} from "@/features/auth/api-guard";
import { exportSubscribersCsv } from "@/server/services/newsletter/subscribers";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const corsHeaders = getCorsHeadersForRequest(request);
  try {
    await requireApiPermission(request, "newsletter.read");

    const csvContent = await exportSubscribersCsv();

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="megascript-subscribers-${new Date()
          .toISOString()
          .slice(0, 10)}.csv"`,
        "Cache-Control": "private, no-store",
        ...corsHeaders,
      },
    });
  } catch (err: unknown) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json(
        { error: err.message },
        { status: 401, headers: corsHeaders }
      );
    }
    if (err instanceof ForbiddenError) {
      return NextResponse.json(
        { error: err.message },
        { status: 403, headers: corsHeaders }
      );
    }
    const message = err instanceof Error ? err.message : "Failed to export subscribers";
    return NextResponse.json(
      { error: message },
      { status: 500, headers: corsHeaders }
    );
  }
}
