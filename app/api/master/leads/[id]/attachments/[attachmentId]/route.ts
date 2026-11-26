import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/features/auth/rbac";
import { db } from "@/server/db";
import { promises as fs } from "fs";
import path from "path";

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

    // 3. Resolve path and verify existence
    const uploadDir = path.join(process.cwd(), "uploads", "enquiries");
    const filePath = path.join(uploadDir, path.basename(attachment.storagePath));

    try {
      await fs.access(filePath);
    } catch {
      return NextResponse.json(
        { error: "Attachment file payload not found on disk" },
        { status: 404 }
      );
    }

    const fileBuffer = await fs.readFile(filePath);

    // 4. Stream file with secure headers
    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": attachment.mimeType || "application/octet-stream",
        "Content-Length": attachment.fileSize.toString(),
        "Content-Disposition": `attachment; filename="${encodeURIComponent(
          attachment.fileName
        )}"`,
        "Cache-Control": "private, no-cache, no-store, must-revalidate",
      },
    });
  } catch (error: any) {
    if (error?.digest?.startsWith?.("NEXT_REDIRECT")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Attachment download error:", error);
    return NextResponse.json(
      { error: "Could not retrieve attachment" },
      { status: 500 }
    );
  }
}
