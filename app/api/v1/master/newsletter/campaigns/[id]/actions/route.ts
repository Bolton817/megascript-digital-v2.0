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
  cancelCampaign,
  scheduleCampaign,
  sendCampaignNow,
  sendTestCampaign,
} from "@/server/services/newsletter/campaigns";

export const dynamic = "force-dynamic";

const campaignActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("test"),
    testEmail: z.string().trim().email("Please enter a valid test email."),
  }),
  z.object({
    action: z.literal("schedule"),
    scheduledAt: z.string().min(1, "scheduledAt ISO date string is required."),
  }),
  z.object({
    action: z.literal("cancel"),
  }),
  z.object({
    action: z.literal("send"),
  }),
]);

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    const payload = await parseJsonBody(request, campaignActionSchema);

    if (payload.action === "test") {
      await requireApiPermission(request, "newsletter.manage");
      const result = await sendTestCampaign(
        params.id,
        payload.testEmail.toLowerCase()
      );
      if (!result.success) {
        throw new ApiHttpError(
          400,
          "CAMPAIGN_TEST_FAILED",
          result.error || "Failed to send test campaign email."
        );
      }
      return apiOk(request, result);
    }

    await requireApiPermission(request, "newsletter.send");

    if (payload.action === "schedule") {
      const date = new Date(payload.scheduledAt);
      if (Number.isNaN(date.getTime()) || date.getTime() <= Date.now()) {
        throw new ApiHttpError(
          400,
          "INVALID_SCHEDULE_DATE",
          "Please choose a future ISO date and time for scheduling."
        );
      }
      const campaign = await scheduleCampaign(params.id, date);
      revalidatePath("/master/newsletter");
      revalidatePath("/master/newsletter/campaigns");
      revalidatePath(`/master/newsletter/campaigns/${params.id}`);
      return apiOk(request, { campaign });
    }

    if (payload.action === "cancel") {
      const campaign = await cancelCampaign(params.id);
      revalidatePath("/master/newsletter");
      revalidatePath("/master/newsletter/campaigns");
      revalidatePath(`/master/newsletter/campaigns/${params.id}`);
      return apiOk(request, { campaign });
    }

    const result = await sendCampaignNow(params.id);
    revalidatePath("/master/newsletter");
    revalidatePath("/master/newsletter/campaigns");
    revalidatePath(`/master/newsletter/campaigns/${params.id}`);
    return apiOk(request, result);
  });
}
