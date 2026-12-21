import { NextRequest, NextResponse } from "next/server";
import { ForbiddenError, UnauthorizedError } from "@/features/auth/rbac";
import {
  getCorsHeadersForRequest,
  requireApiPermission,
} from "@/features/auth/api-guard";
import { db } from "@/server/db";
import {
  downloadEnquiryAttachment,
  getSupabaseStorageConfig,
} from "@/server/services/storage/supabase-storage";

interface AttachmentRouteParams {
  params: Promise<{
    id: string;
    attachmentId: string;
  }>;
}

export async function GET(
  req: NextRequest,
  { params }: AttachmentRouteParams
) {
  const corsHeaders = getCorsHeadersForRequest(req);
  try {
    // 1. Enforce RBAC permission: leads.read (supports Cookie + Bearer token)
    await requireApiPermission(req, "leads.read", { isQualifyingActivity: true });

    const { id: leadId, attachmentId } = await params;

    // 2. Query attachment metadata
    const attachment = await db.leadAttachment.findFirst({
      where: {
        id: attachmentId,
        leadId,
      },
    });

    if (!attachment) {
      return NextResponse.json(
        { error: "Attachment record not found" },
        { status: 404, headers: corsHeaders }
      );
    }

    // 3. Enforce cloud storage retrieval only (never read local disk)
    if (attachment.storageProvider !== "supabase") {
      return NextResponse.json(
        { error: "Attachment is unavailable in cloud storage" },
        { status: 404, headers: corsHeaders }
      );
    }

    if (!getSupabaseStorageConfig()) {
      console.error("[Attachment Download] Supabase Storage credentials are missing.");
      return NextResponse.json(
        { error: "Attachment storage service is not configured" },
        { status: 503, headers: corsHeaders }
      );
    }

    const downloadResult = await downloadEnquiryAttachment(attachment.storagePath);
    if (!downloadResult.found) {
      return NextResponse.json(
        { error: "Attachment file payload not found in storage" },
        { status: 404, headers: corsHeaders }
      );
    }

    // 4. Stream file securely from private bucket without exposing public URLs
    return new NextResponse(new Uint8Array(downloadResult.buffer), {
      status: 200,
      headers: {
        "Content-Type": attachment.mimeType || downloadResult.contentType || "application/octet-stream",
        "Content-Length": downloadResult.buffer.length.toString(),
        "Content-Disposition": `attachment; filename="${encodeURIComponent(
          attachment.fileName
        )}"`,
        "Cache-Control": "private, no-cache, no-store, must-revalidate",
        "X-Content-Type-Options": "nosniff",
        ...corsHeaders,
      },
    });
  } catch (error: unknown) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json(
        { error: error.message },
        { status: 401, headers: corsHeaders }
      );
    }
    if (error instanceof ForbiddenError) {
      return NextResponse.json(
        { error: error.message },
        { status: 403, headers: corsHeaders }
      );
    }
    if (
      typeof error === "object" &&
      error !== null &&
      "digest" in error &&
      typeof (error as { digest?: unknown }).digest === "string" &&
      (error as { digest: string }).digest.startsWith("NEXT_REDIRECT")
    ) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401, headers: corsHeaders }
      );
    }
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("[Attachment Download] Error:", message);
    return NextResponse.json(
      { error: "Could not retrieve attachment" },
      { status: 500, headers: corsHeaders }
    );
  }
}
