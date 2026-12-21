import { revalidatePath } from "next/cache";
import {
  apiOk,
  parseJsonBody,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { updateFinanceProfileSchema } from "@/lib/validations/finances";
import {
  getFinanceProfile,
  updateFinanceProfile,
} from "@/server/services/finances";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "finances.read");
    const profile = await getFinanceProfile();
    return apiOk(request, { profile });
  });
}

export async function PATCH(request: Request) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "finances.manage");
    const data = await parseJsonBody(request, updateFinanceProfileSchema);
    const profile = await updateFinanceProfile(data, user.id);
    revalidatePath("/master/finances");
    return apiOk(request, { profile });
  });
}
