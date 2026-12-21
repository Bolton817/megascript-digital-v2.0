import { PublishStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  apiOk,
  parseJsonBody,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { updateTestimonial } from "@/server/services/cms/testimonials";

export const dynamic = "force-dynamic";

const schema = z.object({
  isApproved: z.boolean(),
});

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "testimonials.manage");
    const { isApproved } = await parseJsonBody(request, schema);

    const testimonial = await updateTestimonial(user.id, params.id, {
      isApproved,
      status: isApproved ? PublishStatus.PUBLISHED : PublishStatus.DRAFT,
    });

    revalidatePath("/master/content/testimonials");
    revalidatePath("/");
    return apiOk(request, { testimonial });
  });
}
