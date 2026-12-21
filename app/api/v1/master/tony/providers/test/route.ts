import { AIProvider } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  apiOk,
  parseJsonBody,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { runSyntheticAIProviderTest } from "@/server/services/tony/providers-admin";

export const dynamic = "force-dynamic";

const schema = z.object({
  provider: z.nativeEnum(AIProvider),
  modelId: z.string().trim().min(1),
  testPrompt: z.string().trim().min(1).max(2000),
});

export async function POST(request: Request) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "ai.configure");
    const data = await parseJsonBody(request, schema);
    const result = await runSyntheticAIProviderTest(data);
    revalidatePath("/master/tony/providers");
    return apiOk(request, result);
  });
}
