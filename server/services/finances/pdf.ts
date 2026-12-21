import fs from "fs";
import path from "path";
import { PDFDocument, PDFPage, PDFFont, StandardFonts, rgb } from "pdf-lib";
import {
  FINANCE_DOCUMENT_STATUS_LABELS,
  FINANCE_NOTICE_LEVEL_LABELS,
  FINANCE_PAYMENT_METHOD_LABELS,
  FinanceDocumentStatusValue,
  FinanceDocumentTypeValue,
  FinanceLineItemDTO,
  FinanceNoticeLevelValue,
  FinancePaymentMethodValue,
  formatMoney,
} from "@/lib/validations/finances";

export interface FinanceProfilePdfData {
  businessName: string;
  tagline: string | null;
  email: string;
  phone: string | null;
  website: string;
  address: string | null;
  taxPin: string | null;
  registrationNo: string | null;
  defaultCurrency: string;
  defaultTaxRate: number;
  mpesaDetails: string | null;
  bankDetails: string | null;
  paymentTerms: string | null;
  signatoryName: string | null;
  signatoryTitle: string | null;
}

export interface FinanceDocumentPdfInput {
  documentNumber: string;
  type: FinanceDocumentTypeValue;
  status: FinanceDocumentStatusValue;
  projectReference?: string | null;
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
  paymentMethod: FinancePaymentMethodValue | null;
  paymentReference: string | null;
  issueDate: Date | string;
  dueDate: Date | string | null;
  noticeLevel: string | null;
  notes: string | null;
}

const PAGE_WIDTH = 595.28; // A4 width in pt
const PAGE_HEIGHT = 841.89; // A4 height in pt
const MARGIN_X = 44;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;
const FOOTER_SAFE_Y = 72;

// MegaScript Digital brand palette (matches app/globals.css)
const SKY_PRIMARY = rgb(2 / 255, 132 / 255, 199 / 255);
const ORANGE_ACCENT = rgb(234 / 255, 88 / 255, 12 / 255);
const SLATE_INK = rgb(15 / 255, 23 / 255, 42 / 255);
const SLATE_MUTED = rgb(71 / 255, 85 / 255, 105 / 255);
const SLATE_LIGHT = rgb(148 / 255, 163 / 255, 184 / 255);
const SURFACE_TINT = rgb(248 / 255, 250 / 255, 252 / 255);
const SURFACE_SKY = rgb(240 / 255, 249 / 255, 255 / 255);
const BORDER_COLOR = rgb(226 / 255, 232 / 255, 240 / 255);
const EMERALD = rgb(22 / 255, 163 / 255, 74 / 255);
const EMERALD_BG = rgb(240 / 255, 253 / 255, 244 / 255);
const AMBER = rgb(180 / 255, 83 / 255, 9 / 255);
const AMBER_BG = rgb(255 / 255, 251 / 255, 235 / 255);
const RED = rgb(185 / 255, 28 / 255, 28 / 255);
const RED_BG = rgb(254 / 255, 242 / 255, 242 / 255);
const WHITE = rgb(1, 1, 1);

/**
 * Normalizes strings into WinAnsi-safe text so pdf-lib StandardFonts never throw
 * on smart quotes, em-dashes, bullet glyphs, or emojis.
 */
export function sanitizePdfText(input?: string | null): string {
  if (!input) return "";
  return input
    .replace(/\u00a0/g, " ")
    .replace(/[\u2018\u2019\u201a\u201b]/g, "'")
    .replace(/[\u201c\u201d\u201e\u201f]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u2022/g, "-")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    // Strip characters outside printable ASCII + Latin-1 safe range (keep \n and \t)
    .replace(/[^\x09\x0A\x20-\x7E\xA0-\xFF]/g, "");
}

function formatDateDisplay(value?: Date | string | null): string {
  if (!value) return "";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-KE", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function wrapText(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
): string[] {
  const safe = sanitizePdfText(text);
  const paragraphs = safe.split("\n");
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    const trimmed = paragraph.trim();
    if (!trimmed) {
      lines.push("");
      continue;
    }

    const words = trimmed.split(/\s+/);
    let current = "";

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        // Break overly long single token (e.g. URL or ref) if needed
        if (font.widthOfTextAtSize(word, fontSize) > maxWidth) {
          let chunk = "";
          for (const ch of word) {
            if (font.widthOfTextAtSize(chunk + ch, fontSize) > maxWidth) {
              if (chunk) lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
    }
    if (current) lines.push(current);
  }

  return lines.length > 0 ? lines : [""];
}

function loadBrandLogoBytes(): Uint8Array | null {
  const candidates = [
    path.join(process.cwd(), "public", "logos", "logo.png"),
    path.join(process.cwd(), "public", "logo.png"),
  ];
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        return new Uint8Array(fs.readFileSync(candidate));
      }
    } catch {
      // Fall back cleanly to monogram badge
    }
  }
  return null;
}

function getDocHeading(type: FinanceDocumentTypeValue): {
  title: string;
  accent: ReturnType<typeof rgb>;
  bg: ReturnType<typeof rgb>;
} {
  if (type === "RECEIPT") {
    return { title: "OFFICIAL RECEIPT", accent: EMERALD, bg: EMERALD_BG };
  }
  if (type === "PAYMENT_NOTICE") {
    return { title: "PAYMENT NOTICE", accent: RED, bg: RED_BG };
  }
  return { title: "INVOICE", accent: SKY_PRIMARY, bg: SURFACE_SKY };
}

function drawTopAccentBar(page: PDFPage) {
  page.drawRectangle({
    x: 0,
    y: PAGE_HEIGHT - 8,
    width: PAGE_WIDTH * 0.78,
    height: 8,
    color: SKY_PRIMARY,
  });
  page.drawRectangle({
    x: PAGE_WIDTH * 0.78,
    y: PAGE_HEIGHT - 8,
    width: PAGE_WIDTH * 0.22,
    height: 8,
    color: ORANGE_ACCENT,
  });
}

function drawTableHeader(
  page: PDFPage,
  y: number,
  fontBold: PDFFont
): number {
  const headerHeight = 24;
  page.drawRectangle({
    x: MARGIN_X,
    y: y - headerHeight,
    width: CONTENT_WIDTH,
    height: headerHeight,
    color: SLATE_INK,
  });

  const cols = {
    idx: MARGIN_X + 10,
    desc: MARGIN_X + 34,
    qty: MARGIN_X + 320,
    price: MARGIN_X + 382,
    amount: MARGIN_X + CONTENT_WIDTH - 10,
  };

  page.drawText("#", {
    x: cols.idx,
    y: y - 16,
    size: 8.5,
    font: fontBold,
    color: WHITE,
  });
  page.drawText("SERVICE / DESCRIPTION", {
    x: cols.desc,
    y: y - 16,
    size: 8.5,
    font: fontBold,
    color: WHITE,
  });
  page.drawText("QTY", {
    x: cols.qty,
    y: y - 16,
    size: 8.5,
    font: fontBold,
    color: WHITE,
  });
  page.drawText("UNIT PRICE", {
    x: cols.price,
    y: y - 16,
    size: 8.5,
    font: fontBold,
    color: WHITE,
  });
  const amtLabel = "AMOUNT";
  page.drawText(amtLabel, {
    x: cols.amount - fontBold.widthOfTextAtSize(amtLabel, 8.5),
    y: y - 16,
    size: 8.5,
    font: fontBold,
    color: WHITE,
  });

  return y - headerHeight;
}

/**
 * Generates an official MegaScript Digital branded A4 PDF for a Receipt, Invoice, or Payment Notice.
 */
export async function generateFinanceDocumentPdf(
  doc: FinanceDocumentPdfInput,
  profile: FinanceProfilePdfData
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(sanitizePdfText(`${doc.documentNumber} - ${doc.title}`));
  pdfDoc.setAuthor(sanitizePdfText(profile.businessName || "MegaScript Digital"));
  pdfDoc.setSubject(sanitizePdfText(`${doc.type} issued to ${doc.clientName}`));
  pdfDoc.setCreator("MegaScript Digital Master Console");

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  let logoImage: Awaited<ReturnType<typeof pdfDoc.embedPng>> | null = null;
  const logoBytes = loadBrandLogoBytes();
  if (logoBytes) {
    try {
      logoImage = await pdfDoc.embedPng(logoBytes);
    } catch {
      logoImage = null;
    }
  }

  const pages: PDFPage[] = [];
  const createNewPage = (): PDFPage => {
    const p = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    drawTopAccentBar(p);
    pages.push(p);
    return p;
  };

  let page = createNewPage();
  let y = PAGE_HEIGHT - 34;

  const heading = getDocHeading(doc.type);

  // ---------------------------------------------------------------------------
  // 1. Official Brand Header
  // ---------------------------------------------------------------------------
  const leftStartX = MARGIN_X;
  let companyY = y;

  if (logoImage) {
    const targetH = 38;
    const scale = targetH / logoImage.height;
    const targetW = Math.min(120, logoImage.width * scale);
    page.drawImage(logoImage, {
      x: leftStartX,
      y: companyY - targetH,
      width: targetW,
      height: targetH,
    });
    companyY -= targetH + 8;
  } else {
    page.drawRectangle({
      x: leftStartX,
      y: companyY - 34,
      width: 34,
      height: 34,
      color: SKY_PRIMARY,
    });
    page.drawText("M", {
      x: leftStartX + 10,
      y: companyY - 24,
      size: 18,
      font: fontBold,
      color: WHITE,
    });
    companyY -= 42;
  }

  page.drawText(sanitizePdfText(profile.businessName || "MegaScript Digital"), {
    x: leftStartX,
    y: companyY,
    size: 13.5,
    font: fontBold,
    color: SLATE_INK,
  });
  companyY -= 12;

  if (profile.tagline) {
    page.drawText(sanitizePdfText(profile.tagline), {
      x: leftStartX,
      y: companyY,
      size: 8.5,
      font: fontRegular,
      color: SKY_PRIMARY,
    });
    companyY -= 11;
  }

  const businessLines: string[] = [];
  if (profile.email) businessLines.push(profile.email);
  if (profile.phone) businessLines.push(`Tel: ${profile.phone}`);
  if (profile.website) businessLines.push(profile.website);
  if (profile.address) businessLines.push(profile.address);
  if (profile.taxPin) businessLines.push(`Tax / KRA PIN: ${profile.taxPin}`);
  if (profile.registrationNo) businessLines.push(`Reg No: ${profile.registrationNo}`);

  for (const line of businessLines) {
    const wrapped = wrapText(line, fontRegular, 8, 255);
    for (const wLine of wrapped) {
      page.drawText(wLine, {
        x: leftStartX,
        y: companyY,
        size: 8,
        font: fontRegular,
        color: SLATE_MUTED,
      });
      companyY -= 10.5;
    }
  }

  // Right-side document badge & metadata box
  const rightBoxW = 215;
  const rightBoxX = PAGE_WIDTH - MARGIN_X - rightBoxW;
  let rightY = y;

  // Document type banner pill
  page.drawRectangle({
    x: rightBoxX,
    y: rightY - 28,
    width: rightBoxW,
    height: 28,
    color: heading.accent,
  });
  const docTitleW = fontBold.widthOfTextAtSize(heading.title, 11.5);
  page.drawText(heading.title, {
    x: rightBoxX + (rightBoxW - docTitleW) / 2,
    y: rightY - 18.5,
    size: 11.5,
    font: fontBold,
    color: WHITE,
  });
  rightY -= 36;

  const metaRows: Array<{ label: string; value: string }> = [
    { label: "Document No.", value: doc.documentNumber },
    { label: "Issue Date", value: formatDateDisplay(doc.issueDate) || "—" },
  ];
  if (doc.dueDate) {
    metaRows.push({ label: "Due Date", value: formatDateDisplay(doc.dueDate) });
  }
  metaRows.push({
    label: "Status",
    value: FINANCE_DOCUMENT_STATUS_LABELS[doc.status] ?? doc.status,
  });
  if (doc.projectReference) {
    metaRows.push({ label: "Project Ref", value: doc.projectReference });
  }

  const metaBoxHeight = metaRows.length * 16 + 14;
  page.drawRectangle({
    x: rightBoxX,
    y: rightY - metaBoxHeight,
    width: rightBoxW,
    height: metaBoxHeight,
    color: SURFACE_TINT,
    borderColor: BORDER_COLOR,
    borderWidth: 0.75,
  });

  let mY = rightY - 15;
  for (const row of metaRows) {
    page.drawText(sanitizePdfText(row.label), {
      x: rightBoxX + 10,
      y: mY,
      size: 8,
      font: fontRegular,
      color: SLATE_MUTED,
    });
    const valSafe = sanitizePdfText(row.value);
    const valW = fontBold.widthOfTextAtSize(valSafe, 8.5);
    page.drawText(valSafe, {
      x: rightBoxX + rightBoxW - 10 - valW,
      y: mY,
      size: 8.5,
      font: fontBold,
      color: SLATE_INK,
    });
    mY -= 16;
  }
  rightY -= metaBoxHeight;

  y = Math.min(companyY, rightY) - 16;

  // Divider rule
  page.drawLine({
    start: { x: MARGIN_X, y },
    end: { x: PAGE_WIDTH - MARGIN_X, y },
    thickness: 1,
    color: BORDER_COLOR,
  });
  y -= 14;

  // ---------------------------------------------------------------------------
  // 2. Client / Billing Information Block
  // ---------------------------------------------------------------------------
  const partyLabel =
    doc.type === "RECEIPT"
      ? "RECEIVED FROM"
      : doc.type === "PAYMENT_NOTICE"
        ? "ATTENTION TO"
        : "BILLED TO";

  const clientLines: string[] = [];
  if (doc.clientCompany) clientLines.push(doc.clientCompany);
  if (doc.clientEmail) clientLines.push(doc.clientEmail);
  if (doc.clientPhone) clientLines.push(`Tel: ${doc.clientPhone}`);
  if (doc.clientAddress) clientLines.push(doc.clientAddress);

  const titleLines = wrapText(doc.title, fontBold, 10, 225);
  const clientCardHeight = Math.max(
    58,
    30 + clientLines.length * 11.5,
    30 + titleLines.length * 13
  );

  page.drawRectangle({
    x: MARGIN_X,
    y: y - clientCardHeight,
    width: CONTENT_WIDTH,
    height: clientCardHeight,
    color: SURFACE_TINT,
    borderColor: BORDER_COLOR,
    borderWidth: 0.75,
  });

  // Left: Client
  page.drawText(partyLabel, {
    x: MARGIN_X + 12,
    y: y - 14,
    size: 7.5,
    font: fontBold,
    color: SKY_PRIMARY,
  });
  page.drawText(sanitizePdfText(doc.clientName), {
    x: MARGIN_X + 12,
    y: y - 28,
    size: 10.5,
    font: fontBold,
    color: SLATE_INK,
  });
  let cY = y - 41;
  for (const cl of clientLines) {
    page.drawText(sanitizePdfText(cl), {
      x: MARGIN_X + 12,
      y: cY,
      size: 8.2,
      font: fontRegular,
      color: SLATE_MUTED,
    });
    cY -= 11.5;
  }

  // Right: Document Subject
  const subjX = MARGIN_X + 270;
  page.drawText("REGARDING / PROJECT", {
    x: subjX,
    y: y - 14,
    size: 7.5,
    font: fontBold,
    color: SKY_PRIMARY,
  });
  let tY = y - 28;
  for (const tl of titleLines) {
    page.drawText(tl, {
      x: subjX,
      y: tY,
      size: 10,
      font: fontBold,
      color: SLATE_INK,
    });
    tY -= 13;
  }
  page.drawText(`Currency: ${sanitizePdfText(doc.currency.toUpperCase())}`, {
    x: subjX,
    y: tY - 2,
    size: 8,
    font: fontRegular,
    color: SLATE_MUTED,
  });

  y -= clientCardHeight + 14;

  // ---------------------------------------------------------------------------
  // 3. Receipt Highlight Strip OR Payment Notice Callout
  // ---------------------------------------------------------------------------
  if (doc.type === "RECEIPT") {
    const stripH = 48;
    page.drawRectangle({
      x: MARGIN_X,
      y: y - stripH,
      width: CONTENT_WIDTH,
      height: stripH,
      color: EMERALD_BG,
      borderColor: EMERALD,
      borderWidth: 0.9,
    });

    const colW = CONTENT_WIDTH / 4;
    const paidInFull = doc.balanceDue <= 0.009;
    const cells = [
      {
        label: "AMOUNT PAID",
        value: formatMoney(doc.amountPaid, doc.currency),
        color: EMERALD,
      },
      {
        label: "PAYMENT METHOD",
        value: doc.paymentMethod
          ? FINANCE_PAYMENT_METHOD_LABELS[doc.paymentMethod] ?? doc.paymentMethod
          : "Not specified",
        color: SLATE_INK,
      },
      {
        label: "REFERENCE CODE",
        value: doc.paymentReference?.trim() || "-",
        color: SLATE_INK,
      },
      {
        label: "STANDING BALANCE",
        value: paidInFull
          ? "PAID IN FULL"
          : formatMoney(doc.balanceDue, doc.currency),
        color: paidInFull ? EMERALD : AMBER,
      },
    ];

    cells.forEach((cell, idx) => {
      const cx = MARGIN_X + idx * colW + 10;
      if (idx > 0) {
        page.drawLine({
          start: { x: MARGIN_X + idx * colW, y: y - 8 },
          end: { x: MARGIN_X + idx * colW, y: y - stripH + 8 },
          thickness: 0.5,
          color: BORDER_COLOR,
        });
      }
      page.drawText(cell.label, {
        x: cx,
        y: y - 16,
        size: 7,
        font: fontBold,
        color: SLATE_MUTED,
      });
      const valWrapped = wrapText(cell.value, fontBold, 9.5, colW - 18)[0];
      page.drawText(valWrapped, {
        x: cx,
        y: y - 32,
        size: 9.5,
        font: fontBold,
        color: cell.color,
      });
    });

    y -= stripH + 14;
  } else if (doc.type === "PAYMENT_NOTICE") {
    const levelKey = (doc.noticeLevel || "FRIENDLY_REMINDER") as FinanceNoticeLevelValue;
    const levelLabel =
      FINANCE_NOTICE_LEVEL_LABELS[levelKey] ?? "Payment Reminder";
    const isUrgent = levelKey === "OVERDUE" || levelKey === "FINAL_NOTICE";
    const bannerBg = isUrgent ? RED_BG : AMBER_BG;
    const bannerColor = isUrgent ? RED : AMBER;

    const bannerH = 52;
    page.drawRectangle({
      x: MARGIN_X,
      y: y - bannerH,
      width: CONTENT_WIDTH,
      height: bannerH,
      color: bannerBg,
      borderColor: bannerColor,
      borderWidth: 1,
    });

    page.drawText(sanitizePdfText(levelLabel.toUpperCase()), {
      x: MARGIN_X + 12,
      y: y - 17,
      size: 9.5,
      font: fontBold,
      color: bannerColor,
    });

    const summaryText = `Total: ${formatMoney(doc.totalAmount, doc.currency)}   |   Paid to Date: ${formatMoney(
      doc.amountPaid,
      doc.currency
    )}   |   Due: ${doc.dueDate ? formatDateDisplay(doc.dueDate) : "Upon Receipt"}`;
    page.drawText(sanitizePdfText(summaryText), {
      x: MARGIN_X + 12,
      y: y - 36,
      size: 8.5,
      font: fontRegular,
      color: SLATE_INK,
    });

    const dueNowText = formatMoney(doc.balanceDue, doc.currency);
    const dueLabel = "BALANCE DUE NOW";
    page.drawText(dueLabel, {
      x: PAGE_WIDTH - MARGIN_X - 12 - fontBold.widthOfTextAtSize(dueLabel, 7),
      y: y - 16,
      size: 7,
      font: fontBold,
      color: bannerColor,
    });
    page.drawText(sanitizePdfText(dueNowText), {
      x: PAGE_WIDTH - MARGIN_X - 12 - fontBold.widthOfTextAtSize(dueNowText, 12.5),
      y: y - 35,
      size: 12.5,
      font: fontBold,
      color: bannerColor,
    });

    y -= bannerH + 14;
  }

  // ---------------------------------------------------------------------------
  // 4. Itemized Services Table (with automatic pagination)
  // ---------------------------------------------------------------------------
  y = drawTableHeader(page, y, fontBold);

  const items = doc.lineItems.length > 0 ? doc.lineItems : [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const descLines = wrapText(item.description, fontRegular, 9, 272);
    const rowHeight = Math.max(24, descLines.length * 12 + 12);

    if (y - rowHeight < FOOTER_SAFE_Y + 24) {
      page = createNewPage();
      y = PAGE_HEIGHT - 36;
      page.drawText(
        sanitizePdfText(`${doc.documentNumber} (Continued)`),
        {
          x: MARGIN_X,
          y,
          size: 9,
          font: fontBold,
          color: SLATE_MUTED,
        }
      );
      y -= 14;
      y = drawTableHeader(page, y, fontBold);
    }

    if (i % 2 === 1) {
      page.drawRectangle({
        x: MARGIN_X,
        y: y - rowHeight,
        width: CONTENT_WIDTH,
        height: rowHeight,
        color: SURFACE_TINT,
      });
    }

    page.drawText(String(i + 1), {
      x: MARGIN_X + 10,
      y: y - 16,
      size: 8.5,
      font: fontRegular,
      color: SLATE_MUTED,
    });

    let dY = y - 16;
    for (const dLine of descLines) {
      page.drawText(dLine, {
        x: MARGIN_X + 34,
        y: dY,
        size: 9,
        font: fontRegular,
        color: SLATE_INK,
      });
      dY -= 12;
    }

    page.drawText(String(item.quantity), {
      x: MARGIN_X + 320,
      y: y - 16,
      size: 8.5,
      font: fontRegular,
      color: SLATE_INK,
    });

    page.drawText(sanitizePdfText(formatMoney(item.unitPrice, doc.currency)), {
      x: MARGIN_X + 382,
      y: y - 16,
      size: 8.5,
      font: fontRegular,
      color: SLATE_INK,
    });

    const amtStr = sanitizePdfText(formatMoney(item.amount, doc.currency));
    page.drawText(amtStr, {
      x: MARGIN_X + CONTENT_WIDTH - 10 - fontBold.widthOfTextAtSize(amtStr, 8.5),
      y: y - 16,
      size: 8.5,
      font: fontBold,
      color: SLATE_INK,
    });

    y -= rowHeight;
    page.drawLine({
      start: { x: MARGIN_X, y },
      end: { x: PAGE_WIDTH - MARGIN_X, y },
      thickness: 0.5,
      color: BORDER_COLOR,
    });
  }

  y -= 16;

  // Ensure space for totals + payment details + signatory (move cleanly to new page if tight)
  const estimatePaymentDetailsLines = [
    profile.mpesaDetails,
    profile.bankDetails,
    profile.paymentTerms,
    doc.notes,
  ].filter(Boolean).length;
  const neededBottomHeight = estimatePaymentDetailsLines > 0 ? 190 : 140;
  if (y - neededBottomHeight < FOOTER_SAFE_Y) {
    page = createNewPage();
    y = PAGE_HEIGHT - 44;
  }

  // ---------------------------------------------------------------------------
  // 5. Financial Summary Box (right) & Payment Details (left)
  // ---------------------------------------------------------------------------
  const summaryW = 228;
  const summaryX = PAGE_WIDTH - MARGIN_X - summaryW;
  const leftDetailsW = CONTENT_WIDTH - summaryW - 22;

  let sY = y;
  const summaryRows: Array<{ label: string; value: string; bold?: boolean }> = [
    { label: "Subtotal", value: formatMoney(doc.subtotal, doc.currency) },
  ];
  if (doc.discountAmount > 0) {
    summaryRows.push({
      label: "Discount",
      value: `- ${formatMoney(doc.discountAmount, doc.currency)}`,
    });
  }
  if (doc.taxAmount > 0 || doc.taxRate > 0) {
    summaryRows.push({
      label: `Tax / VAT (${doc.taxRate}%)`,
      value: formatMoney(doc.taxAmount, doc.currency),
    });
  }
  summaryRows.push({
    label: "Total Amount",
    value: formatMoney(doc.totalAmount, doc.currency),
    bold: true,
  });
  if (doc.amountPaid > 0 || doc.type === "RECEIPT") {
    summaryRows.push({
      label: "Amount Paid",
      value: formatMoney(doc.amountPaid, doc.currency),
      bold: true,
    });
  }

  for (const row of summaryRows) {
    page.drawText(sanitizePdfText(row.label), {
      x: summaryX + 8,
      y: sY - 10,
      size: row.bold ? 9.2 : 8.5,
      font: row.bold ? fontBold : fontRegular,
      color: row.bold ? SLATE_INK : SLATE_MUTED,
    });
    const valStr = sanitizePdfText(row.value);
    const valFont = row.bold ? fontBold : fontRegular;
    const valSize = row.bold ? 9.2 : 8.5;
    page.drawText(valStr, {
      x: summaryX + summaryW - 8 - valFont.widthOfTextAtSize(valStr, valSize),
      y: sY - 10,
      size: valSize,
      font: valFont,
      color: SLATE_INK,
    });
    sY -= 16;
  }

  // Highlighted balance bar
  const balanceBarH = 26;
  const isSettled = doc.type === "RECEIPT" && doc.balanceDue <= 0.009;
  const balanceBarColor = isSettled ? EMERALD : doc.balanceDue > 0 ? SKY_PRIMARY : EMERALD;
  page.drawRectangle({
    x: summaryX,
    y: sY - balanceBarH,
    width: summaryW,
    height: balanceBarH,
    color: balanceBarColor,
  });
  const balLabel =
    doc.type === "RECEIPT" ? "STANDING BALANCE" : "BALANCE DUE";
  const balVal =
    isSettled ? "PAID IN FULL" : formatMoney(doc.balanceDue, doc.currency);
  page.drawText(balLabel, {
    x: summaryX + 8,
    y: sY - 16.5,
    size: 8.5,
    font: fontBold,
    color: WHITE,
  });
  page.drawText(sanitizePdfText(balVal), {
    x: summaryX + summaryW - 8 - fontBold.widthOfTextAtSize(balVal, 9.5),
    y: sY - 16.5,
    size: 9.5,
    font: fontBold,
    color: WHITE,
  });
  sY -= balanceBarH + 6;

  // Left: Payment Instructions & Notes (omit empty sections — never invent placeholders)
  let pY = y;
  const drawDetailSection = (headingText: string, bodyText?: string | null) => {
    if (!bodyText || !bodyText.trim()) return;
    const wrapped = wrapText(bodyText, fontRegular, 8, leftDetailsW - 16);
    const needed = 18 + wrapped.length * 10.5;
    if (pY - needed < FOOTER_SAFE_Y) {
      page = createNewPage();
      pY = PAGE_HEIGHT - 44;
    }
    page.drawText(headingText, {
      x: MARGIN_X,
      y: pY - 8,
      size: 7.5,
      font: fontBold,
      color: SKY_PRIMARY,
    });
    pY -= 18;
    for (const line of wrapped) {
      page.drawText(line, {
        x: MARGIN_X,
        y: pY,
        size: 8,
        font: fontRegular,
        color: SLATE_MUTED,
      });
      pY -= 10.5;
    }
    pY -= 8;
  };

  if (doc.type !== "RECEIPT") {
    drawDetailSection("M-PESA PAYMENT DETAILS", profile.mpesaDetails);
    drawDetailSection("BANK ACCOUNT DETAILS", profile.bankDetails);
  }
  drawDetailSection("NOTES", doc.notes);
  drawDetailSection("TERMS & CONDITIONS", profile.paymentTerms);

  // ---------------------------------------------------------------------------
  // 6. Signatory Block & Footer on all pages
  // ---------------------------------------------------------------------------
  let sigY = Math.min(sY, pY) - 24;
  if (sigY < FOOTER_SAFE_Y + 34) {
    page = createNewPage();
    sigY = PAGE_HEIGHT - 80;
  }

  page.drawLine({
    start: { x: MARGIN_X, y: sigY },
    end: { x: MARGIN_X + 190, y: sigY },
    thickness: 0.75,
    color: SLATE_LIGHT,
  });
  page.drawText(
    sanitizePdfText(profile.signatoryName || profile.businessName || "MegaScript Digital"),
    {
      x: MARGIN_X,
      y: sigY - 12,
      size: 8.5,
      font: fontBold,
      color: SLATE_INK,
    }
  );
  page.drawText(
    sanitizePdfText(profile.signatoryTitle || "Authorized Signatory"),
    {
      x: MARGIN_X,
      y: sigY - 23,
      size: 7.5,
      font: fontRegular,
      color: SLATE_MUTED,
    }
  );

  // Footer across every page
  const totalPages = pages.length;
  const generatedStamp = `Generated ${new Date().toISOString().slice(0, 10)}`;
  pages.forEach((p, idx) => {
    p.drawLine({
      start: { x: MARGIN_X, y: 48 },
      end: { x: PAGE_WIDTH - MARGIN_X, y: 48 },
      thickness: 0.6,
      color: BORDER_COLOR,
    });
    p.drawText(
      sanitizePdfText(
        `This is an official computer-generated document issued by ${
          profile.businessName || "MegaScript Digital"
        }. (${generatedStamp})`
      ),
      {
        x: MARGIN_X,
        y: 35,
        size: 7.2,
        font: fontRegular,
        color: SLATE_LIGHT,
      }
    );
    const pageLabel = `Page ${idx + 1} of ${totalPages}`;
    p.drawText(pageLabel, {
      x: PAGE_WIDTH - MARGIN_X - fontRegular.widthOfTextAtSize(pageLabel, 7.2),
      y: 35,
      size: 7.2,
      font: fontRegular,
      color: SLATE_LIGHT,
    });
  });

  return pdfDoc.save();
}
