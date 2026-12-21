import { PublishStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  apiOk,
  parseJsonBody,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import {
  updatePortfolioFeatured,
  updatePortfolioStatus,
} from "@/server/services/cms/portfolio";

export const dynamic = "force-dynamic";

const schema = z
  .object({
    status: z.nativeEnum(PublishStatus).optional(),
    isFeatured: z.boolean().optional(),
  })
  .refine(
    (data) => data.status !== undefined || data.isFeatured !== undefined,
    { message: "Provide status and/or isFeatured to update." }
  );

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "portfolio.manage");
    const data = await parseJsonBody(request, schema);

    let project;
    if (data.status !== undefined) {
      project = await updatePortfolioStatus(user.id, params.id, data.status);
    }
    if (data.isFeatured !== undefined) {
      project = await updatePortfolioFeatured(
        user.id,
        params.id,
        data.isFeatured
      );
    }

    revalidatePath("/master/content/portfolio");
    revalidatePath("/portfolio");
    revalidatePath("/");
    return apiOk(request, { project });
  });
}
