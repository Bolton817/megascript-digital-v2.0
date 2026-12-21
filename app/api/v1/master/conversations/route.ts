import { ConversationStatus } from "@prisma/client";
import {
  apiOk,
  parseIntQueryParam,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import {
  getAdminConversationMetrics,
  listAdminConversations,
} from "@/server/services/tony/conversation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "chat.read");
    const url = new URL(request.url);
    const rawStatus = url.searchParams.get("status");
    const status =
      rawStatus &&
      Object.values(ConversationStatus).includes(
        rawStatus as ConversationStatus
      )
        ? (rawStatus as ConversationStatus)
        : undefined;
    const search = url.searchParams.get("search") || "";
    const page = parseIntQueryParam(url.searchParams.get("page"), 1, 1, 10000);
    const pageSize = parseIntQueryParam(
      url.searchParams.get("pageSize"),
      15,
      5,
      100
    );

    const [metrics, list] = await Promise.all([
      getAdminConversationMetrics(),
      listAdminConversations({ status, search, page, pageSize }),
    ]);

    return apiOk(request, { metrics, ...list });
  });
}
