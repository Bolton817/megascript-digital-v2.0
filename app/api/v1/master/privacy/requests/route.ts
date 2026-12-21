import { PrivacyRequestStatus } from "@prisma/client";
import {
  apiOk,
  parseIntQueryParam,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { getPrivacyRequests } from "@/server/services/privacy";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "security.manage");
    const url = new URL(request.url);
    const rawStatus = url.searchParams.get("status") || "ALL";
    const status =
      rawStatus === "ALL" ||
      Object.values(PrivacyRequestStatus).includes(
        rawStatus as PrivacyRequestStatus
      )
        ? (rawStatus as PrivacyRequestStatus | "ALL")
        : "ALL";
    const search = url.searchParams.get("search") || undefined;
    const page = parseIntQueryParam(url.searchParams.get("page"), 1, 1, 10000);
    const limit = parseIntQueryParam(url.searchParams.get("limit"), 20, 5, 100);

    const data = await getPrivacyRequests({ status, search, page, limit });
    return apiOk(request, data);
  });
}
