import { revalidatePath } from "next/cache";
import {
  ApiHttpError,
  apiOk,
  parseJsonBody,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { campaignSchema } from "@/lib/validations/newsletter";
import {
  deleteCampaign,
  getCampaignById,
  updateCampaign,
} from "@/server/services/newsletter/campaigns";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "newsletter.read");
    const campaign = await getCampaignById(params.id);
    if (!campaign) {
      throw new ApiHttpError(404, "NOT_FOUND", "Campaign not found.");
    }
    return apiOk(request, { campaign });
  });
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "newsletter.manage");
    const data = await parseJsonBody(request, campaignSchema.partial());
    const campaign = await updateCampaign(params.id, data);
    revalidatePath("/master/newsletter");
    revalidatePath("/master/newsletter/campaigns");
    revalidatePath(`/master/newsletter/campaigns/${params.id}`);
    return apiOk(request, { campaign });
  });
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "newsletter.manage");
    await deleteCampaign(params.id);
    revalidatePath("/master/newsletter");
    revalidatePath("/master/newsletter/campaigns");
    return apiOk(request, { deleted: true, id: params.id });
  });
}
