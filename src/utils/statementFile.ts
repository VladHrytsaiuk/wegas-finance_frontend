import { format } from "date-fns";
import type { Worksheet } from "exceljs";

import type { ExportAccount, ExportData } from "../services/apiExport";

// Файл з операціями: Excel, CSV або PDF. Кожен рахунок — власна виписка з
// залишком на початок і кінець, а в Excel є ще й спільний аркуш.

export type StatementFormat = "xlsx" | "csv" | "pdf";
type Row = ExportData["rows"][number];

interface StatementOptions {
  data: ExportData;
  /** «1–30 листопада 2026» — у шапку. */
  period: string;
  fileName: string;
  /** Назва категорії разом із групою, якщо без неї незрозуміло. */
  categoryName: (id: string | undefined) => string | undefined;
}

const TYPE_LABEL: Record<string, string> = {
  expense: "Витрата",
  income: "Дохід",
  transfer: "Переказ",
  transfer_out: "Переказ з рахунку",
  transfer_in: "Переказ на рахунок",
  loan_give: "Дали в борг",
  loan_repay: "Нам повернули борг",
  debt_take: "Взяли в борг",
  debt_repay: "Повернули борг",
};
const OUTGOING = new Set(["expense", "transfer", "transfer_out", "loan_give", "debt_repay"]);

/** Зміна залишку в копійках. Списаний борг грошей не рухає. */
const movement = (tx: Row) => (tx.is_forgiveness ? 0 : OUTGOING.has(tx.type) ? -tx.amount : tx.amount);

export interface StatementTotals {
  incoming: number;
  outgoing: number;
}

export function totalsOf(rows: Row[]): StatementTotals {
  const moves = rows.map(movement);
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
  return { incoming: sum(moves.filter((m) => m > 0)), outgoing: -sum(moves.filter((m) => m < 0)) };
}

/** Залишок після кожної операції: ідемо від кінця періоду назад. */
function balances(rows: Row[], closing: number | undefined) {
  if (closing === undefined) return rows.map(() => undefined);
  let left = closing;
  return rows.map((tx) => {
    const after = left;
    left -= movement(tx);
    return after;
  });
}

export const accountTitle = (a: ExportAccount) => (a.card_number ? `${a.name} •${a.card_number.slice(-4)}` : a.name);

const byAccount = ({ accounts, rows }: ExportData) =>
  accounts.map((account) => ({ account, rows: rows.filter((tx) => tx.account_id === account.id) }));

export async function saveStatement(kind: StatementFormat, options: StatementOptions) {
  const blob = kind === "xlsx" ? await toExcel(options) : kind === "csv" ? toCsv(options) : await toPdf(options);
  const { saveAs } = await import("file-saver");
  saveAs(blob, `${options.fileName}.${kind}`);
}

// --- Excel ---

const HEAD = "FF047857";
const MONEY = "#,##0.00;[Red]-#,##0.00";

interface Column {
  title: string;
  width: number;
  value: (tx: Row, balance: number | undefined) => string | number | Date | undefined;
  format?: string;
}

/** Excel не знає часових поясів: зсуваємо, щоб у клітинці був місцевий час. */
const excelDate = (ms: number) => new Date(ms - new Date(ms).getTimezoneOffset() * 60_000);

const columns = (categoryName: StatementOptions["categoryName"], shape: { account: boolean; balance: boolean }): Column[] => [
  { title: "Дата", width: 17, value: (tx) => excelDate(tx.date), format: "dd.mm.yyyy hh:mm" },
  { title: "Тип", width: 19, value: (tx) => TYPE_LABEL[tx.type] ?? tx.type },
  { title: "Категорія", width: 24, value: (tx) => categoryName(tx.category_id) ?? tx.category?.name },
  { title: "Контрагент", width: 26, value: (tx) => tx.counterparty?.name },
  { title: "Сума", width: 14, value: (tx) => movement(tx) / 100, format: MONEY },
  { title: "Валюта", width: 8, value: (tx) => tx.account?.currency || tx.currency },
  ...(shape.account ? [{ title: "Рахунок", width: 24, value: (tx: Row) => tx.account?.name }] : []),
  ...(shape.balance
    ? [{ title: "Залишок", width: 14, value: (_: Row, balance?: number) => (balance === undefined ? undefined : balance / 100), format: MONEY }]
    : []),
  { title: "Нотатка", width: 40, value: (tx) => tx.note },
  { title: "Теги", width: 18, value: (tx) => tx.tags?.join(", ") },
  { title: "Хто вніс", width: 14, value: (tx) => tx.user_name },
];

function fillSheet(sheet: Worksheet, head: (string | number)[][], cols: Column[], rows: Row[], left: (number | undefined)[]) {
  head.forEach((line, i) => {
    const row = sheet.addRow(line);
    if (i === 0) row.font = { bold: true, size: 14 };
    if (typeof line[1] === "number") row.getCell(2).numFmt = MONEY;
  });
  if (head.length) sheet.addRow([]);
  const title = sheet.addRow(cols.map((c) => c.title));
  title.font = { bold: true, color: { argb: "FFFFFFFF" } };
  title.eachCell((cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: HEAD } };
  });
  rows.forEach((tx, i) => {
    const row = sheet.addRow(cols.map((c) => c.value(tx, left[i])));
    cols.forEach((c, at) => {
      if (c.format) row.getCell(at + 1).numFmt = c.format;
    });
  });
  cols.forEach((c, i) => (sheet.getColumn(i + 1).width = c.width));
  sheet.views = [{ state: "frozen", ySplit: title.number }];
  sheet.autoFilter = { from: { row: title.number, column: 1 }, to: { row: title.number + rows.length, column: cols.length } };
}

async function toExcel({ data, period, categoryName }: StatementOptions) {
  const { default: ExcelJS } = await import("exceljs");
  const book = new ExcelJS.Workbook();
  const parts = byAccount(data);
  if (parts.length !== 1) {
    fillSheet(book.addWorksheet("Усі операції"), [], columns(categoryName, { account: true, balance: false }), data.rows, []);
  }
  const used = new Set<string>(["усі операції"]);
  for (const { account, rows } of parts) {
    const { incoming, outgoing } = totalsOf(rows);
    const full = account.closing !== undefined;
    const head: (string | number)[][] = [
      [accountTitle(account)],
      [`Період: ${period}`],
      ...(full ? [["На початок", account.opening! / 100]] : []),
      ["Надійшло", incoming / 100],
      ["Пішло", -outgoing / 100],
      ...(full ? [["На кінець", account.closing! / 100]] : []),
    ];
    // Назва аркуша: до 31 символу, без службових знаків і без повторів.
    const card = account.card_number ? ` •${account.card_number.slice(-4)}` : "";
    const base = (account.name.replace(/[\\/*?:[\]]/g, " ").replace(/^'+|'+$/g, "").trim().slice(0, 28 - card.length).trim() || "Рахунок") + card;
    let name = base;
    for (let i = 2; used.has(name.toLowerCase()); i++) name = `${base} ${i}`;
    used.add(name.toLowerCase());
    fillSheet(book.addWorksheet(name), head, columns(categoryName, { account: false, balance: full }), rows, balances(rows, account.closing));
  }
  const buffer = await book.xlsx.writeBuffer();
  return new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

// --- CSV: крапка з комою й десяткова кома, як чекає Excel з українськими налаштуваннями ---

/** Текст, що починається з «=», таблиця виконала б як формулу. */
const csvCell = (value: string) => `"${(/^[=@]/.test(value) ? `'${value}` : value).replace(/"/g, '""').replace(/\s*\n\s*/g, " ")}"`;

function toCsv({ data, categoryName }: StatementOptions) {
  const single = data.accounts.length === 1 ? data.accounts[0] : undefined;
  const cols = columns(categoryName, { account: true, balance: single?.closing !== undefined });
  const left = balances(data.rows, single?.closing);
  const lines = data.rows.map((tx, i) =>
    cols
      .map((c) => {
        const value = c.title === "Дата" ? format(tx.date, "dd.MM.yyyy HH:mm") : c.value(tx, left[i]);
        return typeof value === "number" ? value.toFixed(2).replace(".", ",") : csvCell(String(value ?? ""));
      })
      .join(";"),
  );
  const text = [cols.map((c) => csvCell(c.title)).join(";"), ...lines].join("\r\n");
  return new Blob(["\ufeff", text], { type: "text/csv;charset=utf-8" });
}

// --- PDF: виписка для друку, рахунок за рахунком ---

const pdfMoney = (minor: number) =>
  `${minor < 0 ? "-" : ""}${Math.floor(Math.abs(minor) / 100).toString().replace(/\B(?=(\d{3})+$)/g, " ")},${String(Math.abs(minor) % 100).padStart(2, "0")}`;

async function toPdf({ data, period, categoryName }: StatementOptions) {
  const [{ default: jsPDF }, { default: autoTable }, { fontBase64 }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
    import("./fonts/roboto"),
  ]);
  const doc = new jsPDF();
  doc.addFileToVFS("Roboto-Regular.ttf", fontBase64);
  doc.addFont("Roboto-Regular.ttf", "Roboto", "normal");
  doc.setFont("Roboto");

  byAccount(data).forEach(({ account, rows }, index) => {
    if (index > 0) doc.addPage();
    const { incoming, outgoing } = totalsOf(rows);
    const full = account.closing !== undefined;
    doc.setFontSize(16);
    doc.text(accountTitle(account), 14, 18);
    doc.setFontSize(10);
    doc.setTextColor(90);
    doc.text(`Виписка за період: ${period}. Валюта: ${account.currency}`, 14, 25);
    doc.setTextColor(0);
    const facts = [
      ...(full ? [["На початок", pdfMoney(account.opening!)]] : []),
      ["Надійшло", pdfMoney(incoming)],
      ["Пішло", pdfMoney(-outgoing)],
      ...(full ? [["На кінець", pdfMoney(account.closing!)]] : []),
    ];
    facts.forEach(([label, value], i) => {
      const x = 14 + i * 46;
      doc.setFontSize(9);
      doc.setTextColor(90);
      doc.text(label, x, 34);
      doc.setFontSize(12);
      doc.setTextColor(0);
      doc.text(value, x, 40);
    });
    const left = balances(rows, account.closing);
    autoTable(doc, {
      head: [["Дата", "Операція", "Категорія", "Сума", ...(full ? ["Залишок"] : [])]],
      body: rows.map((tx, i) => [
        format(tx.date, "dd.MM.yyyy HH:mm"),
        [...new Set([tx.counterparty?.name, tx.note].filter(Boolean))].join(". ") || TYPE_LABEL[tx.type] || "",
        tx.type === "expense" || tx.type === "income" ? (categoryName(tx.category_id) ?? "") : TYPE_LABEL[tx.type],
        pdfMoney(movement(tx)),
        ...(full ? [pdfMoney(left[i]!)] : []),
      ]),
      startY: 46,
      margin: { top: 14, bottom: 16 },
      theme: "striped",
      styles: { font: "Roboto", fontSize: 8.5, cellPadding: 2 },
      headStyles: { fillColor: [4, 120, 87], fontStyle: "normal" },
      columnStyles: { 0: { cellWidth: 30 }, 2: { cellWidth: 38 }, 3: { halign: "right", cellWidth: 24 }, 4: { halign: "right", cellWidth: 26 } },
      didParseCell: (cell) => {
        if (cell.section === "head" && cell.column.index >= 3) cell.cell.styles.halign = "right";
      },
    });
  });

  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(120);
    doc.text(`Сторінка ${i} з ${pages}`, 196, 290, { align: "right" });
  }
  return doc.output("blob");
}
