"use client";

import React, { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BellRing,
  CheckCircle2,
  Download,
  ExternalLink,
  FilePlus2,
  Info,
  Mail,
  Pencil,
  Phone,
  Plus,
  Trash2,
  User,
  Wallet,
  AlertTriangle,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import {
  FINANCE_CURRENCIES,
  FINANCE_DOCUMENT_STATUSES,
  FINANCE_DOCUMENT_STATUS_LABELS,
  FINANCE_DOCUMENT_TYPE_LABELS,
  FINANCE_NOTICE_LEVELS,
  FINANCE_NOTICE_LEVEL_LABELS,
  FINANCE_PAYMENT_METHODS,
  FINANCE_PAYMENT_METHOD_LABELS,
  FINANCE_PROJECT_STATUSES,
  FINANCE_PROJECT_STATUS_LABELS,
  FinanceCurrencyValue,
  FinanceDocumentStatusValue,
  FinanceDocumentTypeValue,
  FinanceNoticeLevelValue,
  FinancePaymentMethodValue,
  FinanceProjectStatusValue,
  calculateLineItemsTotals,
  formatMoney,
} from "@/lib/validations/finances";
import {
  createFinanceDocumentAction,
  deleteFinanceDocumentAction,
  deleteFinancePaymentAction,
  deleteFinanceProjectAction,
  recordFinancePaymentAction,
  updateFinanceDocumentAction,
  updateFinancePaymentAction,
  updateFinanceProjectAction,
  updateFinanceProjectStatusAction,
} from "@/server/actions/finances";
import type {
  FinanceDocumentDTO,
  FinancePaymentDTO,
  FinanceProjectDetailDTO,
} from "@/server/services/finances";

interface FinanceProjectDetailClientProps {
  initialData: FinanceProjectDetailDTO;
  canManage: boolean;
}

type ConfirmDeleteState =
  | { kind: "project" }
  | { kind: "payment"; id: string; label: string }
  | { kind: "document"; id: string; label: string }
  | null;

interface DraftLineItem {
  description: string;
  quantity: string;
  unitPrice: string;
}

function formatDateShort(value: Date | string | null): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-KE", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function toDateInput(value: Date | string | null): string {
  if (!value) return "";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

export function FinanceProjectDetailClient({
  initialData,
  canManage,
}: FinanceProjectDetailClientProps) {
  const router = useRouter();
  const { project, payments, documents, profile, services } = initialData;

  const [banner, setBanner] = useState<{
    type: "success" | "error";
    message: string;
    pdfDocId?: string | null;
  } | null>(null);
  const [isMutating, startMutation] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState<ConfirmDeleteState>(null);

  // Record / Edit Payment Modal
  const [isPayOpen, setIsPayOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<FinancePaymentDTO | null>(null);
  const [payAmount, setPayAmount] = useState(
    project.balanceRemaining > 0 ? String(project.balanceRemaining) : ""
  );
  const [payMethod, setPayMethod] = useState<FinancePaymentMethodValue>("MPESA");
  const [payRef, setPayRef] = useState("");
  const [payDesc, setPayDesc] = useState(`${project.serviceName} - ${project.title}`);
  const [payDate, setPayDate] = useState(new Date().toISOString().slice(0, 10));
  const [payReceivedBy, setPayReceivedBy] = useState(profile.signatoryName || "");
  const [payNotes, setPayNotes] = useState("");
  const [payGenerateReceipt, setPayGenerateReceipt] = useState(true);
  const [payError, setPayError] = useState<string | null>(null);

  // Edit Project Modal
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editTitle, setEditTitle] = useState(project.title);
  const [editClientName, setEditClientName] = useState(project.clientName);
  const [editClientCompany, setEditClientCompany] = useState(project.clientCompany || "");
  const [editClientEmail, setEditClientEmail] = useState(project.clientEmail || "");
  const [editClientPhone, setEditClientPhone] = useState(project.clientPhone || "");
  const [editClientAddress, setEditClientAddress] = useState(project.clientAddress || "");
  const [editService, setEditService] = useState(project.serviceName);
  const [editStatus, setEditStatus] = useState<FinanceProjectStatusValue>(project.status);
  const [editCurrency, setEditCurrency] = useState<FinanceCurrencyValue>(
    project.currency as FinanceCurrencyValue
  );
  const [editTotal, setEditTotal] = useState(String(project.totalAmount));
  const [editStartDate, setEditStartDate] = useState(toDateInput(project.startDate));
  const [editDueDate, setEditDueDate] = useState(toDateInput(project.dueDate));
  const [editNotes, setEditNotes] = useState(project.notes || "");
  const [editError, setEditError] = useState<string | null>(null);

  // Quick Create / Edit Document Modal
  const [docModalType, setDocModalType] = useState<FinanceDocumentTypeValue | null>(null);
  const [editingDoc, setEditingDoc] = useState<FinanceDocumentDTO | null>(null);
  const [docTitle, setDocTitle] = useState("");
  const [docStatus, setDocStatus] = useState<FinanceDocumentStatusValue>("ISSUED");
  const [docLineItems, setDocLineItems] = useState<DraftLineItem[]>([
    { description: "", quantity: "1", unitPrice: "" },
  ]);
  const [docTaxRate, setDocTaxRate] = useState("0");
  const [docDiscount, setDocDiscount] = useState("0");
  const [docAmountPaid, setDocAmountPaid] = useState("0");
  const [docBalanceOverride, setDocBalanceOverride] = useState("");
  const [docDueDate, setDocDueDate] = useState("");
  const [docNoticeLevel, setDocNoticeLevel] =
    useState<FinanceNoticeLevelValue>("FRIENDLY_REMINDER");
  const [docNotes, setDocNotes] = useState("");
  const [docError, setDocError] = useState<string | null>(null);

  const previewNewBalance = useMemo(() => {
    const amt = Number.parseFloat(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) return project.balanceRemaining;
    return Math.max(0, project.balanceRemaining - amt);
  }, [payAmount, project.balanceRemaining]);

  const docLiveTotals = useMemo(
    () =>
      calculateLineItemsTotals(
        docLineItems.map((i) => ({
          description: i.description,
          quantity: Number.parseFloat(i.quantity) || 0,
          unitPrice: Number.parseFloat(i.unitPrice) || 0,
        })),
        Number.parseFloat(docTaxRate) || 0,
        Number.parseFloat(docDiscount) || 0
      ),
    [docLineItems, docTaxRate, docDiscount]
  );

  const paidInFull = project.balanceRemaining <= 0.009;

  const openRecordPayment = () => {
    setEditingPayment(null);
    setPayAmount(project.balanceRemaining > 0 ? String(project.balanceRemaining) : "");
    setPayMethod("MPESA");
    setPayRef("");
    setPayDesc(`${project.serviceName} - ${project.title}`);
    setPayDate(new Date().toISOString().slice(0, 10));
    setPayReceivedBy(profile.signatoryName || "");
    setPayNotes("");
    setPayGenerateReceipt(true);
    setPayError(null);
    setIsPayOpen(true);
  };

  const openEditPayment = (pay: FinancePaymentDTO) => {
    setEditingPayment(pay);
    setPayAmount(String(pay.amountPaid));
    setPayMethod(pay.paymentMethod);
    setPayRef(pay.paymentReference || "");
    setPayDesc(pay.serviceDescription);
    setPayDate(toDateInput(pay.paidAt));
    setPayReceivedBy(pay.receivedBy || "");
    setPayNotes(pay.notes || "");
    setPayGenerateReceipt(Boolean(pay.receiptDocumentId));
    setPayError(null);
    setIsPayOpen(true);
  };

  const openQuickDoc = (type: FinanceDocumentTypeValue) => {
    setEditingDoc(null);
    setDocModalType(type);
    setDocStatus("ISSUED");
    setDocTitle(
      type === "PAYMENT_NOTICE"
        ? `Payment Notice — ${project.title}`
        : `Invoice — ${project.title}`
    );
    setDocLineItems([
      {
        description: `${project.serviceName} (${project.title})`,
        quantity: "1",
        unitPrice: String(project.totalAmount),
      },
    ]);
    setDocTaxRate("0");
    setDocDiscount("0");
    setDocAmountPaid(String(project.totalPaid));
    setDocBalanceOverride(String(project.balanceRemaining));
    setDocDueDate("");
    setDocNoticeLevel("FRIENDLY_REMINDER");
    setDocNotes("");
    setDocError(null);
  };

  const openEditDoc = (doc: FinanceDocumentDTO) => {
    setEditingDoc(doc);
    setDocModalType(doc.type);
    setDocStatus(doc.status);
    setDocTitle(doc.title);
    setDocLineItems(
      doc.lineItems.length > 0
        ? doc.lineItems.map((i) => ({
            description: i.description,
            quantity: String(i.quantity),
            unitPrice: String(i.unitPrice),
          }))
        : [{ description: "", quantity: "1", unitPrice: "" }]
    );
    setDocTaxRate(String(doc.taxRate ?? 0));
    setDocDiscount(String(doc.discountAmount ?? 0));
    setDocAmountPaid(String(doc.amountPaid ?? 0));
    setDocBalanceOverride(String(doc.balanceDue ?? 0));
    setDocDueDate(toDateInput(doc.dueDate));
    setDocNoticeLevel(
      (doc.noticeLevel as FinanceNoticeLevelValue) || "FRIENDLY_REMINDER"
    );
    setDocNotes(doc.notes || "");
    setDocError(null);
  };

  const handleStatusChange = (status: FinanceProjectStatusValue) => {
    startMutation(async () => {
      const res = await updateFinanceProjectStatusAction(project.id, status);
      if (!res.success) {
        setBanner({ type: "error", message: res.error });
        return;
      }
      setBanner({
        type: "success",
        message: `Project status updated to ${FINANCE_PROJECT_STATUS_LABELS[status]}.`,
      });
      router.refresh();
    });
  };

  const handleSavePayment = (e: React.FormEvent) => {
    e.preventDefault();
    setPayError(null);
    startMutation(async () => {
      if (editingPayment) {
        const res = await updateFinancePaymentAction(editingPayment.id, {
          amountPaid: Number.parseFloat(payAmount),
          paymentMethod: payMethod,
          paymentReference: payRef,
          serviceDescription: payDesc,
          paidAt: payDate || null,
          receivedBy: payReceivedBy,
          notes: payNotes,
        });
        if (!res.success) {
          setPayError(res.error);
          return;
        }
        setIsPayOpen(false);
        setBanner({
          type: "success",
          message: `Updated payment ${editingPayment.receiptNumber}. Chronological balances recalculated.`,
          pdfDocId: editingPayment.receiptDocumentId,
        });
      } else {
        const res = await recordFinancePaymentAction({
          projectId: project.id,
          amountPaid: Number.parseFloat(payAmount),
          paymentMethod: payMethod,
          paymentReference: payRef,
          serviceDescription: payDesc,
          paidAt: payDate || null,
          receivedBy: payReceivedBy,
          notes: payNotes,
          generateReceipt: payGenerateReceipt,
        });
        if (!res.success) {
          setPayError(res.error);
          return;
        }
        setIsPayOpen(false);
        setBanner({
          type: "success",
          message: `Payment recorded (${res.receiptNumber}). Standing balance updated.`,
          pdfDocId: res.receiptDocumentId,
        });
      }
      router.refresh();
    });
  };

  const handleSaveProject = (e: React.FormEvent) => {
    e.preventDefault();
    setEditError(null);
    startMutation(async () => {
      const res = await updateFinanceProjectAction(project.id, {
        title: editTitle,
        clientName: editClientName,
        clientCompany: editClientCompany,
        clientEmail: editClientEmail,
        clientPhone: editClientPhone,
        clientAddress: editClientAddress,
        serviceName: editService,
        status: editStatus,
        currency: editCurrency,
        totalAmount: Number.parseFloat(editTotal || "0"),
        startDate: editStartDate || null,
        dueDate: editDueDate || null,
        notes: editNotes,
      });
      if (!res.success) {
        setEditError(res.error);
        return;
      }
      setIsEditOpen(false);
      setBanner({
        type: "success",
        message: "Project record updated and balances recalculated.",
      });
      router.refresh();
    });
  };

  const handleSaveDocument = (e: React.FormEvent) => {
    e.preventDefault();
    if (!docModalType) return;
    setDocError(null);

    const preparedItems = docLineItems
      .filter((i) => i.description.trim().length > 0)
      .map((i) => ({
        description: i.description.trim(),
        quantity: Number.parseFloat(i.quantity) || 1,
        unitPrice: Number.parseFloat(i.unitPrice) || 0,
      }));
    if (preparedItems.length === 0) {
      setDocError("Add at least one line item description.");
      return;
    }

    startMutation(async () => {
      const isNotice = docModalType === "PAYMENT_NOTICE";
      const payload = {
        status: docStatus,
        projectId: project.id,
        clientName: project.clientName,
        clientCompany: project.clientCompany,
        clientEmail: project.clientEmail,
        clientPhone: project.clientPhone,
        clientAddress: project.clientAddress,
        title: docTitle,
        currency: project.currency as FinanceCurrencyValue,
        lineItems: preparedItems,
        taxRate: Number.parseFloat(docTaxRate) || 0,
        discountAmount: Number.parseFloat(docDiscount) || 0,
        amountPaid: Number.parseFloat(docAmountPaid) || 0,
        balanceDue:
          docBalanceOverride.trim() !== ""
            ? Number.parseFloat(docBalanceOverride)
            : undefined,
        issueDate: editingDoc
          ? toDateInput(editingDoc.issueDate)
          : new Date().toISOString().slice(0, 10),
        dueDate: docDueDate || null,
        noticeLevel: isNotice ? docNoticeLevel : null,
        notes: docNotes,
      };

      if (editingDoc) {
        const res = await updateFinanceDocumentAction(editingDoc.id, {
          ...payload,
          paymentMethod: editingDoc.paymentMethod,
          paymentReference: editingDoc.paymentReference,
        });
        if (!res.success) {
          setDocError(res.error);
          return;
        }
        setDocModalType(null);
        setEditingDoc(null);
        setBanner({
          type: "success",
          message: `Updated ${res.documentNumber}.`,
          pdfDocId: res.id,
        });
      } else {
        const res = await createFinanceDocumentAction({
          ...payload,
          type: docModalType,
          recordInLedger: false,
        });
        if (!res.success) {
          setDocError(res.error);
          return;
        }
        setDocModalType(null);
        setBanner({
          type: "success",
          message: `Generated ${FINANCE_DOCUMENT_TYPE_LABELS[docModalType]} ${res.documentNumber}.`,
          pdfDocId: res.id,
        });
      }
      router.refresh();
    });
  };

  const handleConfirmDelete = () => {
    if (!confirmDelete) return;
    const target = confirmDelete;
    startMutation(async () => {
      if (target.kind === "project") {
        const res = await deleteFinanceProjectAction(project.id);
        if (!res.success) {
          setBanner({ type: "error", message: res.error });
          setConfirmDelete(null);
          return;
        }
        router.push("/master/finances");
        router.refresh();
        return;
      }

      if (target.kind === "payment") {
        const res = await deleteFinancePaymentAction(target.id);
        if (!res.success) {
          setBanner({ type: "error", message: res.error });
          setConfirmDelete(null);
          return;
        }
        setConfirmDelete(null);
        setBanner({
          type: "success",
          message: `Deleted payment ${target.label} and recalculated chronological balances.`,
        });
      } else {
        const res = await deleteFinanceDocumentAction(target.id, project.id);
        if (!res.success) {
          setBanner({ type: "error", message: res.error });
          setConfirmDelete(null);
          return;
        }
        setConfirmDelete(null);
        setBanner({
          type: "success",
          message: `Deleted document ${target.label}.`,
        });
      }
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-6 border-b border-border">
        <div className="space-y-2 min-w-0">
          <div className="flex items-center gap-2 text-xs">
            <Link
              href="/master/finances"
              className="inline-flex items-center gap-1 font-semibold uppercase tracking-wider text-muted-foreground hover:text-primary transition-colors"
            >
              <ArrowLeft className="h-3 w-3" />
              Finances &amp; Records
            </Link>
            <span className="text-muted-foreground">/</span>
            <span className="font-mono font-semibold text-primary">
              {project.referenceCode}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              {project.title}
            </h1>
            {canManage ? (
              <select
                value={project.status}
                onChange={(e) =>
                  handleStatusChange(e.target.value as FinanceProjectStatusValue)
                }
                className="rounded-xl border border-surface-border bg-surface px-3 py-1.5 text-xs font-bold text-foreground focus:border-primary focus:outline-none"
              >
                {FINANCE_PROJECT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {FINANCE_PROJECT_STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            ) : (
              <Badge variant="primary">
                {FINANCE_PROJECT_STATUS_LABELS[project.status]}
              </Badge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <User className="h-3.5 w-3.5" />
              {project.clientName}
              {project.clientCompany ? ` (${project.clientCompany})` : ""}
            </span>
            {project.clientEmail && (
              <span className="inline-flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5" />
                {project.clientEmail}
              </span>
            )}
            {project.clientPhone && (
              <span className="inline-flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5" />
                {project.clientPhone}
              </span>
            )}
          </div>

          {project.notes && (
            <p className="text-sm text-muted-foreground max-w-3xl whitespace-pre-wrap pt-1">
              {project.notes}
            </p>
          )}
        </div>

        {canManage && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={openRecordPayment}
              leftIcon={<Wallet className="h-3.5 w-3.5" />}
            >
              Record Payment &amp; Receipt
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => openQuickDoc("INVOICE")}
              leftIcon={<FilePlus2 className="h-3.5 w-3.5" />}
            >
              Invoice
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => openQuickDoc("PAYMENT_NOTICE")}
              leftIcon={<BellRing className="h-3.5 w-3.5" />}
            >
              Payment Notice
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsEditOpen(true)}
              leftIcon={<Pencil className="h-3.5 w-3.5" />}
            >
              Edit
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setConfirmDelete({ kind: "project" })}
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              leftIcon={<Trash2 className="h-3.5 w-3.5" />}
            >
              Delete
            </Button>
          </div>
        )}
      </header>

      {/* Banner */}
      {banner && (
        <div
          className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
            banner.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-800 dark:text-emerald-300"
              : "bg-destructive/10 border-destructive/20 text-destructive"
          }`}
        >
          <div className="flex items-center gap-2 font-medium">
            {banner.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            <span>{banner.message}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {banner.pdfDocId && (
              <>
                <a
                  href={`/api/master/finances/documents/${banner.pdfDocId}/pdf`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 text-white px-3 py-1.5 font-semibold hover:bg-emerald-700"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Preview PDF
                </a>
                <a
                  href={`/api/master/finances/documents/${banner.pdfDocId}/pdf?download=1`}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-600/30 bg-surface text-emerald-700 dark:text-emerald-300 px-3 py-1.5 font-semibold"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </a>
              </>
            )}
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="font-semibold hover:underline"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <div className="text-xs font-semibold uppercase text-muted-foreground">
            Contract Fee
          </div>
          <div className="text-xl font-black font-mono text-foreground mt-1">
            {formatMoney(project.totalAmount, project.currency)}
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <div className="text-xs font-semibold uppercase text-muted-foreground">
            Total Paid
          </div>
          <div className="text-xl font-black font-mono text-emerald-600 dark:text-emerald-400 mt-1">
            {formatMoney(project.totalPaid, project.currency)}
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <div className="text-xs font-semibold uppercase text-muted-foreground">
            Standing Balance
          </div>
          <div
            className={`text-xl font-black font-mono mt-1 ${
              paidInFull
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-amber-600 dark:text-amber-400"
            }`}
          >
            {paidInFull
              ? "Paid in Full"
              : formatMoney(project.balanceRemaining, project.currency)}
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <div className="text-xs font-semibold uppercase text-muted-foreground">
            Payment Progress
          </div>
          <div className="text-xl font-black font-mono text-primary mt-1">
            {project.paymentPercent}%
          </div>
          <div className="h-1.5 rounded-full bg-border overflow-hidden mt-2">
            <div
              className={`h-full rounded-full ${
                paidInFull ? "bg-emerald-500" : "bg-primary"
              }`}
              style={{ width: `${project.paymentPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Payment History Table */}
      <section className="rounded-2xl border border-border bg-surface overflow-hidden shadow-xs">
        <div className="px-5 py-3.5 border-b border-border bg-surface-subtle/60 flex items-center justify-between">
          <h2 className="text-sm font-bold text-foreground">Payment History</h2>
          <span className="text-xs font-mono text-muted-foreground">
            {payments.length} {payments.length === 1 ? "payment" : "payments"}
          </span>
        </div>
        {payments.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted-foreground">
            No payments recorded for this project yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[740px]">
              <thead className="border-b border-border text-[11px] uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5">Receipt #</th>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Service</th>
                  <th className="px-4 py-2.5">Method / Ref</th>
                  <th className="px-4 py-2.5 text-right">Amount Paid</th>
                  <th className="px-4 py-2.5 text-right">Balance After</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {payments.map((pay) => (
                  <tr key={pay.id}>
                    <td className="px-4 py-3 font-mono font-bold text-foreground">
                      {pay.receiptNumber}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {formatDateShort(pay.paidAt)}
                    </td>
                    <td className="px-4 py-3 text-foreground">
                      {pay.serviceDescription}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="neutral" size="sm">
                        {FINANCE_PAYMENT_METHOD_LABELS[pay.paymentMethod]}
                      </Badge>
                      {pay.paymentReference && (
                        <div className="text-[11px] font-mono text-muted-foreground mt-0.5">
                          {pay.paymentReference}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {formatMoney(pay.amountPaid, pay.currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-amber-600 dark:text-amber-400">
                      {pay.balanceAfter <= 0.009
                        ? "Paid in Full"
                        : formatMoney(pay.balanceAfter, pay.currency)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {pay.receiptDocumentId && (
                          <>
                            <a
                              href={`/api/master/finances/documents/${pay.receiptDocumentId}/pdf`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 rounded-lg border border-surface-border hover:bg-surface-muted"
                              title="Preview Receipt PDF"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                            <a
                              href={`/api/master/finances/documents/${pay.receiptDocumentId}/pdf?download=1`}
                              className="p-1.5 rounded-lg border border-primary/30 text-primary hover:bg-primary/10"
                              title="Download Receipt PDF"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </a>
                          </>
                        )}
                        {canManage && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditPayment(pay)}
                              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-muted"
                              title="Edit payment"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDelete({
                                  kind: "payment",
                                  id: pay.id,
                                  label: pay.receiptNumber,
                                })
                              }
                              className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                              title="Delete payment"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Issued Documents Table */}
      <section className="rounded-2xl border border-border bg-surface overflow-hidden shadow-xs">
        <div className="px-5 py-3.5 border-b border-border bg-surface-subtle/60 flex items-center justify-between">
          <h2 className="text-sm font-bold text-foreground">
            Generated PDFs (Receipts, Invoices &amp; Notices)
          </h2>
          <span className="text-xs font-mono text-muted-foreground">
            {documents.length} {documents.length === 1 ? "document" : "documents"}
          </span>
        </div>
        {documents.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted-foreground">
            No documents generated for this project yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[740px]">
              <thead className="border-b border-border text-[11px] uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5">Document #</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5">Title</th>
                  <th className="px-4 py-2.5">Issued</th>
                  <th className="px-4 py-2.5 text-right">Total</th>
                  <th className="px-4 py-2.5 text-right">Balance</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {documents.map((doc) => (
                  <tr key={doc.id}>
                    <td className="px-4 py-3 font-mono font-bold text-foreground">
                      {doc.documentNumber}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline" size="sm">
                        {FINANCE_DOCUMENT_TYPE_LABELS[doc.type]}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-foreground">{doc.title}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {formatDateShort(doc.issueDate)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-foreground">
                      {formatMoney(doc.totalAmount, doc.currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-amber-600 dark:text-amber-400">
                      {doc.balanceDue <= 0.009
                        ? "Settled"
                        : formatMoney(doc.balanceDue, doc.currency)}
                    </td>
                    <td className="px-4 py-3">
                      {FINANCE_DOCUMENT_STATUS_LABELS[doc.status]}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <a
                          href={`/api/master/finances/documents/${doc.id}/pdf`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-surface-border hover:bg-surface-muted font-semibold"
                        >
                          <ExternalLink className="h-3 w-3" /> View
                        </a>
                        <a
                          href={`/api/master/finances/documents/${doc.id}/pdf?download=1`}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-primary/30 bg-primary/10 text-primary font-semibold"
                        >
                          <Download className="h-3 w-3" /> PDF
                        </a>
                        {canManage && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditDoc(doc)}
                              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-muted"
                              title="Edit document"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDelete({
                                  kind: "document",
                                  id: doc.id,
                                  label: doc.documentNumber,
                                })
                              }
                              className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                              title="Delete document"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Record / Edit Payment Modal */}
      <Dialog
        isOpen={isPayOpen}
        onClose={() => !isMutating && setIsPayOpen(false)}
        title={
          editingPayment
            ? `Edit Payment ${editingPayment.receiptNumber}`
            : "Record Payment & Issue Receipt"
        }
        maxWidth="lg"
      >
        <form onSubmit={handleSavePayment} className="space-y-4">
          {payError && (
            <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-xs text-destructive font-medium">
              {payError}
            </div>
          )}

          {!editingPayment && (
            <div className="grid grid-cols-3 gap-3 rounded-xl bg-surface-subtle border border-surface-border p-3 text-xs">
              <div>
                <div className="text-[10px] uppercase font-semibold text-muted-foreground">
                  Total Fee
                </div>
                <div className="font-mono font-bold text-foreground">
                  {formatMoney(project.totalAmount, project.currency)}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase font-semibold text-muted-foreground">
                  Current Balance
                </div>
                <div className="font-mono font-bold text-amber-600 dark:text-amber-400">
                  {formatMoney(project.balanceRemaining, project.currency)}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase font-semibold text-muted-foreground">
                  New Balance
                </div>
                <div className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                  {previewNewBalance <= 0.009
                    ? "PAID IN FULL"
                    : formatMoney(previewNewBalance, project.currency)}
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label={`Amount Paid (${project.currency})`}
              type="number"
              min="0.01"
              step="0.01"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              required
              disabled={isMutating}
            />
            <Select
              label="Payment Method"
              value={payMethod}
              onChange={(e) =>
                setPayMethod(e.target.value as FinancePaymentMethodValue)
              }
              options={FINANCE_PAYMENT_METHODS.map((m) => ({
                value: m,
                label: FINANCE_PAYMENT_METHOD_LABELS[m],
              }))}
              disabled={isMutating}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Transaction Reference"
              placeholder="e.g. M-Pesa code"
              value={payRef}
              onChange={(e) => setPayRef(e.target.value)}
              disabled={isMutating}
            />
            <Input
              label="Payment Date"
              type="date"
              value={payDate}
              onChange={(e) => setPayDate(e.target.value)}
              disabled={isMutating}
            />
          </div>

          <Input
            label="Service Paid For"
            value={payDesc}
            onChange={(e) => setPayDesc(e.target.value)}
            required
            disabled={isMutating}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Received By"
              value={payReceivedBy}
              onChange={(e) => setPayReceivedBy(e.target.value)}
              disabled={isMutating}
            />
            <Input
              label="Notes"
              value={payNotes}
              onChange={(e) => setPayNotes(e.target.value)}
              disabled={isMutating}
            />
          </div>

          {!editingPayment && (
            <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={payGenerateReceipt}
                onChange={(e) => setPayGenerateReceipt(e.target.checked)}
                className="h-4 w-4 rounded border-border"
                disabled={isMutating}
              />
              <span>Automatically generate official PDF Receipt</span>
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsPayOpen(false)}
              disabled={isMutating}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isMutating}>
              {editingPayment ? "Save Changes" : "Save Payment & Issue Receipt"}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Create / Edit Document Modal */}
      <Dialog
        isOpen={!!docModalType}
        onClose={() => {
          if (!isMutating) {
            setDocModalType(null);
            setEditingDoc(null);
          }
        }}
        title={
          editingDoc
            ? `Edit ${FINANCE_DOCUMENT_TYPE_LABELS[editingDoc.type]} ${editingDoc.documentNumber}`
            : docModalType === "PAYMENT_NOTICE"
              ? "Issue Official Payment Notice"
              : "Issue Official Invoice"
        }
        description={`For ${project.clientName} (${formatMoney(
          project.balanceRemaining,
          project.currency
        )} standing balance).`}
        maxWidth="lg"
      >
        <form onSubmit={handleSaveDocument} className="space-y-4">
          {docError && (
            <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-xs text-destructive font-medium">
              {docError}
            </div>
          )}

          {editingDoc?.paymentId && (
            <div className="p-3 rounded-xl bg-primary/10 border border-primary/20 text-xs text-foreground flex items-start gap-2">
              <Info className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
              <span>
                This receipt is linked to a payment row. To keep the balance synced, edit the payment directly in Payment History.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Document Title"
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              required
              disabled={isMutating}
            />
            <Select
              label="Status"
              value={docStatus}
              onChange={(e) =>
                setDocStatus(e.target.value as FinanceDocumentStatusValue)
              }
              options={FINANCE_DOCUMENT_STATUSES.map((s) => ({
                value: s,
                label: FINANCE_DOCUMENT_STATUS_LABELS[s],
              }))}
              disabled={isMutating}
            />
          </div>

          {docModalType === "PAYMENT_NOTICE" && (
            <Select
              label="Notice Level"
              value={docNoticeLevel}
              onChange={(e) =>
                setDocNoticeLevel(e.target.value as FinanceNoticeLevelValue)
              }
              options={FINANCE_NOTICE_LEVELS.map((lvl) => ({
                value: lvl,
                label: FINANCE_NOTICE_LEVEL_LABELS[lvl],
              }))}
              disabled={isMutating}
            />
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                Line Items
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setDocLineItems((prev) => [
                    ...prev,
                    { description: "", quantity: "1", unitPrice: "" },
                  ])
                }
                leftIcon={<Plus className="h-3 w-3" />}
              >
                Add Item
              </Button>
            </div>
            {docLineItems.map((item, idx) => (
              <div
                key={idx}
                className="grid grid-cols-12 gap-2 items-center p-2 rounded-xl border border-surface-border bg-surface-subtle/50"
              >
                <div className="col-span-12 sm:col-span-6">
                  <input
                    type="text"
                    value={item.description}
                    onChange={(e) =>
                      setDocLineItems((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, description: e.target.value } : row
                        )
                      )
                    }
                    className="w-full rounded-lg border border-surface-border bg-surface px-3 py-2 text-xs text-foreground"
                    required
                  />
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={item.quantity}
                    onChange={(e) =>
                      setDocLineItems((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, quantity: e.target.value } : row
                        )
                      )
                    }
                    className="w-full rounded-lg border border-surface-border bg-surface px-2.5 py-2 text-xs font-mono text-foreground"
                  />
                </div>
                <div className="col-span-6 sm:col-span-3">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.unitPrice}
                    onChange={(e) =>
                      setDocLineItems((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, unitPrice: e.target.value } : row
                        )
                      )
                    }
                    className="w-full rounded-lg border border-surface-border bg-surface px-2.5 py-2 text-xs font-mono text-foreground"
                    required
                  />
                </div>
                <div className="col-span-2 sm:col-span-1 flex justify-end">
                  <button
                    type="button"
                    disabled={docLineItems.length <= 1}
                    onClick={() =>
                      setDocLineItems((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="p-1.5 text-muted-foreground hover:text-destructive disabled:opacity-30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Input
              label="Tax (%)"
              type="number"
              min="0"
              max="100"
              step="0.1"
              value={docTaxRate}
              onChange={(e) => setDocTaxRate(e.target.value)}
              disabled={isMutating}
            />
            <Input
              label="Discount"
              type="number"
              min="0"
              step="0.01"
              value={docDiscount}
              onChange={(e) => setDocDiscount(e.target.value)}
              disabled={isMutating}
            />
            <Input
              label="Amount Paid"
              type="number"
              min="0"
              step="0.01"
              value={docAmountPaid}
              onChange={(e) => setDocAmountPaid(e.target.value)}
              disabled={isMutating}
            />
            <Input
              label="Balance"
              type="number"
              min="0"
              step="0.01"
              value={docBalanceOverride}
              onChange={(e) => setDocBalanceOverride(e.target.value)}
              disabled={isMutating}
            />
          </div>

          <div className="text-xs text-muted-foreground">
            Total Preview:{" "}
            <strong className="font-mono text-foreground">
              {formatMoney(docLiveTotals.totalAmount, project.currency)}
            </strong>
          </div>

          <Input
            label="Due Date"
            type="date"
            value={docDueDate}
            onChange={(e) => setDocDueDate(e.target.value)}
            disabled={isMutating}
          />

          <Textarea
            label="Additional Notes"
            rows={2}
            value={docNotes}
            onChange={(e) => setDocNotes(e.target.value)}
            disabled={isMutating}
          />

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setDocModalType(null);
                setEditingDoc(null);
              }}
              disabled={isMutating}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isMutating}>
              {editingDoc ? "Save Changes" : "Generate PDF Document"}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Edit Project Modal */}
      <Dialog
        isOpen={isEditOpen}
        onClose={() => !isMutating && setIsEditOpen(false)}
        title="Edit Project Record"
        maxWidth="lg"
      >
        <form onSubmit={handleSaveProject} className="space-y-4">
          {editError && (
            <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-xs text-destructive font-medium">
              {editError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Project Title"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              required
              disabled={isMutating}
            />
            <Select
              label="Service"
              value={editService}
              onChange={(e) => setEditService(e.target.value)}
              options={services.map((s) => ({ value: s, label: s }))}
              disabled={isMutating}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Client Name"
              value={editClientName}
              onChange={(e) => setEditClientName(e.target.value)}
              required
              disabled={isMutating}
            />
            <Input
              label="Client Company"
              value={editClientCompany}
              onChange={(e) => setEditClientCompany(e.target.value)}
              disabled={isMutating}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Client Email"
              type="email"
              value={editClientEmail}
              onChange={(e) => setEditClientEmail(e.target.value)}
              disabled={isMutating}
            />
            <Input
              label="Client Phone"
              value={editClientPhone}
              onChange={(e) => setEditClientPhone(e.target.value)}
              disabled={isMutating}
            />
          </div>

          <Input
            label="Client Address"
            value={editClientAddress}
            onChange={(e) => setEditClientAddress(e.target.value)}
            disabled={isMutating}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Total Fee"
              type="number"
              min="0"
              step="0.01"
              value={editTotal}
              onChange={(e) => setEditTotal(e.target.value)}
              required
              disabled={isMutating}
            />
            <Select
              label="Currency"
              value={editCurrency}
              onChange={(e) =>
                setEditCurrency(e.target.value as FinanceCurrencyValue)
              }
              options={FINANCE_CURRENCIES.map((c) => ({ value: c, label: c }))}
              disabled={isMutating}
            />
            <Select
              label="Status"
              value={editStatus}
              onChange={(e) =>
                setEditStatus(e.target.value as FinanceProjectStatusValue)
              }
              options={FINANCE_PROJECT_STATUSES.map((s) => ({
                value: s,
                label: FINANCE_PROJECT_STATUS_LABELS[s],
              }))}
              disabled={isMutating}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Start Date"
              type="date"
              value={editStartDate}
              onChange={(e) => setEditStartDate(e.target.value)}
              disabled={isMutating}
            />
            <Input
              label="Due Date"
              type="date"
              value={editDueDate}
              onChange={(e) => setEditDueDate(e.target.value)}
              disabled={isMutating}
            />
          </div>

          <Textarea
            label="Notes"
            rows={2}
            value={editNotes}
            onChange={(e) => setEditNotes(e.target.value)}
            disabled={isMutating}
          />

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsEditOpen(false)}
              disabled={isMutating}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isMutating}>
              Save Changes
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Styled Delete Confirmation Dialog */}
      <Dialog
        isOpen={!!confirmDelete}
        onClose={() => !isMutating && setConfirmDelete(null)}
        title={
          confirmDelete?.kind === "project"
            ? `Delete "${project.title}"?`
            : confirmDelete?.kind === "payment"
              ? `Delete Payment ${confirmDelete.label}?`
              : `Delete Document ${confirmDelete?.label ?? ""}?`
        }
        description={
          confirmDelete?.kind === "project"
            ? `This will permanently delete "${project.title}" and all ${payments.length} recorded payments.`
            : confirmDelete?.kind === "payment"
              ? "This removes the payment and its linked receipt PDF, then recalculates chronological standing balances for all remaining payments."
              : "This permanently removes the document record. This action cannot be undone."
        }
        maxWidth="sm"
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setConfirmDelete(null)}
            disabled={isMutating}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleConfirmDelete}
            isLoading={isMutating}
            loadingText="Deleting..."
          >
            Confirm Delete
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
