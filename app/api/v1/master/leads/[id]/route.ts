import { LeadStatus } from "@prisma/client";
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
  assignLead,
  getLeadById,
  updateLeadStatus,
} from "@/server/services/crm/leads";

export const dynamic = "force-dynamic";

const patchLeadSchema = z
  .object({
    status: z.nativeEnum(LeadStatus).optional(),
    assignedUserId: z.string().min(1).nullable().optional(),
  })
  .refine(
    (data) => data.status !== undefined || data.assignedUserId !== undefined,
    { message: "Provide status and/or assignedUserId to update." }
  );

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    await requireApiPermission(request, "leads.read");
    const lead = await getLeadById(params.id);
    if (!lead) {
      throw new ApiHttpError(404, "NOT_FOUND", "Lead not found.");
    }
    return apiOk(request, { lead });
  });
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "leads.manage");
    const data = await parseJsonBody(request, patchLeadSchema);
    const actorName = user.displayName || user.email;

    let updated = null;
    if (data.status !== undefined) {
      updated = await updateLeadStatus(params.id, data.status, user.id, actorName);
    }
    if (data.assignedUserId !== undefined) {
      updated = await assignLead(
        params.id,
        data.assignedUserId,
        user.id,
        actorName
      );
    }

    revalidatePath("/master/leads");
    revalidatePath(`/master/leads/${params.id}`);
    return apiOk(request, { lead: updated });
  });
}
