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
import { switchActiveAIProvider } from "@/server/services/tony/providers-admin";

export const dynamic = "force-dynamic";

const schema = z.object({
  provider: z.nativeEnum(AIProvider),
});

export async function POST(request: Request) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "ai.configure");
    const { provider } = await parseJsonBody(request, schema);
    const result = await switchActiveAIProvider(provider, user.id);

    if (!result.success) {
      throw new ApiHttpError(
        400,
        "PROVIDER_SWITCH_FAILED",
        result.error || "Failed to switch active provider."
      );
    }

    revalidatePath("/master/tony/providers");
    return apiOk(request, { activeProvider: provider });
  });
}
