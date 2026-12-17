import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/features/auth/rbac";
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
  try {
    // 1. Enforce RBAC permission: leads.read
    await requirePermission("leads.read", { isQualifyingActivity: true });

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
        { status: 404 }
      );
    }

    // 3. Enforce cloud storage retrieval only (never read local disk)
    if (attachment.storageProvider !== "supabase") {
      return NextResponse.json(
        { error: "Attachment is unavailable in cloud storage" },
        { status: 404 }
      );
    }

    if (!getSupabaseStorageConfig()) {
      console.error("[Attachment Download] Supabase Storage credentials are missing.");
      return NextResponse.json(
        { error: "Attachment storage service is not configured" },
        { status: 503 }
      );
    }

    const downloadResult = await downloadEnquiryAttachment(attachment.storagePath);
    if (!downloadResult.found) {
      return NextResponse.json(
        { error: "Attachment file payload not found in storage" },
        { status: 404 }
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
      },
    });
  } catch (error: any) {
    if (error?.digest?.startsWith?.("NEXT_REDIRECT")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("[Attachment Download] Error:", message);
    return NextResponse.json(
      { error: "Could not retrieve attachment" },
      { status: 500 }
    );
  }
}
