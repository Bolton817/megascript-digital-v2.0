import { LeadStatus } from "@prisma/client";
import {
  apiOk,
  parseIntQueryParam,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { getLeadMetrics, getLeads } from "@/server/services/crm/leads";
import { getLeadReportingMetrics } from "@/server/services/crm/reporting";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "leads.read");
    const url = new URL(request.url);

    const rawStatus = url.searchParams.get("status") || "ALL";
    const status =
      rawStatus === "ALL" ||
      Object.values(LeadStatus).includes(rawStatus as LeadStatus)
        ? (rawStatus as LeadStatus | "ALL")
        : "ALL";

    const search = url.searchParams.get("search") || undefined;
    const service = url.searchParams.get("service") || undefined;
    const enquiryType = url.searchParams.get("enquiryType") || undefined;
    const page = parseIntQueryParam(url.searchParams.get("page"), 1, 1, 10000);
    const pageSize = parseIntQueryParam(
      url.searchParams.get("pageSize"),
      20,
      5,
      100
    );
    const includeMetrics = url.searchParams.get("includeMetrics") !== "0";
    const includeReporting = url.searchParams.get("includeReporting") === "1";
    const timeframeDays = parseIntQueryParam(
      url.searchParams.get("timeframeDays"),
      30,
      1,
      365
    );

    const [leadsData, metrics, reporting] = await Promise.all([
      getLeads({ status, search, service, enquiryType, page, pageSize }),
      includeMetrics ? getLeadMetrics() : Promise.resolve(undefined),
      includeReporting
        ? getLeadReportingMetrics(timeframeDays)
        : Promise.resolve(undefined),
    ]);

    return apiOk(request, {
      ...leadsData,
      ...(metrics !== undefined ? { metrics } : {}),
      ...(reporting !== undefined ? { reporting } : {}),
    });
  });
}
