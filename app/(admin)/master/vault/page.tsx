import React from "react";
import { redirect } from "next/navigation";
import { FolderKey, Lock, AlertTriangle, FileCode2, ShieldCheck } from "lucide-react";
import {
  requireAuthOrRedirect,
  hasPermission,
} from "@/features/auth/rbac";
import { logAuditEvent } from "@/server/services/audit";
import { listVaultProjects } from "@/server/services/vault";
import { getVaultEncryptionStatus } from "@/server/services/security/vault-encryption";
import { VaultDirectoryClient } from "@/components/admin/vault/VaultDirectoryClient";

export const dynamic = "force-dynamic";

export default async function MasterVaultPage() {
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

  const [canManage, canReveal, projects] = await Promise.all([
    hasPermission(user.id, "vault.manage"),
    hasPermission(user.id, "vault.reveal"),
    listVaultProjects(),
  ]);

  const encryptionStatus = getVaultEncryptionStatus();
  const encryptionReady = encryptionStatus.configured;
  const canRotate = canManage && canReveal;

  const totalProjects = projects.length;
  const totalVariables = projects.reduce((sum, p) => sum + p.entryCount, 0);
  const totalSecrets = projects.reduce((sum, p) => sum + p.secretCount, 0);
  const totalExpiring = projects.reduce((sum, p) => sum + p.expiringSoonCount, 0);

  return (
    <div className="min-h-screen bg-background text-foreground p-4 sm:p-8 lg:p-12">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Page Header */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>ADMIN &amp; SUPER ADMIN ONLY</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Client Project Vault
            </h1>
            <p className="text-sm text-muted-foreground">
              Per-project files for client emails, domains, hosting logins, and AES-256-GCM encrypted passwords.
            </p>
          </div>

          <div
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border self-start ${
              encryptionReady
                ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20"
                : "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20"
            }`}
          >
            <Lock className="h-3.5 w-3.5" />
            <span>
              {encryptionReady
                ? `AES-256-GCM Active (v${encryptionStatus.activeKeyVersion})`
                : "Encryption Key Missing"}
            </span>
          </div>
        </header>

        {/* Key Missing Warning Banner */}
        {!encryptionReady && (
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-start gap-3 text-xs text-amber-800 dark:text-amber-300">
            <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <strong className="font-bold">Vault encryption key is not configured.</strong>
              <p className="leading-relaxed">
                Set <code className="font-mono">VAULT_ENCRYPTION_KEY</code> (or{" "}
                <code className="font-mono">ENCRYPTION_MASTER_KEY</code>) in your
                environment variables to a random 32+ character string before saving
                or revealing encrypted credentials. The vault fails closed rather than
                using a weak default key.
              </p>
            </div>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-muted-foreground">
                Project Files
              </span>
              <FolderKey className="h-4 w-4 text-primary" />
            </div>
            <div className="text-2xl font-black text-foreground mt-1">
              {totalProjects}
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-muted-foreground">
                Total Variables
              </span>
              <FileCode2 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            </div>
            <div className="text-2xl font-black text-foreground mt-1">
              {totalVariables}
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-muted-foreground">
                Encrypted Secrets
              </span>
              <Lock className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
              {totalSecrets}
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-muted-foreground">
                Expiring / Overdue
              </span>
              <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            </div>
            <div
              className={`text-2xl font-black mt-1 ${
                totalExpiring > 0
                  ? "text-amber-600 dark:text-amber-400"
                  : "text-foreground"
              }`}
            >
              {totalExpiring}
            </div>
          </div>
        </div>

        {/* Interactive Directory */}
        <VaultDirectoryClient
          initialProjects={projects}
          canManage={canManage}
          canRotate={canRotate}
          encryptionReady={encryptionReady}
          encryptionStatus={encryptionStatus}
        />
      </div>
    </div>
  );
}
