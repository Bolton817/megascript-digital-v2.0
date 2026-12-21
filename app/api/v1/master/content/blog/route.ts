import {
  apiOk,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { getAllBlogPosts } from "@/server/services/cms/blog";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "content.read");
    const posts = await getAllBlogPosts();
    return apiOk(request, { posts });
  });
}
