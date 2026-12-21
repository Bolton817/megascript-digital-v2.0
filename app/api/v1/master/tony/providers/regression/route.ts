import { AIProvider } from "@prisma/client";
import { z } from "zod";
import {
  apiOk,
  parseJsonBody,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { runAIProviderRegressionSuite } from "@/server/services/tony/providers-admin";

export const dynamic = "force-dynamic";

const schema = z.object({
  provider: z.nativeEnum(AIProvider),
});

export async function POST(request: Request) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "ai.configure");
    const { provider } = await parseJsonBody(request, schema);
    const result = await runAIProviderRegressionSuite(provider);
    return apiOk(request, result);
  });
}
