import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";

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
    }

    if (totalSize > MAX_AGGREGATE_SIZE) {
      return NextResponse.json(
        { error: "Total upload size exceeds the 30MB limit" },
        { status: 400 }
      );
    }

    // Ensure local private storage directory exists
    const uploadDir = path.join(process.cwd(), "uploads", "enquiries");
    await fs.mkdir(uploadDir, { recursive: true });

    const uploadedRecords = [];

    for (const file of files) {
      const ext = path.extname(file.name).toLowerCase();
      if (!ALLOWED_EXTENSIONS.has(ext)) {
        return NextResponse.json(
          { error: `File type "${ext}" is not permitted for security reasons` },
          { status: 400 }
        );
      }

      // Generate secure unique stored name
      const attachmentId = crypto.randomUUID();
      const safeBasename = path
        .basename(file.name, ext)
        .replace(/[^a-zA-Z0-9_-]/g, "_")
        .slice(0, 40);
      const storedFileName = `${Date.now()}_${attachmentId.slice(0, 8)}_${safeBasename}${ext}`;
      const destinationPath = path.join(uploadDir, storedFileName);

      // Write file buffer to local disk
      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);
      await fs.writeFile(destinationPath, buffer);

      uploadedRecords.push({
        id: attachmentId,
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type || "application/octet-stream",
        storagePath: storedFileName,
        storageProvider: "local",
      });
    }

    return NextResponse.json({
      success: true,
      files: uploadedRecords,
    });
  } catch (error: any) {
    console.error("Enquiry file upload error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred while processing the file upload" },
      { status: 500 }
    );
  }
}
