/**
 * Gera a base de dados do TradeGuard a partir de fontes oficiais:
 *  - NCM vigente: API pública Classif do Portal Único Siscomex
 *  - Imposto de Importação: planilha TEC (Resolução Gecex 272/2021, Anexos I a X)
 *  - IPI: planilha TIPI da Receita Federal
 *
 * Uso: node scripts/build-data.mjs
 * Os arquivos brutos ficam em scripts/cache (baixados automaticamente).
 */
import fs from "node:fs/promises";
import path from "node:path";
import ExcelJS from "exceljs";

const ROOT = process.cwd();
const CACHE = path.join(ROOT, "scripts", "cache");
const OUT = path.join(ROOT, "src", "data");

const TEC_URL =
  "https://www.gov.br/mdic/pt-br/assuntos/camex/estrategia-comercial/arquivos-listas/26-10-2026-anexos-i-a-x-resolucao-gecex-272-21.xlsx";
const TIPI_URL =
  "https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/legislacao/documentos-e-arquivos/tipi.xlsx";
const NCM_URL =
  "https://portalunico.siscomex.gov.br/classif/api/publico/nomenclatura/download/json";

const TEC_FILE = path.join(CACHE, "tec.xlsx");
const TIPI_FILE = path.join(CACHE, "tipi.xlsx");
const NCM_FILE = path.join(CACHE, "ncm-siscomex.json");

const TODAY = new Date("2026-10-26T12:00:00-03:00");

async function download(url, file) {
  try {
    await fs.access(file);
    console.log("· cache:", path.basename(file));
    return;
  } catch {}
  console.log("↓ baixando:", url);
  const res = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 TradeGuard" } });
  if (!res.ok) throw new Error(`${res.status} ao baixar ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await fs.mkdir(CACHE, { recursive: true });
  await fs.writeFile(file, buf);
}

function cellText(cell) {
  const v = cell?.value;
  if (v == null) return "";
  if (typeof v === "object" && "richText" in v) return v.richText.map((t) => t.text).join("");
  if (typeof v === "object" && "text" in v) return String(v.text);
  if (typeof v === "object" && "result" in v) return String(v.result ?? "");
  return String(v);
}

function num(value) {
  if (value == null) return null;
  if (typeof value === "object" && "result" in value) value = value.result;
  if (typeof value === "number") return value;
  const s = String(value).trim().replace(",", ".").replace("%", "");
  if (!s || s === "-" || /^NT$/i.test(s)) return 0;
  // células da TEC trazem sufixos como "12,6BK" ou "16BIT"
  const m = s.match(/^-?\d+(?:\.\d+)?/);
  if (!m) return null;
  const n = Number(m[0]);
  return Number.isFinite(n) ? n : null;
}

function plain(text) {
  return String(text || "")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)))
    .replace(/\s+/g, " ")
    .trim();
}

function isoDate(value) {
  if (!value) return null;
  if (value instanceof Date) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, "0");
    const d = String(value.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  const s = String(value).trim();
  let m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) return isoDate(d);
  return null;
}

const is8 = (code) => /^\d{4}\.\d{2}\.\d{2}$/.test(String(code || "").trim());
const norm = (code) => String(code || "").trim();

async function buildNcm() {
  await download(NCM_URL, NCM_FILE);
  const json = JSON.parse(await fs.readFile(NCM_FILE, "utf8"));
  const rows = json.Nomenclaturas.map((n) => [norm(n.Codigo), plain(n.Descricao)]).filter(([code]) => code);
  const leaves = rows.filter(([code]) => is8(code)).length;
  console.log(`  NCM: ${rows.length} nós, ${leaves} códigos de 8 dígitos`);
  return {
    meta: {
      fonte: "Portal Único Siscomex · Classif (API pública)",
      ato: json.Ato || null,
      vigencia: json.Data_Ultima_Atualizacao_NCM || null,
      geradoEm: new Date().toISOString().slice(0, 10),
      total: rows.length,
      folhas: leaves,
    },
    rows,
  };
}

async function buildTec() {
  await download(TEC_URL, TEC_FILE);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(TEC_FILE);

  const tec = {}; // ncm -> { tec, aplicada, fund, bk }
  const excecoes = {};
  const aeronautico = new Set();

  const addExcecao = (ncm, data) => {
    if (!is8(ncm)) return;
    (excecoes[ncm] ||= []).push(data);
  };

  // Anexo I — TEC base
  const a1 = wb.getWorksheet("Anexo I - TEC");
  for (let r = 9; r <= a1.rowCount; r++) {
    const row = a1.getRow(r);
    const ncm = norm(cellText(row.getCell(1)));
    if (!is8(ncm)) continue;
    const raw = cellText(row.getCell(3));
    const v = num(raw);
    if (v == null) continue;
    const bk = /BIT/.test(raw) ? "BIT" : /BK/.test(raw) ? "BK" : undefined;
    tec[ncm] = { tec: v, aplicada: v, bk };
  }

  // Anexo II — alíquotas brasileiras diferentes da TEC (prevalece)
  const a2 = wb.getWorksheet("Anexo II - Diferentes da TEC");
  let overrides = 0;
  for (let r = 4; r <= a2.rowCount; r++) {
    const row = a2.getRow(r);
    const ncm = norm(cellText(row.getCell(1)));
    if (!is8(ncm)) continue;
    const aplicada = num(row.getCell(6).value);
    const base = num(row.getCell(3).value);
    const fund = plain(row.getCell(7));
    const bitbk = cellText(row.getCell(4)).trim();
    if (aplicada == null) continue;
    const prev = tec[ncm];
    tec[ncm] = {
      tec: base ?? prev?.tec ?? aplicada,
      aplicada,
      fund: fund || undefined,
      bk: bitbk || prev?.bk,
    };
    if (prev && prev.tec !== aplicada) overrides++;
  }

  // Anexo III — regime aeronáutico (lista de NCMs de 4 dígitos)
  const a3 = wb.getWorksheet("Anexo III - Setor Aeronáutico");
  for (let r = 5; r <= a3.rowCount; r++) {
    a3.getRow(r).eachCell({ includeEmpty: false }, (cell) => {
      const code = norm(cellText(cell));
      if (/^\d{4}\.\d{2}$/.test(code)) aeronautico.add(code);
    });
  }

  // Anexos com alíquotas específicas (ex/quotas)
  const specs = [
    { sheet: "Anexo IV - Desabastecimento", ncm: 1, rate: 4, desc: 3, ato: 7, ini: 10, fim: 11, label: "IV · Desabastecimento" },
    { sheet: "Anexo V - LETEC", ncm: 1, rate: 3, desc: 4, ato: 9, ini: 7, fim: 8, label: "V · LETEC" },
    { sheet: "Anexo VI - LEBITBK", ncm: 1, rate: 4, desc: 3, ato: 7, ini: 8, fim: 9, label: "VI · LEBIT/BK" },
    { sheet: "Anexo VIII - Concessões OMC", ncm: 1, rate: 3, desc: 4, ato: 8, ini: 9, fim: null, label: "VIII · OMC" },
    { sheet: "Anexo IX - DCC", ncm: 1, rate: 3, desc: 4, ato: 9, ini: 7, fim: 8, label: "IX · DCC" },
    { sheet: "Anexo X - Automotivos ACE-14", ncm: 1, rate: 3, desc: 4, ato: 9, ini: 7, fim: 8, label: "X · ACE-14" },
  ];

  for (const s of specs) {
    const ws = wb.getWorksheet(s.sheet);
    if (!ws) continue;
    let added = 0;
    for (let r = 5; r <= ws.rowCount; r++) {
      const row = ws.getRow(r);
      const ncm = norm(cellText(row.getCell(s.ncm)));
      if (!is8(ncm)) continue;
      const rate = num(row.getCell(s.rate).value);
      if (rate == null) continue;
      const inicio = isoDate(row.getCell(s.ini)?.value);
      const fim = s.fim ? isoDate(row.getCell(s.fim)?.value) : null;
      if (fim && fim < "2026-10-26") continue;
      let ato = cellText(row.getCell(s.ato));
      if (!ato || ato === "[object Object]") ato = "";
      addExcecao(ncm, {
        a: s.label,
        r: rate,
        d: cellText(row.getCell(s.desc)).replace(/\s+/g, " ").trim().slice(0, 180) || undefined,
        ato: ato.replace(/\s+/g, " ").trim() || undefined,
        ini: inicio || undefined,
        fim: fim || undefined,
      });
      added++;
    }
    console.log(`  ${s.label}: ${added} faixas`);
  }

  const out = {};
  for (const [ncm, v] of Object.entries(tec)) {
    out[ncm] = {
      tec: v.tec,
      ii: v.aplicada,
      ...(v.fund ? { fund: v.fund } : {}),
      ...(v.bk ? { bk: v.bk } : {}),
    };
  }
  console.log(`  TEC: ${Object.keys(out).length} NCMs · ${overrides} alíquotas diferentes da TEC`);
  console.log(`  Exceções ativas: ${Object.keys(excecoes).length} NCMs`);
  return { tec: out, excecoes, aeronautico: [...aeronautico] };
}

async function buildTipi() {
  await download(TIPI_URL, TIPI_FILE);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(TIPI_FILE);
  const ws = wb.getWorksheet("Tabela Completa") || wb.worksheets[0];

  const ipi = {};
  const ex = {};
  for (let r = 9; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const ncm = norm(cellText(row.getCell(1)));
    if (!is8(ncm)) continue;
    const exCode = cellText(row.getCell(2)).trim();
    const rateRaw = cellText(row.getCell(4)).trim();
    if (!rateRaw) continue;
    const rate = /^NT$/i.test(rateRaw) ? 0 : num(rateRaw);
    if (rate == null) continue;
    if (exCode && exCode !== "-") {
      (ex[ncm] ||= []).push({ ex: exCode, r: rate, d: cellText(row.getCell(3)).replace(/\s+/g, " ").trim().slice(0, 160) });
      if (!(ncm in ipi)) ipi[ncm] = rate;
    } else {
      ipi[ncm] = rate;
    }
  }
  console.log(`  TIPI: ${Object.keys(ipi).length} NCMs · ${Object.keys(ex).length} com EX`);
  return { ipi, ex };
}

function chapterOf(ncm) {
  return String(ncm).slice(0, 2);
}

async function main() {
  await fs.mkdir(CACHE, { recursive: true });
  console.log("NCM …");
  const ncm = await buildNcm();
  console.log("TEC/TIPI …");
  const { tec, excecoes, aeronautico } = await buildTec();
  const { ipi, ex } = await buildTipi();

  // junta tributos por NCM de 8 dígitos
  const tributos = {};
  const all = new Set([...Object.keys(ncm.rows.filter(([c]) => is8(c)).map(([c]) => c)), ...Object.keys(tec), ...Object.keys(ipi)]);
  let semII = 0;
  let semIPI = 0;
  for (const code of all) {
    const t = tec[code];
    const p = ipi[code];
    if (!t) semII++;
    if (p == null) semIPI++;
    const entry = {};
    if (t) {
      entry.tec = t.tec;
      entry.ii = t.ii;
      if (t.fund) entry.fund = t.fund;
      if (t.bk) entry.bk = t.bk;
    }
    if (p != null) entry.ipi = Math.round(p * 100) / 100;
    if (ex[code]) entry.exIpi = ex[code].length;
    if (Object.keys(entry).length) tributos[code] = entry;
  }

  const meta = {
    ...ncm.meta,
    tecFonte: "MDIC · Resolução Gecex 272/2021 (Anexos I a X, consolidada)",
    ipiFonte: "Receita Federal · TIPI 2022 (ADE RFB 1/2026)",
    tecAtualizado: "2026-10-26",
    ipiAtualizado: "2026-02-01",
    cobertura: {
      ncm8: ncm.rows.filter(([c]) => is8(c)).length,
      comII: all.size - semII,
      comIPI: all.size - semIPI,
      excecoes: Object.keys(excecoes).length,
    },
  };

  await fs.mkdir(OUT, { recursive: true });
  await fs.writeFile(path.join(OUT, "ncm.json"), JSON.stringify({ meta: ncm.meta, rows: ncm.rows }));
  await fs.writeFile(path.join(OUT, "tributos.json"), JSON.stringify({ meta, tributos, excecoes, aeronautico }));
  await fs.writeFile(
    path.join(OUT, "meta.json"),
    JSON.stringify({ ...meta, geradoEm: new Date().toISOString() }, null, 2),
  );

  for (const f of ["ncm.json", "tributos.json"]) {
    const st = await fs.stat(path.join(OUT, f));
    console.log(`✓ ${f} — ${(st.size / 1024).toFixed(0)} KB`);
  }
  console.log("✓ meta.json");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
