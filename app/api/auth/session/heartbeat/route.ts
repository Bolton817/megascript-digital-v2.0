import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/features/auth/session";
import { getCorsHeadersForRequest } from "@/features/auth/api-guard";

export async function POST(req: NextRequest) {
  const corsHeaders = getCorsHeadersForRequest(req);

  const result = await getSessionFromRequest(req, {
    isQualifyingActivity: true,
  });

  if (!result.valid) {
    const response = NextResponse.json(
      { valid: false, error: result.reason || "SESSION_EXPIRED" },
      { status: 401, headers: { "Cache-Control": "no-store", ...corsHeaders } }
    );
    // Clear cookies if expired
    response.cookies.delete("__Secure-better-auth.session_token");
    response.cookies.delete("better-auth.session_token");
    return response;
  }

  return NextResponse.json(
    {
      valid: true,
      session: {
        lastActivityAt: result.session?.lastActivityAt,
        expiresAt: result.session?.expiresAt,
      },
    },
    { headers: { "Cache-Control": "no-store", ...corsHeaders } }
  );
}
