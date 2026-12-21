import React from "react";
import { notFound, redirect } from "next/navigation";
import {
  requireAuthOrRedirect,
  hasPermission,
} from "@/features/auth/rbac";
import { logAuditEvent } from "@/server/services/audit";
import { getVaultProjectById } from "@/server/services/vault";
import { isVaultEncryptionConfigured } from "@/server/services/security/vault-encryption";
import { VaultProjectFileClient } from "@/components/admin/vault/VaultProjectFileClient";

export const dynamic = "force-dynamic";

interface VaultProjectPageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function MasterVaultProjectPage({
  params,
}: VaultProjectPageProps) {
  const { user } = await requireAuthOrRedirect("/master/login", {
    isQualifyingActivity: true,
  });

  const canRead = await hasPermission(user.id, "vault.read");
  if (!canRead) {
    await logAuditEvent({
      actorId: user.id,
      action: "UNAUTHORIZED_ACCESS_ATTEMPT",
      targetType: "RBAC_PERMISSION",
      targetId: "vault.read",
      metadata: {
        userEmail: user.email,
        missingPermission: "vault.read",
      },
    });
    redirect("/master/overview");
  }

  const { id } = await params;
  const project = await getVaultProjectById(id);
  if (!project) {
    notFound();
  }

  const [canManage, canReveal] = await Promise.all([
    hasPermission(user.id, "vault.manage"),
    hasPermission(user.id, "vault.reveal"),
  ]);

  const encryptionReady = isVaultEncryptionConfigured();

  return (
    <div className="min-h-screen bg-background text-foreground p-4 sm:p-8 lg:p-12">
      <div className="max-w-6xl mx-auto">
        <VaultProjectFileClient
          initialProject={project}
          canManage={canManage}
          canReveal={canReveal}
          encryptionReady={encryptionReady}
        />
      </div>
    </div>
  );
}
