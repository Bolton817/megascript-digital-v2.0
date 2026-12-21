import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  apiOk,
  parseJsonBody,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { unsubscribe } from "@/server/services/newsletter/subscribers";

export const dynamic = "force-dynamic";

const schema = z.object({
  email: z.string().trim().email("Please provide a valid email address."),
});

export async function POST(request: Request) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "newsletter.manage");
    const { email } = await parseJsonBody(request, schema);
    const result = await unsubscribe(email.toLowerCase());
    revalidatePath("/master/newsletter");
    revalidatePath("/master/newsletter/subscribers");
    return apiOk(request, result);
  });
}
