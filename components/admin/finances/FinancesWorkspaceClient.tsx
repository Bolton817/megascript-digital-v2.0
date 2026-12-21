"use client";

import React, { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FilePlus2,
  FileText,
  FolderPlus,
  History,
  Pencil,
  Plus,
  Receipt,
  Search,
  Settings2,
  Trash2,
  AlertTriangle,
  Wallet,
  BellRing,
  ArrowRight,
  Info,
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
  FINANCE_DOCUMENT_TYPES,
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
  createFinanceProjectAction,
  deleteFinanceDocumentAction,
  deleteFinancePaymentAction,
  listFinanceDocumentsPageAction,
  listFinancePaymentsPageAction,
  recordFinancePaymentAction,
  updateFinanceDocumentAction,
  updateFinanceDocumentStatusAction,
  updateFinancePaymentAction,
  updateFinanceProfileAction,
  updateFinanceProjectAction,
  updateFinanceProjectStatusAction,
} from "@/server/actions/finances";
import type {
  FinanceDocumentDTO,
  FinanceOverviewDTO,
  FinancePaymentDTO,
  FinanceProjectSummaryDTO,
  PaginatedFinanceDocumentsDTO,
  PaginatedFinancePaymentsDTO,
} from "@/server/services/finances";

interface FinancesWorkspaceClientProps {
  initialData: FinanceOverviewDTO;
  canManage: boolean;
}

type ActiveTab = "projects" | "payments" | "documents" | "profile";

type ConfirmDeleteState =
  | { kind: "payment"; id: string; label: string }
  | { kind: "document"; id: string; label: string; projectId?: string | null }
  | null;

const PROJECT_STATUS_BADGE: Record<
  FinanceProjectStatusValue,
  "neutral" | "primary" | "success" | "warning" | "destructive"
> = {
  PENDING: "warning",
  IN_PROGRESS: "primary",
  COMPLETED: "success",
  DEPLOYED: "success",
  ON_HOLD: "neutral",
  CANCELLED: "destructive",
};

const DOC_STATUS_BADGE: Record<
  FinanceDocumentStatusValue,
  "neutral" | "primary" | "success" | "warning" | "destructive"
> = {
  DRAFT: "neutral",
  ISSUED: "primary",
  PARTIALLY_PAID: "warning",
  PAID: "success",
  OVERDUE: "destructive",
  VOID: "neutral",
};

const DOC_TYPE_BADGE: Record<
  FinanceDocumentTypeValue,
  "success" | "primary" | "destructive"
> = {
  RECEIPT: "success",
  INVOICE: "primary",
  PAYMENT_NOTICE: "destructive",
};

function todayInputValue(): string {
  return new Date().toISOString().slice(0, 10);
}

function toDateInput(value: Date | string | null): string {
  if (!value) return "";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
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

interface DraftLineItem {
  description: string;
  quantity: string;
  unitPrice: string;
}

export function FinancesWorkspaceClient({
  initialData,
  canManage,
}: FinancesWorkspaceClientProps) {
  const router = useRouter();
  const { profile, projects, summary, services } = initialData;

  const [activeTab, setActiveTab] = useState<ActiveTab>("projects");
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    message: string;
    pdfDocId?: string | null;
  } | null>(null);

  // Server-paginated slices
  const [paymentsPage, setPaymentsPage] = useState<PaginatedFinancePaymentsDTO>(
    initialData.paymentsPage
  );
  const [documentsPage, setDocumentsPage] = useState<PaginatedFinanceDocumentsDTO>(
    initialData.documentsPage
  );
  const [isLoadingPayments, setIsLoadingPayments] = useState(false);
  const [isLoadingDocs, setIsLoadingDocs] = useState(false);

  // Filters
  const [projectSearch, setProjectSearch] = useState("");
  const [projectStatusFilter, setProjectStatusFilter] = useState<
    "ALL" | FinanceProjectStatusValue
  >("ALL");
  const [paymentSearch, setPaymentSearch] = useState("");
  const [paymentMethodFilter, setPaymentMethodFilter] = useState<
    "ALL" | FinancePaymentMethodValue
  >("ALL");
  const [docSearch, setDocSearch] = useState("");
  const [docTypeFilter, setDocTypeFilter] = useState<"ALL" | FinanceDocumentTypeValue>(
    "ALL"
  );

  // Keep paginated slices aligned when router.refresh() updates default page 1 props
  useEffect(() => {
    if (
      paymentsPage.page === 1 &&
      paymentSearch.trim() === "" &&
      paymentMethodFilter === "ALL"
    ) {
      setPaymentsPage(initialData.paymentsPage);
    }
  }, [initialData.paymentsPage]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (
      documentsPage.page === 1 &&
      docSearch.trim() === "" &&
      docTypeFilter === "ALL"
    ) {
      setDocumentsPage(initialData.documentsPage);
    }
  }, [initialData.documentsPage]); // eslint-disable-line react-hooks/exhaustive-deps

  const [isMutating, startMutation] = useTransition();

  // Delete Confirmation Dialog
  const [confirmDelete, setConfirmDelete] = useState<ConfirmDeleteState>(null);

  // --- Create / Edit Project Modal ---
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [projTitle, setProjTitle] = useState("");
  const [projClientName, setProjClientName] = useState("");
  const [projClientCompany, setProjClientCompany] = useState("");
  const [projClientEmail, setProjClientEmail] = useState("");
  const [projClientPhone, setProjClientPhone] = useState("");
  const [projClientAddress, setProjClientAddress] = useState("");
  const [projService, setProjService] = useState(
    services[0] || "Website Development & SEO"
  );
  const [projStatus, setProjStatus] = useState<FinanceProjectStatusValue>("PENDING");
  const [projCurrency, setProjCurrency] = useState<FinanceCurrencyValue>(
    (profile.defaultCurrency as FinanceCurrencyValue) || "KES"
  );
  const [projTotalAmount, setProjTotalAmount] = useState("");
  const [projStartDate, setProjStartDate] = useState(todayInputValue());
  const [projDueDate, setProjDueDate] = useState("");
  const [projNotes, setProjNotes] = useState("");
  const [projError, setProjError] = useState<string | null>(null);

  // --- Record / Edit Payment Modal ---
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<FinancePaymentDTO | null>(null);
  const [payProjectId, setPayProjectId] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<FinancePaymentMethodValue>("MPESA");
  const [payReference, setPayReference] = useState("");
  const [payServiceDesc, setPayServiceDesc] = useState("");
  const [payDate, setPayDate] = useState(todayInputValue());
  const [payReceivedBy, setPayReceivedBy] = useState(profile.signatoryName || "");
  const [payNotes, setPayNotes] = useState("");
  const [payGenerateReceipt, setPayGenerateReceipt] = useState(true);
  const [payError, setPayError] = useState<string | null>(null);

  // --- Create / Edit Document Modal ---
  const [isDocModalOpen, setIsDocModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<FinanceDocumentDTO | null>(null);
  const [docType, setDocType] = useState<FinanceDocumentTypeValue>("INVOICE");
  const [docStatus, setDocStatus] = useState<FinanceDocumentStatusValue>("ISSUED");
  const [docProjectId, setDocProjectId] = useState("");
  const [docClientName, setDocClientName] = useState("");
  const [docClientCompany, setDocClientCompany] = useState("");
  const [docClientEmail, setDocClientEmail] = useState("");
  const [docClientPhone, setDocClientPhone] = useState("");
  const [docClientAddress, setDocClientAddress] = useState("");
  const [docTitle, setDocTitle] = useState("");
  const [docCurrency, setDocCurrency] = useState<FinanceCurrencyValue>(
    (profile.defaultCurrency as FinanceCurrencyValue) || "KES"
  );
  const [docLineItems, setDocLineItems] = useState<DraftLineItem[]>([
    { description: "", quantity: "1", unitPrice: "" },
  ]);
  const [docTaxRate, setDocTaxRate] = useState(String(profile.defaultTaxRate ?? 0));
  const [docDiscount, setDocDiscount] = useState("0");
  const [docAmountPaid, setDocAmountPaid] = useState("0");
  const [docBalanceOverride, setDocBalanceOverride] = useState("");
  const [docPaymentMethod, setDocPaymentMethod] =
    useState<FinancePaymentMethodValue>("MPESA");
  const [docPaymentReference, setDocPaymentReference] = useState("");
  const [docIssueDate, setDocIssueDate] = useState(todayInputValue());
  const [docDueDate, setDocDueDate] = useState("");
  const [docNoticeLevel, setDocNoticeLevel] =
    useState<FinanceNoticeLevelValue>("FRIENDLY_REMINDER");
  const [docNotes, setDocNotes] = useState("");
  const [docRecordInLedger, setDocRecordInLedger] = useState(true);
  const [docError, setDocError] = useState<string | null>(null);

  // --- Billing Profile Form State ---
  const [bpBusinessName, setBpBusinessName] = useState(profile.businessName);
  const [bpTagline, setBpTagline] = useState(profile.tagline || "");
  const [bpEmail, setBpEmail] = useState(profile.email);
  const [bpPhone, setBpPhone] = useState(profile.phone || "");
  const [bpWebsite, setBpWebsite] = useState(profile.website);
  const [bpAddress, setBpAddress] = useState(profile.address || "");
  const [bpTaxPin, setBpTaxPin] = useState(profile.taxPin || "");
  const [bpRegNo, setBpRegNo] = useState(profile.registrationNo || "");
  const [bpCurrency, setBpCurrency] = useState<FinanceCurrencyValue>(
    (profile.defaultCurrency as FinanceCurrencyValue) || "KES"
  );
  const [bpTaxRate, setBpTaxRate] = useState(String(profile.defaultTaxRate ?? 0));
  const [bpMpesa, setBpMpesa] = useState(profile.mpesaDetails || "");
  const [bpBank, setBpBank] = useState(profile.bankDetails || "");
  const [bpTerms, setBpTerms] = useState(profile.paymentTerms || "");
  const [bpSignatoryName, setBpSignatoryName] = useState(profile.signatoryName || "");
  const [bpSignatoryTitle, setBpSignatoryTitle] = useState(profile.signatoryTitle || "");
  const [bpError, setBpError] = useState<string | null>(null);

  // Server-side fetch helpers
  const fetchPaymentsPage = async (
    nextPage: number,
    nextSearch = paymentSearch,
    nextMethod = paymentMethodFilter
  ) => {
    setIsLoadingPayments(true);
    try {
      const res = await listFinancePaymentsPageAction({
        page: nextPage,
        pageSize: paymentsPage.pageSize,
        search: nextSearch,
        method: nextMethod,
      });
      if (res.success) {
        setPaymentsPage(res.data);
      } else {
        setBanner({ type: "error", message: res.error });
      }
    } finally {
      setIsLoadingPayments(false);
    }
  };

  const fetchDocumentsPage = async (
    nextPage: number,
    nextSearch = docSearch,
    nextType = docTypeFilter
  ) => {
    setIsLoadingDocs(true);
    try {
      const res = await listFinanceDocumentsPageAction({
        page: nextPage,
        pageSize: documentsPage.pageSize,
        search: nextSearch,
        type: nextType,
      });
      if (res.success) {
        setDocumentsPage(res.data);
      } else {
        setBanner({ type: "error", message: res.error });
      }
    } finally {
      setIsLoadingDocs(false);
    }
  };

  // Filtered projects (projects list is compact & sorted client-side)
  const filteredProjects = useMemo(() => {
    const q = projectSearch.trim().toLowerCase();
    return projects.filter((p) => {
      if (projectStatusFilter !== "ALL" && p.status !== projectStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.referenceCode.toLowerCase().includes(q) ||
        p.clientName.toLowerCase().includes(q) ||
        (p.clientCompany?.toLowerCase().includes(q) ?? false) ||
        p.serviceName.toLowerCase().includes(q)
      );
    });
  }, [projects, projectSearch, projectStatusFilter]);

  const selectedPayProject = useMemo(
    () => projects.find((p) => p.id === payProjectId) || null,
    [projects, payProjectId]
  );

  const previewNewBalance = useMemo(() => {
    if (!selectedPayProject) return null;
    const amt = Number.parseFloat(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) return selectedPayProject.balanceRemaining;
    return Math.max(0, selectedPayProject.balanceRemaining - amt);
  }, [selectedPayProject, payAmount]);

  const docLiveTotals = useMemo(() => {
    const parsedItems = docLineItems.map((i) => ({
      description: i.description,
      quantity: Number.parseFloat(i.quantity) || 0,
      unitPrice: Number.parseFloat(i.unitPrice) || 0,
    }));
    return calculateLineItemsTotals(
      parsedItems,
      Number.parseFloat(docTaxRate) || 0,
      Number.parseFloat(docDiscount) || 0
    );
  }, [docLineItems, docTaxRate, docDiscount]);

  const docComputedBalance = useMemo(() => {
    if (docBalanceOverride.trim() !== "") {
      const ov = Number.parseFloat(docBalanceOverride);
      if (Number.isFinite(ov) && ov >= 0) return ov;
    }
    const paid = Number.parseFloat(docAmountPaid) || 0;
    return Math.max(0, docLiveTotals.totalAmount - paid);
  }, [docBalanceOverride, docAmountPaid, docLiveTotals.totalAmount]);

  // Modal Openers
  const openNewProjectModal = () => {
    setEditingProjectId(null);
    setProjTitle("");
    setProjClientName("");
    setProjClientCompany("");
    setProjClientEmail("");
    setProjClientPhone("");
    setProjClientAddress("");
    setProjService(services[0] || "Website Development & SEO");
    setProjStatus("PENDING");
    setProjCurrency((profile.defaultCurrency as FinanceCurrencyValue) || "KES");
    setProjTotalAmount("");
    setProjStartDate(todayInputValue());
    setProjDueDate("");
    setProjNotes("");
    setProjError(null);
    setIsProjectModalOpen(true);
  };

  const openEditProjectModal = (project: FinanceProjectSummaryDTO) => {
    setEditingProjectId(project.id);
    setProjTitle(project.title);
    setProjClientName(project.clientName);
    setProjClientCompany(project.clientCompany || "");
    setProjClientEmail(project.clientEmail || "");
    setProjClientPhone(project.clientPhone || "");
    setProjClientAddress(project.clientAddress || "");
    setProjService(project.serviceName);
    setProjStatus(project.status);
    setProjCurrency(project.currency as FinanceCurrencyValue);
    setProjTotalAmount(String(project.totalAmount));
    setProjStartDate(toDateInput(project.startDate));
    setProjDueDate(toDateInput(project.dueDate));
    setProjNotes(project.notes || "");
    setProjError(null);
    setIsProjectModalOpen(true);
  };

  const openPaymentModalForProject = (project?: FinanceProjectSummaryDTO) => {
    const target = project ?? projects[0] ?? null;
    setEditingPayment(null);
    setPayProjectId(target?.id ?? "");
    setPayAmount(
      target && target.balanceRemaining > 0 ? String(target.balanceRemaining) : ""
    );
    setPayMethod("MPESA");
    setPayReference("");
    setPayServiceDesc(target ? `${target.serviceName} - ${target.title}` : "");
    setPayDate(todayInputValue());
    setPayReceivedBy(profile.signatoryName || "");
    setPayNotes("");
    setPayGenerateReceipt(true);
    setPayError(null);
    setIsPaymentModalOpen(true);
  };

  const openEditPaymentModal = (payment: FinancePaymentDTO) => {
    setEditingPayment(payment);
    setPayProjectId(payment.projectId);
    setPayAmount(String(payment.amountPaid));
    setPayMethod(payment.paymentMethod);
    setPayReference(payment.paymentReference || "");
    setPayServiceDesc(payment.serviceDescription);
    setPayDate(toDateInput(payment.paidAt));
    setPayReceivedBy(payment.receivedBy || "");
    setPayNotes(payment.notes || "");
    setPayGenerateReceipt(Boolean(payment.receiptDocumentId));
    setPayError(null);
    setIsPaymentModalOpen(true);
  };

  const applyProjectToDocForm = (
    project: FinanceProjectSummaryDTO | undefined,
    type: FinanceDocumentTypeValue
  ) => {
    if (!project) return;
    setDocProjectId(project.id);
    setDocClientName(project.clientName);
    setDocClientCompany(project.clientCompany || "");
    setDocClientEmail(project.clientEmail || "");
    setDocClientPhone(project.clientPhone || "");
    setDocClientAddress(project.clientAddress || "");
    setDocTitle(project.title);
    setDocCurrency(project.currency as FinanceCurrencyValue);

    if (type === "PAYMENT_NOTICE") {
      setDocLineItems([
        {
          description: `Outstanding balance for ${project.serviceName} (${project.title})`,
          quantity: "1",
          unitPrice: String(project.totalAmount),
        },
      ]);
      setDocAmountPaid(String(project.totalPaid));
      setDocBalanceOverride(String(project.balanceRemaining));
      setDocTaxRate("0");
      setDocDiscount("0");
    } else if (type === "RECEIPT") {
      const suggested =
        project.balanceRemaining > 0 ? project.balanceRemaining : project.totalAmount;
      setDocLineItems([
        {
          description: `Payment for ${project.serviceName} (${project.title})`,
          quantity: "1",
          unitPrice: String(suggested),
        },
      ]);
      setDocAmountPaid(String(suggested));
      setDocBalanceOverride(String(Math.max(0, project.balanceRemaining - suggested)));
      setDocTaxRate("0");
      setDocDiscount("0");
      setDocRecordInLedger(true);
    } else {
      setDocLineItems([
        {
          description: `${project.serviceName} - ${project.title}`,
          quantity: "1",
          unitPrice: String(project.totalAmount),
        },
      ]);
      setDocAmountPaid(String(project.totalPaid));
      setDocBalanceOverride("");
      setDocTaxRate(String(profile.defaultTaxRate ?? 0));
      setDocDiscount("0");
    }
  };

  const openDocumentModal = (
    type: FinanceDocumentTypeValue,
    project?: FinanceProjectSummaryDTO
  ) => {
    setEditingDoc(null);
    setDocType(type);
    setDocStatus(type === "RECEIPT" ? "PAID" : "ISSUED");
    setDocProjectId("");
    setDocClientName("");
    setDocClientCompany("");
    setDocClientEmail("");
    setDocClientPhone("");
    setDocClientAddress("");
    setDocTitle("");
    setDocCurrency((profile.defaultCurrency as FinanceCurrencyValue) || "KES");
    setDocLineItems([{ description: "", quantity: "1", unitPrice: "" }]);
    setDocTaxRate(type === "INVOICE" ? String(profile.defaultTaxRate ?? 0) : "0");
    setDocDiscount("0");
    setDocAmountPaid("0");
    setDocBalanceOverride("");
    setDocPaymentMethod("MPESA");
    setDocPaymentReference("");
    setDocIssueDate(todayInputValue());
    setDocDueDate("");
    setDocNoticeLevel("FRIENDLY_REMINDER");
    setDocNotes("");
    setDocRecordInLedger(Boolean(project && type === "RECEIPT"));
    setDocError(null);

    if (project) {
      applyProjectToDocForm(project, type);
    }
    setIsDocModalOpen(true);
  };

  const openEditDocumentModal = (doc: FinanceDocumentDTO) => {
    setEditingDoc(doc);
    setDocType(doc.type);
    setDocStatus(doc.status);
    setDocProjectId(doc.projectId || "");
    setDocClientName(doc.clientName);
    setDocClientCompany(doc.clientCompany || "");
    setDocClientEmail(doc.clientEmail || "");
    setDocClientPhone(doc.clientPhone || "");
    setDocClientAddress(doc.clientAddress || "");
    setDocTitle(doc.title);
    setDocCurrency(doc.currency as FinanceCurrencyValue);
    setDocLineItems(
      doc.lineItems.length > 0
        ? doc.lineItems.map((item) => ({
            description: item.description,
            quantity: String(item.quantity),
            unitPrice: String(item.unitPrice),
          }))
        : [{ description: "", quantity: "1", unitPrice: "" }]
    );
    setDocTaxRate(String(doc.taxRate ?? 0));
    setDocDiscount(String(doc.discountAmount ?? 0));
    setDocAmountPaid(String(doc.amountPaid ?? 0));
    setDocBalanceOverride(String(doc.balanceDue ?? 0));
    setDocPaymentMethod((doc.paymentMethod as FinancePaymentMethodValue) || "MPESA");
    setDocPaymentReference(doc.paymentReference || "");
    setDocIssueDate(toDateInput(doc.issueDate));
    setDocDueDate(toDateInput(doc.dueDate));
    setDocNoticeLevel(
      (doc.noticeLevel as FinanceNoticeLevelValue) || "FRIENDLY_REMINDER"
    );
    setDocNotes(doc.notes || "");
    setDocRecordInLedger(false);
    setDocError(null);
    setIsDocModalOpen(true);
  };

  // Submit Handlers
  const handleSaveProject = (e: React.FormEvent) => {
    e.preventDefault();
    setProjError(null);
    const payload = {
      title: projTitle,
      clientName: projClientName,
      clientCompany: projClientCompany,
      clientEmail: projClientEmail,
      clientPhone: projClientPhone,
      clientAddress: projClientAddress,
      serviceName: projService,
      status: projStatus,
      currency: projCurrency,
      totalAmount: Number.parseFloat(projTotalAmount || "0"),
      startDate: projStartDate || null,
      dueDate: projDueDate || null,
      notes: projNotes,
    };

    startMutation(async () => {
      if (editingProjectId) {
        const res = await updateFinanceProjectAction(editingProjectId, payload);
        if (!res.success) {
          setProjError(res.error);
          return;
        }
        setIsProjectModalOpen(false);
        setBanner({
          type: "success",
          message: `Updated project "${projTitle}" and recalculated balances.`,
        });
      } else {
        const res = await createFinanceProjectAction(payload);
        if (!res.success) {
          setProjError(res.error);
          return;
        }
        setIsProjectModalOpen(false);
        setBanner({
          type: "success",
          message: `Created project ${res.project.referenceCode} (${res.project.title}).`,
        });
      }
      router.refresh();
      await fetchPaymentsPage(paymentsPage.page);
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
          paymentReference: payReference,
          serviceDescription: payServiceDesc,
          paidAt: payDate || null,
          receivedBy: payReceivedBy,
          notes: payNotes,
        });
        if (!res.success) {
          setPayError(res.error);
          return;
        }
        setIsPaymentModalOpen(false);
        setBanner({
          type: "success",
          message: `Updated payment ${editingPayment.receiptNumber}. Chronological balances recalculated.`,
          pdfDocId: editingPayment.receiptDocumentId,
        });
      } else {
        const res = await recordFinancePaymentAction({
          projectId: payProjectId,
          amountPaid: Number.parseFloat(payAmount),
          paymentMethod: payMethod,
          paymentReference: payReference,
          serviceDescription: payServiceDesc,
          paidAt: payDate || null,
          receivedBy: payReceivedBy,
          notes: payNotes,
          generateReceipt: payGenerateReceipt,
        });
        if (!res.success) {
          setPayError(res.error);
          return;
        }
        setIsPaymentModalOpen(false);
        setBanner({
          type: "success",
          message: `Payment recorded (${res.receiptNumber}). Standing balance updated.`,
          pdfDocId: res.receiptDocumentId,
        });
      }
      router.refresh();
      await Promise.all([
        fetchPaymentsPage(editingPayment ? paymentsPage.page : 1),
        fetchDocumentsPage(1),
      ]);
    });
  };

  const handleSaveDocument = (e: React.FormEvent) => {
    e.preventDefault();
    setDocError(null);

    const preparedItems = docLineItems
      .filter((i) => i.description.trim().length > 0)
      .map((i) => ({
        description: i.description.trim(),
        quantity: Number.parseFloat(i.quantity) || 1,
        unitPrice: Number.parseFloat(i.unitPrice) || 0,
      }));

    if (preparedItems.length === 0) {
      setDocError("Add at least one line item with a description.");
      return;
    }

    const commonPayload = {
      status: docStatus,
      projectId: docProjectId || null,
      clientName: docClientName,
      clientCompany: docClientCompany,
      clientEmail: docClientEmail,
      clientPhone: docClientPhone,
      clientAddress: docClientAddress,
      title: docTitle,
      currency: docCurrency,
      lineItems: preparedItems,
      taxRate: Number.parseFloat(docTaxRate) || 0,
      discountAmount: Number.parseFloat(docDiscount) || 0,
      amountPaid: Number.parseFloat(docAmountPaid) || 0,
      balanceDue:
        docBalanceOverride.trim() !== ""
          ? Number.parseFloat(docBalanceOverride)
          : undefined,
      paymentMethod: docType === "RECEIPT" ? docPaymentMethod : null,
      paymentReference: docType === "RECEIPT" ? docPaymentReference : null,
      issueDate: docIssueDate || null,
      dueDate: docDueDate || null,
      noticeLevel: docType === "PAYMENT_NOTICE" ? docNoticeLevel : null,
      notes: docNotes,
    };

    startMutation(async () => {
      if (editingDoc) {
        const res = await updateFinanceDocumentAction(editingDoc.id, commonPayload);
        if (!res.success) {
          setDocError(res.error);
          return;
        }
        setIsDocModalOpen(false);
        setBanner({
          type: "success",
          message: `Updated ${FINANCE_DOCUMENT_TYPE_LABELS[editingDoc.type]} ${res.documentNumber}.`,
          pdfDocId: res.id,
        });
        await fetchDocumentsPage(documentsPage.page);
      } else {
        const res = await createFinanceDocumentAction({
          ...commonPayload,
          type: docType,
          recordInLedger:
            docType === "RECEIPT" && Boolean(docProjectId) && docRecordInLedger,
        });
        if (!res.success) {
          setDocError(res.error);
          return;
        }
        setIsDocModalOpen(false);
        setBanner({
          type: "success",
          message: res.paymentId
            ? `Generated Receipt ${res.documentNumber} and recorded payment in the project ledger.`
            : `Generated ${FINANCE_DOCUMENT_TYPE_LABELS[docType]} ${res.documentNumber}.`,
          pdfDocId: res.id,
        });
        setActiveTab("documents");
        await Promise.all([
          fetchDocumentsPage(1),
          res.paymentId ? fetchPaymentsPage(1) : Promise.resolve(),
        ]);
      }
      router.refresh();
    });
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setBpError(null);
    startMutation(async () => {
      const res = await updateFinanceProfileAction({
        businessName: bpBusinessName,
        tagline: bpTagline,
        email: bpEmail,
        phone: bpPhone,
        website: bpWebsite,
        address: bpAddress,
        taxPin: bpTaxPin,
        registrationNo: bpRegNo,
        defaultCurrency: bpCurrency,
        defaultTaxRate: Number.parseFloat(bpTaxRate) || 0,
        mpesaDetails: bpMpesa,
        bankDetails: bpBank,
        paymentTerms: bpTerms,
        signatoryName: bpSignatoryName,
        signatoryTitle: bpSignatoryTitle,
      });
      if (!res.success) {
        setBpError(res.error);
        return;
      }
      setBanner({
        type: "success",
        message: "Official MegaScript Digital billing profile saved.",
      });
      router.refresh();
    });
  };

  const handleProjectStatusChange = (
    projectId: string,
    status: FinanceProjectStatusValue
  ) => {
    startMutation(async () => {
      const res = await updateFinanceProjectStatusAction(projectId, status);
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

  const handleDocStatusChange = (
    docId: string,
    status: FinanceDocumentStatusValue,
    projectId?: string | null
  ) => {
    startMutation(async () => {
      const res = await updateFinanceDocumentStatusAction(docId, status, projectId);
      if (!res.success) {
        setBanner({ type: "error", message: res.error });
        return;
      }
      await fetchDocumentsPage(documentsPage.page);
      router.refresh();
    });
  };

  const handleExecuteConfirmDelete = () => {
    if (!confirmDelete) return;
    const target = confirmDelete;
    startMutation(async () => {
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
          message: `Deleted payment ${target.label} and recalculated chronological project balances.`,
        });
        await Promise.all([
          fetchPaymentsPage(paymentsPage.page),
          fetchDocumentsPage(documentsPage.page),
        ]);
      } else {
        const res = await deleteFinanceDocumentAction(target.id, target.projectId);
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
        await fetchDocumentsPage(documentsPage.page);
      }
      router.refresh();
    });
  };

  const renderPaginationFooter = (
    pageInfo: { page: number; pageSize: number; totalCount: number; totalPages: number },
    isLoading: boolean,
    onPageChange: (nextPage: number) => void
  ) => {
    if (pageInfo.totalCount === 0) return null;
    const start = (pageInfo.page - 1) * pageInfo.pageSize + 1;
    const end = Math.min(pageInfo.totalCount, pageInfo.page * pageInfo.pageSize);
    return (
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 border-t border-border bg-surface-subtle/50 text-xs text-muted-foreground">
        <span>
          Showing <strong className="text-foreground">{start}–{end}</strong> of{" "}
          <strong className="text-foreground">{pageInfo.totalCount}</strong> records
        </span>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pageInfo.page <= 1 || isLoading}
            onClick={() => onPageChange(pageInfo.page - 1)}
            leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
          >
            Previous
          </Button>
          <span className="font-mono text-[11px] px-1">
            Page {pageInfo.page} / {pageInfo.totalPages}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pageInfo.page >= pageInfo.totalPages || isLoading}
            onClick={() => onPageChange(pageInfo.page + 1)}
            rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
          >
            Next
          </Button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Feedback Banner */}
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
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 text-white px-3 py-1.5 font-semibold hover:bg-emerald-700 transition-colors"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Preview PDF
                </a>
                <a
                  href={`/api/master/finances/documents/${banner.pdfDocId}/pdf?download=1`}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-600/30 bg-surface text-emerald-700 dark:text-emerald-300 px-3 py-1.5 font-semibold hover:bg-emerald-500/10 transition-colors"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download PDF
                </a>
              </>
            )}
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="font-semibold hover:underline px-1"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Quick Action Bar + Navigation Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {[
            {
              id: "projects" as ActiveTab,
              label: "Projects & Balances",
              icon: Briefcase,
              count: projects.length,
            },
            {
              id: "payments" as ActiveTab,
              label: "Payment History",
              icon: History,
              count: paymentsPage.totalCount,
            },
            {
              id: "documents" as ActiveTab,
              label: "Invoices, Receipts & Notices",
              icon: FileText,
              count: summary.documentCounts.total,
            },
            {
              id: "profile" as ActiveTab,
              label: "Billing Profile",
              icon: Settings2,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border whitespace-nowrap transition-colors ${
                  active
                    ? "bg-primary text-white border-primary shadow-xs"
                    : "bg-surface text-muted-foreground border-surface-border hover:text-foreground hover:border-border"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
                {typeof tab.count === "number" && (
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                      active ? "bg-white/20 text-white" : "bg-surface-muted text-foreground"
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {canManage && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={openNewProjectModal}
              leftIcon={<FolderPlus className="h-3.5 w-3.5" />}
            >
              New Project
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => openPaymentModalForProject()}
              disabled={projects.length === 0}
              leftIcon={<Wallet className="h-3.5 w-3.5" />}
            >
              Record Payment &amp; Receipt
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => openDocumentModal("INVOICE")}
              leftIcon={<FilePlus2 className="h-3.5 w-3.5" />}
            >
              New Invoice
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => openDocumentModal("PAYMENT_NOTICE")}
              leftIcon={<BellRing className="h-3.5 w-3.5" />}
            >
              Payment Notice
            </Button>
          </div>
        )}
      </div>

      {/* TAB 1: PROJECTS & BALANCES */}
      {activeTab === "projects" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="h-4 w-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={projectSearch}
                onChange={(e) => setProjectSearch(e.target.value)}
                placeholder="Search project, client, company, or service..."
                className="w-full rounded-xl border border-surface-border bg-surface pl-10 pr-4 py-2 text-sm text-foreground placeholder:text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(["ALL", ...FINANCE_PROJECT_STATUSES] as const).map((st) => {
                const active = projectStatusFilter === st;
                const count =
                  st === "ALL"
                    ? projects.length
                    : projects.filter((p) => p.status === st).length;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setProjectStatusFilter(st)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border whitespace-nowrap transition-colors ${
                      active
                        ? "bg-primary text-white border-primary"
                        : "bg-surface text-muted-foreground border-surface-border hover:text-foreground"
                    }`}
                  >
                    {st === "ALL" ? "All" : FINANCE_PROJECT_STATUS_LABELS[st]}
                    <span className="text-[10px] font-mono opacity-80">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {filteredProjects.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-surface p-12 text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Briefcase className="h-6 w-6" />
              </div>
              <div className="space-y-1 max-w-md mx-auto">
                <h3 className="text-base font-bold text-foreground">
                  {projects.length === 0
                    ? "No client project records yet"
                    : "No projects match your current filters"}
                </h3>
                <p className="text-sm text-muted-foreground">
                  Create a client project to track fees, partial payments, standing balances, delivery status (Pending, Completed, Deployed), and issue official PDF receipts.
                </p>
              </div>
              {projects.length === 0 && canManage && (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={openNewProjectModal}
                  leftIcon={<Plus className="h-4 w-4" />}
                >
                  Create First Project Record
                </Button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredProjects.map((project) => {
                const paidInFull = project.balanceRemaining <= 0.009;
                return (
                  <div
                    key={project.id}
                    className="rounded-2xl border border-border bg-surface p-5 shadow-xs space-y-4 flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 text-[11px] font-mono text-muted-foreground">
                            <span>{project.referenceCode}</span>
                            <span>&bull;</span>
                            <span className="truncate">{project.serviceName}</span>
                          </div>
                          <Link
                            href={`/master/finances/projects/${project.id}`}
                            className="text-base font-bold text-foreground hover:text-primary transition-colors block truncate"
                          >
                            {project.title}
                          </Link>
                          <div className="text-xs text-muted-foreground truncate">
                            {project.clientName}
                            {project.clientCompany ? ` · ${project.clientCompany}` : ""}
                          </div>
                        </div>

                        {canManage ? (
                          <select
                            value={project.status}
                            onChange={(e) =>
                              handleProjectStatusChange(
                                project.id,
                                e.target.value as FinanceProjectStatusValue
                              )
                            }
                            aria-label={`Status for ${project.title}`}
                            className="rounded-lg border border-surface-border bg-surface-subtle px-2.5 py-1 text-[11px] font-semibold text-foreground shrink-0 focus:border-primary focus:outline-none"
                          >
                            {FINANCE_PROJECT_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {FINANCE_PROJECT_STATUS_LABELS[s]}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <Badge
                            variant={PROJECT_STATUS_BADGE[project.status]}
                            size="sm"
                            dot
                          >
                            {FINANCE_PROJECT_STATUS_LABELS[project.status]}
                          </Badge>
                        )}
                      </div>

                      <div className="space-y-2 rounded-xl bg-surface-subtle border border-surface-border p-3.5">
                        <div className="grid grid-cols-3 gap-2 text-xs">
                          <div>
                            <div className="text-[10px] uppercase font-semibold text-muted-foreground">
                              Contract Fee
                            </div>
                            <div className="font-mono font-bold text-foreground mt-0.5">
                              {formatMoney(project.totalAmount, project.currency)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] uppercase font-semibold text-muted-foreground">
                              Paid
                            </div>
                            <div className="font-mono font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                              {formatMoney(project.totalPaid, project.currency)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] uppercase font-semibold text-muted-foreground">
                              Balance
                            </div>
                            <div
                              className={`font-mono font-bold mt-0.5 ${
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
                        </div>

                        <div className="h-2 rounded-full bg-border overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              paidInFull ? "bg-emerald-500" : "bg-primary"
                            }`}
                            style={{ width: `${project.paymentPercent}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                          <span>
                            {project.paymentPercent}% paid · {project.paymentCount}{" "}
                            {project.paymentCount === 1 ? "payment" : "payments"} ·{" "}
                            {project.documentCount}{" "}
                            {project.documentCount === 1 ? "doc" : "docs"}
                          </span>
                          {project.dueDate && (
                            <span>Due {formatDateShort(project.dueDate)}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {canManage && (
                          <>
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              onClick={() => openPaymentModalForProject(project)}
                            >
                              Record Payment
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => openDocumentModal("INVOICE", project)}
                            >
                              Invoice
                            </Button>
                            {!paidInFull && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  openDocumentModal("PAYMENT_NOTICE", project)
                                }
                              >
                                Notice
                              </Button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditProjectModal(project)}
                              className="p-1.5 rounded-lg border border-surface-border text-muted-foreground hover:text-foreground hover:bg-surface-muted"
                              title="Edit project"
                              aria-label={`Edit ${project.title}`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>

                      <Link
                        href={`/master/finances/projects/${project.id}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                      >
                        Open Ledger
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PAYMENT HISTORY (Server-Paginated) */}
      {activeTab === "payments" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                fetchPaymentsPage(1, paymentSearch, paymentMethodFilter);
              }}
              className="flex items-center gap-2 flex-1 max-w-lg"
            >
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={paymentSearch}
                  onChange={(e) => setPaymentSearch(e.target.value)}
                  placeholder="Search receipt #, client, service, or M-Pesa ref..."
                  className="w-full rounded-xl border border-surface-border bg-surface pl-10 pr-4 py-2 text-sm text-foreground placeholder:text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
              <Button
                type="submit"
                variant="outline"
                size="sm"
                isLoading={isLoadingPayments}
              >
                Search
              </Button>
            </form>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(["ALL", ...FINANCE_PAYMENT_METHODS] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setPaymentMethodFilter(m);
                    fetchPaymentsPage(1, paymentSearch, m);
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-semibold border whitespace-nowrap transition-colors ${
                    paymentMethodFilter === m
                      ? "bg-primary text-white border-primary"
                      : "bg-surface text-muted-foreground border-surface-border hover:text-foreground"
                  }`}
                >
                  {m === "ALL" ? "All Methods" : FINANCE_PAYMENT_METHOD_LABELS[m]}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface overflow-hidden shadow-xs">
            {paymentsPage.items.length === 0 ? (
              <div className="p-12 text-center space-y-2">
                <Receipt className="h-8 w-8 mx-auto text-muted-foreground" />
                <h3 className="text-sm font-bold text-foreground">
                  No payments found
                </h3>
                <p className="text-xs text-muted-foreground">
                  Record a client payment to keep a permanent audit history and generate an official MegaScript Digital PDF receipt.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[860px]">
                  <thead className="bg-surface-subtle border-b border-border text-[11px] uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Receipt #</th>
                      <th className="px-4 py-3 font-semibold">Date</th>
                      <th className="px-4 py-3 font-semibold">Client &amp; Project</th>
                      <th className="px-4 py-3 font-semibold">Service Paid For</th>
                      <th className="px-4 py-3 font-semibold">Method / Ref</th>
                      <th className="px-4 py-3 font-semibold text-right">Amount Paid</th>
                      <th className="px-4 py-3 font-semibold text-right">Balance After</th>
                      <th className="px-4 py-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {paymentsPage.items.map((pay) => (
                      <tr key={pay.id} className="hover:bg-surface-subtle/40">
                        <td className="px-4 py-3 font-mono font-bold text-foreground">
                          {pay.receiptNumber}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                          {formatDateShort(pay.paidAt)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-foreground">
                            {pay.clientName}
                          </div>
                          <Link
                            href={`/master/finances/projects/${pay.projectId}`}
                            className="text-[11px] text-primary hover:underline"
                          >
                            {pay.projectTitle} ({pay.projectReference})
                          </Link>
                        </td>
                        <td className="px-4 py-3 text-foreground max-w-[200px] truncate">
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
                        <td className="px-4 py-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                          {formatMoney(pay.amountPaid, pay.currency)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono whitespace-nowrap">
                          {pay.balanceAfter <= 0.009 ? (
                            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                              Paid in Full
                            </span>
                          ) : (
                            <span className="text-amber-600 dark:text-amber-400 font-semibold">
                              {formatMoney(pay.balanceAfter, pay.currency)}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {pay.receiptDocumentId && (
                              <>
                                <a
                                  href={`/api/master/finances/documents/${pay.receiptDocumentId}/pdf`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-1.5 rounded-lg border border-surface-border text-foreground hover:bg-surface-muted"
                                  title="Preview Receipt PDF"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </a>
                                <a
                                  href={`/api/master/finances/documents/${pay.receiptDocumentId}/pdf?download=1`}
                                  className="p-1.5 rounded-lg border border-surface-border text-primary hover:bg-primary/10"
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
                                  onClick={() => openEditPaymentModal(pay)}
                                  className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-muted"
                                  title="Edit payment"
                                  aria-label={`Edit payment ${pay.receiptNumber}`}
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
                                  aria-label={`Delete payment ${pay.receiptNumber}`}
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
            {renderPaginationFooter(paymentsPage, isLoadingPayments, (p) =>
              fetchPaymentsPage(p)
            )}
          </div>
        </div>
      )}

      {/* TAB 3: DOCUMENTS (Server-Paginated) */}
      {activeTab === "documents" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                fetchDocumentsPage(1, docSearch, docTypeFilter);
              }}
              className="flex items-center gap-2 flex-1 max-w-lg"
            >
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={docSearch}
                  onChange={(e) => setDocSearch(e.target.value)}
                  placeholder="Search document #, client, or title..."
                  className="w-full rounded-xl border border-surface-border bg-surface pl-10 pr-4 py-2 text-sm text-foreground placeholder:text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
              <Button
                type="submit"
                variant="outline"
                size="sm"
                isLoading={isLoadingDocs}
              >
                Search
              </Button>
            </form>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                {(["ALL", ...FINANCE_DOCUMENT_TYPES] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setDocTypeFilter(t);
                      fetchDocumentsPage(1, docSearch, t);
                    }}
                    className={`px-3 py-1 rounded-full text-xs font-semibold border whitespace-nowrap transition-colors ${
                      docTypeFilter === t
                        ? "bg-primary text-white border-primary"
                        : "bg-surface text-muted-foreground border-surface-border hover:text-foreground"
                    }`}
                  >
                    {t === "ALL" ? "All" : `${FINANCE_DOCUMENT_TYPE_LABELS[t]}s`}
                  </button>
                ))}
              </div>
              {canManage && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => openDocumentModal("RECEIPT")}
                >
                  + Receipt
                </Button>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface overflow-hidden shadow-xs">
            {documentsPage.items.length === 0 ? (
              <div className="p-12 text-center space-y-2">
                <FileText className="h-8 w-8 mx-auto text-muted-foreground" />
                <h3 className="text-sm font-bold text-foreground">
                  No documents found
                </h3>
                <p className="text-xs text-muted-foreground">
                  Generate official MegaScript Digital PDF receipts, invoices, or payment notices from the buttons above.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[900px]">
                  <thead className="bg-surface-subtle border-b border-border text-[11px] uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Document #</th>
                      <th className="px-4 py-3 font-semibold">Type</th>
                      <th className="px-4 py-3 font-semibold">Client &amp; Title</th>
                      <th className="px-4 py-3 font-semibold">Issue / Due</th>
                      <th className="px-4 py-3 font-semibold text-right">Total</th>
                      <th className="px-4 py-3 font-semibold text-right">Balance</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {documentsPage.items.map((doc) => (
                      <tr key={doc.id} className="hover:bg-surface-subtle/40">
                        <td className="px-4 py-3 font-mono font-bold text-foreground">
                          {doc.documentNumber}
                          {doc.projectReference && (
                            <div className="text-[10px] font-normal text-muted-foreground">
                              {doc.projectReference}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={DOC_TYPE_BADGE[doc.type]} size="sm">
                            {FINANCE_DOCUMENT_TYPE_LABELS[doc.type]}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-foreground">
                            {doc.clientName}
                          </div>
                          <div className="text-[11px] text-muted-foreground truncate max-w-[220px]">
                            {doc.title}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                          <div>{formatDateShort(doc.issueDate)}</div>
                          {doc.dueDate && (
                            <div className="text-[10px]">
                              Due {formatDateShort(doc.dueDate)}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-foreground whitespace-nowrap">
                          {formatMoney(doc.totalAmount, doc.currency)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono whitespace-nowrap">
                          {doc.balanceDue <= 0.009 ? (
                            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                              Settled
                            </span>
                          ) : (
                            <span className="text-amber-600 dark:text-amber-400 font-semibold">
                              {formatMoney(doc.balanceDue, doc.currency)}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {canManage ? (
                            <select
                              value={doc.status}
                              onChange={(e) =>
                                handleDocStatusChange(
                                  doc.id,
                                  e.target.value as FinanceDocumentStatusValue,
                                  doc.projectId
                                )
                              }
                              aria-label={`Status for ${doc.documentNumber}`}
                              className="rounded-lg border border-surface-border bg-surface-subtle px-2 py-1 text-[11px] font-semibold text-foreground"
                            >
                              {FINANCE_DOCUMENT_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {FINANCE_DOCUMENT_STATUS_LABELS[s]}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <Badge variant={DOC_STATUS_BADGE[doc.status]} size="sm">
                              {FINANCE_DOCUMENT_STATUS_LABELS[doc.status]}
                            </Badge>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <a
                              href={`/api/master/finances/documents/${doc.id}/pdf`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-surface-border text-foreground hover:bg-surface-muted font-semibold"
                              title="Preview PDF"
                            >
                              <ExternalLink className="h-3 w-3" />
                              View
                            </a>
                            <a
                              href={`/api/master/finances/documents/${doc.id}/pdf?download=1`}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-primary/30 bg-primary/10 text-primary hover:bg-primary/20 font-semibold"
                              title="Download PDF"
                            >
                              <Download className="h-3 w-3" />
                              PDF
                            </a>
                            {canManage && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditDocumentModal(doc)}
                                  className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-muted"
                                  title="Edit document"
                                  aria-label={`Edit document ${doc.documentNumber}`}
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
                                      projectId: doc.projectId,
                                    })
                                  }
                                  className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                                  title="Delete document"
                                  aria-label={`Delete document ${doc.documentNumber}`}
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
            {renderPaginationFooter(documentsPage, isLoadingDocs, (p) =>
              fetchDocumentsPage(p)
            )}
          </div>
        </div>
      )}

      {/* TAB 4: OFFICIAL BILLING PROFILE */}
      {activeTab === "profile" && (
        <form
          onSubmit={handleSaveProfile}
          className="rounded-2xl border border-border bg-surface p-6 shadow-xs space-y-5 max-w-4xl"
        >
          <div className="space-y-1 border-b border-border pb-4">
            <h2 className="text-lg font-bold text-foreground">
              Official MegaScript Digital Billing Profile
            </h2>
            <p className="text-xs text-muted-foreground">
              These details appear automatically on every generated PDF receipt, invoice, and payment notice. Empty fields are cleanly omitted.
            </p>
          </div>

          {bpError && (
            <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-xs font-medium text-destructive">
              {bpError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Business Name"
              value={bpBusinessName}
              onChange={(e) => setBpBusinessName(e.target.value)}
              required
              disabled={!canManage || isMutating}
            />
            <Input
              label="Tagline"
              value={bpTagline}
              onChange={(e) => setBpTagline(e.target.value)}
              disabled={!canManage || isMutating}
            />
            <Input
              label="Billing Email"
              type="email"
              value={bpEmail}
              onChange={(e) => setBpEmail(e.target.value)}
              required
              disabled={!canManage || isMutating}
            />
            <Input
              label="Phone Number"
              placeholder="e.g. +254 7XX XXX XXX"
              value={bpPhone}
              onChange={(e) => setBpPhone(e.target.value)}
              disabled={!canManage || isMutating}
            />
            <Input
              label="Website"
              value={bpWebsite}
              onChange={(e) => setBpWebsite(e.target.value)}
              required
              disabled={!canManage || isMutating}
            />
            <Input
              label="Business Address / City"
              placeholder="e.g. Nairobi, Kenya"
              value={bpAddress}
              onChange={(e) => setBpAddress(e.target.value)}
              disabled={!canManage || isMutating}
            />
            <Input
              label="Tax / KRA PIN"
              placeholder="Optional"
              value={bpTaxPin}
              onChange={(e) => setBpTaxPin(e.target.value)}
              disabled={!canManage || isMutating}
            />
            <Input
              label="Business Registration No."
              placeholder="Optional"
              value={bpRegNo}
              onChange={(e) => setBpRegNo(e.target.value)}
              disabled={!canManage || isMutating}
            />
            <Select
              label="Default Currency"
              value={bpCurrency}
              onChange={(e) => setBpCurrency(e.target.value as FinanceCurrencyValue)}
              options={FINANCE_CURRENCIES.map((c) => ({ value: c, label: c }))}
              disabled={!canManage || isMutating}
            />
            <Input
              label="Default Tax / VAT Rate (%)"
              type="number"
              min="0"
              max="100"
              step="0.1"
              value={bpTaxRate}
              onChange={(e) => setBpTaxRate(e.target.value)}
              disabled={!canManage || isMutating}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Textarea
              label="M-Pesa Payment Details"
              rows={3}
              placeholder={"e.g.\nPaybill / Till No: ...\nAccount Name: MegaScript Digital"}
              value={bpMpesa}
              onChange={(e) => setBpMpesa(e.target.value)}
              helperText="Printed on invoices and payment notices."
              disabled={!canManage || isMutating}
            />
            <Textarea
              label="Bank Account Details"
              rows={3}
              placeholder={"e.g.\nBank: ...\nAccount Name: ...\nAccount No: ..."}
              value={bpBank}
              onChange={(e) => setBpBank(e.target.value)}
              helperText="Printed on invoices and payment notices."
              disabled={!canManage || isMutating}
            />
          </div>

          <Textarea
            label="Default Payment Terms & Footer Note"
            rows={3}
            value={bpTerms}
            onChange={(e) => setBpTerms(e.target.value)}
            disabled={!canManage || isMutating}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Authorized Signatory Name"
              value={bpSignatoryName}
              onChange={(e) => setBpSignatoryName(e.target.value)}
              disabled={!canManage || isMutating}
            />
            <Input
              label="Signatory Title"
              value={bpSignatoryTitle}
              onChange={(e) => setBpSignatoryTitle(e.target.value)}
              disabled={!canManage || isMutating}
            />
          </div>

          {canManage && (
            <div className="flex justify-end pt-3 border-t border-border">
              <Button
                type="submit"
                variant="primary"
                isLoading={isMutating}
                loadingText="Saving..."
              >
                Save Billing Profile
              </Button>
            </div>
          )}
        </form>
      )}

      {/* MODAL: CREATE / EDIT PROJECT RECORD */}
      <Dialog
        isOpen={isProjectModalOpen}
        onClose={() => !isMutating && setIsProjectModalOpen(false)}
        title={editingProjectId ? "Edit Project Record" : "New Client Project Record"}
        description="Track total fee, client details, delivery status, payments, and standing balances."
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
              label="Project Title"
              placeholder="e.g. Acme Dental Website"
              value={projTitle}
              onChange={(e) => setProjTitle(e.target.value)}
              required
              disabled={isMutating}
            />
            <Select
              label="Service"
              value={projService}
              onChange={(e) => setProjService(e.target.value)}
              options={services.map((s) => ({ value: s, label: s }))}
              disabled={isMutating}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Client Name"
              placeholder="e.g. Dr. Jane Doe"
              value={projClientName}
              onChange={(e) => setProjClientName(e.target.value)}
              required
              disabled={isMutating}
            />
            <Input
              label="Client Company / Organization"
              placeholder="Optional"
              value={projClientCompany}
              onChange={(e) => setProjClientCompany(e.target.value)}
              disabled={isMutating}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Client Email"
              type="email"
              placeholder="client@example.com"
              value={projClientEmail}
              onChange={(e) => setProjClientEmail(e.target.value)}
              disabled={isMutating}
            />
            <Input
              label="Client Phone"
              placeholder="+254 7XX XXX XXX"
              value={projClientPhone}
              onChange={(e) => setProjClientPhone(e.target.value)}
              disabled={isMutating}
            />
          </div>

          <Input
            label="Client Address"
            placeholder="Optional"
            value={projClientAddress}
            onChange={(e) => setProjClientAddress(e.target.value)}
            disabled={isMutating}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Total Agreed Fee"
              type="number"
              min="0"
              step="0.01"
              placeholder="45000"
              value={projTotalAmount}
              onChange={(e) => setProjTotalAmount(e.target.value)}
              required
              disabled={isMutating}
            />
            <Select
              label="Currency"
              value={projCurrency}
              onChange={(e) =>
                setProjCurrency(e.target.value as FinanceCurrencyValue)
              }
              options={FINANCE_CURRENCIES.map((c) => ({ value: c, label: c }))}
              disabled={isMutating}
            />
            <Select
              label="Project Status"
              value={projStatus}
              onChange={(e) =>
                setProjStatus(e.target.value as FinanceProjectStatusValue)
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
              value={projStartDate}
              onChange={(e) => setProjStartDate(e.target.value)}
              disabled={isMutating}
            />
            <Input
              label="Target Due Date"
              type="date"
              value={projDueDate}
              onChange={(e) => setProjDueDate(e.target.value)}
              disabled={isMutating}
            />
          </div>

          <Textarea
            label="Project Notes"
            rows={2}
            value={projNotes}
            onChange={(e) => setProjNotes(e.target.value)}
            disabled={isMutating}
          />

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsProjectModalOpen(false)}
              disabled={isMutating}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={isMutating}
              loadingText="Saving..."
            >
              {editingProjectId ? "Save Changes" : "Create Project Record"}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* MODAL: RECORD / EDIT PAYMENT */}
      <Dialog
        isOpen={isPaymentModalOpen}
        onClose={() => !isMutating && setIsPaymentModalOpen(false)}
        title={
          editingPayment
            ? `Edit Payment ${editingPayment.receiptNumber}`
            : "Record Client Payment & Issue Receipt"
        }
        description={
          editingPayment
            ? "Updating this payment recalculates chronological standing balances and syncs its linked receipt PDF."
            : "Log what was paid, the payment method, and automatically calculate the remaining standing balance."
        }
        maxWidth="lg"
      >
        <form onSubmit={handleSavePayment} className="space-y-4">
          {payError && (
            <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-xs font-medium text-destructive">
              {payError}
            </div>
          )}

          {!editingPayment && (
            <>
              <Select
                label="Client Project"
                value={payProjectId}
                onChange={(e) => {
                  const p = projects.find((x) => x.id === e.target.value);
                  setPayProjectId(e.target.value);
                  if (p) {
                    setPayAmount(
                      p.balanceRemaining > 0 ? String(p.balanceRemaining) : ""
                    );
                    setPayServiceDesc(`${p.serviceName} - ${p.title}`);
                  }
                }}
                options={projects.map((p) => ({
                  value: p.id,
                  label: `${p.referenceCode} — ${p.clientName} (${p.title}) [Bal: ${formatMoney(
                    p.balanceRemaining,
                    p.currency
                  )}]`,
                }))}
                required
                disabled={isMutating}
              />

              {selectedPayProject && (
                <div className="grid grid-cols-3 gap-3 rounded-xl bg-surface-subtle border border-surface-border p-3 text-xs">
                  <div>
                    <div className="text-[10px] uppercase font-semibold text-muted-foreground">
                      Total Fee
                    </div>
                    <div className="font-mono font-bold text-foreground mt-0.5">
                      {formatMoney(
                        selectedPayProject.totalAmount,
                        selectedPayProject.currency
                      )}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase font-semibold text-muted-foreground">
                      Current Balance
                    </div>
                    <div className="font-mono font-bold text-amber-600 dark:text-amber-400 mt-0.5">
                      {formatMoney(
                        selectedPayProject.balanceRemaining,
                        selectedPayProject.currency
                      )}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase font-semibold text-muted-foreground">
                      New Standing Balance
                    </div>
                    <div className="font-mono font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                      {previewNewBalance !== null && previewNewBalance <= 0.009
                        ? "PAID IN FULL"
                        : formatMoney(
                            previewNewBalance ?? 0,
                            selectedPayProject.currency
                          )}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label={`Amount Paid (${
                editingPayment?.currency ?? selectedPayProject?.currency ?? "KES"
              })`}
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
              label="Transaction Reference (M-Pesa / Bank Ref)"
              placeholder="e.g. SJK98765XY"
              value={payReference}
              onChange={(e) => setPayReference(e.target.value)}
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
            label="Service Being Paid For"
            placeholder="e.g. Deposit payment for Website Development & SEO"
            value={payServiceDesc}
            onChange={(e) => setPayServiceDesc(e.target.value)}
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
              label="Notes (optional)"
              placeholder="Appears on the receipt PDF"
              value={payNotes}
              onChange={(e) => setPayNotes(e.target.value)}
              disabled={isMutating}
            />
          </div>

          {!editingPayment && (
            <label className="flex items-center gap-2.5 p-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 text-xs font-medium text-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={payGenerateReceipt}
                onChange={(e) => setPayGenerateReceipt(e.target.checked)}
                className="h-4 w-4 rounded border-border text-emerald-600"
                disabled={isMutating}
              />
              <span>
                Automatically generate an official MegaScript Digital PDF Receipt
              </span>
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsPaymentModalOpen(false)}
              disabled={isMutating}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={isMutating}
              loadingText="Saving..."
            >
              {editingPayment ? "Save Changes" : "Save Payment & Issue Receipt"}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* MODAL: GENERATE / EDIT OFFICIAL DOCUMENT */}
      <Dialog
        isOpen={isDocModalOpen}
        onClose={() => !isMutating && setIsDocModalOpen(false)}
        title={
          editingDoc
            ? `Edit ${FINANCE_DOCUMENT_TYPE_LABELS[editingDoc.type]} ${editingDoc.documentNumber}`
            : `Generate Official ${FINANCE_DOCUMENT_TYPE_LABELS[docType]}`
        }
        description="Build or refine an itemized MegaScript Digital PDF document ready to preview or download."
        maxWidth="xl"
      >
        <form onSubmit={handleSaveDocument} className="space-y-4">
          {docError && (
            <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-xs font-medium text-destructive">
              {docError}
            </div>
          )}

          {editingDoc?.paymentId && (
            <div className="p-3 rounded-xl bg-primary/10 border border-primary/20 text-xs text-foreground flex items-start gap-2">
              <Info className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
              <span>
                This receipt is linked to a payment ledger entry. To keep project balances synced, edit the payment directly in <strong>Payment History</strong>.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Select
              label="Document Type"
              value={docType}
              onChange={(e) => {
                const nextType = e.target.value as FinanceDocumentTypeValue;
                setDocType(nextType);
                setDocStatus(nextType === "RECEIPT" ? "PAID" : "ISSUED");
              }}
              options={FINANCE_DOCUMENT_TYPES.map((t) => ({
                value: t,
                label: FINANCE_DOCUMENT_TYPE_LABELS[t],
              }))}
              disabled={isMutating || Boolean(editingDoc)}
            />
            <Select
              label="Link Project (Optional)"
              value={docProjectId}
              onChange={(e) => {
                const found = projects.find((p) => p.id === e.target.value);
                if (found) {
                  if (!editingDoc) {
                    applyProjectToDocForm(found, docType);
                  } else {
                    setDocProjectId(found.id);
                  }
                } else {
                  setDocProjectId("");
                  setDocRecordInLedger(false);
                }
              }}
              options={[
                { value: "", label: "Standalone (No project link)" },
                ...projects.map((p) => ({
                  value: p.id,
                  label: `${p.referenceCode} — ${p.clientName} (${p.title})`,
                })),
              ]}
              disabled={isMutating}
            />
            <Select
              label="Currency"
              value={docCurrency}
              onChange={(e) =>
                setDocCurrency(e.target.value as FinanceCurrencyValue)
              }
              options={FINANCE_CURRENCIES.map((c) => ({ value: c, label: c }))}
              disabled={isMutating}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Document Subject / Title"
              placeholder="e.g. Website Development & SEO Invoice"
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              required
              disabled={isMutating}
            />
            <Input
              label="Client Name"
              placeholder="e.g. Jane Doe"
              value={docClientName}
              onChange={(e) => setDocClientName(e.target.value)}
              required
              disabled={isMutating}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Client Company"
              placeholder="Optional"
              value={docClientCompany}
              onChange={(e) => setDocClientCompany(e.target.value)}
              disabled={isMutating}
            />
            <Input
              label="Client Email"
              type="email"
              value={docClientEmail}
              onChange={(e) => setDocClientEmail(e.target.value)}
              disabled={isMutating}
            />
            <Input
              label="Client Phone"
              value={docClientPhone}
              onChange={(e) => setDocClientPhone(e.target.value)}
              disabled={isMutating}
            />
          </div>

          {docType === "PAYMENT_NOTICE" && (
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

          {docType === "RECEIPT" && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Select
                  label="Payment Method"
                  value={docPaymentMethod}
                  onChange={(e) =>
                    setDocPaymentMethod(e.target.value as FinancePaymentMethodValue)
                  }
                  options={FINANCE_PAYMENT_METHODS.map((m) => ({
                    value: m,
                    label: FINANCE_PAYMENT_METHOD_LABELS[m],
                  }))}
                  disabled={isMutating}
                />
                <Input
                  label="Transaction Reference"
                  placeholder="e.g. M-Pesa code or Bank ref"
                  value={docPaymentReference}
                  onChange={(e) => setDocPaymentReference(e.target.value)}
                  disabled={isMutating}
                />
              </div>

              {!editingDoc && (
                docProjectId ? (
                  <label className="flex items-start gap-2.5 p-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 text-xs text-foreground cursor-pointer">
                    <input
                      type="checkbox"
                      checked={docRecordInLedger}
                      onChange={(e) => setDocRecordInLedger(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-border text-emerald-600"
                      disabled={isMutating}
                    />
                    <span>
                      <strong>Also record in the project&apos;s payment ledger &amp; update standing balance</strong>{" "}
                      (keeps Payment History and Receipt PDF synced automatically).
                    </span>
                  </label>
                ) : (
                  <p className="text-[11px] text-muted-foreground rounded-xl border border-surface-border bg-surface-subtle/50 px-3 py-2">
                    No project linked — this will be saved as a standalone PDF receipt without changing any project balance.
                  </p>
                )
              )}
            </>
          )}

          {/* Dynamic Line Items */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                Services / Line Items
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
                Add Line Item
              </Button>
            </div>
            <div className="space-y-2">
              {docLineItems.map((item, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-center p-2 rounded-xl border border-surface-border bg-surface-subtle/50"
                >
                  <div className="col-span-12 sm:col-span-6">
                    <input
                      type="text"
                      list="megascript-services-list"
                      placeholder="Service or deliverable description"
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
                      placeholder="Qty"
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
                      placeholder="Unit Price"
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
                      aria-label="Remove line item"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              <datalist id="megascript-services-list">
                {services.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Input
              label="Tax / VAT (%)"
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
              label="Balance Override"
              type="number"
              min="0"
              step="0.01"
              placeholder="Auto"
              value={docBalanceOverride}
              onChange={(e) => setDocBalanceOverride(e.target.value)}
              disabled={isMutating}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl bg-surface-subtle border border-surface-border p-3 text-xs">
            <div>
              <div className="text-[10px] uppercase font-semibold text-muted-foreground">
                Subtotal
              </div>
              <div className="font-mono font-bold text-foreground mt-0.5">
                {formatMoney(docLiveTotals.subtotal, docCurrency)}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase font-semibold text-muted-foreground">
                Tax / Discount
              </div>
              <div className="font-mono font-semibold text-muted-foreground mt-0.5">
                +{formatMoney(docLiveTotals.taxAmount, docCurrency)} / -
                {formatMoney(docLiveTotals.discountAmount, docCurrency)}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase font-semibold text-muted-foreground">
                Total Amount
              </div>
              <div className="font-mono font-bold text-foreground mt-0.5">
                {formatMoney(docLiveTotals.totalAmount, docCurrency)}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase font-semibold text-muted-foreground">
                {docType === "RECEIPT" ? "Standing Balance" : "Balance Due"}
              </div>
              <div className="font-mono font-bold text-primary mt-0.5">
                {formatMoney(docComputedBalance, docCurrency)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Issue Date"
              type="date"
              value={docIssueDate}
              onChange={(e) => setDocIssueDate(e.target.value)}
              disabled={isMutating}
            />
            {docType !== "RECEIPT" && (
              <Input
                label="Due Date"
                type="date"
                value={docDueDate}
                onChange={(e) => setDocDueDate(e.target.value)}
                disabled={isMutating}
              />
            )}
          </div>

          <Textarea
            label="Notes / Instructions"
            rows={2}
            placeholder="Optional message shown on the PDF"
            value={docNotes}
            onChange={(e) => setDocNotes(e.target.value)}
            disabled={isMutating}
          />

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsDocModalOpen(false)}
              disabled={isMutating}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={isMutating}
              loadingText="Saving..."
            >
              {editingDoc ? "Save Document Changes" : "Save & Prepare PDF"}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* MODAL: STYLED DELETE CONFIRMATION */}
      <Dialog
        isOpen={!!confirmDelete}
        onClose={() => !isMutating && setConfirmDelete(null)}
        title={
          confirmDelete?.kind === "payment"
            ? `Delete Payment ${confirmDelete.label}?`
            : `Delete Document ${confirmDelete?.label ?? ""}?`
        }
        description={
          confirmDelete?.kind === "payment"
            ? "This removes the payment record and its linked receipt PDF, then recalculates chronological standing balances for all remaining payments on the project."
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
            onClick={handleExecuteConfirmDelete}
            isLoading={isMutating}
            loadingText="Deleting..."
          >
            {confirmDelete?.kind === "payment"
              ? "Delete Payment"
              : "Delete Document"}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
