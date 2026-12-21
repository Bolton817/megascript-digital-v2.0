import { z } from "zod";
import {
  ApiHttpError,
  apiOk,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { matchRequesterData } from "@/server/services/privacy";

export const dynamic = "force-dynamic";

const emailSchema = z.string().trim().email("Please provide a valid email query parameter.");

export async function GET(request: Request) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "security.manage");
    const url = new URL(request.url);
    const rawEmail = url.searchParams.get("email") || "";
    const parsed = emailSchema.safeParse(rawEmail);
    if (!parsed.success) {
      throw new ApiHttpError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message || "Valid email is required."
      );
    }

    const matched = await matchRequesterData(parsed.data);
    return apiOk(request, matched);
  });
}
