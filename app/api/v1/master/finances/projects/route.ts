import { revalidatePath } from "next/cache";
import {
  apiOk,
  parseJsonBody,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { createFinanceProjectSchema } from "@/lib/validations/finances";
import { createFinanceProject } from "@/server/services/finances";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "finances.manage");
    const data = await parseJsonBody(request, createFinanceProjectSchema);
    const project = await createFinanceProject(data, user.id);
    revalidatePath("/master/finances");
    return apiOk(request, { project }, 201);
  });
}
