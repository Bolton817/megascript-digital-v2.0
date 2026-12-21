import { ConversationStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  ApiHttpError,
  apiOk,
  parseJsonBody,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { logAuditEvent } from "@/server/services/audit";
import {
  getAdminConversationDetail,
  updateAdminConversationStatus,
} from "@/server/services/tony/conversation";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  status: z.nativeEnum(ConversationStatus),
});

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "chat.read");
    const conversation = await getAdminConversationDetail(params.id);
    if (!conversation) {
      throw new ApiHttpError(404, "NOT_FOUND", "Conversation not found.");
    }

    await logAuditEvent({
      actorId: user.id,
      action: "VIEW_CONVERSATION_TRANSCRIPT",
      targetType: "ChatConversation",
      targetId: params.id,
      metadata: {
        messageCount: conversation.messages.length,
        status: conversation.status,
        via: "REST_API",
      },
    });

    return apiOk(request, { conversation });
  });
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "chat.manage");
    const { status } = await parseJsonBody(request, patchSchema);
    const conversation = await updateAdminConversationStatus(params.id, status);
    revalidatePath(`/master/conversations/${params.id}`);
    revalidatePath("/master/conversations");
    return apiOk(request, { conversation });
  });
}
