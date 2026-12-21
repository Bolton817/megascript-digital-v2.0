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
  IMMUTABLE_SAFETY_GUARDRAILS,
  createPromptVersionRecord,
  listAllPromptVersions,
} from "@/server/services/tony/prompt";

export const dynamic = "force-dynamic";

const createPromptSchema = z.object({
  version: z.string().trim().min(1, "Version label is required.").max(64),
  promptContent: z
    .string()
    .trim()
    .min(10, "Prompt content must be at least 10 characters."),
  setAsActive: z.boolean().optional().default(false),
});

export async function GET(request: Request) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "ai.configure");
    const versions = await listAllPromptVersions();

    return apiOk(request, {
      versions: versions.map((v) => ({
        id: v.id,
        version: v.version,
        promptContent: v.promptContent,
        isCurrent: v.isCurrent,
        authorId: v.authorId,
        authorName: v.author ? v.author.name || v.author.email : "System Default",
        createdAt: v.createdAt,
      })),
      immutableSafetyGuardrails: IMMUTABLE_SAFETY_GUARDRAILS,
    });
  });
}

export async function POST(request: Request) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "ai.configure");
    const data = await parseJsonBody(request, createPromptSchema);

    const result = await createPromptVersionRecord({
      version: data.version,
      promptContent: data.promptContent,
      setAsActive: data.setAsActive,
      authorId: user.id,
    });

    if (!result.success || !result.versionId) {
      throw new ApiHttpError(
        400,
        "PROMPT_CREATE_FAILED",
        result.error || "Failed to create prompt version."
      );
    }

    await logAuditEvent({
      actorId: user.id,
      action: "PROMPT_VERSION_CREATED",
      targetType: "AIPromptVersion",
      targetId: result.versionId,
      metadata: {
        version: data.version,
        isCurrent: Boolean(data.setAsActive),
        via: "REST_API",
      },
    });

    revalidatePath("/master/tony/prompts");
    return apiOk(request, { versionId: result.versionId }, 201);
  });
}
