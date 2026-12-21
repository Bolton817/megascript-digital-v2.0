import { NextResponse } from "next/server";
import {
  ForbiddenError,
  UnauthorizedError,
} from "@/features/auth/rbac";
import {
  getCorsHeadersForRequest,
  requireApiPermission,
} from "@/features/auth/api-guard";
import { logAuditEvent } from "@/server/services/audit";
import {
  getFinanceDocumentForPdf,
  getFinanceProfile,
} from "@/server/services/finances";
import { generateFinanceDocumentPdf } from "@/server/services/finances/pdf";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const corsHeaders = getCorsHeadersForRequest(request);
  try {
    const { user } = await requireApiPermission(request, "finances.read", {
      isQualifyingActivity: true,
    });

    const { id } = await context.params;
    const [doc, profile] = await Promise.all([
      getFinanceDocumentForPdf(id),
      getFinanceProfile(),
    ]);

    if (!doc) {
      return NextResponse.json(
        { error: "Document not found" },
        { status: 404, headers: corsHeaders }
      );
    }

    const pdfBytes = await generateFinanceDocumentPdf(doc, profile);

    const url = new URL(request.url);
    const isDownload = url.searchParams.get("download") === "1";
    const safeFilename = doc.documentNumber.replace(/[^a-zA-Z0-9_-]/g, "_");

    await logAuditEvent({
      actorId: user.id,
      action: "FINANCE_DOCUMENT_PDF_GENERATED",
      targetType: "FINANCE_DOCUMENT",
      targetId: id,
      metadata: {
        documentNumber: doc.documentNumber,
        type: doc.type,
        download: isDownload,
      },
    });

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${isDownload ? "attachment" : "inline"}; filename="${safeFilename}.pdf"`,
        "Cache-Control": "no-store, max-age=0",
        ...corsHeaders,
      },
    });
  } catch (err) {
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
    console.error("[FINANCE_PDF_ROUTE] Error generating PDF:", err);
    return NextResponse.json(
      { error: "Failed to generate PDF document" },
      { status: 500, headers: corsHeaders }
    );
  }
}
