import ExcelJS from "exceljs";

const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile("scripts/cache/tec.xlsx");

console.log("SHEETS:", wb.worksheets.map((w) => `${w.name} (${w.rowCount}x${w.columnCount})`));

for (const ws of wb.worksheets) {
  console.log("\n====", ws.name, "====");
  const max = Math.min(ws.rowCount, 8);
  for (let r = 1; r <= max; r++) {
    const row = ws.getRow(r);
    const vals = [];
    row.eachCell({ includeEmpty: false }, (cell, col) => {
      const v = cell.value;
      const text = v && typeof v === "object" && "richText" in v ? v.richText.map((t) => t.text).join("") : v;
      vals.push(`${col}:${String(text).slice(0, 40)}`);
    });
    console.log(r, vals.join(" | "));
  }
}
