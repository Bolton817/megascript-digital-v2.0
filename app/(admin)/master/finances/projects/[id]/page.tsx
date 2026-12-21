import React from "react";
import { notFound, redirect } from "next/navigation";
import { hasPermission, requireAuthOrRedirect } from "@/features/auth/rbac";
import { logAuditEvent } from "@/server/services/audit";
import { getFinanceProjectById } from "@/server/services/finances";
import { FinanceProjectDetailClient } from "@/components/admin/finances/FinanceProjectDetailClient";

export const dynamic = "force-dynamic";

interface FinanceProjectPageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function MasterFinanceProjectPage({
  params,
}: FinanceProjectPageProps) {
  const { user } = await requireAuthOrRedirect("/master/login", {
    isQualifyingActivity: true,
  });

  const canRead = await hasPermission(user.id, "finances.read");
  if (!canRead) {
    await logAuditEvent({
      actorId: user.id,
      action: "UNAUTHORIZED_ACCESS_ATTEMPT",
      targetType: "RBAC_PERMISSION",
      targetId: "finances.read",
      metadata: {
        userEmail: user.email,
        missingPermission: "finances.read",
      },
    });
    redirect("/master/overview");
  }

  const { id } = await params;
  const data = await getFinanceProjectById(id);
  if (!data) {
    notFound();
  }

  const canManage = await hasPermission(user.id, "finances.manage");

  return (
    <div className="min-h-screen bg-background text-foreground p-4 sm:p-8 lg:p-12">
      <div className="max-w-6xl mx-auto">
        <FinanceProjectDetailClient initialData={data} canManage={canManage} />
      </div>
    </div>
  );
}
