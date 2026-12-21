import React from "react";
import { redirect } from "next/navigation";
import {
  Briefcase,
  CheckCircle2,
  FileText,
  Receipt,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { hasPermission, requireAuthOrRedirect } from "@/features/auth/rbac";
import { logAuditEvent } from "@/server/services/audit";
import { getFinanceOverview } from "@/server/services/finances";
import { formatMoney } from "@/lib/validations/finances";
import { FinancesWorkspaceClient } from "@/components/admin/finances/FinancesWorkspaceClient";

export const dynamic = "force-dynamic";

export default async function MasterFinancesPage() {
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

  const [canManage, overview] = await Promise.all([
    hasPermission(user.id, "finances.manage"),
    getFinanceOverview(),
  ]);

  const { summary } = overview;

  return (
    <div className="min-h-screen bg-background text-foreground p-4 sm:p-8 lg:p-12">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>ADMIN &amp; SUPER ADMIN ONLY</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Finances &amp; Records
            </h1>
            <p className="text-sm text-muted-foreground">
              Track client projects, payment histories, standing balances, and generate official MegaScript Digital PDF receipts, invoices, and payment notices.
            </p>
          </div>

          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border border-primary/20 bg-primary/10 text-primary self-start">
            <Receipt className="h-3.5 w-3.5" />
            <span>
              {summary.documentCounts.total}{" "}
              {summary.documentCounts.total === 1 ? "Document" : "Documents"} Issued
            </span>
          </div>
        </header>

        {/* Executive KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-muted-foreground">
                Total Contracted (KES)
              </span>
              <Briefcase className="h-4 w-4 text-primary" />
            </div>
            <div className="text-xl sm:text-2xl font-black font-mono text-foreground mt-1">
              {formatMoney(summary.totalContractedKes, "KES")}
            </div>
            <div className="text-[11px] text-muted-foreground mt-1">
              {summary.projectCounts.total} total projects tracked
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-muted-foreground">
                Collected Payments (KES)
              </span>
              <Wallet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="text-xl sm:text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400 mt-1">
              {formatMoney(summary.totalCollectedKes, "KES")}
            </div>
            <div className="text-[11px] text-muted-foreground mt-1">
              {summary.documentCounts.receipts} receipts issued
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-muted-foreground">
                Standing Balances (KES)
              </span>
              <FileText className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="text-xl sm:text-2xl font-black font-mono text-amber-600 dark:text-amber-400 mt-1">
              {formatMoney(summary.totalOutstandingKes, "KES")}
            </div>
            <div className="text-[11px] text-muted-foreground mt-1">
              {summary.documentCounts.invoices} invoices ·{" "}
              {summary.documentCounts.notices} notices
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-muted-foreground">
                Project Delivery
              </span>
              <CheckCircle2 className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-xs">
              <span>
                <strong className="text-amber-600 dark:text-amber-400 font-mono">
                  {summary.projectCounts.pending + summary.projectCounts.inProgress}
                </strong>{" "}
                Pending/Active
              </span>
              <span>
                <strong className="text-emerald-600 dark:text-emerald-400 font-mono">
                  {summary.projectCounts.completed}
                </strong>{" "}
                Completed
              </span>
              <span>
                <strong className="text-primary font-mono">
                  {summary.projectCounts.deployed}
                </strong>{" "}
                Deployed
              </span>
            </div>
          </div>
        </div>

        {/* Multi-currency notice if USD projects exist */}
        {summary.totalsByCurrency.filter((c) => c.currency !== "KES").length > 0 && (
          <div className="flex flex-wrap gap-3 text-xs">
            {summary.totalsByCurrency
              .filter((c) => c.currency !== "KES")
              .map((bucket) => (
                <div
                  key={bucket.currency}
                  className="rounded-xl border border-border bg-surface px-4 py-2 font-mono"
                >
                  <strong className="text-foreground">{bucket.currency}:</strong>{" "}
                  Contracted {formatMoney(bucket.contracted, bucket.currency)} · Collected{" "}
                  <span className="text-emerald-600 dark:text-emerald-400">
                    {formatMoney(bucket.collected, bucket.currency)}
                  </span>{" "}
                  · Balance{" "}
                  <span className="text-amber-600 dark:text-amber-400">
                    {formatMoney(bucket.outstanding, bucket.currency)}
                  </span>
                </div>
              ))}
          </div>
        )}

        <FinancesWorkspaceClient initialData={overview} canManage={canManage} />
      </div>
    </div>
  );
}
