"use client";

import React, { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Plus,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  Copy,
  Check,
  Pencil,
  Trash2,
  ExternalLink,
  Upload,
  Download,
  Search,
  Globe,
  User,
  Mail,
  AlertTriangle,
  CalendarClock,
  LayoutList,
  Layers,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import {
  VAULT_ENTRY_CATEGORIES,
  VAULT_ENTRY_CATEGORY_LABELS,
  VAULT_EXPORT_FORMATS,
  VAULT_PROJECT_STATUSES,
  VAULT_PROJECT_STATUS_LABELS,
  VaultEntryCategoryValue,
  VaultExportFormat,
  VaultProjectStatusValue,
  detectSecretKey,
  guessEntryCategory,
  parseKeyValueLines,
  ParsedVaultImportLine,
} from "@/lib/validations/vault";
import {
  bulkImportVaultEntriesAction,
  createVaultEntryAction,
  deleteVaultEntryAction,
  deleteVaultProjectAction,
  exportVaultProjectAction,
  reorderVaultEntriesAction,
  revealVaultEntryAction,
  updateVaultEntryAction,
  updateVaultProjectAction,
} from "@/server/actions/vault";
import type {
  VaultEntrySafeDTO,
  VaultProjectDetailDTO,
} from "@/server/services/vault";

interface VaultProjectFileClientProps {
  initialProject: VaultProjectDetailDTO;
  canManage: boolean;
  canReveal: boolean;
  encryptionReady: boolean;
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

const REVEAL_TIMEOUT_SECONDS = 30;

function isHttpUrl(val?: string | null): boolean {
  if (!val) return false;
  return /^https?:\/\/\S+$/i.test(val.trim());
}

function toDateInputValue(value: Date | string | null): string {
  if (!value) return "";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

function getExpiryMeta(value: Date | string | null): {
  label: string;
  variant: "destructive" | "warning" | "neutral";
} | null {
  if (!value) return null;
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return null;
  const diffDays = Math.ceil((d.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  const formatted = d.toLocaleDateString("en-KE", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  if (diffDays < 0) {
    return { label: `Expired ${formatted}`, variant: "destructive" };
  }
  if (diffDays <= 30) {
    return { label: `Renews ${formatted} (${diffDays}d)`, variant: "warning" };
  }
  return { label: `Renews ${formatted}`, variant: "neutral" };
}

export function VaultProjectFileClient({
  initialProject,
  canManage,
  canReveal,
  encryptionReady,
}: VaultProjectFileClientProps) {
  const router = useRouter();
  const [project, setProject] = useState<VaultProjectDetailDTO>(initialProject);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | VaultEntryCategoryValue>("ALL");
  const [viewMode, setViewMode] = useState<"grouped" | "flat">("grouped");
  const [banner, setBanner] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Ephemeral revealed secrets map with per-entry countdown timers
  const [revealedMap, setRevealedMap] = useState<
    Record<string, { value: string; secondsLeft: number }>
  >({});
  const [revealingId, setRevealingId] = useState<string | null>(null);
  const [copyingId, setCopyingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const timersRef = useRef<Record<string, ReturnType<typeof setInterval>>>({});

  // Entry Add/Edit Dialog State
  const [isEntryOpen, setIsEntryOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<VaultEntrySafeDTO | null>(null);
  const [entryKey, setEntryKey] = useState("");
  const [entryCategory, setEntryCategory] = useState<VaultEntryCategoryValue>("OTHER");
  const [entryIsSecret, setEntryIsSecret] = useState(false);
  const [manualSecretOverride, setManualSecretOverride] = useState(false);
  const [manualCategoryOverride, setManualCategoryOverride] = useState(false);
  const [entryValue, setEntryValue] = useState("");
  const [showInputSecret, setShowInputSecret] = useState(false);
  const [useMultilineValue, setUseMultilineValue] = useState(false);
  const [entryHint, setEntryHint] = useState("");
  const [entryExpiresAt, setEntryExpiresAt] = useState("");
  const [clearStoredSecret, setClearStoredSecret] = useState(false);
  const [entryError, setEntryError] = useState<string | null>(null);

  // Export Dialog State
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState<VaultExportFormat>("markdown");
  const [exportIncludeSecrets, setExportIncludeSecrets] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  // Bulk Import Dialog State
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [rawImportText, setRawImportText] = useState("");
  const [parsedImportRows, setParsedImportRows] = useState<ParsedVaultImportLine[]>([]);
  const [importError, setImportError] = useState<string | null>(null);

  // Edit Project Dialog State
  const [isEditProjectOpen, setIsEditProjectOpen] = useState(false);
  const [projName, setProjName] = useState(project.name);
  const [projClientName, setProjClientName] = useState(project.clientName ?? "");
  const [projClientEmail, setProjClientEmail] = useState(project.clientEmail ?? "");
  const [projDomain, setProjDomain] = useState(project.primaryDomain ?? "");
  const [projStatus, setProjStatus] = useState<VaultProjectStatusValue>(project.status);
  const [projNotes, setProjNotes] = useState(project.notes ?? "");
  const [projError, setProjError] = useState<string | null>(null);

  // Delete Confirmations
  const [entryToDelete, setEntryToDelete] = useState<VaultEntrySafeDTO | null>(null);
  const [isDeleteProjectOpen, setIsDeleteProjectOpen] = useState(false);

  const [isPending, startTransition] = useTransition();

  // Cleanup all reveal timers on unmount
  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      Object.values(timers).forEach((timerId) => clearInterval(timerId));
    };
  }, []);

  const hideSecret = (entryId: string) => {
    if (timersRef.current[entryId]) {
      clearInterval(timersRef.current[entryId]);
      delete timersRef.current[entryId];
    }
    setRevealedMap((prev) => {
      const next = { ...prev };
      delete next[entryId];
      return next;
    });
  };

  const handleRevealToggle = async (entry: VaultEntrySafeDTO) => {
    if (revealedMap[entry.id]) {
      hideSecret(entry.id);
      return;
    }

    setBanner(null);
    setRevealingId(entry.id);
    try {
      const result = await revealVaultEntryAction(entry.id);
      if (!result.success) {
        setBanner({ type: "error", message: result.error });
        return;
      }

      if (timersRef.current[entry.id]) {
        clearInterval(timersRef.current[entry.id]);
      }

      setRevealedMap((prev) => ({
        ...prev,
        [entry.id]: { value: result.value, secondsLeft: REVEAL_TIMEOUT_SECONDS },
      }));

      timersRef.current[entry.id] = setInterval(() => {
        setRevealedMap((prev) => {
          const current = prev[entry.id];
          if (!current || current.secondsLeft <= 1) {
            if (timersRef.current[entry.id]) {
              clearInterval(timersRef.current[entry.id]);
              delete timersRef.current[entry.id];
            }
            const next = { ...prev };
            delete next[entry.id];
            return next;
          }
          return {
            ...prev,
            [entry.id]: { ...current, secondsLeft: current.secondsLeft - 1 },
          };
        });
      }, 1000);
    } finally {
      setRevealingId(null);
    }
  };

  const markCopied = (entryId: string) => {
    setCopiedId(entryId);
    setTimeout(() => {
      setCopiedId((prev) => (prev === entryId ? null : prev));
    }, 1800);
  };

  const handleCopy = async (entry: VaultEntrySafeDTO) => {
    setBanner(null);
    try {
      if (!entry.isSecret) {
        if (!entry.value) return;
        await navigator.clipboard.writeText(entry.value);
        markCopied(entry.id);
        return;
      }

      if (revealedMap[entry.id]) {
        await navigator.clipboard.writeText(revealedMap[entry.id].value);
        markCopied(entry.id);
        return;
      }

      // Decrypt and copy directly without displaying plaintext on screen
      setCopyingId(entry.id);
      const result = await revealVaultEntryAction(entry.id);
      if (!result.success) {
        setBanner({ type: "error", message: result.error });
        return;
      }
      await navigator.clipboard.writeText(result.value);
      markCopied(entry.id);
    } catch {
      setBanner({
        type: "error",
        message: "Clipboard access was denied. Try revealing and copying manually.",
      });
    } finally {
      setCopyingId(null);
    }
  };

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return project.entries.filter((entry) => {
      if (categoryFilter !== "ALL" && entry.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        entry.key.toLowerCase().includes(q) ||
        (entry.hint?.toLowerCase().includes(q) ?? false) ||
        (!entry.isSecret && (entry.value?.toLowerCase().includes(q) ?? false))
      );
    });
  }, [project.entries, search, categoryFilter]);

  const groupedEntries = useMemo(() => {
    const groups: Array<{ category: VaultEntryCategoryValue; entries: VaultEntrySafeDTO[] }> = [];
    for (const cat of VAULT_ENTRY_CATEGORIES) {
      const entries = filteredEntries.filter((e) => e.category === cat);
      if (entries.length > 0) {
        groups.push({ category: cat, entries });
      }
    }
    return groups;
  }, [filteredEntries]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: project.entries.length };
    for (const cat of VAULT_ENTRY_CATEGORIES) {
      counts[cat] = project.entries.filter((e) => e.category === cat).length;
    }
    return counts;
  }, [project.entries]);

  // Entry Add/Edit Helpers
  const openAddEntry = () => {
    setEditingEntry(null);
    setEntryKey("");
    setEntryCategory("OTHER");
    setEntryIsSecret(false);
    setManualSecretOverride(false);
    setManualCategoryOverride(false);
    setEntryValue("");
    setShowInputSecret(false);
    setUseMultilineValue(false);
    setEntryHint("");
    setEntryExpiresAt("");
    setClearStoredSecret(false);
    setEntryError(null);
    setIsEntryOpen(true);
  };

  const openEditEntry = (entry: VaultEntrySafeDTO) => {
    setEditingEntry(entry);
    setEntryKey(entry.key);
    setEntryCategory(entry.category);
    setEntryIsSecret(entry.isSecret);
    setManualSecretOverride(true);
    setManualCategoryOverride(true);
    setEntryValue(entry.isSecret ? "" : entry.value ?? "");
    setShowInputSecret(false);
    setUseMultilineValue(!entry.isSecret && (entry.value?.includes("\n") ?? false));
    setEntryHint(entry.hint ?? "");
    setEntryExpiresAt(toDateInputValue(entry.expiresAt));
    setClearStoredSecret(false);
    setEntryError(null);
    setIsEntryOpen(true);
  };

  const handleEntryKeyChange = (val: string) => {
    setEntryKey(val);
    if (!editingEntry) {
      if (!manualSecretOverride) {
        setEntryIsSecret(detectSecretKey(val));
      }
      if (!manualCategoryOverride) {
        setEntryCategory(guessEntryCategory(val));
      }
    }
  };

  const handleSaveEntry = (e: React.FormEvent) => {
    e.preventDefault();
    setEntryError(null);
    if (!entryKey.trim()) {
      setEntryError("Variable name is required.");
      return;
    }

    startTransition(async () => {
      if (editingEntry) {
        // Explicit "Clear stored encrypted value" sends "" so the server sets encryptedValue = null.
        // Otherwise, leaving the secret input blank preserves the existing stored value (undefined).
        const keepExisting =
          !clearStoredSecret &&
          entryValue === "" &&
          editingEntry.isSecret &&
          editingEntry.hasValue;

        const result = await updateVaultEntryAction(editingEntry.id, {
          key: entryKey,
          category: entryCategory,
          isSecret: entryIsSecret,
          value: clearStoredSecret ? "" : keepExisting ? undefined : entryValue,
          hint: entryHint,
          expiresAt: entryExpiresAt || null,
        });

        if (!result.success) {
          setEntryError(result.error);
          return;
        }

        hideSecret(editingEntry.id);
        setProject((prev) => ({
          ...prev,
          entries: prev.entries.map((item) =>
            item.id === editingEntry.id ? result.entry : item
          ),
          updatedAt: new Date(),
        }));
        setBanner({ type: "success", message: `Updated "${result.entry.key}".` });
      } else {
        const result = await createVaultEntryAction(project.id, {
          key: entryKey,
          category: entryCategory,
          isSecret: entryIsSecret,
          value: entryValue,
          hint: entryHint,
          expiresAt: entryExpiresAt || null,
        });

        if (!result.success) {
          setEntryError(result.error);
          return;
        }

        setProject((prev) => ({
          ...prev,
          entries: [...prev.entries, result.entry],
          updatedAt: new Date(),
        }));
        setBanner({ type: "success", message: `Added "${result.entry.key}".` });
      }

      setIsEntryOpen(false);
    });
  };

  const handleConfirmDeleteEntry = () => {
    if (!entryToDelete) return;
    const target = entryToDelete;
    startTransition(async () => {
      const result = await deleteVaultEntryAction(target.id);
      if (!result.success) {
        setBanner({ type: "error", message: result.error });
        setEntryToDelete(null);
        return;
      }

      hideSecret(target.id);
      setProject((prev) => ({
        ...prev,
        entries: prev.entries.filter((e) => e.id !== target.id),
        updatedAt: new Date(),
      }));
      setEntryToDelete(null);
      setBanner({ type: "success", message: `Deleted "${target.key}".` });
    });
  };

  // Bulk Import Helpers
  const openBulkImport = () => {
    setRawImportText("");
    setParsedImportRows([]);
    setImportError(null);
    setIsImportOpen(true);
  };

  const handleRawImportChange = (val: string) => {
    setRawImportText(val);
    setParsedImportRows(parseKeyValueLines(val));
  };

  const updateImportRow = (
    index: number,
    patch: Partial<ParsedVaultImportLine>
  ) => {
    setParsedImportRows((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row))
    );
  };

  const removeImportRow = (index: number) => {
    setParsedImportRows((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleBulkImportSubmit = () => {
    setImportError(null);
    if (parsedImportRows.length === 0) {
      setImportError("Paste at least one KEY=VALUE or KEY: VALUE line to import.");
      return;
    }

    startTransition(async () => {
      const result = await bulkImportVaultEntriesAction(
        project.id,
        parsedImportRows
      );
      if (!result.success) {
        setImportError(result.error);
        return;
      }

      setProject((prev) => ({
        ...prev,
        entries: [...prev.entries, ...result.entries],
        updatedAt: new Date(),
      }));
      setIsImportOpen(false);
      setBanner({
        type: "success",
        message: `Imported ${result.entries.length} ${
          result.entries.length === 1 ? "variable" : "variables"
        }.`,
      });
    });
  };

  // Edit Project Helpers
  const openEditProject = () => {
    setProjName(project.name);
    setProjClientName(project.clientName ?? "");
    setProjClientEmail(project.clientEmail ?? "");
    setProjDomain(project.primaryDomain ?? "");
    setProjStatus(project.status);
    setProjNotes(project.notes ?? "");
    setProjError(null);
    setIsEditProjectOpen(true);
  };

  const handleSaveProject = (e: React.FormEvent) => {
    e.preventDefault();
    setProjError(null);

    startTransition(async () => {
      const result = await updateVaultProjectAction(project.id, {
        name: projName,
        clientName: projClientName,
        clientEmail: projClientEmail,
        primaryDomain: projDomain,
        status: projStatus,
        notes: projNotes,
      });

      if (!result.success) {
        setProjError(result.error);
        return;
      }

      setProject((prev) => ({
        ...prev,
        name: result.project.name,
        clientName: result.project.clientName,
        clientEmail: result.project.clientEmail,
        primaryDomain: result.project.primaryDomain,
        status: result.project.status,
        notes: result.project.notes,
        updatedAt: result.project.updatedAt,
      }));
      setIsEditProjectOpen(false);
      setBanner({ type: "success", message: "Project details updated." });
    });
  };

  const handleConfirmDeleteProject = () => {
    startTransition(async () => {
      const result = await deleteVaultProjectAction(project.id);
      if (!result.success) {
        setBanner({ type: "error", message: result.error });
        setIsDeleteProjectOpen(false);
        return;
      }
      router.push("/master/vault");
      router.refresh();
    });
  };

  const canReorderNow = canManage && !search.trim();

  const getNeighborIndex = (entry: VaultEntrySafeDTO, direction: "up" | "down"): number => {
    const scope =
      viewMode === "grouped"
        ? project.entries.filter((e) => e.category === entry.category)
        : categoryFilter === "ALL"
          ? project.entries
          : project.entries.filter((e) => e.category === categoryFilter);
    const localIdx = scope.findIndex((e) => e.id === entry.id);
    if (localIdx === -1) return -1;
    const neighborLocalIdx = direction === "up" ? localIdx - 1 : localIdx + 1;
    if (neighborLocalIdx < 0 || neighborLocalIdx >= scope.length) return -1;
    const neighborId = scope[neighborLocalIdx].id;
    return project.entries.findIndex((e) => e.id === neighborId);
  };

  const handleMoveEntry = (entry: VaultEntrySafeDTO, direction: "up" | "down") => {
    if (!canReorderNow) return;
    const currentIdx = project.entries.findIndex((e) => e.id === entry.id);
    const targetIdx = getNeighborIndex(entry, direction);
    if (currentIdx === -1 || targetIdx === -1) return;

    const previousEntries = project.entries;
    const nextEntries = [...project.entries];
    const temp = nextEntries[currentIdx];
    nextEntries[currentIdx] = nextEntries[targetIdx];
    nextEntries[targetIdx] = temp;

    setProject((prev) => ({ ...prev, entries: nextEntries }));
    setBanner(null);

    startTransition(async () => {
      const res = await reorderVaultEntriesAction(
        project.id,
        nextEntries.map((e) => e.id)
      );
      if (!res.success) {
        setProject((prev) => ({ ...prev, entries: previousEntries }));
        setBanner({ type: "error", message: res.error });
      }
    });
  };

  const handleExportSubmit = () => {
    setExportError(null);
    startTransition(async () => {
      const res = await exportVaultProjectAction(project.id, {
        format: exportFormat,
        includeSecrets: exportIncludeSecrets,
      });
      if (!res.success) {
        setExportError(res.error);
        return;
      }

      const blob = new Blob([res.content], { type: res.mimeType });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = res.filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);

      setIsExportOpen(false);
      setBanner({
        type: "success",
        message: exportIncludeSecrets
          ? `Downloaded sensitive backup (${res.filename}). Store it securely.`
          : `Downloaded redacted handover sheet (${res.filename}).`,
      });
    });
  };

  const renderEntryRow = (entry: VaultEntrySafeDTO) => {
    const revealed = revealedMap[entry.id];
    const expiry = getExpiryMeta(entry.expiresAt);
    const showLink = !entry.isSecret && isHttpUrl(entry.value);
    const isRevealing = revealingId === entry.id;
    const isCopying = copyingId === entry.id;
    const isCopied = copiedId === entry.id;
    const canMoveUp = canReorderNow && getNeighborIndex(entry, "up") !== -1;
    const canMoveDown = canReorderNow && getNeighborIndex(entry, "down") !== -1;

    return (
      <div
        key={entry.id}
        className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 px-4 py-3.5 border-b border-border/60 last:border-b-0 hover:bg-surface-subtle/50 transition-colors"
      >
        {/* Left: Key & Meta */}
        <div className="min-w-0 lg:w-1/3 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-foreground break-words">
              {entry.key}
            </span>
            {entry.isSecret ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                <Lock className="h-2.5 w-2.5" />
                Encrypted
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-md bg-surface-subtle border border-surface-border px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                <Unlock className="h-2.5 w-2.5" />
                Plain
              </span>
            )}
            {viewMode === "flat" && (
              <Badge variant="outline" size="sm">
                {VAULT_ENTRY_CATEGORY_LABELS[entry.category]}
              </Badge>
            )}
          </div>
          {entry.hint && (
            <p className="text-xs text-muted-foreground break-words">
              {entry.hint}
            </p>
          )}
          {expiry && (
            <div className="pt-0.5">
              <Badge variant={expiry.variant} size="sm">
                <CalendarClock className="h-3 w-3 mr-1" />
                {expiry.label}
              </Badge>
            </div>
          )}
        </div>

        {/* Middle: Value Display */}
        <div className="flex-1 min-w-0">
          {entry.isSecret ? (
            entry.hasValue ? (
              <div className="flex flex-wrap items-center gap-2">
                <code className="inline-flex items-center max-w-full rounded-lg bg-surface-subtle border border-surface-border px-2.5 py-1.5 text-xs font-mono text-foreground break-all whitespace-pre-wrap">
                  {revealed ? revealed.value : entry.maskedValue || "••••••••••••"}
                </code>
                {revealed && (
                  <span className="text-[11px] font-mono text-amber-600 dark:text-amber-400">
                    Hides in {revealed.secondsLeft}s
                  </span>
                )}
              </div>
            ) : (
              <span className="text-xs italic text-muted-foreground">
                Not set (click edit to add password)
              </span>
            )
          ) : entry.hasValue ? (
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm font-mono text-foreground break-all whitespace-pre-wrap">
                {entry.value}
              </span>
              {showLink && entry.value && (
                <a
                  href={entry.value.trim()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 p-1 rounded-lg text-primary hover:bg-primary/10 transition-colors"
                  title="Open URL in new tab"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          ) : (
            <span className="text-xs italic text-muted-foreground">Not set</span>
          )}
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          {entry.isSecret && entry.hasValue && canReveal && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleRevealToggle(entry)}
              isLoading={isRevealing}
              leftIcon={
                revealed ? (
                  <EyeOff className="h-3.5 w-3.5" />
                ) : (
                  <Eye className="h-3.5 w-3.5" />
                )
              }
            >
              {revealed ? "Hide" : "Reveal"}
            </Button>
          )}

          {entry.hasValue && (!entry.isSecret || canReveal) && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleCopy(entry)}
              isLoading={isCopying}
              leftIcon={
                isCopied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )
              }
            >
              {isCopied ? "Copied" : "Copy"}
            </Button>
          )}

          {canManage && (
            <>
              <button
                type="button"
                onClick={() => handleMoveEntry(entry, "up")}
                disabled={!canMoveUp || isPending}
                className="p-1.5 rounded-lg border border-transparent text-muted-foreground hover:text-foreground hover:bg-surface-muted hover:border-border transition-colors disabled:opacity-30 disabled:pointer-events-none"
                title="Move up"
                aria-label={`Move ${entry.key} up`}
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleMoveEntry(entry, "down")}
                disabled={!canMoveDown || isPending}
                className="p-1.5 rounded-lg border border-transparent text-muted-foreground hover:text-foreground hover:bg-surface-muted hover:border-border transition-colors disabled:opacity-30 disabled:pointer-events-none"
                title="Move down"
                aria-label={`Move ${entry.key} down`}
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => openEditEntry(entry)}
                className="p-2 rounded-xl border border-transparent text-muted-foreground hover:text-foreground hover:bg-surface-muted hover:border-border transition-colors"
                title="Edit variable"
                aria-label={`Edit ${entry.key}`}
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setEntryToDelete(entry)}
                className="p-2 rounded-xl border border-transparent text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                title="Delete variable"
                aria-label={`Delete ${entry.key}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-6 border-b border-border">
        <div className="space-y-2 min-w-0">
          <div className="flex items-center gap-2 text-xs">
            <Link
              href="/master/vault"
              className="inline-flex items-center gap-1 font-semibold uppercase tracking-wider text-muted-foreground hover:text-primary transition-colors"
            >
              <ArrowLeft className="h-3 w-3" />
              Client Vault
            </Link>
            <span className="text-muted-foreground">/</span>
            <span className="font-semibold uppercase tracking-wider text-primary truncate">
              {project.name}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              {project.name}
            </h1>
            <Badge variant={STATUS_BADGE_VARIANT[project.status]} dot>
              {VAULT_PROJECT_STATUS_LABELS[project.status]}
            </Badge>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-muted-foreground">
            {project.clientName && (
              <span className="inline-flex items-center gap-1.5">
                <User className="h-3.5 w-3.5" />
                {project.clientName}
              </span>
            )}
            {project.clientEmail && (
              <span className="inline-flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5" />
                {project.clientEmail}
              </span>
            )}
            {project.primaryDomain && (
              <span className="inline-flex items-center gap-1.5 font-mono">
                <Globe className="h-3.5 w-3.5" />
                {project.primaryDomain}
              </span>
            )}
          </div>

          {project.notes && (
            <p className="text-sm text-muted-foreground max-w-3xl whitespace-pre-wrap pt-1">
              {project.notes}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {canManage && (
            <>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={openAddEntry}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                Add Variable
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={openBulkImport}
                leftIcon={<Upload className="h-3.5 w-3.5" />}
              >
                Bulk Import
              </Button>
            </>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setExportError(null);
              setExportFormat("markdown");
              setExportIncludeSecrets(false);
              setIsExportOpen(true);
            }}
            leftIcon={<Download className="h-3.5 w-3.5" />}
          >
            Export
          </Button>
          {canManage && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={openEditProject}
                leftIcon={<Pencil className="h-3.5 w-3.5" />}
              >
                Edit Project
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setIsDeleteProjectOpen(true)}
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                leftIcon={<Trash2 className="h-3.5 w-3.5" />}
              >
                Delete
              </Button>
            </>
          )}
        </div>
      </header>

      {/* Alerts */}
      {!encryptionReady && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-start gap-3 text-xs text-amber-800 dark:text-amber-300">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <strong>Encryption key missing:</strong> Set{" "}
            <code className="font-mono">VAULT_ENCRYPTION_KEY</code> (or{" "}
            <code className="font-mono">ENCRYPTION_MASTER_KEY</code>) to a valid
            32+ character secret before saving or revealing encrypted passwords.
          </div>
        </div>
      )}

      {banner && (
        <div
          className={`p-3.5 rounded-xl text-xs flex items-center justify-between border ${
            banner.type === "success"
              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20"
              : "bg-destructive/10 text-destructive border-destructive/20"
          }`}
        >
          <span>{banner.message}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="font-semibold hover:underline ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Search, Category Filter & View Mode */}
      <div className="space-y-3">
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
              placeholder="Search variables, hints, or non-secret values..."
              className="w-full rounded-xl border border-surface-border bg-surface pl-10 pr-4 py-2 text-sm text-foreground shadow-xs placeholder:text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div className="inline-flex items-center rounded-xl border border-surface-border bg-surface p-1 self-start">
            <button
              type="button"
              onClick={() => setViewMode("grouped")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                viewMode === "grouped"
                  ? "bg-primary text-white"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              Grouped
            </button>
            <button
              type="button"
              onClick={() => setViewMode("flat")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                viewMode === "flat"
                  ? "bg-primary text-white"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <LayoutList className="h-3.5 w-3.5" />
              Flat List
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setCategoryFilter("ALL")}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border whitespace-nowrap transition-colors ${
              categoryFilter === "ALL"
                ? "bg-primary text-white border-primary"
                : "bg-surface text-muted-foreground border-surface-border hover:text-foreground"
            }`}
          >
            All
            <span className="text-[10px] font-mono opacity-80">
              {categoryCounts.ALL}
            </span>
          </button>
          {VAULT_ENTRY_CATEGORIES.filter((cat) => categoryCounts[cat] > 0).map(
            (cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border whitespace-nowrap transition-colors ${
                  categoryFilter === cat
                    ? "bg-primary text-white border-primary"
                    : "bg-surface text-muted-foreground border-surface-border hover:text-foreground"
                }`}
              >
                {VAULT_ENTRY_CATEGORY_LABELS[cat]}
                <span className="text-[10px] font-mono opacity-80">
                  {categoryCounts[cat]}
                </span>
              </button>
            )
          )}
        </div>
      </div>

      {/* Variables List */}
      {filteredEntries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center space-y-3">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-foreground">
              {project.entries.length === 0
                ? "No variables added to this project file yet"
                : "No variables match your search or category filter"}
            </h3>
            <p className="text-xs text-muted-foreground">
              {project.entries.length === 0
                ? "Add individual variables like Email, Domain, or Supabase Password, or paste multiple KEY=VALUE lines with Bulk Import."
                : "Try clearing the search bar or selecting All categories."}
            </p>
          </div>
          {project.entries.length === 0 && canManage && (
            <div className="flex items-center justify-center gap-2 pt-1">
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={openAddEntry}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                Add First Variable
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={openBulkImport}
                leftIcon={<Upload className="h-3.5 w-3.5" />}
              >
                Bulk Import
              </Button>
            </div>
          )}
        </div>
      ) : viewMode === "grouped" ? (
        <div className="space-y-5">
          {groupedEntries.map((group) => (
            <section
              key={group.category}
              className="rounded-2xl border border-border bg-surface overflow-hidden shadow-xs"
            >
              <div className="px-4 py-2.5 border-b border-border bg-surface-subtle/60 flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-foreground">
                  {VAULT_ENTRY_CATEGORY_LABELS[group.category]}
                </h2>
                <span className="text-[11px] font-mono text-muted-foreground">
                  {group.entries.length}{" "}
                  {group.entries.length === 1 ? "item" : "items"}
                </span>
              </div>
              <div>{group.entries.map(renderEntryRow)}</div>
            </section>
          ))}
        </div>
      ) : (
        <section className="rounded-2xl border border-border bg-surface overflow-hidden shadow-xs">
          {filteredEntries.map(renderEntryRow)}
        </section>
      )}

      {/* Add / Edit Variable Dialog */}
      <Dialog
        isOpen={isEntryOpen}
        onClose={() => !isPending && setIsEntryOpen(false)}
        title={editingEntry ? "Edit Variable" : "Add Variable"}
        description="Variable names containing password, secret, token, key, or pin are automatically marked for AES-256-GCM encryption."
        maxWidth="md"
      >
        <form onSubmit={handleSaveEntry} className="space-y-4">
          {entryError && (
            <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-xs font-medium text-destructive">
              {entryError}
            </div>
          )}

          <Input
            label="Variable Name"
            placeholder="e.g. Email, Supabase DB Password, Hosting URL"
            value={entryKey}
            onChange={(e) => handleEntryKeyChange(e.target.value)}
            required
            disabled={isPending}
          />

          <Select
            label="Category"
            value={entryCategory}
            onChange={(e) => {
              setManualCategoryOverride(true);
              setEntryCategory(e.target.value as VaultEntryCategoryValue);
            }}
            options={VAULT_ENTRY_CATEGORIES.map((c) => ({
              value: c,
              label: VAULT_ENTRY_CATEGORY_LABELS[c],
            }))}
            disabled={isPending}
          />

          {/* Encrypt Toggle */}
          <label className="flex items-start gap-3 p-3 rounded-xl border border-surface-border bg-surface-subtle/60 cursor-pointer">
            <input
              type="checkbox"
              checked={entryIsSecret}
              onChange={(e) => {
                setManualSecretOverride(true);
                setEntryIsSecret(e.target.checked);
              }}
              className="mt-0.5 h-4 w-4 rounded border-border text-primary focus:ring-primary"
              disabled={isPending}
            />
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                <Lock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Encrypt as Secret (AES-256-GCM)</span>
              </div>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Stored only as authenticated ciphertext in PostgreSQL. Masked on
                page load and decrypted on demand with audit logging.
              </p>
            </div>
          </label>

          {/* Value Field */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="vault-entry-value"
                className="block text-sm font-medium text-foreground"
              >
                Value
              </label>
              <div className="flex items-center gap-3 text-[11px]">
                <button
                  type="button"
                  onClick={() => setUseMultilineValue((v) => !v)}
                  className="font-medium text-primary hover:underline"
                >
                  {useMultilineValue ? "Single line" : "Multiline"}
                </button>
                {entryIsSecret && !useMultilineValue && (
                  <button
                    type="button"
                    onClick={() => setShowInputSecret((v) => !v)}
                    className="inline-flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground"
                  >
                    {showInputSecret ? (
                      <>
                        <EyeOff className="h-3 w-3" /> Hide
                      </>
                    ) : (
                      <>
                        <Eye className="h-3 w-3" /> Show
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            {useMultilineValue ? (
              <Textarea
                id="vault-entry-value"
                rows={4}
                placeholder={
                  editingEntry?.isSecret && editingEntry.hasValue
                    ? "Leave blank to keep existing encrypted value"
                    : "Enter value..."
                }
                value={entryValue}
                onChange={(e) => setEntryValue(e.target.value)}
                disabled={isPending || clearStoredSecret}
              />
            ) : (
              <Input
                id="vault-entry-value"
                type={entryIsSecret && !showInputSecret ? "password" : "text"}
                autoComplete="off"
                placeholder={
                  clearStoredSecret
                    ? "Stored encrypted value will be cleared on save"
                    : editingEntry?.isSecret && editingEntry.hasValue
                      ? "Leave blank to keep existing encrypted value"
                      : entryIsSecret
                        ? "Enter password or secret key..."
                        : "e.g. boltonmoseti@gmail.com"
                }
                value={entryValue}
                onChange={(e) => setEntryValue(e.target.value)}
                disabled={isPending || clearStoredSecret}
              />
            )}

            {editingEntry?.isSecret && editingEntry.hasValue && (
              <label className="flex items-center gap-2 pt-1 text-xs text-muted-foreground cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={clearStoredSecret}
                  onChange={(e) => {
                    setClearStoredSecret(e.target.checked);
                    if (e.target.checked) {
                      setEntryValue("");
                    }
                  }}
                  className="h-3.5 w-3.5 rounded border-border text-destructive focus:ring-destructive"
                  disabled={isPending}
                />
                <span>Clear stored encrypted value (keep variable row)</span>
              </label>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Renewal / Expiry Date"
              type="date"
              value={entryExpiresAt}
              onChange={(e) => setEntryExpiresAt(e.target.value)}
              helperText="Optional (for domains, hosting, SSL)"
              disabled={isPending}
            />
            <Input
              label="Non-Secret Hint / Note"
              placeholder="e.g. 2FA on client's phone"
              value={entryHint}
              onChange={(e) => setEntryHint(e.target.value)}
              disabled={isPending}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsEntryOpen(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={isPending}
              loadingText="Saving..."
            >
              {editingEntry ? "Save Changes" : "Add Variable"}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Bulk Import Dialog */}
      <Dialog
        isOpen={isImportOpen}
        onClose={() => !isPending && setIsImportOpen(false)}
        title="Bulk Import Variables"
        description="Paste KEY=VALUE or KEY: VALUE lines from your notes. Secrets are auto-detected and encrypted on save."
        maxWidth="xl"
      >
        <div className="space-y-4">
          {importError && (
            <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-xs font-medium text-destructive">
              {importError}
            </div>
          )}

          <Textarea
            label="Paste Entries"
            rows={6}
            value={rawImportText}
            onChange={(e) => handleRawImportChange(e.target.value)}
            placeholder={`# Example notes\nEmail: client@example.com\nEmail Password: MyStrongPassword123\nSupabase URL: https://abcxyz.supabase.co\nSUPABASE_DB_PASSWORD=another-secret`}
            disabled={isPending}
          />

          {parsedImportRows.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-foreground">
                <span>Preview ({parsedImportRows.length} parsed)</span>
                <span className="text-muted-foreground font-normal">
                  Adjust categories or encryption toggles before importing
                </span>
              </div>
              <div className="max-h-64 overflow-y-auto rounded-xl border border-border divide-y divide-border/70">
                {parsedImportRows.map((row, index) => (
                  <div
                    key={`${row.key}-${index}`}
                    className="flex flex-col sm:flex-row sm:items-center gap-2 p-2.5 text-xs bg-surface"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-foreground truncate">
                        {row.key}
                      </div>
                      <div className="font-mono text-[11px] text-muted-foreground truncate">
                        {row.isSecret
                          ? "•••••••••••• (will be encrypted)"
                          : row.value || "(empty)"}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        value={row.category}
                        onChange={(e) =>
                          updateImportRow(index, {
                            category: e.target.value as VaultEntryCategoryValue,
                          })
                        }
                        className="rounded-lg border border-surface-border bg-surface px-2 py-1 text-[11px] text-foreground"
                        aria-label={`Category for ${row.key}`}
                      >
                        {VAULT_ENTRY_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {VAULT_ENTRY_CATEGORY_LABELS[c]}
                          </option>
                        ))}
                      </select>
                      <label className="inline-flex items-center gap-1 text-[11px] font-medium text-foreground cursor-pointer">
                        <input
                          type="checkbox"
                          checked={row.isSecret}
                          onChange={(e) =>
                            updateImportRow(index, { isSecret: e.target.checked })
                          }
                          className="h-3.5 w-3.5 rounded border-border"
                        />
                        Secret
                      </label>
                      <button
                        type="button"
                        onClick={() => removeImportRow(index)}
                        className="p-1 text-muted-foreground hover:text-destructive"
                        aria-label={`Remove ${row.key}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsImportOpen(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={handleBulkImportSubmit}
              isLoading={isPending}
              loadingText="Importing..."
              disabled={parsedImportRows.length === 0}
            >
              Import {parsedImportRows.length}{" "}
              {parsedImportRows.length === 1 ? "Variable" : "Variables"}
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Edit Project Dialog */}
      <Dialog
        isOpen={isEditProjectOpen}
        onClose={() => !isPending && setIsEditProjectOpen(false)}
        title="Edit Project Details"
        maxWidth="lg"
      >
        <form onSubmit={handleSaveProject} className="space-y-4">
          {projError && (
            <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-xs font-medium text-destructive">
              {projError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Project Name"
              value={projName}
              onChange={(e) => setProjName(e.target.value)}
              required
              disabled={isPending}
            />
            <Input
              label="Primary Domain"
              value={projDomain}
              onChange={(e) => setProjDomain(e.target.value)}
              disabled={isPending}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Client Name"
              value={projClientName}
              onChange={(e) => setProjClientName(e.target.value)}
              disabled={isPending}
            />
            <Input
              label="Client Email"
              type="email"
              value={projClientEmail}
              onChange={(e) => setProjClientEmail(e.target.value)}
              disabled={isPending}
            />
          </div>

          <Select
            label="Project Status"
            value={projStatus}
            onChange={(e) =>
              setProjStatus(e.target.value as VaultProjectStatusValue)
            }
            options={VAULT_PROJECT_STATUSES.map((s) => ({
              value: s,
              label: VAULT_PROJECT_STATUS_LABELS[s],
            }))}
            disabled={isPending}
          />

          <Textarea
            label="Non-Secret Operational Notes"
            rows={3}
            value={projNotes}
            onChange={(e) => setProjNotes(e.target.value)}
            disabled={isPending}
          />

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsEditProjectOpen(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={isPending}
              loadingText="Saving..."
            >
              Save Changes
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Delete Variable Confirmation */}
      <Dialog
        isOpen={!!entryToDelete}
        onClose={() => !isPending && setEntryToDelete(null)}
        title="Delete Variable?"
        description={
          entryToDelete
            ? `Are you sure you want to permanently remove "${entryToDelete.key}" from this project file? This action cannot be undone.`
            : ""
        }
        maxWidth="sm"
      >
        <div className="flex items-center justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setEntryToDelete(null)}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleConfirmDeleteEntry}
            isLoading={isPending}
            loadingText="Deleting..."
          >
            Delete Variable
          </Button>
        </div>
      </Dialog>

      {/* Delete Project Confirmation */}
      <Dialog
        isOpen={isDeleteProjectOpen}
        onClose={() => !isPending && setIsDeleteProjectOpen(false)}
        title="Delete Project File?"
        description={`This will permanently delete "${project.name}" and all ${project.entries.length} stored variables (including encrypted secrets). This cannot be undone.`}
        maxWidth="sm"
      >
        <div className="flex items-center justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsDeleteProjectOpen(false)}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleConfirmDeleteProject}
            isLoading={isPending}
            loadingText="Deleting..."
          >
            Delete Project File
          </Button>
        </div>
      </Dialog>

      {/* Export / Handover Sheet Dialog */}
      <Dialog
        isOpen={isExportOpen}
        onClose={() => !isPending && setIsExportOpen(false)}
        title="Export Project File"
        description="Download a redacted client handover sheet or a sensitive backup copy."
        maxWidth="md"
      >
        <div className="space-y-4">
          {exportError && (
            <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-xs font-medium text-destructive">
              {exportError}
            </div>
          )}

          <Select
            label="Export Format"
            value={exportFormat}
            onChange={(e) => setExportFormat(e.target.value as VaultExportFormat)}
            options={VAULT_EXPORT_FORMATS.map((fmt) => ({
              value: fmt,
              label:
                fmt === "markdown"
                  ? "Markdown (.md) — Handover Sheet"
                  : fmt === "csv"
                    ? "CSV (.csv) — Spreadsheet"
                    : "JSON (.json) — Structured Backup",
            }))}
            disabled={isPending}
          />

          {canReveal && (
            <label className="flex items-start gap-3 p-3 rounded-xl border border-surface-border bg-surface-subtle/60 cursor-pointer">
              <input
                type="checkbox"
                checked={exportIncludeSecrets}
                onChange={(e) => setExportIncludeSecrets(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-border text-destructive focus:ring-destructive"
                disabled={isPending}
              />
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-foreground">
                  Include decrypted secrets (sensitive)
                </div>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Leave unchecked for safe client handover sheets (secrets are redacted).
                  Checking this decrypts all stored passwords into the downloaded file and
                  logs an audit event.
                </p>
              </div>
            </label>
          )}

          {exportIncludeSecrets && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                This download will contain <strong>plaintext passwords</strong>. Only store it
                in an encrypted location and delete temporary copies promptly.
              </span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsExportOpen(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant={exportIncludeSecrets ? "destructive" : "primary"}
              onClick={handleExportSubmit}
              isLoading={isPending}
              loadingText="Exporting..."
              leftIcon={<Download className="h-4 w-4" />}
            >
              Download Export
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
