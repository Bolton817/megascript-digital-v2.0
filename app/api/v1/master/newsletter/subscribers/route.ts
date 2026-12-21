import { SubscriberStatus } from "@prisma/client";
import {
  apiOk,
  parseIntQueryParam,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { getSubscribers } from "@/server/services/newsletter/subscribers";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "newsletter.read");
    const url = new URL(request.url);
    const rawStatus = url.searchParams.get("status");
    const status =
      rawStatus &&
      Object.values(SubscriberStatus).includes(rawStatus as SubscriberStatus)
        ? (rawStatus as SubscriberStatus)
        : undefined;
    const search = url.searchParams.get("search") || undefined;
    const page = parseIntQueryParam(url.searchParams.get("page"), 1, 1, 10000);
    const pageSize = parseIntQueryParam(
      url.searchParams.get("pageSize"),
      20,
      5,
      100
    );

    const data = await getSubscribers({ status, search, page, pageSize });
    return apiOk(request, data);
  });
}
