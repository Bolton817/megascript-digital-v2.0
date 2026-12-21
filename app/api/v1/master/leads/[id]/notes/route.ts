import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  apiOk,
  parseJsonBody,
  requireApiPermission,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { addLeadNote } from "@/server/services/crm/leads";

export const dynamic = "force-dynamic";

const createNoteSchema = z.object({
  note: z
    .string()
    .trim()
    .min(1, "Note text is required.")
    .max(5000, "Note must be 5,000 characters or fewer."),
  isInternal: z.boolean().optional().default(true),
});

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  return withApiErrorHandling(request, async () => {
    const { user } = await requireApiPermission(request, "leads.manage");
    const data = await parseJsonBody(request, createNoteSchema);
    const note = await addLeadNote(params.id, data.note, user.id, data.isInternal);
    revalidatePath(`/master/leads/${params.id}`);
    return apiOk(request, { note }, 201);
  });
}
