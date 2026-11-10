import ExcelJS from "exceljs";

const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile("scripts/cache/tec.xlsx");

const ws = wb.getWorksheet("Anexo I - TEC");
console.log("dims", ws.rowCount, ws.columnCount);
for (let r = 9; r <= 40; r++) {
  const row = ws.getRow(r);
  const vals = [];
  row.eachCell({ includeEmpty: true }, (cell, col) => {
    const v = cell.value;
    const text = v && typeof v === "object" && "richText" in v ? v.richText.map((t) => t.text).join("") : v;
    if (text !== null && text !== undefined && String(text).trim() !== "") vals.push(`${col}=${String(text).slice(0, 55)}`);
  });
  console.log(r, "::", vals.join(" | "));
}

const ws2 = wb.getWorksheet("Anexo II - Diferentes da TEC");
console.log("\nANEXO II count", ws2.rowCount);
let n = 0;
for (let r = 4; r <= ws2.rowCount && n < 12; r++) {
  const code = String(ws2.getRow(r).getCell(1).value ?? "").trim();
  if (/^\d{4}\.\d{2}\.\d{2}$/.test(code)) {
    const row = ws2.getRow(r);
    console.log(code, "| tec:", row.getCell(3).value, "| aplicada:", row.getCell(6).value, "|", String(row.getCell(2).value).slice(0, 50));
    n++;
  }
}
