import { z } from "zod";

// Client-safe literal union types mirroring Prisma enums without bundling @prisma/client runtime
export const FINANCE_PROJECT_STATUSES = [
  "PENDING",
  "IN_PROGRESS",
  "COMPLETED",
  "DEPLOYED",
  "ON_HOLD",
  "CANCELLED",
] as const;

export type FinanceProjectStatusValue = (typeof FINANCE_PROJECT_STATUSES)[number];

export const FINANCE_PROJECT_STATUS_LABELS: Record<FinanceProjectStatusValue, string> = {
  PENDING: "Pending",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
  DEPLOYED: "Deployed",
  ON_HOLD: "On Hold",
  CANCELLED: "Cancelled",
};

export const FINANCE_PAYMENT_METHODS = [
  "MPESA",
  "BANK_TRANSFER",
  "CASH",
  "CARD",
  "CHEQUE",
  "OTHER",
] as const;

export type FinancePaymentMethodValue = (typeof FINANCE_PAYMENT_METHODS)[number];

export const FINANCE_PAYMENT_METHOD_LABELS: Record<FinancePaymentMethodValue, string> = {
  MPESA: "M-Pesa",
  BANK_TRANSFER: "Bank Transfer",
  CASH: "Cash",
  CARD: "Card",
  CHEQUE: "Cheque",
  OTHER: "Other",
};

export const FINANCE_DOCUMENT_TYPES = [
  "RECEIPT",
  "INVOICE",
  "PAYMENT_NOTICE",
] as const;

export type FinanceDocumentTypeValue = (typeof FINANCE_DOCUMENT_TYPES)[number];

export const FINANCE_DOCUMENT_TYPE_LABELS: Record<FinanceDocumentTypeValue, string> = {
  RECEIPT: "Receipt",
  INVOICE: "Invoice",
  PAYMENT_NOTICE: "Payment Notice",
};

export const FINANCE_DOCUMENT_STATUSES = [
  "DRAFT",
  "ISSUED",
  "PARTIALLY_PAID",
  "PAID",
  "OVERDUE",
  "VOID",
] as const;

export type FinanceDocumentStatusValue = (typeof FINANCE_DOCUMENT_STATUSES)[number];

export const FINANCE_DOCUMENT_STATUS_LABELS: Record<FinanceDocumentStatusValue, string> = {
  DRAFT: "Draft",
  ISSUED: "Issued",
  PARTIALLY_PAID: "Partially Paid",
  PAID: "Paid",
  OVERDUE: "Overdue",
  VOID: "Void",
};

export const FINANCE_NOTICE_LEVELS = [
  "FRIENDLY_REMINDER",
  "DUE_SOON",
  "OVERDUE",
  "FINAL_NOTICE",
] as const;

export type FinanceNoticeLevelValue = (typeof FINANCE_NOTICE_LEVELS)[number];

export const FINANCE_NOTICE_LEVEL_LABELS: Record<FinanceNoticeLevelValue, string> = {
  FRIENDLY_REMINDER: "Friendly Reminder",
  DUE_SOON: "Payment Due Soon",
  OVERDUE: "Overdue Notice",
  FINAL_NOTICE: "Final Payment Notice",
};

export const FINANCE_CURRENCIES = ["KES", "USD"] as const;
export type FinanceCurrencyValue = (typeof FINANCE_CURRENCIES)[number];

export const DEFAULT_MEGASCRIPT_SERVICES = [
  "Website Development & SEO",
  "Web Application Development",
  "Mobile Application Development",
  "Graphic Design",
  "Video Editing",
  "Google Maps Visibility",
  "Business Coaching",
  "Domain & Hosting Renewal",
  "Website Maintenance & Support",
  "Custom Digital Service",
] as const;

export interface FinanceLineItemInput {
  description: string;
  quantity: number;
  unitPrice: number;
}

export interface FinanceLineItemDTO extends FinanceLineItemInput {
  amount: number;
}

export function roundMoney(value: number): number {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

/**
 * Formats currency values cleanly for UI and PDF output.
 */
export function formatMoney(amount: number, currency = "KES"): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const formatted = safeAmount.toLocaleString("en-KE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const code = (currency || "KES").toUpperCase();
  if (code === "KES") return `KSh ${formatted}`;
  return `${code} ${formatted}`;
}

/**
 * Computes line-item amounts, subtotal, tax, discount, and grand total rounded to 2 decimals.
 */
export function calculateLineItemsTotals(
  items: FinanceLineItemInput[],
  taxRate = 0,
  discountAmount = 0
): {
  normalizedItems: FinanceLineItemDTO[];
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
} {
  const normalizedItems: FinanceLineItemDTO[] = items.map((item) => {
    const quantity = Math.max(0, Number(item.quantity) || 0);
    const unitPrice = Math.max(0, Number(item.unitPrice) || 0);
    return {
      description: item.description.trim(),
      quantity: roundMoney(quantity),
      unitPrice: roundMoney(unitPrice),
      amount: roundMoney(quantity * unitPrice),
    };
  });

  const subtotal = roundMoney(
    normalizedItems.reduce((sum, item) => sum + item.amount, 0)
  );
  const safeDiscount = roundMoney(Math.min(subtotal, Math.max(0, Number(discountAmount) || 0)));
  const taxableBase = Math.max(0, subtotal - safeDiscount);
  const safeTaxRate = Math.min(100, Math.max(0, Number(taxRate) || 0));
  const taxAmount = roundMoney((taxableBase * safeTaxRate) / 100);
  const totalAmount = roundMoney(taxableBase + taxAmount);

  return {
    normalizedItems,
    subtotal,
    taxAmount,
    discountAmount: safeDiscount,
    totalAmount,
  };
}

/**
 * Pure helper that walks a project's payments chronologically (paidAt, createdAt, id)
 * and computes exact balanceBefore/balanceAfter snapshots for every payment row.
 */
export function computeChronologicalPaymentBalances<
  T extends {
    id: string;
    amountPaid: number;
    paidAt: Date | string;
    createdAt?: Date | string;
  },
>(
  totalAmount: number,
  payments: T[]
): Array<{ id: string; balanceBefore: number; balanceAfter: number }> {
  const safeTotal = roundMoney(Math.max(0, Number(totalAmount) || 0));
  const sorted = [...payments].sort((a, b) => {
    const aPaid = new Date(a.paidAt).getTime();
    const bPaid = new Date(b.paidAt).getTime();
    if (aPaid !== bPaid) return aPaid - bPaid;

    const aCreated = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const bCreated = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    if (aCreated !== bCreated) return aCreated - bCreated;

    return a.id.localeCompare(b.id);
  });

  let runningPaid = 0;
  return sorted.map((p) => {
    const balanceBefore = roundMoney(Math.max(0, safeTotal - runningPaid));
    runningPaid = roundMoney(runningPaid + Math.max(0, Number(p.amountPaid) || 0));
    const balanceAfter = roundMoney(Math.max(0, safeTotal - runningPaid));
    return {
      id: p.id,
      balanceBefore,
      balanceAfter,
    };
  });
}

const optionalTrimmed = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Must be at most ${max} characters`)
    .optional()
    .nullable()
    .or(z.literal(""));

const optionalEmail = z
  .string()
  .trim()
  .email("Enter a valid email address")
  .max(200)
  .optional()
  .nullable()
  .or(z.literal(""));

const optionalDate = z
  .string()
  .trim()
  .refine(
    (val) => {
      if (!val) return true;
      return !Number.isNaN(Date.parse(val));
    },
    { message: "Enter a valid date" }
  )
  .optional()
  .nullable()
  .or(z.literal(""));

export const financeLineItemSchema = z.object({
  description: z
    .string()
    .trim()
    .min(1, "Item description is required")
    .max(300, "Item description must be at most 300 characters"),
  quantity: z.coerce
    .number()
    .finite()
    .positive("Quantity must be greater than zero")
    .default(1),
  unitPrice: z.coerce
    .number()
    .finite()
    .min(0, "Unit price cannot be negative"),
});

export const createFinanceProjectSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Project title is required")
    .max(160, "Project title must be at most 160 characters"),
  clientName: z
    .string()
    .trim()
    .min(1, "Client name is required")
    .max(160, "Client name must be at most 160 characters"),
  clientCompany: optionalTrimmed(160),
  clientEmail: optionalEmail,
  clientPhone: optionalTrimmed(50),
  clientAddress: optionalTrimmed(300),
  serviceName: z
    .string()
    .trim()
    .min(1, "Service name is required")
    .max(160, "Service name must be at most 160 characters"),
  status: z.enum(FINANCE_PROJECT_STATUSES).default("PENDING"),
  currency: z.enum(FINANCE_CURRENCIES).default("KES"),
  totalAmount: z.coerce
    .number()
    .finite()
    .min(0, "Contract amount cannot be negative"),
  startDate: optionalDate,
  dueDate: optionalDate,
  notes: optionalTrimmed(5000),
});

export type CreateFinanceProjectInput = z.infer<typeof createFinanceProjectSchema>;

export const updateFinanceProjectSchema = createFinanceProjectSchema;
export type UpdateFinanceProjectInput = z.infer<typeof updateFinanceProjectSchema>;

export const updateFinanceProjectStatusSchema = z.object({
  status: z.enum(FINANCE_PROJECT_STATUSES),
});

export const recordFinancePaymentSchema = z.object({
  projectId: z.string().trim().min(1, "Select a project"),
  amountPaid: z.coerce
    .number()
    .finite()
    .positive("Amount paid must be greater than zero"),
  paymentMethod: z.enum(FINANCE_PAYMENT_METHODS).default("MPESA"),
  paymentReference: optionalTrimmed(120),
  serviceDescription: z
    .string()
    .trim()
    .min(1, "Describe what service is being paid for")
    .max(300, "Description must be at most 300 characters"),
  paidAt: optionalDate,
  receivedBy: optionalTrimmed(120),
  notes: optionalTrimmed(2000),
  generateReceipt: z.boolean().default(true),
});

export type RecordFinancePaymentInput = z.infer<typeof recordFinancePaymentSchema>;

export const updateFinancePaymentSchema = z.object({
  amountPaid: z.coerce
    .number()
    .finite()
    .positive("Amount paid must be greater than zero"),
  paymentMethod: z.enum(FINANCE_PAYMENT_METHODS).default("MPESA"),
  paymentReference: optionalTrimmed(120),
  serviceDescription: z
    .string()
    .trim()
    .min(1, "Describe what service is being paid for")
    .max(300, "Description must be at most 300 characters"),
  paidAt: optionalDate,
  receivedBy: optionalTrimmed(120),
  notes: optionalTrimmed(2000),
});

export type UpdateFinancePaymentInput = z.infer<typeof updateFinancePaymentSchema>;

export const createFinanceDocumentSchema = z.object({
  type: z.enum(FINANCE_DOCUMENT_TYPES),
  status: z.enum(FINANCE_DOCUMENT_STATUSES).default("ISSUED"),
  projectId: optionalTrimmed(100),
  clientName: z
    .string()
    .trim()
    .min(1, "Client name is required")
    .max(160, "Client name must be at most 160 characters"),
  clientCompany: optionalTrimmed(160),
  clientEmail: optionalEmail,
  clientPhone: optionalTrimmed(50),
  clientAddress: optionalTrimmed(300),
  title: z
    .string()
    .trim()
    .min(1, "Document title is required")
    .max(200, "Document title must be at most 200 characters"),
  currency: z.enum(FINANCE_CURRENCIES).default("KES"),
  lineItems: z
    .array(financeLineItemSchema)
    .min(1, "Add at least one service line item")
    .max(100, "Maximum of 100 line items allowed"),
  taxRate: z.coerce.number().finite().min(0).max(100).default(0),
  discountAmount: z.coerce.number().finite().min(0).default(0),
  amountPaid: z.coerce.number().finite().min(0).default(0),
  balanceDue: z.coerce.number().finite().min(0).optional(),
  paymentMethod: z.enum(FINANCE_PAYMENT_METHODS).optional().nullable(),
  paymentReference: optionalTrimmed(120),
  issueDate: optionalDate,
  dueDate: optionalDate,
  noticeLevel: z.enum(FINANCE_NOTICE_LEVELS).optional().nullable(),
  notes: optionalTrimmed(5000),
  recordInLedger: z.boolean().default(false),
});

export type CreateFinanceDocumentInput = z.infer<typeof createFinanceDocumentSchema>;

export const updateFinanceDocumentSchema = z.object({
  status: z.enum(FINANCE_DOCUMENT_STATUSES).default("ISSUED"),
  projectId: optionalTrimmed(100),
  clientName: z
    .string()
    .trim()
    .min(1, "Client name is required")
    .max(160, "Client name must be at most 160 characters"),
  clientCompany: optionalTrimmed(160),
  clientEmail: optionalEmail,
  clientPhone: optionalTrimmed(50),
  clientAddress: optionalTrimmed(300),
  title: z
    .string()
    .trim()
    .min(1, "Document title is required")
    .max(200, "Document title must be at most 200 characters"),
  currency: z.enum(FINANCE_CURRENCIES).default("KES"),
  lineItems: z
    .array(financeLineItemSchema)
    .min(1, "Add at least one service line item")
    .max(100, "Maximum of 100 line items allowed"),
  taxRate: z.coerce.number().finite().min(0).max(100).default(0),
  discountAmount: z.coerce.number().finite().min(0).default(0),
  amountPaid: z.coerce.number().finite().min(0).default(0),
  balanceDue: z.coerce.number().finite().min(0).optional(),
  paymentMethod: z.enum(FINANCE_PAYMENT_METHODS).optional().nullable(),
  paymentReference: optionalTrimmed(120),
  issueDate: optionalDate,
  dueDate: optionalDate,
  noticeLevel: z.enum(FINANCE_NOTICE_LEVELS).optional().nullable(),
  notes: optionalTrimmed(5000),
});

export type UpdateFinanceDocumentInput = z.infer<typeof updateFinanceDocumentSchema>;

export const listFinancePaymentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(5).max(100).default(20),
  search: z.string().trim().max(200).default(""),
  method: z.enum(["ALL", ...FINANCE_PAYMENT_METHODS]).default("ALL"),
});

export type ListFinancePaymentsQueryInput = z.infer<
  typeof listFinancePaymentsQuerySchema
>;

export const listFinanceDocumentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(5).max(100).default(20),
  search: z.string().trim().max(200).default(""),
  type: z.enum(["ALL", ...FINANCE_DOCUMENT_TYPES]).default("ALL"),
});

export type ListFinanceDocumentsQueryInput = z.infer<
  typeof listFinanceDocumentsQuerySchema
>;

export const updateFinanceDocumentStatusSchema = z.object({
  status: z.enum(FINANCE_DOCUMENT_STATUSES),
});

export const updateFinanceProfileSchema = z.object({
  businessName: z
    .string()
    .trim()
    .min(1, "Business name is required")
    .max(160),
  tagline: optionalTrimmed(200),
  email: z.string().trim().email("Enter a valid business email").max(200),
  phone: optionalTrimmed(60),
  website: z
    .string()
    .trim()
    .min(1, "Website is required")
    .max(200),
  address: optionalTrimmed(300),
  taxPin: optionalTrimmed(80),
  registrationNo: optionalTrimmed(80),
  defaultCurrency: z.enum(FINANCE_CURRENCIES).default("KES"),
  defaultTaxRate: z.coerce.number().finite().min(0).max(100).default(0),
  mpesaDetails: optionalTrimmed(2000),
  bankDetails: optionalTrimmed(2000),
  paymentTerms: optionalTrimmed(3000),
  signatoryName: optionalTrimmed(120),
  signatoryTitle: optionalTrimmed(120),
});

export type UpdateFinanceProfileInput = z.infer<typeof updateFinanceProfileSchema>;
