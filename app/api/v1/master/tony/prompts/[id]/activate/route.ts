import { revalidatePath } from "next/cache";
import {
  ApiHttpError,
  apiOk,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { logAuditEvent } from "@/server/services/audit";
import { activatePromptVersionRecord } from "@/server/services/tony/prompt";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "ai.configure");
    const result = await activatePromptVersionRecord(params.id);

    if (!result.success) {
      throw new ApiHttpError(
        400,
        "PROMPT_ACTIVATE_FAILED",
        result.error || "Failed to activate prompt version."
      );
    }

    await logAuditEvent({
      actorId: user.id,
      action: "PROMPT_VERSION_ACTIVATED",
      targetType: "AIPromptVersion",
      targetId: params.id,
      metadata: {
        version: result.version,
        via: "REST_API",
      },
    });

    revalidatePath("/master/tony/prompts");
    return apiOk(request, { activated: true, version: result.version });
  });
}
