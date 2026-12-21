import { PublishStatus } from "@prisma/client";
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
  updateProduct,
  updateProductStatus,
} from "@/server/services/cms/products";

export const dynamic = "force-dynamic";

const schema = z
  .object({
    status: z.nativeEnum(PublishStatus).optional(),
    outboundUrl: z.string().nullable().optional(),
  })
  .refine(
    (data) => data.status !== undefined || data.outboundUrl !== undefined,
    { message: "Provide status and/or outboundUrl to update." }
  );

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "products.manage");
    const data = await parseJsonBody(request, schema);

    let product;
    if (data.status !== undefined) {
      product = await updateProductStatus(user.id, params.id, data.status);
    }

    if (data.outboundUrl !== undefined) {
      let cleanUrl: string | null = null;
      if (data.outboundUrl && data.outboundUrl.trim().length > 0) {
        const trimmed = data.outboundUrl.trim();
        if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
          throw new ApiHttpError(
            400,
            "INVALID_URL",
            "Outbound URL must begin with http:// or https://."
          );
        }
        cleanUrl = trimmed;
      }
      product = await updateProduct(user.id, params.id, { outboundUrl: cleanUrl });
    }

    revalidatePath("/master/content/products");
    revalidatePath("/products");
    if (product?.slug) {
      revalidatePath(`/products/${product.slug}`);
    }
    return apiOk(request, { product });
  });
}
