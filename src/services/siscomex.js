/**
 * Camada de dados NCM.
 *
 * Ordem de uso:
 *  1. snapshot oficial embutido (Siscomex/Classif, gerado por scripts/build-data.mjs)
 *  2. sincronização ao vivo pelo proxy /api/siscomex (dev/preview)
 *  3. fallback BrasilAPI (CORS aberto)
 *
 * A TEC (II) e a TIPI (IPI) vêm da planilha consolidada do MDIC e da Receita.
 */
const LIVE_PATH = "/api/siscomex/classif/api/publico/nomenclatura/download/json";
const BRASILAPI = "https://brasilapi.com.br/api/ncm/v1";

let state = {
  catalog: null,
  byDigits: null,
  byCode: null,
  chapters: [],
  tributos: null,
  excecoes: {},
  meta: null,
  source: "snapshot",
  live: false,
  loadedAt: null,
  syncing: false,
};

let searchIndex = null;
let catalogMap = null;

const isLeaf = (code) => /^\d{4}\.\d{2}\.\d{2}$/.test(code);
const digits = (code) => String(code ?? "").replace(/\D/g, "");

function normalizeText(text) {
  return String(text ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function buildSearchIndex(s) {
  const descriptions = new Map(s.catalog.map(([code, description]) => [digits(code), description]));
  searchIndex = s.catalog
    .filter(([code]) => isLeaf(code))
    .map(([code, description]) => {
      const codeDigits = digits(code);
      const parents = [];
      for (let length = 2; length < codeDigits.length; length += 1) {
        const parent = descriptions.get(codeDigits.slice(0, length));
        if (parent) parents.push(parent);
      }
      return {
        code,
        description,
        directNd: normalizeText(description),
        nd: normalizeText([description, ...parents].join(" ")),
        cd: codeDigits,
        tributos: s.tributos[code] ?? null,
      };
    });
  return searchIndex;
}

function buildIndexes(rows) {
  const byDigits = new Map();
  const byCode = new Map();
  const chapters = [];
  for (const [code, description] of rows) {
    byCode.set(code, description);
    byDigits.set(digits(code), { code, description });
    if (/^\d{2}$/.test(code)) chapters.push({ code, label: description });
  }
  return { byDigits, byCode, chapters };
}

function normalizeRows(payload) {
  if (Array.isArray(payload?.Nomenclaturas)) {
    return payload.Nomenclaturas.map((n) => [String(n.Codigo ?? "").trim(), String(n.Descricao ?? "").replace(/\s+/g, " ").trim()]).filter(
      ([c]) => c,
    );
  }
  if (Array.isArray(payload)) {
    return payload
      .map((n) => [String(n.codigo ?? "").trim(), String(n.descricao ?? "").replace(/\s+/g, " ").trim()])
      .filter(([c]) => c);
  }
  return [];
}

async function fetchJson(url, timeout = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { accept: "application/json" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const type = res.headers.get("content-type") ?? "";
    if (!type.includes("json")) throw new Error("Resposta não é JSON");
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/** Garante a base carregada (lazy, ~1,7 MB no total). */
export async function ensureCatalog() {
  if (state.catalog) return state;

  const [ncmModule, tribModule] = await Promise.all([import("../data/ncm.json"), import("../data/tributos.json")]);
  return loadCatalogData(ncmModule.default ?? ncmModule, tribModule.default ?? tribModule);
}

/** Carrega a base a partir dos dados já lidos (usado por ensureCatalog e pelos testes automáticos). */
export function loadCatalogData(ncm, trib) {
  const rows = ncm.rows;
  const { byDigits, byCode, chapters } = buildIndexes(rows);
  state = {
    ...state,
    catalog: rows,
    byDigits,
    byCode,
    chapters,
    tributos: trib.tributos,
    excecoes: trib.excecoes ?? {},
    meta: { ...ncm.meta, ...trib.meta },
    source: "snapshot",
    live: false,
    loadedAt: new Date().toISOString(),
  };
  searchIndex = null;
  catalogMap = null;
  return state;
}

export async function syncLive() {
  if (state.syncing) return { ok: false, reason: "Sincronização em andamento." };
  state.syncing = true;
  try {
    let rows = [];
    let meta = null;
    let source = null;

    try {
      const payload = await fetchJson(LIVE_PATH, 15000);
      rows = normalizeRows(payload);
      if (!rows.length) throw new Error("Tabela vazia");
      meta = {
        ato: payload.Ato ?? null,
        vigencia: payload.Data_Ultima_Atualizacao_NCM ?? null,
        fonte: "Portal Único Siscomex · Classif",
      };
      source = "siscomex";
    } catch {
      const payload = await fetchJson(BRASILAPI, 15000);
      rows = normalizeRows(payload);
      if (!rows.length) throw new Error("Tabela vazia");
      meta = { ato: "Tabela NCM (BrasilAPI)", vigencia: new Date().toISOString().slice(0, 10), fonte: "BrasilAPI · NCM" };
      source = "brasilapi";
    }

    const { byDigits, byCode, chapters } = buildIndexes(rows);
    state = { ...state, catalog: rows, byDigits, byCode, chapters, meta: { ...state.meta, ...meta }, source, live: true, loadedAt: new Date().toISOString() };
    searchIndex = null;
    catalogMap = null;
    return { ok: true, source, count: rows.length, meta };
  } catch (error) {
    return { ok: false, reason: error.message ?? "Falha ao sincronizar." };
  } finally {
    state.syncing = false;
  }
}

export function getState() {
  return state;
}

export async function getNcm(code) {
  await ensureCatalog();
  const clean = String(code ?? "").trim();
  const key = digits(clean);
  const entry = state.byDigits.get(key);
  if (!entry) return null;

  const ancestors = [];
  for (const [d, item] of state.byDigits) {
    if (d.length < key.length && key.startsWith(d)) ancestors.push(item);
  }
  ancestors.sort((a, b) => a.code.length - b.code.length);

  const tributos = state.tributos[entry.code] ?? null;
  const excecoes = state.excecoes[entry.code] ?? [];
  return { ...entry, tributos, excecoes, ancestors, leaf: isLeaf(entry.code) };
}

export async function getTributos(code) {
  await ensureCatalog();
  const entry = state.byDigits.get(digits(code));
  if (!entry) return null;
  return state.tributos[entry.code] ?? null;
}

export async function getExcecoes(code) {
  await ensureCatalog();
  const entry = state.byDigits.get(digits(code));
  if (!entry) return [];
  return state.excecoes[entry.code] ?? [];
}

export async function getChapterOptions() {
  const s = await ensureCatalog();
  return s.chapters;
}

export async function searchNcm(query, { limit = 40, leavesOnly = true, chapter = null } = {}) {
  const s = await ensureCatalog();
  const index = searchIndex ?? buildSearchIndex(s);
  const raw = String(query ?? "").trim();
  const q = normalizeText(raw).replace(/\s+/g, " ");
  const qDigits = /^[\d.\s-]+$/.test(raw) ? digits(raw) : "";
  const ignored = new Set([
    "de", "da", "do", "das", "dos", "com", "para", "por", "em", "no", "na", "tipo", "modelo", "produto", "item",
    "adult", "adults", "mini", "foldable", "folding", "portable", "new", "hot", "selling", "wholesale", "original",
  ]);
  const tokens = q.split(" ").filter((token) => token.length >= 3 && !ignored.has(token) && !/\d/.test(token));
  const tokenForms = (token) => {
    const aliases = {
      bicicleta: ["bicicletas", "ciclo", "ciclos", "velocipede", "velocipedes", "bicycle", "bicycles", "bike", "bikes", "motocicleta", "motocicletas"],
      bike: ["bicicleta", "bicicletas", "ciclo", "ciclos", "bicycle", "bicycles", "motocicleta", "motocicletas"],
      bicycle: ["bicicleta", "bicicletas", "ciclo", "ciclos", "bike", "bikes", "motocicleta", "motocicletas"],
      cycle: ["bicicleta", "bicicletas", "ciclo", "ciclos", "bicycle", "bicycles", "bike", "bikes", "motocicleta", "motocicletas"],
      cycles: ["bicicleta", "bicicletas", "ciclo", "ciclos", "bicycle", "bicycles", "bike", "bikes", "motocicleta", "motocicletas"],
      foldable: ["dobravel", "dobraveis", "folding"],
      folding: ["dobravel", "dobraveis", "foldable"],
      eletrica: ["eletrico", "eletricos", "motor", "motorizado", "electric", "electrical"],
      eletrico: ["eletrica", "eletricas", "motor", "motorizado", "electric", "electrical"],
      electric: ["eletrica", "eletrico", "eletricas", "motor", "motorizado"],
      battery: ["bateria", "baterias", "acumulador", "acumuladores", "motor", "eletrico", "eletrica"],
      smartphone: ["telefone", "telefones", "celular", "celulares"],
      celular: ["telefone", "telefones", "smartphone", "smartphones"],
      notebook: ["computador", "portatil", "portateis"],
      laptop: ["computador", "portatil", "portateis"],
      tenis: ["calcado", "calcados", "calçado", "calçados"],
      fone: ["auscultador", "auscultadores", "headphone", "headphones"],
    };
    const forms = new Set([token, ...(aliases[token] ?? [])]);
    if (token.length > 5 && token.endsWith("s")) forms.add(token.slice(0, -1));
    if (token.length > 6 && token.endsWith("es")) forms.add(token.slice(0, -2));
    return [...forms];
  };
  const results = [];

  for (const item of index) {
    if (chapter && !item.code.startsWith(chapter)) continue;
    let score = 0;

    if (q) {
      if (qDigits.length >= 4 && item.cd === qDigits) score = 1000;
      else if (qDigits.length >= 2 && item.cd.startsWith(qDigits)) score = 700 + qDigits.length * 10;
      else if (item.nd.includes(q)) score = 500 - Math.min(100, item.nd.indexOf(q));
      else {
        const words = item.nd.split(/[^a-z0-9]+/).filter(Boolean);
        const directWords = item.directNd.split(/[^a-z0-9]+/).filter(Boolean);
        const matched = tokens.filter((token) => {
          const electricalTerm = ["eletrica", "eletrico", "electric", "battery", "bateria"].includes(token);
          const bicycleTerm = ["bicicleta", "bike", "bicycle", "cycle", "cycles"].includes(token);
          return tokenForms(token).some((form) => {
            const directMatch = directWords.some((word) => word === form || word.startsWith(form));
            if (bicycleTerm && !directMatch) {
              const poweredCycleNcm = item.code.startsWith("8711.") && /outros ciclos equipados com motor auxiliar/.test(item.nd);
              if (!poweredCycleNcm) return false;
            }
            if (electricalTerm && bicycleTerm && !directMatch) return false;
            if (electricalTerm && ["motor", "motorizado"].includes(form)) {
              if (/\bsem motor\b/.test(item.nd) || !directWords.some((word) => word.startsWith("eletric") || word.startsWith("electric"))) return false;
            }
            return directMatch || words.some((word) => word === form || word.startsWith(form));
          });
        });
        const coverage = tokens.length ? matched.length / tokens.length : 0;
        const minimumMatches = tokens.length < 2 ? 1 : Math.max(2, Math.ceil(tokens.length * 0.6));
        if (matched.length >= minimumMatches) {
          const productHeadMatch = tokens.some((token) =>
            tokenForms(token).some((form) => directWords[0] === form || directWords[0]?.startsWith(form)),
          );
          score = 170 + matched.length * 65 + Math.round(coverage * 100) + (productHeadMatch ? 110 : 0);
        }
      }
    } else {
      score = 1;
    }

    if (!score) continue;
    results.push({ ...item, score });
  }

  results.sort((a, b) => b.score - a.score || a.code.localeCompare(b.code));
  return results.slice(0, limit);
}

export async function getCatalogMap() {
  const s = await ensureCatalog();
  if (!catalogMap) {
    catalogMap = new Map(s.catalog.filter(([code]) => isLeaf(code)).map(([code, description]) => [code, description]));
  }
  return catalogMap;
}

export async function resolveMany(codes) {
  await ensureCatalog();
  return codes
    .map((code) => {
      const entry = state.byDigits.get(digits(code));
      if (!entry) return null;
      return { ...entry, tributos: state.tributos[entry.code] ?? null, excecoes: state.excecoes[entry.code] ?? [] };
    })
    .filter(Boolean);
}

export async function getStats() {
  const s = await ensureCatalog();
  const leaves = s.catalog.filter(([code]) => isLeaf(code));
  const withRates = leaves.filter(([code]) => s.tributos[code]?.ii != null).length;
  return {
    total: s.catalog.length,
    leaves: leaves.length,
    chapters: s.chapters.length,
    withRates,
    excecoes: Object.keys(s.excecoes).length,
    meta: s.meta,
    source: s.source,
    live: s.live,
  };
}

export async function checkLive() {
  const started = performance.now();
  try {
    const res = await fetch("/api/siscomex/classif/api/publico/nomenclatura/download", { headers: { accept: "application/json" } });
    const type = res.headers.get("content-type") ?? "";
    if (!type.includes("json")) throw new Error("Proxy indisponível");
    return { ok: true, latency: Math.round(performance.now() - started) };
  } catch (error) {
    return { ok: false, latency: null, reason: error.message };
  }
}
