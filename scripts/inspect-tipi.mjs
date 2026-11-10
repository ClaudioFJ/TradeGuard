import ExcelJS from "exceljs";

const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile("scripts/cache/tipi.xlsx");
console.log("SHEETS:", wb.worksheets.map((w) => `${w.name} (${w.rowCount}x${w.columnCount})`));

const ws = wb.worksheets[0];
for (let r = 1; r <= 40; r++) {
  const row = ws.getRow(r);
  const vals = [];
  row.eachCell({ includeEmpty: true }, (cell, col) => {
    const v = cell.value;
    const text = v && typeof v === "object" && "richText" in v ? v.richText.map((t) => t.text).join("") : v;
    if (text !== null && text !== undefined && String(text).trim() !== "") vals.push(`${col}=${String(text).slice(0, 70)}`);
  });
  if (vals.length) console.log(r, "::", vals.join(" | "));
}
