export interface ExportSheet {
  name: string;
  data: Record<string, string | number>[];
}

/** Звіт з кількох аркушів: назва, період і таблиця на кожному. */
export async function exportToExcel(sheets: ExportSheet[], fileName: string, period: string) {
  const [{ default: ExcelJS }, { saveAs }] = await Promise.all([import("exceljs"), import("file-saver")]);
  const workbook = new ExcelJS.Workbook();

  for (const { name, data } of sheets) {
    const sheet = workbook.addWorksheet(name);
    sheet.addRow([name]).font = { bold: true, size: 14 };
    sheet.addRow([`Період: ${name === "По місяцях" ? "останні 12 місяців" : period}`]).font = { color: { argb: "FF6B7280" } };
    sheet.addRow([]);
    const keys = Object.keys(data[0]);
    const head = sheet.addRow(keys);
    head.font = { bold: true, color: { argb: "FFFFFFFF" } };
    head.eachCell((cell) => {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF047857" } };
    });
    for (const item of data) {
      const row = sheet.addRow(keys.map((key) => item[key]));
      row.eachCell((cell) => {
        if (typeof cell.value === "number") cell.numFmt = "#,##0.00";
      });
    }
    keys.forEach((key, i) => {
      const longest = Math.max(key.length, ...data.map((row) => String(row[key]).length));
      sheet.getColumn(i + 1).width = Math.min(50, Math.max(12, longest + 2));
    });
    sheet.views = [{ state: "frozen", ySplit: head.number }];
  }

  const buffer = await workbook.xlsx.writeBuffer();
  saveAs(new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `${fileName}.xlsx`);
}
