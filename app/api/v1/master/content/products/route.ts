import {
  apiOk,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { getAllProducts } from "@/server/services/cms/products";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "content.read");
    const products = await getAllProducts();
    return apiOk(request, { products });
  });
}
