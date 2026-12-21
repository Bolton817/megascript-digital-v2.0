import { AIProvider } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  ApiHttpError,
  apiOk,
  parseJsonBody,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import {
  getAIProviderSettingsData,
  updateAIProviderConfigRecord,
} from "@/server/services/tony/providers-admin";

export const dynamic = "force-dynamic";

const updateProviderSchema = z.object({
  provider: z.nativeEnum(AIProvider),
  activeModel: z.string().trim().min(1),
  apiKey: z.string().optional(),
  temperature: z.number().min(0).max(2),
  maxTokens: z.number().int().min(64).max(32768),
  timeoutMs: z.number().int().min(1000).max(120000),
  dailyCeiling: z.number().int().min(1).max(1000000),
  isFallbackEnabled: z.boolean(),
  fallbackProvider: z.nativeEnum(AIProvider).nullable().optional(),
  isEnabled: z.boolean().optional(),
});

export async function GET(request: Request) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "ai.configure");
    const settings = await getAIProviderSettingsData();
    return apiOk(request, settings);
  });
}

export async function PATCH(request: Request) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "ai.configure");
    const data = await parseJsonBody(request, updateProviderSchema);
    const result = await updateAIProviderConfigRecord(data, user.id);

    if (!result.success) {
      throw new ApiHttpError(
        400,
        "PROVIDER_UPDATE_FAILED",
        result.error || "Failed to update provider configuration."
      );
    }

    revalidatePath("/master/tony/providers");
    return apiOk(request, { updated: true, provider: data.provider });
  });
}
