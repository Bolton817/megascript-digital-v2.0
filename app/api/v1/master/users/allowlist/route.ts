import { z } from "zod";
import {
  ApiHttpError,
  apiOk,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { removeUserFromAllowlist } from "@/features/auth/user-management";

export const dynamic = "force-dynamic";

const emailSchema = z.string().trim().email("Please provide a valid email address.");

export async function DELETE(request: Request) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "users.manage");
    const url = new URL(request.url);
    let rawEmail = url.searchParams.get("email") || "";

    if (!rawEmail) {
      try {
        const body = (await request.json()) as { email?: unknown };
        if (typeof body?.email === "string") {
          rawEmail = body.email;
        }
      } catch {
        rawEmail = "";
      }
    }

    const parsed = emailSchema.safeParse(rawEmail);
    if (!parsed.success) {
      throw new ApiHttpError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message || "Valid email is required."
      );
    }

    const result = await removeUserFromAllowlist(user.id, parsed.data);
    return apiOk(request, result);
  });
}
