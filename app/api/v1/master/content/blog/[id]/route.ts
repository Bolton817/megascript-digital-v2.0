import { PublishStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  apiOk,
  parseJsonBody,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { updateBlogPostStatus } from "@/server/services/cms/blog";

export const dynamic = "force-dynamic";

const schema = z.object({
  status: z.nativeEnum(PublishStatus),
});

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "content.publish");
    const { status } = await parseJsonBody(request, schema);
    const post = await updateBlogPostStatus(user.id, params.id, status);
    revalidatePath("/master/content/blog");
    revalidatePath("/blog");
    revalidatePath(`/blog/${post.slug}`);
    return apiOk(request, { post });
  });
}
