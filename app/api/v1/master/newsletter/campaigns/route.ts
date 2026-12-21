import { CampaignStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import {
  apiOk,
  parseIntQueryParam,
  parseJsonBody,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { campaignSchema } from "@/lib/validations/newsletter";
import {
  createCampaign,
  getCampaigns,
} from "@/server/services/newsletter/campaigns";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "newsletter.read");
    const url = new URL(request.url);
    const rawStatus = url.searchParams.get("status");
    const status =
      rawStatus &&
      Object.values(CampaignStatus).includes(rawStatus as CampaignStatus)
        ? (rawStatus as CampaignStatus)
        : undefined;
    const page = parseIntQueryParam(url.searchParams.get("page"), 1, 1, 10000);
    const pageSize = parseIntQueryParam(
      url.searchParams.get("pageSize"),
      20,
      5,
      100
    );

    const data = await getCampaigns({ status, page, pageSize });
    return apiOk(request, data);
  });
}

export async function POST(request: Request) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "newsletter.manage");
    const data = await parseJsonBody(request, campaignSchema);
    const campaign = await createCampaign(data);
    revalidatePath("/master/newsletter");
    revalidatePath("/master/newsletter/campaigns");
    return apiOk(request, { campaign }, 201);
  });
}
