"use client";

import React, { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FolderKey,
  Plus,
  Search,
  Lock,
  Globe,
  User,
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  FileCode2,
  RefreshCw,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import {
  VAULT_PROJECT_STATUSES,
  VAULT_PROJECT_STATUS_LABELS,
  VAULT_STARTER_TEMPLATES,
  VAULT_TEMPLATE_KEYS,
  VaultProjectStatusValue,
  VaultTemplateKey,
} from "@/lib/validations/vault";
import {
  createVaultProjectAction,
  rotateVaultKeysAction,
} from "@/server/actions/vault";
import type { VaultProjectSummaryDTO } from "@/server/services/vault";

interface VaultDirectoryClientProps {
  initialProjects: VaultProjectSummaryDTO[];
  canManage: boolean;
  canRotate: boolean;
  encryptionReady: boolean;
  encryptionStatus: {
    configured: boolean;
    activeKeyVersion: number;
    hasPreviousKey: boolean;
  };
}

const STATUS_BADGE_VARIANT: Record<
  VaultProjectStatusValue,
  "success" | "warning" | "primary" | "neutral"
> = {
  ACTIVE: "success",
  MAINTENANCE: "warning",
  HANDED_OVER: "primary",
  ARCHIVED: "neutral",
};

export function VaultDirectoryClient({
  initialProjects,
  canManage,
  canRotate,
  encryptionReady,
  encryptionStatus,
}: VaultDirectoryClientProps) {
  const router = useRouter();
  const projects = initialProjects;
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | VaultProjectStatusValue>("ALL");
  const [isRotationOpen, setIsRotationOpen] = useState(false);
  const [rotationFeedback, setRotationFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [isRotating, startRotateTransition] = useTransition();

  // New Project Modal State
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [primaryDomain, setPrimaryDomain] = useState("");
  const [status, setStatus] = useState<VaultProjectStatusValue>("ACTIVE");
  const [template, setTemplate] = useState<VaultTemplateKey>("STANDARD_WEBSITE");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((project) => {
      if (statusFilter !== "ALL" && project.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        project.name.toLowerCase().includes(q) ||
        (project.clientName?.toLowerCase().includes(q) ?? false) ||
        (project.clientEmail?.toLowerCase().includes(q) ?? false) ||
        (project.primaryDomain?.toLowerCase().includes(q) ?? false) ||
        project.entryKeys.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [projects, search, statusFilter]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: projects.length };
    for (const s of VAULT_PROJECT_STATUSES) {
      counts[s] = projects.filter((p) => p.status === s).length;
    }
    return counts;
  }, [projects]);

  const resetForm = () => {
    setName("");
    setClientName("");
    setClientEmail("");
    setPrimaryDomain("");
    setStatus("ACTIVE");
    setTemplate("STANDARD_WEBSITE");
    setNotes("");
    setFormError(null);
  };

  const handleOpenCreate = () => {
    resetForm();
    setIsCreateOpen(true);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError("Project name is required.");
      return;
    }

    startTransition(async () => {
      const result = await createVaultProjectAction({
        name,
        clientName,
        clientEmail,
        primaryDomain,
        status,
        template,
        notes,
      });

      if (!result.success) {
        setFormError(result.error);
        return;
      }

      setIsCreateOpen(false);
      router.push(`/master/vault/${result.project.id}`);
      router.refresh();
    });
  };

  const formatDate = (dateValue: Date | string) => {
    const d = typeof dateValue === "string" ? new Date(dateValue) : dateValue;
    return d.toLocaleDateString("en-KE", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  return (
    <div className="space-y-6">
      {/* Toolbar: Search & Create */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="h-4 w-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects, clients, domains, or variable names..."
            className="w-full rounded-xl border border-surface-border bg-surface pl-10 pr-4 py-2.5 text-sm text-foreground shadow-xs placeholder:text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            aria-label="Search vault project files"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canRotate && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setRotationFeedback(null);
                setIsRotationOpen(true);
              }}
              leftIcon={<RefreshCw className="h-4 w-4" />}
            >
              Key Rotation
            </Button>
          )}
          {canManage && (
            <Button
              type="button"
              variant="primary"
              onClick={handleOpenCreate}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              New Project File
            </Button>
          )}
        </div>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(["ALL", ...VAULT_PROJECT_STATUSES] as const).map((tab) => {
          const isActive = statusFilter === tab;
          const label =
            tab === "ALL" ? "All Files" : VAULT_PROJECT_STATUS_LABELS[tab];
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold border whitespace-nowrap transition-colors ${
                isActive
                  ? "bg-primary text-white border-primary shadow-xs"
                  : "bg-surface text-muted-foreground border-surface-border hover:text-foreground hover:border-border"
              }`}
            >
              <span>{label}</span>
              <span
                className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                  isActive ? "bg-white/20 text-white" : "bg-surface-muted text-foreground"
                }`}
              >
                {statusCounts[tab] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      {/* Project Files Grid or Empty State */}
      {filteredProjects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface p-10 sm:p-14 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <FolderKey className="h-6 w-6" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="text-base font-bold text-foreground">
              {projects.length === 0
                ? "No client project files yet"
                : "No project files match your filters"}
            </h3>
            <p className="text-sm text-muted-foreground">
              {projects.length === 0
                ? "Create a project file to organize client emails, domains, hosting logins, and encrypted passwords in one secure place."
                : "Try adjusting your search query or switching to a different status filter."}
            </p>
          </div>
          {projects.length === 0 && canManage && (
            <Button
              type="button"
              variant="primary"
              onClick={handleOpenCreate}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              Create First Project File
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredProjects.map((project) => (
            <Link
              key={project.id}
              href={`/master/vault/${project.id}`}
              className="group flex flex-col justify-between rounded-2xl border border-border bg-surface p-5 shadow-xs transition-all hover:border-primary/50 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <div className="space-y-3">
                {/* Header */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary group-hover:bg-primary group-hover:text-white transition-colors">
                      <FolderKey className="h-4 w-4" />
                    </div>
                    <h3 className="text-sm font-bold text-foreground truncate group-hover:text-primary transition-colors">
                      {project.name}
                    </h3>
                  </div>
                  <Badge
                    variant={STATUS_BADGE_VARIANT[project.status]}
                    size="sm"
                    dot
                  >
                    {VAULT_PROJECT_STATUS_LABELS[project.status]}
                  </Badge>
                </div>

                {/* Metadata */}
                <div className="space-y-1.5 text-xs text-muted-foreground">
                  {project.clientName && (
                    <div className="flex items-center gap-2 truncate">
                      <User className="h-3.5 w-3.5 shrink-0 text-muted-foreground/80" />
                      <span className="truncate">{project.clientName}</span>
                    </div>
                  )}
                  {project.primaryDomain && (
                    <div className="flex items-center gap-2 truncate">
                      <Globe className="h-3.5 w-3.5 shrink-0 text-muted-foreground/80" />
                      <span className="truncate font-mono text-[11px]">
                        {project.primaryDomain}
                      </span>
                    </div>
                  )}
                </div>

                {/* Counts */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-surface-subtle border border-surface-border px-2 py-1 text-[11px] font-medium text-foreground">
                    <FileCode2 className="h-3 w-3 text-muted-foreground" />
                    {project.entryCount}{" "}
                    {project.entryCount === 1 ? "variable" : "variables"}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 px-2 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    <Lock className="h-3 w-3" />
                    {project.secretCount}{" "}
                    {project.secretCount === 1 ? "secret" : "secrets"}
                  </span>
                  {project.expiringSoonCount > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/10 border border-amber-500/20 px-2 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                      <AlertTriangle className="h-3 w-3" />
                      {project.expiringSoonCount} renewing
                    </span>
                  )}
                </div>
              </div>

              {/* Footer */}
              <div className="mt-4 pt-3 border-t border-border/70 flex items-center justify-between text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <CalendarClock className="h-3 w-3" />
                  Updated {formatDate(project.updatedAt)}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-primary group-hover:translate-x-0.5 transition-transform">
                  Open
                  <ArrowRight className="h-3 w-3" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* New Project File Dialog */}
      <Dialog
        isOpen={isCreateOpen}
        onClose={() => !isPending && setIsCreateOpen(false)}
        title="New Client Project File"
        description="Create a standalone file to organize project accounts, domains, and encrypted credentials."
        maxWidth="lg"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          {!encryptionReady && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                Encryption key is not configured. You can create the project file now,
                but saving encrypted secret values will remain blocked until{" "}
                <code className="font-mono">VAULT_ENCRYPTION_KEY</code> or{" "}
                <code className="font-mono">ENCRYPTION_MASTER_KEY</code> is set.
              </span>
            </div>
          )}

          {formError && (
            <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-xs font-medium text-destructive">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Project Name"
              placeholder="e.g. Acme Dental Website"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              disabled={isPending}
            />
            <Input
              label="Primary Domain"
              placeholder="e.g. acmedental.co.ke"
              value={primaryDomain}
              onChange={(e) => setPrimaryDomain(e.target.value)}
              disabled={isPending}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Client Name"
              placeholder="e.g. Dr. Jane Doe"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              disabled={isPending}
            />
            <Input
              label="Client Email"
              type="email"
              placeholder="e.g. jane@acmedental.co.ke"
              value={clientEmail}
              onChange={(e) => setClientEmail(e.target.value)}
              disabled={isPending}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Project Status"
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as VaultProjectStatusValue)
              }
              options={VAULT_PROJECT_STATUSES.map((s) => ({
                value: s,
                label: VAULT_PROJECT_STATUS_LABELS[s],
              }))}
              disabled={isPending}
            />
            <Select
              label="Starter Template"
              value={template}
              onChange={(e) => setTemplate(e.target.value as VaultTemplateKey)}
              options={VAULT_TEMPLATE_KEYS.map((key) => ({
                value: key,
                label: VAULT_STARTER_TEMPLATES[key].label,
              }))}
              helperText={VAULT_STARTER_TEMPLATES[template].description}
              disabled={isPending}
            />
          </div>

          <Textarea
            label="Non-Secret Operational Notes"
            placeholder="Add renewal reminders, deployment details, or 2FA ownership notes. Never paste passwords here."
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            disabled={isPending}
          />

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsCreateOpen(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={isPending}
              loadingText="Creating..."
            >
              Create Project File
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Key Rotation Dialog */}
      <Dialog
        isOpen={isRotationOpen}
        onClose={() => !isRotating && setIsRotationOpen(false)}
        title="Vault Encryption Key Rotation"
        description="Re-encrypt all stored vault secrets using your active key and version."
        maxWidth="md"
      >
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-surface-border bg-surface-subtle p-3">
              <div className="text-muted-foreground font-medium">Active Key Version</div>
              <div className="text-base font-bold font-mono text-foreground mt-0.5">
                v{encryptionStatus.activeKeyVersion}
              </div>
            </div>
            <div className="rounded-xl border border-surface-border bg-surface-subtle p-3">
              <div className="text-muted-foreground font-medium">Previous Key Loaded</div>
              <div
                className={`text-base font-bold mt-0.5 ${
                  encryptionStatus.hasPreviousKey
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-muted-foreground"
                }`}
              >
                {encryptionStatus.hasPreviousKey ? "Yes" : "No"}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-surface p-3.5 space-y-2 text-muted-foreground leading-relaxed">
            <div className="font-bold text-foreground">Zero-Downtime Rotation Steps</div>
            <ol className="list-decimal list-inside space-y-1">
              <li>
                Set <code className="font-mono text-foreground">VAULT_ENCRYPTION_PREVIOUS_KEY</code> to your old key.
              </li>
              <li>
                Set <code className="font-mono text-foreground">VAULT_ENCRYPTION_KEY</code> to a new 32+ char key and bump{" "}
                <code className="font-mono text-foreground">VAULT_ENCRYPTION_KEY_VERSION</code> (e.g.{" "}
                <code className="font-mono text-foreground">{encryptionStatus.activeKeyVersion + 1}</code>).
              </li>
              <li>
                Click <strong>Re-encrypt All Secrets Now</strong> below (or run{" "}
                <code className="font-mono text-foreground">npm run vault:rotate-keys</code>), then remove{" "}
                <code className="font-mono text-foreground">VAULT_ENCRYPTION_PREVIOUS_KEY</code>.
              </li>
            </ol>
          </div>

          {rotationFeedback && (
            <div
              className={`p-3 rounded-xl border font-medium ${
                rotationFeedback.type === "success"
                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20"
                  : "bg-destructive/10 text-destructive border-destructive/20"
              }`}
            >
              {rotationFeedback.message}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsRotationOpen(false)}
              disabled={isRotating}
            >
              Close
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={!encryptionReady}
              isLoading={isRotating}
              loadingText="Re-encrypting..."
              onClick={() => {
                setRotationFeedback(null);
                startRotateTransition(async () => {
                  const res = await rotateVaultKeysAction();
                  if (!res.success) {
                    setRotationFeedback({ type: "error", message: res.error });
                    return;
                  }
                  setRotationFeedback({
                    type: "success",
                    message: `Re-encrypted ${res.rotatedCount} ${
                      res.rotatedCount === 1 ? "secret" : "secrets"
                    } to v${res.activeKeyVersion}.`,
                  });
                  router.refresh();
                });
              }}
            >
              Re-encrypt All Secrets Now
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
