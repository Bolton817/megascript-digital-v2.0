import { RoleName, UserStatus } from "@prisma/client";
import { z } from "zod";
import {
  apiOk,
  parseJsonBody,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import {
  updateUserRole,
  updateUserStatus,
} from "@/features/auth/user-management";

export const dynamic = "force-dynamic";

const patchUserSchema = z
  .object({
    role: z.nativeEnum(RoleName).optional(),
    status: z.nativeEnum(UserStatus).optional(),
  })
  .refine((d) => d.role !== undefined || d.status !== undefined, {
    message: "Provide role and/or status to update.",
  });

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "users.manage");
    const data = await parseJsonBody(request, patchUserSchema);

    let roleResult = undefined;
    let statusResult = undefined;

    if (data.role !== undefined) {
      roleResult = await updateUserRole(user.id, params.id, data.role);
    }
    if (data.status !== undefined) {
      statusResult = await updateUserStatus(user.id, params.id, data.status);
    }

    return apiOk(request, {
      updated: true,
      targetUserId: params.id,
      ...(roleResult ? { role: roleResult.newRole } : {}),
      ...(statusResult ? { status: statusResult.newStatus } : {}),
    });
  });
}
