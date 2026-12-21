import { Prisma } from "@prisma/client";
import {
  FinanceDocumentStatus,
  FinanceDocumentType,
  FinancePaymentMethod,
  FinanceProjectStatus,
} from "@prisma/client";
import { db } from "@/server/db";
import { logAuditEvent } from "@/server/services/audit";
import {
  CreateFinanceDocumentInput,
  CreateFinanceProjectInput,
  DEFAULT_MEGASCRIPT_SERVICES,
  FinanceLineItemDTO,
  ListFinanceDocumentsQueryInput,
  ListFinancePaymentsQueryInput,
  RecordFinancePaymentInput,
  UpdateFinanceDocumentInput,
  UpdateFinancePaymentInput,
  UpdateFinanceProfileInput,
  UpdateFinanceProjectInput,
  calculateLineItemsTotals,
  computeChronologicalPaymentBalances,
  roundMoney,
} from "@/lib/validations/finances";
import {
  FinanceDocumentPdfInput,
  FinanceProfilePdfData,
} from "@/server/services/finances/pdf";

export interface FinanceProfileDTO extends FinanceProfilePdfData {
  id: string;
  updatedAt: Date;
}

export interface FinanceProjectSummaryDTO {
  id: string;
  referenceCode: string;
  title: string;
  clientName: string;
  clientCompany: string | null;
  clientEmail: string | null;
  clientPhone: string | null;
  clientAddress: string | null;
  serviceName: string;
  status: FinanceProjectStatus;
  currency: string;
  totalAmount: number;
  totalPaid: number;
  balanceRemaining: number;
  paymentPercent: number;
  paymentCount: number;
  documentCount: number;
  startDate: Date | null;
  dueDate: Date | null;
  completedAt: Date | null;
  deployedAt: Date | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface FinancePaymentDTO {
  id: string;
  receiptNumber: string;
  projectId: string;
  projectTitle: string;
  projectReference: string;
  clientName: string;
  clientCompany: string | null;
  amountPaid: number;
  currency: string;
  paymentMethod: FinancePaymentMethod;
  paymentReference: string | null;
  serviceDescription: string;
  balanceBefore: number;
  balanceAfter: number;
  paidAt: Date;
  receivedBy: string | null;
  notes: string | null;
  receiptDocumentId: string | null;
  createdAt: Date;
}

export interface FinanceDocumentDTO {
  id: string;
  documentNumber: string;
  type: FinanceDocumentType;
  status: FinanceDocumentStatus;
  projectId: string | null;
  projectReference: string | null;
  paymentId: string | null;
  clientName: string;
  clientCompany: string | null;
  clientEmail: string | null;
  clientPhone: string | null;
  clientAddress: string | null;
  title: string;
  currency: string;
  lineItems: FinanceLineItemDTO[];
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  amountPaid: number;
  balanceDue: number;
  paymentMethod: FinancePaymentMethod | null;
  paymentReference: string | null;
  issueDate: Date;
  dueDate: Date | null;
  noticeLevel: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface FinanceCurrencyTotal {
  currency: string;
  contracted: number;
  collected: number;
  outstanding: number;
}

export interface PaginatedFinancePaymentsDTO {
  items: FinancePaymentDTO[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface PaginatedFinanceDocumentsDTO {
  items: FinanceDocumentDTO[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface FinanceOverviewDTO {
  profile: FinanceProfileDTO;
  summary: {
    totalsByCurrency: FinanceCurrencyTotal[];
    totalContractedKes: number;
    totalCollectedKes: number;
    totalOutstandingKes: number;
    projectCounts: {
      total: number;
      pending: number;
      inProgress: number;
      completed: number;
      deployed: number;
      onHold: number;
      cancelled: number;
    };
    documentCounts: {
      total: number;
      receipts: number;
      invoices: number;
      notices: number;
    };
  };
  projects: FinanceProjectSummaryDTO[];
  paymentsPage: PaginatedFinancePaymentsDTO;
  documentsPage: PaginatedFinanceDocumentsDTO;
  services: string[];
}

export interface FinanceProjectDetailDTO {
  project: FinanceProjectSummaryDTO;
  payments: FinancePaymentDTO[];
  documents: FinanceDocumentDTO[];
  profile: FinanceProfileDTO;
  services: string[];
}

function normalizeOptional(val?: string | null): string | null {
  if (val === undefined || val === null) return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseOptionalDate(raw?: string | null): Date | null {
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();
  const d = new Date(
    /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? `${trimmed}T00:00:00.000Z` : trimmed
  );
  if (Number.isNaN(d.getTime())) {
    throw new Error("Invalid date supplied.");
  }
  return d;
}

function parseLineItemsJson(raw: Prisma.JsonValue): FinanceLineItemDTO[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => {
    const obj = (item ?? {}) as Record<string, unknown>;
    const quantity = Number(obj.quantity) || 1;
    const unitPrice = Number(obj.unitPrice) || 0;
    const amount = Number.isFinite(Number(obj.amount))
      ? Number(obj.amount)
      : roundMoney(quantity * unitPrice);
    return {
      description: String(obj.description ?? ""),
      quantity,
      unitPrice,
      amount,
    };
  });
}

async function generateSequentialProjectRef(tx: Prisma.TransactionClient): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `PRJ-${year}-`;
  const existing = await tx.financeProject.findMany({
    where: { referenceCode: { startsWith: prefix } },
    select: { referenceCode: true },
  });
  let maxNum = 0;
  for (const row of existing) {
    const suffix = row.referenceCode.slice(prefix.length);
    const num = Number.parseInt(suffix, 10);
    if (Number.isFinite(num) && num > maxNum) maxNum = num;
  }
  return `${prefix}${String(maxNum + 1).padStart(3, "0")}`;
}

async function generateSequentialDocNumber(
  tx: Prisma.TransactionClient,
  type: FinanceDocumentType
): Promise<string> {
  const year = new Date().getFullYear();
  const code =
    type === "RECEIPT" ? "REC" : type === "PAYMENT_NOTICE" ? "NOT" : "INV";
  const prefix = `MSD-${code}-${year}-`;

  const [docRows, payRows] = await Promise.all([
    tx.financeDocument.findMany({
      where: { documentNumber: { startsWith: prefix } },
      select: { documentNumber: true },
    }),
    type === "RECEIPT"
      ? tx.financePayment.findMany({
          where: { receiptNumber: { startsWith: prefix } },
          select: { receiptNumber: true },
        })
      : Promise.resolve([]),
  ]);

  let maxNum = 0;
  for (const row of docRows) {
    const num = Number.parseInt(row.documentNumber.slice(prefix.length), 10);
    if (Number.isFinite(num) && num > maxNum) maxNum = num;
  }
  for (const row of payRows) {
    const num = Number.parseInt(row.receiptNumber.slice(prefix.length), 10);
    if (Number.isFinite(num) && num > maxNum) maxNum = num;
  }

  return `${prefix}${String(maxNum + 1).padStart(4, "0")}`;
}

async function loadServiceOptions(): Promise<string[]> {
  try {
    const services = await db.service.findMany({
      orderBy: { displayOrder: "asc" },
      select: { name: true },
    });
    const merged = new Set<string>(services.map((s) => s.name));
    for (const def of DEFAULT_MEGASCRIPT_SERVICES) merged.add(def);
    return Array.from(merged);
  } catch {
    return [...DEFAULT_MEGASCRIPT_SERVICES];
  }
}

function toDocumentDTO(
  doc: {
    id: string;
    documentNumber: string;
    type: FinanceDocumentType;
    status: FinanceDocumentStatus;
    projectId: string | null;
    project?: { referenceCode: string } | null;
    paymentId: string | null;
    clientName: string;
    clientCompany: string | null;
    clientEmail: string | null;
    clientPhone: string | null;
    clientAddress: string | null;
    title: string;
    currency: string;
    lineItems: Prisma.JsonValue;
    subtotal: number;
    taxRate: number;
    taxAmount: number;
    discountAmount: number;
    totalAmount: number;
    amountPaid: number;
    balanceDue: number;
    paymentMethod: FinancePaymentMethod | null;
    paymentReference: string | null;
    issueDate: Date;
    dueDate: Date | null;
    noticeLevel: string | null;
    notes: string | null;
    createdAt: Date;
    updatedAt: Date;
  }
): FinanceDocumentDTO {
  return {
    id: doc.id,
    documentNumber: doc.documentNumber,
    type: doc.type,
    status: doc.status,
    projectId: doc.projectId,
    projectReference: doc.project?.referenceCode ?? null,
    paymentId: doc.paymentId,
    clientName: doc.clientName,
    clientCompany: doc.clientCompany,
    clientEmail: doc.clientEmail,
    clientPhone: doc.clientPhone,
    clientAddress: doc.clientAddress,
    title: doc.title,
    currency: doc.currency,
    lineItems: parseLineItemsJson(doc.lineItems),
    subtotal: doc.subtotal,
    taxRate: doc.taxRate,
    taxAmount: doc.taxAmount,
    discountAmount: doc.discountAmount,
    totalAmount: doc.totalAmount,
    amountPaid: doc.amountPaid,
    balanceDue: doc.balanceDue,
    paymentMethod: doc.paymentMethod,
    paymentReference: doc.paymentReference,
    issueDate: doc.issueDate,
    dueDate: doc.dueDate,
    noticeLevel: doc.noticeLevel,
    notes: doc.notes,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

/**
 * Loads the singleton FinanceProfile, initializing it from SiteSettings if absent.
 */
export async function getFinanceProfile(): Promise<FinanceProfileDTO> {
  const existing = await db.financeProfile.findUnique({
    where: { id: "singleton" },
  });
  if (existing) return existing;

  const site = await db.siteSettings
    .findUnique({ where: { id: "singleton" } })
    .catch(() => null);

  return db.financeProfile.upsert({
    where: { id: "singleton" },
    update: {},
    create: {
      id: "singleton",
      businessName: site?.brandName?.trim() || "MegaScript Digital",
      tagline: "Web, Mobile & Digital Business Systems",
      email: site?.publicEmail?.trim() || "info@megascriptdigital.co.ke",
      phone: site?.phone?.trim() || null,
      website: "https://megascriptdigital.co.ke",
      address: site?.location?.trim() || null,
      defaultCurrency: "KES",
      defaultTaxRate: 0,
      paymentTerms:
        "Thank you for choosing MegaScript Digital. Please quote the document number when making payment.",
      signatoryName: "MegaScript Digital Billing",
      signatoryTitle: "Authorized Signatory",
    },
  });
}

/**
 * Updates the official billing profile rendered on MegaScript Digital PDFs.
 */
export async function updateFinanceProfile(
  input: UpdateFinanceProfileInput,
  actorId: string
): Promise<FinanceProfileDTO> {
  const updated = await db.financeProfile.upsert({
    where: { id: "singleton" },
    update: {
      businessName: input.businessName.trim(),
      tagline: normalizeOptional(input.tagline),
      email: input.email.trim(),
      phone: normalizeOptional(input.phone),
      website: input.website.trim(),
      address: normalizeOptional(input.address),
      taxPin: normalizeOptional(input.taxPin),
      registrationNo: normalizeOptional(input.registrationNo),
      defaultCurrency: input.defaultCurrency,
      defaultTaxRate: input.defaultTaxRate,
      mpesaDetails: normalizeOptional(input.mpesaDetails),
      bankDetails: normalizeOptional(input.bankDetails),
      paymentTerms: normalizeOptional(input.paymentTerms),
      signatoryName: normalizeOptional(input.signatoryName),
      signatoryTitle: normalizeOptional(input.signatoryTitle),
      updatedById: actorId,
    },
    create: {
      id: "singleton",
      businessName: input.businessName.trim(),
      tagline: normalizeOptional(input.tagline),
      email: input.email.trim(),
      phone: normalizeOptional(input.phone),
      website: input.website.trim(),
      address: normalizeOptional(input.address),
      taxPin: normalizeOptional(input.taxPin),
      registrationNo: normalizeOptional(input.registrationNo),
      defaultCurrency: input.defaultCurrency,
      defaultTaxRate: input.defaultTaxRate,
      mpesaDetails: normalizeOptional(input.mpesaDetails),
      bankDetails: normalizeOptional(input.bankDetails),
      paymentTerms: normalizeOptional(input.paymentTerms),
      signatoryName: normalizeOptional(input.signatoryName),
      signatoryTitle: normalizeOptional(input.signatoryTitle),
      updatedById: actorId,
    },
  });

  await logAuditEvent({
    actorId,
    action: "FINANCE_PROFILE_UPDATED",
    targetType: "FINANCE_PROFILE",
    targetId: updated.id,
    metadata: { businessName: updated.businessName },
  });

  return updated;
}

/**
 * Recomputes chronological balanceBefore/balanceAfter snapshots for every payment on a project
 * and keeps linked receipt document balanceDue values perfectly in sync.
 */
async function recalculateProjectPaymentBalances(
  tx: Prisma.TransactionClient,
  projectId: string
): Promise<{
  totalPaid: number;
  balanceRemaining: number;
  balancesById: Map<string, { balanceBefore: number; balanceAfter: number }>;
}> {
  const project = await tx.financeProject.findUnique({
    where: { id: projectId },
    select: {
      totalAmount: true,
      payments: {
        select: {
          id: true,
          amountPaid: true,
          paidAt: true,
          createdAt: true,
          balanceBefore: true,
          balanceAfter: true,
          receiptDocument: { select: { id: true, balanceDue: true } },
        },
      },
    },
  });

  if (!project) {
    return { totalPaid: 0, balanceRemaining: 0, balancesById: new Map() };
  }

  const computed = computeChronologicalPaymentBalances(
    project.totalAmount,
    project.payments
  );
  const byId = new Map(project.payments.map((p) => [p.id, p]));

  const updates: Array<Promise<unknown>> = [];
  const balancesById = new Map<string, { balanceBefore: number; balanceAfter: number }>();

  for (const row of computed) {
    balancesById.set(row.id, {
      balanceBefore: row.balanceBefore,
      balanceAfter: row.balanceAfter,
    });
    const existing = byId.get(row.id);
    if (!existing) continue;

    if (
      existing.balanceBefore !== row.balanceBefore ||
      existing.balanceAfter !== row.balanceAfter
    ) {
      updates.push(
        tx.financePayment.update({
          where: { id: row.id },
          data: {
            balanceBefore: row.balanceBefore,
            balanceAfter: row.balanceAfter,
          },
        })
      );
    }

    if (
      existing.receiptDocument &&
      existing.receiptDocument.balanceDue !== row.balanceAfter
    ) {
      updates.push(
        tx.financeDocument.update({
          where: { id: existing.receiptDocument.id },
          data: { balanceDue: row.balanceAfter },
        })
      );
    }
  }

  if (updates.length > 0) {
    await Promise.all(updates);
  }

  const totalPaid = roundMoney(
    project.payments.reduce((sum, p) => sum + p.amountPaid, 0)
  );
  const balanceRemaining = roundMoney(Math.max(0, project.totalAmount - totalPaid));
  return { totalPaid, balanceRemaining, balancesById };
}

/**
 * Queries a paginated, filtered slice of recorded client payments.
 */
export async function listFinancePaymentsPage(
  params: Partial<ListFinancePaymentsQueryInput> = {}
): Promise<PaginatedFinancePaymentsDTO> {
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = Math.min(100, Math.max(5, Number(params.pageSize) || 20));
  const search = params.search?.trim() || "";
  const method = params.method && params.method !== "ALL" ? params.method : undefined;

  const where: Prisma.FinancePaymentWhereInput = {
    ...(method ? { paymentMethod: method as FinancePaymentMethod } : {}),
    ...(search
      ? {
          OR: [
            { receiptNumber: { contains: search, mode: "insensitive" } },
            { serviceDescription: { contains: search, mode: "insensitive" } },
            { paymentReference: { contains: search, mode: "insensitive" } },
            { project: { title: { contains: search, mode: "insensitive" } } },
            { project: { referenceCode: { contains: search, mode: "insensitive" } } },
            { project: { clientName: { contains: search, mode: "insensitive" } } },
            { project: { clientCompany: { contains: search, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [totalCount, rows] = await Promise.all([
    db.financePayment.count({ where }),
    db.financePayment.findMany({
      where,
      include: {
        project: {
          select: {
            title: true,
            referenceCode: true,
            clientName: true,
            clientCompany: true,
          },
        },
        receiptDocument: { select: { id: true } },
      },
      orderBy: [{ paidAt: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return {
    items: rows.map((pay) => ({
      id: pay.id,
      receiptNumber: pay.receiptNumber,
      projectId: pay.projectId,
      projectTitle: pay.project.title,
      projectReference: pay.project.referenceCode,
      clientName: pay.project.clientName,
      clientCompany: pay.project.clientCompany,
      amountPaid: pay.amountPaid,
      currency: pay.currency,
      paymentMethod: pay.paymentMethod,
      paymentReference: pay.paymentReference,
      serviceDescription: pay.serviceDescription,
      balanceBefore: pay.balanceBefore,
      balanceAfter: pay.balanceAfter,
      paidAt: pay.paidAt,
      receivedBy: pay.receivedBy,
      notes: pay.notes,
      receiptDocumentId: pay.receiptDocument?.id ?? null,
      createdAt: pay.createdAt,
    })),
    totalCount,
    page: Math.min(page, totalPages),
    pageSize,
    totalPages,
  };
}

/**
 * Queries a paginated, filtered slice of issued finance documents (receipts, invoices, notices).
 */
export async function listFinanceDocumentsPage(
  params: Partial<ListFinanceDocumentsQueryInput> = {}
): Promise<PaginatedFinanceDocumentsDTO> {
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = Math.min(100, Math.max(5, Number(params.pageSize) || 20));
  const search = params.search?.trim() || "";
  const type = params.type && params.type !== "ALL" ? params.type : undefined;

  const where: Prisma.FinanceDocumentWhereInput = {
    ...(type ? { type: type as FinanceDocumentType } : {}),
    ...(search
      ? {
          OR: [
            { documentNumber: { contains: search, mode: "insensitive" } },
            { clientName: { contains: search, mode: "insensitive" } },
            { clientCompany: { contains: search, mode: "insensitive" } },
            { title: { contains: search, mode: "insensitive" } },
            { project: { referenceCode: { contains: search, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [totalCount, rows] = await Promise.all([
    db.financeDocument.count({ where }),
    db.financeDocument.findMany({
      where,
      include: {
        project: { select: { referenceCode: true } },
      },
      orderBy: [{ issueDate: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return {
    items: rows.map(toDocumentDTO),
    totalCount,
    page: Math.min(page, totalPages),
    pageSize,
    totalPages,
  };
}

/**
 * Loads the complete Finances & Records overview dashboard dataset.
 */
export async function getFinanceOverview(): Promise<FinanceOverviewDTO> {
  const [profile, rawProjects, paymentsPage, documentsPage, docGroups, services] =
    await Promise.all([
      getFinanceProfile(),
      db.financeProject.findMany({
        include: {
          payments: { select: { amountPaid: true } },
          _count: { select: { documents: true } },
        },
        orderBy: [{ updatedAt: "desc" }],
      }),
      listFinancePaymentsPage({ page: 1, pageSize: 20 }),
      listFinanceDocumentsPage({ page: 1, pageSize: 20 }),
      db.financeDocument.groupBy({
        by: ["type"],
        _count: { _all: true },
      }),
      loadServiceOptions(),
    ]);

  const currencyMap = new Map<string, FinanceCurrencyTotal>();
  const projectCounts = {
    total: rawProjects.length,
    pending: 0,
    inProgress: 0,
    completed: 0,
    deployed: 0,
    onHold: 0,
    cancelled: 0,
  };

  const projects: FinanceProjectSummaryDTO[] = rawProjects.map((p) => {
    const totalPaid = roundMoney(p.payments.reduce((sum, pay) => sum + pay.amountPaid, 0));
    const balanceRemaining = roundMoney(Math.max(0, p.totalAmount - totalPaid));
    const paymentPercent =
      p.totalAmount > 0 ? Math.min(100, Math.round((totalPaid / p.totalAmount) * 100)) : 100;

    if (p.status === "PENDING") projectCounts.pending++;
    else if (p.status === "IN_PROGRESS") projectCounts.inProgress++;
    else if (p.status === "COMPLETED") projectCounts.completed++;
    else if (p.status === "DEPLOYED") projectCounts.deployed++;
    else if (p.status === "ON_HOLD") projectCounts.onHold++;
    else if (p.status === "CANCELLED") projectCounts.cancelled++;

    if (p.status !== "CANCELLED") {
      const code = p.currency.toUpperCase();
      const bucket = currencyMap.get(code) ?? {
        currency: code,
        contracted: 0,
        collected: 0,
        outstanding: 0,
      };
      bucket.contracted = roundMoney(bucket.contracted + p.totalAmount);
      bucket.collected = roundMoney(bucket.collected + totalPaid);
      bucket.outstanding = roundMoney(bucket.outstanding + balanceRemaining);
      currencyMap.set(code, bucket);
    }

    return {
      id: p.id,
      referenceCode: p.referenceCode,
      title: p.title,
      clientName: p.clientName,
      clientCompany: p.clientCompany,
      clientEmail: p.clientEmail,
      clientPhone: p.clientPhone,
      clientAddress: p.clientAddress,
      serviceName: p.serviceName,
      status: p.status,
      currency: p.currency,
      totalAmount: p.totalAmount,
      totalPaid,
      balanceRemaining,
      paymentPercent,
      paymentCount: p.payments.length,
      documentCount: p._count.documents,
      startDate: p.startDate,
      dueDate: p.dueDate,
      completedAt: p.completedAt,
      deployedAt: p.deployedAt,
      notes: p.notes,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    };
  });

  const kesTotals = currencyMap.get("KES") ?? {
    currency: "KES",
    contracted: 0,
    collected: 0,
    outstanding: 0,
  };

  const countByType = (t: FinanceDocumentType) =>
    docGroups.find((g) => g.type === t)?._count._all ?? 0;

  const receipts = countByType("RECEIPT");
  const invoices = countByType("INVOICE");
  const notices = countByType("PAYMENT_NOTICE");

  return {
    profile,
    summary: {
      totalsByCurrency: Array.from(currencyMap.values()),
      totalContractedKes: kesTotals.contracted,
      totalCollectedKes: kesTotals.collected,
      totalOutstandingKes: kesTotals.outstanding,
      projectCounts,
      documentCounts: {
        total: receipts + invoices + notices,
        receipts,
        invoices,
        notices,
      },
    },
    projects,
    paymentsPage,
    documentsPage,
    services,
  };
}

/**
 * Loads a single financial project ledger with its complete payment and document history.
 */
export async function getFinanceProjectById(
  projectId: string
): Promise<FinanceProjectDetailDTO | null> {
  const [raw, profile, services] = await Promise.all([
    db.financeProject.findUnique({
      where: { id: projectId },
      include: {
        payments: {
          include: { receiptDocument: { select: { id: true } } },
          orderBy: [{ paidAt: "desc" }, { createdAt: "desc" }],
        },
        documents: {
          include: { project: { select: { referenceCode: true } } },
          orderBy: [{ issueDate: "desc" }, { createdAt: "desc" }],
        },
      },
    }),
    getFinanceProfile(),
    loadServiceOptions(),
  ]);

  if (!raw) return null;

  const totalPaid = roundMoney(raw.payments.reduce((sum, p) => sum + p.amountPaid, 0));
  const balanceRemaining = roundMoney(Math.max(0, raw.totalAmount - totalPaid));
  const paymentPercent =
    raw.totalAmount > 0 ? Math.min(100, Math.round((totalPaid / raw.totalAmount) * 100)) : 100;

  return {
    project: {
      id: raw.id,
      referenceCode: raw.referenceCode,
      title: raw.title,
      clientName: raw.clientName,
      clientCompany: raw.clientCompany,
      clientEmail: raw.clientEmail,
      clientPhone: raw.clientPhone,
      clientAddress: raw.clientAddress,
      serviceName: raw.serviceName,
      status: raw.status,
      currency: raw.currency,
      totalAmount: raw.totalAmount,
      totalPaid,
      balanceRemaining,
      paymentPercent,
      paymentCount: raw.payments.length,
      documentCount: raw.documents.length,
      startDate: raw.startDate,
      dueDate: raw.dueDate,
      completedAt: raw.completedAt,
      deployedAt: raw.deployedAt,
      notes: raw.notes,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    },
    payments: raw.payments.map((pay) => ({
      id: pay.id,
      receiptNumber: pay.receiptNumber,
      projectId: raw.id,
      projectTitle: raw.title,
      projectReference: raw.referenceCode,
      clientName: raw.clientName,
      clientCompany: raw.clientCompany,
      amountPaid: pay.amountPaid,
      currency: pay.currency,
      paymentMethod: pay.paymentMethod,
      paymentReference: pay.paymentReference,
      serviceDescription: pay.serviceDescription,
      balanceBefore: pay.balanceBefore,
      balanceAfter: pay.balanceAfter,
      paidAt: pay.paidAt,
      receivedBy: pay.receivedBy,
      notes: pay.notes,
      receiptDocumentId: pay.receiptDocument?.id ?? null,
      createdAt: pay.createdAt,
    })),
    documents: raw.documents.map(toDocumentDTO),
    profile,
    services,
  };
}

/**
 * Creates a new client financial project record with a sequential reference code.
 */
export async function createFinanceProject(
  input: CreateFinanceProjectInput,
  actorId: string
): Promise<FinanceProjectSummaryDTO> {
  const created = await db.$transaction(async (tx) => {
    const referenceCode = await generateSequentialProjectRef(tx);
    const status = input.status as FinanceProjectStatus;
    const now = new Date();
    return tx.financeProject.create({
      data: {
        referenceCode,
        title: input.title.trim(),
        clientName: input.clientName.trim(),
        clientCompany: normalizeOptional(input.clientCompany),
        clientEmail: normalizeOptional(input.clientEmail),
        clientPhone: normalizeOptional(input.clientPhone),
        clientAddress: normalizeOptional(input.clientAddress),
        serviceName: input.serviceName.trim(),
        status,
        currency: input.currency,
        totalAmount: roundMoney(input.totalAmount),
        startDate: parseOptionalDate(input.startDate),
        dueDate: parseOptionalDate(input.dueDate),
        completedAt: status === "COMPLETED" ? now : null,
        deployedAt: status === "DEPLOYED" ? now : null,
        notes: normalizeOptional(input.notes),
        createdById: actorId,
      },
    });
  });

  await logAuditEvent({
    actorId,
    action: "FINANCE_PROJECT_CREATED",
    targetType: "FINANCE_PROJECT",
    targetId: created.id,
    metadata: {
      referenceCode: created.referenceCode,
      clientName: created.clientName,
      totalAmount: created.totalAmount,
      currency: created.currency,
    },
  });

  return {
    id: created.id,
    referenceCode: created.referenceCode,
    title: created.title,
    clientName: created.clientName,
    clientCompany: created.clientCompany,
    clientEmail: created.clientEmail,
    clientPhone: created.clientPhone,
    clientAddress: created.clientAddress,
    serviceName: created.serviceName,
    status: created.status,
    currency: created.currency,
    totalAmount: created.totalAmount,
    totalPaid: 0,
    balanceRemaining: created.totalAmount,
    paymentPercent: created.totalAmount > 0 ? 0 : 100,
    paymentCount: 0,
    documentCount: 0,
    startDate: created.startDate,
    dueDate: created.dueDate,
    completedAt: created.completedAt,
    deployedAt: created.deployedAt,
    notes: created.notes,
    createdAt: created.createdAt,
    updatedAt: created.updatedAt,
  };
}

/**
 * Updates an existing financial project record.
 */
export async function updateFinanceProject(
  projectId: string,
  input: UpdateFinanceProjectInput,
  actorId: string
): Promise<void> {
  const existing = await db.financeProject.findUnique({
    where: { id: projectId },
    select: {
      id: true,
      status: true,
      totalAmount: true,
      completedAt: true,
      deployedAt: true,
    },
  });
  if (!existing) throw new Error("Project record not found.");

  const nextStatus = input.status as FinanceProjectStatus;
  const nextTotalAmount = roundMoney(input.totalAmount);
  const now = new Date();

  const updated = await db.$transaction(async (tx) => {
    const row = await tx.financeProject.update({
      where: { id: projectId },
      data: {
        title: input.title.trim(),
        clientName: input.clientName.trim(),
        clientCompany: normalizeOptional(input.clientCompany),
        clientEmail: normalizeOptional(input.clientEmail),
        clientPhone: normalizeOptional(input.clientPhone),
        clientAddress: normalizeOptional(input.clientAddress),
        serviceName: input.serviceName.trim(),
        status: nextStatus,
        currency: input.currency,
        totalAmount: nextTotalAmount,
        startDate: parseOptionalDate(input.startDate),
        dueDate: parseOptionalDate(input.dueDate),
        completedAt:
          nextStatus === "COMPLETED" && !existing.completedAt
            ? now
            : existing.completedAt,
        deployedAt:
          nextStatus === "DEPLOYED" && !existing.deployedAt
            ? now
            : existing.deployedAt,
        notes: normalizeOptional(input.notes),
      },
    });

    if (nextTotalAmount !== existing.totalAmount) {
      await recalculateProjectPaymentBalances(tx, projectId);
    }

    return row;
  }, { maxWait: 10000, timeout: 25000 });

  await logAuditEvent({
    actorId,
    action: "FINANCE_PROJECT_UPDATED",
    targetType: "FINANCE_PROJECT",
    targetId: updated.id,
    metadata: { title: updated.title, status: updated.status },
  });
}

/**
 * Quickly transitions a project's delivery status (e.g. Pending -> Completed -> Deployed).
 */
export async function updateFinanceProjectStatus(
  projectId: string,
  status: FinanceProjectStatus,
  actorId: string
): Promise<void> {
  const existing = await db.financeProject.findUnique({
    where: { id: projectId },
    select: { id: true, referenceCode: true, completedAt: true, deployedAt: true },
  });
  if (!existing) throw new Error("Project record not found.");

  const now = new Date();
  await db.financeProject.update({
    where: { id: projectId },
    data: {
      status,
      completedAt:
        status === "COMPLETED" && !existing.completedAt
          ? now
          : existing.completedAt,
      deployedAt:
        status === "DEPLOYED" && !existing.deployedAt
          ? now
          : existing.deployedAt,
    },
  });

  await logAuditEvent({
    actorId,
    action: "FINANCE_PROJECT_STATUS_UPDATED",
    targetType: "FINANCE_PROJECT",
    targetId: projectId,
    metadata: { referenceCode: existing.referenceCode, status },
  });
}

/**
 * Deletes a financial project record and cascades to its payments (documents retain null projectId).
 */
export async function deleteFinanceProject(
  projectId: string,
  actorId: string
): Promise<void> {
  const existing = await db.financeProject.findUnique({
    where: { id: projectId },
    select: { id: true, referenceCode: true, title: true },
  });
  if (!existing) throw new Error("Project record not found.");

  await db.financeProject.delete({ where: { id: projectId } });

  await logAuditEvent({
    actorId,
    action: "FINANCE_PROJECT_DELETED",
    targetType: "FINANCE_PROJECT",
    targetId: projectId,
    metadata: { referenceCode: existing.referenceCode, title: existing.title },
  });
}

/**
 * Records a client payment against a project, calculates balanceBefore/balanceAfter,
 * and optionally issues an official linked RECEIPT document ready for PDF download.
 */
export async function recordFinancePayment(
  input: RecordFinancePaymentInput,
  actorId: string
): Promise<{
  paymentId: string;
  receiptNumber: string;
  receiptDocumentId: string | null;
  balanceAfter: number;
}> {
  const paidAt = parseOptionalDate(input.paidAt) ?? new Date();
  const amountPaid = roundMoney(input.amountPaid);

  const result = await db.$transaction(async (tx) => {
    const project = await tx.financeProject.findUnique({
      where: { id: input.projectId },
      include: { payments: { select: { amountPaid: true } } },
    });
    if (!project) throw new Error("Selected project record not found.");

    const paidSoFar = roundMoney(
      project.payments.reduce((sum, p) => sum + p.amountPaid, 0)
    );
    const balanceBefore = roundMoney(Math.max(0, project.totalAmount - paidSoFar));
    const balanceAfter = roundMoney(Math.max(0, balanceBefore - amountPaid));

    const receiptNumber = await generateSequentialDocNumber(tx, "RECEIPT");

    const payment = await tx.financePayment.create({
      data: {
        receiptNumber,
        projectId: project.id,
        amountPaid,
        currency: project.currency,
        paymentMethod: input.paymentMethod as FinancePaymentMethod,
        paymentReference: normalizeOptional(input.paymentReference),
        serviceDescription: input.serviceDescription.trim(),
        balanceBefore,
        balanceAfter,
        paidAt,
        receivedBy: normalizeOptional(input.receivedBy),
        notes: normalizeOptional(input.notes),
        recordedById: actorId,
      },
    });

    let receiptDocumentId: string | null = null;
    if (input.generateReceipt) {
      const lineItems: FinanceLineItemDTO[] = [
        {
          description: input.serviceDescription.trim(),
          quantity: 1,
          unitPrice: amountPaid,
          amount: amountPaid,
        },
      ];
      const receiptDoc = await tx.financeDocument.create({
        data: {
          documentNumber: receiptNumber,
          type: "RECEIPT",
          status: "PAID",
          projectId: project.id,
          paymentId: payment.id,
          clientName: project.clientName,
          clientCompany: project.clientCompany,
          clientEmail: project.clientEmail,
          clientPhone: project.clientPhone,
          clientAddress: project.clientAddress,
          title: project.title,
          currency: project.currency,
          lineItems: lineItems as unknown as Prisma.InputJsonValue,
          subtotal: amountPaid,
          taxRate: 0,
          taxAmount: 0,
          discountAmount: 0,
          totalAmount: amountPaid,
          amountPaid,
          balanceDue: balanceAfter,
          paymentMethod: input.paymentMethod as FinancePaymentMethod,
          paymentReference: normalizeOptional(input.paymentReference),
          issueDate: paidAt,
          notes: normalizeOptional(input.notes),
          createdById: actorId,
        },
      });
      receiptDocumentId = receiptDoc.id;
    }

    await tx.financeProject.update({
      where: { id: project.id },
      data: { updatedAt: new Date() },
    });

    // Keep chronological balance snapshots accurate even for backdated entries
    const { balanceRemaining, balancesById } = await recalculateProjectPaymentBalances(
      tx,
      project.id
    );

    return {
      paymentId: payment.id,
      receiptNumber,
      receiptDocumentId,
      balanceAfter: balancesById.get(payment.id)?.balanceAfter ?? balanceRemaining,
      projectRef: project.referenceCode,
      currency: project.currency,
    };
  }, { maxWait: 10000, timeout: 25000 });

  await logAuditEvent({
    actorId,
    action: "FINANCE_PAYMENT_RECORDED",
    targetType: "FINANCE_PAYMENT",
    targetId: result.paymentId,
    metadata: {
      receiptNumber: result.receiptNumber,
      projectReference: result.projectRef,
      amountPaid,
      currency: result.currency,
      paymentMethod: input.paymentMethod,
      balanceAfter: result.balanceAfter,
    },
  });

  return {
    paymentId: result.paymentId,
    receiptNumber: result.receiptNumber,
    receiptDocumentId: result.receiptDocumentId,
    balanceAfter: result.balanceAfter,
  };
}

/**
 * Updates an existing payment in place, syncs its linked receipt document,
 * and recalculates chronological balance snapshots across the whole project.
 */
export async function updateFinancePayment(
  paymentId: string,
  input: UpdateFinancePaymentInput,
  actorId: string
): Promise<{ projectId: string; balanceAfter: number }> {
  const paidAt = parseOptionalDate(input.paidAt) ?? new Date();
  const amountPaid = roundMoney(input.amountPaid);

  const result = await db.$transaction(async (tx) => {
    const existing = await tx.financePayment.findUnique({
      where: { id: paymentId },
      include: { receiptDocument: { select: { id: true } } },
    });
    if (!existing) throw new Error("Payment record not found.");

    await tx.financePayment.update({
      where: { id: paymentId },
      data: {
        amountPaid,
        paymentMethod: input.paymentMethod as FinancePaymentMethod,
        paymentReference: normalizeOptional(input.paymentReference),
        serviceDescription: input.serviceDescription.trim(),
        paidAt,
        receivedBy: normalizeOptional(input.receivedBy),
        notes: normalizeOptional(input.notes),
      },
    });

    if (existing.receiptDocument) {
      const lineItems: FinanceLineItemDTO[] = [
        {
          description: input.serviceDescription.trim(),
          quantity: 1,
          unitPrice: amountPaid,
          amount: amountPaid,
        },
      ];
      await tx.financeDocument.update({
        where: { id: existing.receiptDocument.id },
        data: {
          lineItems: lineItems as unknown as Prisma.InputJsonValue,
          subtotal: amountPaid,
          taxRate: 0,
          taxAmount: 0,
          discountAmount: 0,
          totalAmount: amountPaid,
          amountPaid,
          paymentMethod: input.paymentMethod as FinancePaymentMethod,
          paymentReference: normalizeOptional(input.paymentReference),
          issueDate: paidAt,
          notes: normalizeOptional(input.notes),
        },
      });
    }

    const { balancesById } = await recalculateProjectPaymentBalances(
      tx,
      existing.projectId
    );
    await tx.financeProject.update({
      where: { id: existing.projectId },
      data: { updatedAt: new Date() },
    });

    return {
      projectId: existing.projectId,
      balanceAfter: balancesById.get(paymentId)?.balanceAfter ?? 0,
      receiptNumber: existing.receiptNumber,
    };
  }, { maxWait: 10000, timeout: 25000 });

  await logAuditEvent({
    actorId,
    action: "FINANCE_PAYMENT_UPDATED",
    targetType: "FINANCE_PAYMENT",
    targetId: paymentId,
    metadata: {
      receiptNumber: result.receiptNumber,
      amountPaid,
      paymentMethod: input.paymentMethod,
      balanceAfter: result.balanceAfter,
    },
  });

  return { projectId: result.projectId, balanceAfter: result.balanceAfter };
}

/**
 * Deletes a recorded payment, removes its auto-generated receipt document,
 * and recalculates chronological balance snapshots for all remaining payments.
 */
export async function deleteFinancePayment(
  paymentId: string,
  actorId: string
): Promise<{ projectId: string }> {
  const existing = await db.financePayment.findUnique({
    where: { id: paymentId },
    include: { receiptDocument: { select: { id: true } } },
  });
  if (!existing) throw new Error("Payment record not found.");

  await db.$transaction(async (tx) => {
    if (existing.receiptDocument) {
      await tx.financeDocument.delete({
        where: { id: existing.receiptDocument.id },
      });
    }
    await tx.financePayment.delete({ where: { id: paymentId } });
    await recalculateProjectPaymentBalances(tx, existing.projectId);
    await tx.financeProject.update({
      where: { id: existing.projectId },
      data: { updatedAt: new Date() },
    });
  }, { maxWait: 10000, timeout: 25000 });

  await logAuditEvent({
    actorId,
    action: "FINANCE_PAYMENT_DELETED",
    targetType: "FINANCE_PAYMENT",
    targetId: paymentId,
    metadata: {
      receiptNumber: existing.receiptNumber,
      amountPaid: existing.amountPaid,
    },
  });

  return { projectId: existing.projectId };
}

/**
 * Creates an official standalone or project-linked Invoice, Receipt, or Payment Notice document.
 * When creating a project-linked RECEIPT with recordInLedger=true, also inserts a linked
 * FinancePayment row and recalculates chronological project balances atomically.
 */
export async function createFinanceDocument(
  input: CreateFinanceDocumentInput,
  actorId: string
): Promise<{ id: string; documentNumber: string; paymentId: string | null }> {
  const totals = calculateLineItemsTotals(
    input.lineItems,
    input.taxRate,
    input.discountAmount
  );

  const amountPaid = roundMoney(Math.max(0, input.amountPaid ?? 0));
  const balanceDue =
    input.balanceDue !== undefined
      ? roundMoney(Math.max(0, input.balanceDue))
      : roundMoney(Math.max(0, totals.totalAmount - amountPaid));

  const projectId = normalizeOptional(input.projectId);
  const issueDate = parseOptionalDate(input.issueDate) ?? new Date();
  const dueDate = parseOptionalDate(input.dueDate);

  const result = await db.$transaction(async (tx) => {
    let linkedProject: { id: string; currency: string } | null = null;
    if (projectId) {
      linkedProject = await tx.financeProject.findUnique({
        where: { id: projectId },
        select: { id: true, currency: true },
      });
      if (!linkedProject) throw new Error("Selected project record not found.");
    }

    const documentNumber = await generateSequentialDocNumber(
      tx,
      input.type as FinanceDocumentType
    );

    const status =
      input.type === "RECEIPT" && input.status === "ISSUED"
        ? "PAID"
        : (input.status as FinanceDocumentStatus);

    let createdPaymentId: string | null = null;
    if (input.type === "RECEIPT" && linkedProject && input.recordInLedger) {
      const ledgerAmount = amountPaid > 0 ? amountPaid : totals.totalAmount;
      if (ledgerAmount > 0) {
        const serviceDescription = totals.normalizedItems
          .map((i) => i.description)
          .join("; ")
          .slice(0, 300);
        const payment = await tx.financePayment.create({
          data: {
            receiptNumber: documentNumber,
            projectId: linkedProject.id,
            amountPaid: ledgerAmount,
            currency: input.currency,
            paymentMethod: (input.paymentMethod ?? "MPESA") as FinancePaymentMethod,
            paymentReference: normalizeOptional(input.paymentReference),
            serviceDescription: serviceDescription || input.title.trim(),
            balanceBefore: 0,
            balanceAfter: 0,
            paidAt: issueDate,
            notes: normalizeOptional(input.notes),
            recordedById: actorId,
          },
        });
        createdPaymentId = payment.id;
      }
    }

    const doc = await tx.financeDocument.create({
      data: {
        documentNumber,
        type: input.type as FinanceDocumentType,
        status,
        projectId,
        paymentId: createdPaymentId,
        clientName: input.clientName.trim(),
        clientCompany: normalizeOptional(input.clientCompany),
        clientEmail: normalizeOptional(input.clientEmail),
        clientPhone: normalizeOptional(input.clientPhone),
        clientAddress: normalizeOptional(input.clientAddress),
        title: input.title.trim(),
        currency: input.currency,
        lineItems: totals.normalizedItems as unknown as Prisma.InputJsonValue,
        subtotal: totals.subtotal,
        taxRate: input.taxRate,
        taxAmount: totals.taxAmount,
        discountAmount: totals.discountAmount,
        totalAmount: totals.totalAmount,
        amountPaid,
        balanceDue,
        paymentMethod: (input.paymentMethod ?? null) as FinancePaymentMethod | null,
        paymentReference: normalizeOptional(input.paymentReference),
        issueDate,
        dueDate,
        noticeLevel: input.type === "PAYMENT_NOTICE" ? input.noticeLevel ?? "FRIENDLY_REMINDER" : null,
        notes: normalizeOptional(input.notes),
        createdById: actorId,
      },
    });

    if (createdPaymentId && linkedProject) {
      await recalculateProjectPaymentBalances(tx, linkedProject.id);
      await tx.financeProject.update({
        where: { id: linkedProject.id },
        data: { updatedAt: new Date() },
      });
    }

    return { doc, paymentId: createdPaymentId };
  }, { maxWait: 10000, timeout: 25000 });

  await logAuditEvent({
    actorId,
    action: "FINANCE_DOCUMENT_CREATED",
    targetType: "FINANCE_DOCUMENT",
    targetId: result.doc.id,
    metadata: {
      documentNumber: result.doc.documentNumber,
      type: result.doc.type,
      clientName: result.doc.clientName,
      totalAmount: result.doc.totalAmount,
      currency: result.doc.currency,
      recordedInLedger: Boolean(result.paymentId),
    },
  });

  return {
    id: result.doc.id,
    documentNumber: result.doc.documentNumber,
    paymentId: result.paymentId,
  };
}

/**
 * Updates an existing Invoice, Receipt, or Payment Notice in place.
 */
export async function updateFinanceDocument(
  documentId: string,
  input: UpdateFinanceDocumentInput,
  actorId: string
): Promise<{ id: string; documentNumber: string; projectId: string | null }> {
  const existing = await db.financeDocument.findUnique({
    where: { id: documentId },
    select: { id: true, documentNumber: true, type: true, projectId: true },
  });
  if (!existing) throw new Error("Document not found.");

  const totals = calculateLineItemsTotals(
    input.lineItems,
    input.taxRate,
    input.discountAmount
  );
  const amountPaid = roundMoney(Math.max(0, input.amountPaid ?? 0));
  const balanceDue =
    input.balanceDue !== undefined
      ? roundMoney(Math.max(0, input.balanceDue))
      : roundMoney(Math.max(0, totals.totalAmount - amountPaid));
  const projectId = normalizeOptional(input.projectId);
  const issueDate = parseOptionalDate(input.issueDate) ?? new Date();
  const dueDate = parseOptionalDate(input.dueDate);

  const updated = await db.financeDocument.update({
    where: { id: documentId },
    data: {
      status: input.status as FinanceDocumentStatus,
      projectId,
      clientName: input.clientName.trim(),
      clientCompany: normalizeOptional(input.clientCompany),
      clientEmail: normalizeOptional(input.clientEmail),
      clientPhone: normalizeOptional(input.clientPhone),
      clientAddress: normalizeOptional(input.clientAddress),
      title: input.title.trim(),
      currency: input.currency,
      lineItems: totals.normalizedItems as unknown as Prisma.InputJsonValue,
      subtotal: totals.subtotal,
      taxRate: input.taxRate,
      taxAmount: totals.taxAmount,
      discountAmount: totals.discountAmount,
      totalAmount: totals.totalAmount,
      amountPaid,
      balanceDue,
      paymentMethod: (input.paymentMethod ?? null) as FinancePaymentMethod | null,
      paymentReference: normalizeOptional(input.paymentReference),
      issueDate,
      dueDate,
      noticeLevel:
        existing.type === "PAYMENT_NOTICE"
          ? input.noticeLevel ?? "FRIENDLY_REMINDER"
          : null,
      notes: normalizeOptional(input.notes),
    },
  });

  await logAuditEvent({
    actorId,
    action: "FINANCE_DOCUMENT_UPDATED",
    targetType: "FINANCE_DOCUMENT",
    targetId: updated.id,
    metadata: {
      documentNumber: updated.documentNumber,
      type: updated.type,
      totalAmount: updated.totalAmount,
      balanceDue: updated.balanceDue,
    },
  });

  return {
    id: updated.id,
    documentNumber: updated.documentNumber,
    projectId: updated.projectId,
  };
}

/**
 * Updates the status of an issued document (e.g. Issued -> Paid / Overdue / Void).
 */
export async function updateFinanceDocumentStatus(
  documentId: string,
  status: FinanceDocumentStatus,
  actorId: string
): Promise<void> {
  const existing = await db.financeDocument.findUnique({
    where: { id: documentId },
    select: { id: true, documentNumber: true },
  });
  if (!existing) throw new Error("Document not found.");

  await db.financeDocument.update({
    where: { id: documentId },
    data: { status },
  });

  await logAuditEvent({
    actorId,
    action: "FINANCE_DOCUMENT_STATUS_UPDATED",
    targetType: "FINANCE_DOCUMENT",
    targetId: documentId,
    metadata: { documentNumber: existing.documentNumber, status },
  });
}

/**
 * Permanently deletes a finance document record.
 */
export async function deleteFinanceDocument(
  documentId: string,
  actorId: string
): Promise<void> {
  const existing = await db.financeDocument.findUnique({
    where: { id: documentId },
    select: { id: true, documentNumber: true, type: true },
  });
  if (!existing) throw new Error("Document not found.");

  await db.financeDocument.delete({ where: { id: documentId } });

  await logAuditEvent({
    actorId,
    action: "FINANCE_DOCUMENT_DELETED",
    targetType: "FINANCE_DOCUMENT",
    targetId: documentId,
    metadata: { documentNumber: existing.documentNumber, type: existing.type },
  });
}

/**
 * Loads a single document formatted for PDF generation.
 */
export async function getFinanceDocumentForPdf(
  documentId: string
): Promise<FinanceDocumentPdfInput | null> {
  const doc = await db.financeDocument.findUnique({
    where: { id: documentId },
    include: {
      project: { select: { referenceCode: true } },
    },
  });
  if (!doc) return null;

  return {
    documentNumber: doc.documentNumber,
    type: doc.type,
    status: doc.status,
    projectReference: doc.project?.referenceCode ?? null,
    clientName: doc.clientName,
    clientCompany: doc.clientCompany,
    clientEmail: doc.clientEmail,
    clientPhone: doc.clientPhone,
    clientAddress: doc.clientAddress,
    title: doc.title,
    currency: doc.currency,
    lineItems: parseLineItemsJson(doc.lineItems),
    subtotal: doc.subtotal,
    taxRate: doc.taxRate,
    taxAmount: doc.taxAmount,
    discountAmount: doc.discountAmount,
    totalAmount: doc.totalAmount,
    amountPaid: doc.amountPaid,
    balanceDue: doc.balanceDue,
    paymentMethod: doc.paymentMethod,
    paymentReference: doc.paymentReference,
    issueDate: doc.issueDate,
    dueDate: doc.dueDate,
    noticeLevel: doc.noticeLevel,
    notes: doc.notes,
  };
}
