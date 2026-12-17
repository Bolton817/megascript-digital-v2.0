import { NextRequest, NextResponse } from "next/server";
import path from "path";
import crypto from "crypto";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  getSupabaseStorageConfig,
  uploadEnquiryAttachment,
} from "@/server/services/storage/supabase-storage";

// Allowed extensions and corresponding MIME patterns
const ALLOWED_EXTENSIONS = new Set([
  ".pdf",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".csv",
  ".ppt",
  ".pptx",
  ".txt",
  ".md",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
]);

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB per file
const MAX_AGGREGATE_SIZE = 30 * 1024 * 1024; // 30MB total

export async function POST(req: NextRequest) {
  try {
    // 1. IP extraction & rate limiting (10 upload requests per 10 minutes)
    const forwardedFor = req.headers.get("x-forwarded-for");
    const clientIp = forwardedFor ? forwardedFor.split(",")[0].trim() : "127.0.0.1";

    const ipLimit = checkRateLimit(`upload:${clientIp}`, 10, 10 * 60 * 1000);
    if (!ipLimit.success) {
      return NextResponse.json(
        {
          error: "Too many upload attempts from this network. Please wait a few minutes and try again.",
          retryAfterMs: ipLimit.resetMs,
        },
        { status: 429 }
      );
    }

    // 2. Verify Supabase Storage configuration before processing payload
    if (!getSupabaseStorageConfig()) {
      console.error("[Enquiry Upload] Supabase Storage credentials are missing.");
      return NextResponse.json(
        {
          error:
            "File upload storage is not configured. Please submit your enquiry without attachments or email info@megascriptdigital.co.ke.",
        },
        { status: 503 }
      );
    }

    const formData = await req.formData();
    const files = formData.getAll("files") as File[];

    if (!files || files.length === 0) {
      return NextResponse.json(
        { error: "No files provided in upload payload" },
        { status: 400 }
      );
    }

    if (files.length > 5) {
      return NextResponse.json(
        { error: "Maximum of 5 files can be uploaded per enquiry" },
        { status: 400 }
      );
    }

    let totalSize = 0;
    for (const file of files) {
      totalSize += file.size;
      if (file.size > MAX_FILE_SIZE) {
        return NextResponse.json(
          { error: `File "${file.name}" exceeds the 10MB per-file limit` },
          { status: 400 }
        );
      }

      const ext = path.extname(file.name).toLowerCase();
      if (!ALLOWED_EXTENSIONS.has(ext)) {
        return NextResponse.json(
          { error: `File type "${ext}" is not permitted for security reasons` },
          { status: 400 }
        );
      }
    }

    if (totalSize > MAX_AGGREGATE_SIZE) {
      return NextResponse.json(
        { error: "Total upload size exceeds the 30MB limit" },
        { status: 400 }
      );
    }

    const uploadedRecords = [];

    for (const file of files) {
      const ext = path.extname(file.name).toLowerCase();
      const attachmentId = crypto.randomUUID();
      const safeBasename = path
        .basename(file.name, ext)
        .replace(/[^a-zA-Z0-9_-]/g, "_")
        .slice(0, 40);
      const storedFileName = `${Date.now()}_${attachmentId.slice(0, 8)}_${safeBasename}${ext}`;
      const objectPath = `enquiries/${storedFileName}`;

      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);
      const mimeType = file.type || "application/octet-stream";

      await uploadEnquiryAttachment({
        storagePath: objectPath,
        buffer,
        mimeType,
      });

      uploadedRecords.push({
        id: attachmentId,
        fileName: file.name,
        fileSize: file.size,
        mimeType,
        storagePath: objectPath,
        storageProvider: "supabase",
      });
    }

    return NextResponse.json({
      success: true,
      files: uploadedRecords,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("[Enquiry Upload] Error:", message);
    return NextResponse.json(
      { error: "An unexpected error occurred while processing the file upload" },
      { status: 500 }
    );
  }
}
