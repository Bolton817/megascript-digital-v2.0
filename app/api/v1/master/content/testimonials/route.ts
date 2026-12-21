import {
  apiOk,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { getAllTestimonials } from "@/server/services/cms/testimonials";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "content.read");
    const testimonials = await getAllTestimonials();
    return apiOk(request, { testimonials });
  });
}
