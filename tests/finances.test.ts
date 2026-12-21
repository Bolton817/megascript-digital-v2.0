import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import {
  calculateLineItemsTotals,
  computeChronologicalPaymentBalances,
  formatMoney,
} from "../lib/validations/finances";
import {
  FinanceProfilePdfData,
  generateFinanceDocumentPdf,
  sanitizePdfText,
} from "../server/services/finances/pdf";

const SAMPLE_PROFILE: FinanceProfilePdfData = {
  businessName: "MegaScript Digital",
  tagline: "Web, Mobile & Digital Business Systems",
  email: "info@megascriptdigital.co.ke",
  phone: "+254 700 000 000",
  website: "https://megascriptdigital.co.ke",
  address: "Nairobi, Kenya",
  taxPin: "P051234567X",
  registrationNo: "BN-ABC12345",
  defaultCurrency: "KES",
  defaultTaxRate: 16,
  mpesaDetails: "Paybill: 247247\nAccount: MegaScript Digital",
  bankDetails: "Bank: Example Bank\nAccount No: 1234567890",
  paymentTerms: "Payment due within 14 days of invoice issue.",
  signatoryName: "Bolton Moseti",
  signatoryTitle: "Director, MegaScript Digital",
};

describe("finances calculations & formatting", () => {
  it("computes subtotal, discount, tax, and total accurately", () => {
    const res = calculateLineItemsTotals(
      [
        { description: "Website Dev", quantity: 1, unitPrice: 50000 },
        { description: "Domain & Hosting", quantity: 2, unitPrice: 3500 },
      ],
      16,
      7000
    );
    assert.equal(res.subtotal, 57000);
    assert.equal(res.discountAmount, 7000);
    assert.equal(res.taxAmount, 8000); // 16% of (57000 - 7000)
    assert.equal(res.totalAmount, 58000);
  });

  it("formats KES and USD cleanly", () => {
    assert.equal(formatMoney(45000, "KES"), "KSh 45,000.00");
    assert.equal(formatMoney(1250.5, "USD"), "USD 1,250.50");
  });

  it("sanitizes unsupported Unicode & emoji characters for WinAnsi PDF fonts", () => {
    const sanitized = sanitizePdfText("“Hello” — test • 🚀\u00a0world");
    assert.equal(sanitized, '"Hello" - test -  world');
  });

  it("recalculates chronological balance snapshots accurately across backdated/edited/deleted payments", () => {
    // Out-of-order inputs: p2 is newer than p1
    const base = [
      { id: "p2", amountPaid: 15000, paidAt: "2026-12-20T00:00:00.000Z" },
      { id: "p1", amountPaid: 20000, paidAt: "2026-12-10T00:00:00.000Z" },
    ];
    const snap1 = computeChronologicalPaymentBalances(50000, base);
    assert.deepEqual(snap1, [
      { id: "p1", balanceBefore: 50000, balanceAfter: 30000 },
      { id: "p2", balanceBefore: 30000, balanceAfter: 15000 },
    ]);

    // Insert a backdated payment between p1 and p2
    const withBackdated = [
      ...base,
      { id: "p1b", amountPaid: 10000, paidAt: "2026-12-15T00:00:00.000Z" },
    ];
    const snap2 = computeChronologicalPaymentBalances(50000, withBackdated);
    assert.deepEqual(snap2, [
      { id: "p1", balanceBefore: 50000, balanceAfter: 30000 },
      { id: "p1b", balanceBefore: 30000, balanceAfter: 20000 },
      { id: "p2", balanceBefore: 20000, balanceAfter: 5000 },
    ]);

    // Delete p1 -> remaining balances recalculate cleanly from totalAmount
    const afterDelete = withBackdated.filter((p) => p.id !== "p1");
    const snap3 = computeChronologicalPaymentBalances(50000, afterDelete);
    assert.deepEqual(snap3, [
      { id: "p1b", balanceBefore: 50000, balanceAfter: 40000 },
      { id: "p2", balanceBefore: 40000, balanceAfter: 25000 },
    ]);

    // Reduce project totalAmount below paid sum -> clamps cleanly at 0
    const afterLowerFee = computeChronologicalPaymentBalances(20000, afterDelete);
    assert.deepEqual(afterLowerFee, [
      { id: "p1b", balanceBefore: 20000, balanceAfter: 10000 },
      { id: "p2", balanceBefore: 10000, balanceAfter: 0 },
    ]);
  });
});

describe("official MegaScript PDF generation", () => {
  it("generates a valid Official Receipt PDF", async () => {
    const bytes = await generateFinanceDocumentPdf(
      {
        documentNumber: "MSD-REC-2026-0001",
        type: "RECEIPT",
        status: "PAID",
        projectReference: "PRJ-2026-001",
        clientName: "Jane Doe",
        clientCompany: "Acme Dental",
        clientEmail: "jane@acmedental.co.ke",
        clientPhone: "+254 712 345 678",
        clientAddress: "Westlands, Nairobi",
        title: "Acme Dental Website Development",
        currency: "KES",
        lineItems: [
          {
            description: "Deposit payment for Website Development & SEO",
            quantity: 1,
            unitPrice: 30000,
            amount: 30000,
          },
        ],
        subtotal: 30000,
        taxRate: 0,
        taxAmount: 0,
        discountAmount: 0,
        totalAmount: 30000,
        amountPaid: 30000,
        balanceDue: 25000,
        paymentMethod: "MPESA",
        paymentReference: "SJK98765XY",
        issueDate: new Date("2026-12-20"),
        dueDate: null,
        noticeLevel: null,
        notes: "Thank you for your deposit! Remaining balance due on launch.",
      },
      SAMPLE_PROFILE
    );

    const header = Buffer.from(bytes.slice(0, 5)).toString("ascii");
    assert.equal(header, "%PDF-");
    const parsed = await PDFDocument.load(bytes);
    assert.equal(parsed.getPageCount(), 1);
  });

  it("generates a valid Invoice PDF and paginates 25 line items cleanly", async () => {
    const manyItems = Array.from({ length: 25 }, (_, i) => ({
      description: `Line item ${i + 1}: Custom web engineering deliverable with detailed acceptance scope`,
      quantity: 1,
      unitPrice: 2500,
      amount: 2500,
    }));

    const bytes = await generateFinanceDocumentPdf(
      {
        documentNumber: "MSD-INV-2026-0001",
        type: "INVOICE",
        status: "ISSUED",
        projectReference: "PRJ-2026-002",
        clientName: "Mark Smith",
        clientCompany: "Example Logistics",
        clientEmail: "mark@example.com",
        clientPhone: null,
        clientAddress: null,
        title: "Enterprise Web App Build",
        currency: "KES",
        lineItems: manyItems,
        subtotal: 62500,
        taxRate: 16,
        taxAmount: 10000,
        discountAmount: 0,
        totalAmount: 72500,
        amountPaid: 0,
        balanceDue: 72500,
        paymentMethod: null,
        paymentReference: null,
        issueDate: new Date("2026-12-20"),
        dueDate: new Date("2027-01-03"),
        noticeLevel: null,
        notes: "Please settle via M-Pesa Paybill or Bank Transfer.",
      },
      SAMPLE_PROFILE
    );

    const parsed = await PDFDocument.load(bytes);
    assert.ok(parsed.getPageCount() >= 2, "Expected 25-item invoice to span 2+ pages");
  });

  it("generates a valid Payment Notice PDF", async () => {
    const bytes = await generateFinanceDocumentPdf(
      {
        documentNumber: "MSD-NOT-2026-0001",
        type: "PAYMENT_NOTICE",
        status: "OVERDUE",
        projectReference: "PRJ-2026-003",
        clientName: "Samuel Otieno",
        clientCompany: "Rift Tours",
        clientEmail: "sam@rifttours.co.ke",
        clientPhone: "+254 722 000 111",
        clientAddress: "Nakuru, Kenya",
        title: "Booking Portal Final Balance",
        currency: "KES",
        lineItems: [
          {
            description: "Outstanding balance for completed booking portal deployment",
            quantity: 1,
            unitPrice: 40000,
            amount: 40000,
          },
        ],
        subtotal: 40000,
        taxRate: 0,
        taxAmount: 0,
        discountAmount: 0,
        totalAmount: 40000,
        amountPaid: 15000,
        balanceDue: 25000,
        paymentMethod: null,
        paymentReference: null,
        issueDate: new Date("2026-12-20"),
        dueDate: new Date("2026-12-27"),
        noticeLevel: "OVERDUE",
        notes: "Kindly clear the standing balance to avoid service interruption.",
      },
      SAMPLE_PROFILE
    );

    const header = Buffer.from(bytes.slice(0, 5)).toString("ascii");
    assert.equal(header, "%PDF-");
    const parsed = await PDFDocument.load(bytes);
    assert.equal(parsed.getPageCount(), 1);
  });
});
