import { onlyDigits } from "../lib/utils.js";
import { validateGtin } from "../lib/gs1.js";

const SOURCES = [
  { id: "food", label: "Open Food Facts", base: "https://world.openfoodfacts.org", segment: "alimentos", kind: "Alimentos" },
  { id: "beauty", label: "Open Beauty Facts", base: "https://world.openbeautyfacts.org", segment: "higiene", kind: "Beleza e higiene" },
  { id: "product", label: "Open Products Facts", base: "https://world.openproductsfacts.org", segment: null, kind: "Produtos em geral" },
  { id: "pet", label: "Open Pet Food Facts", base: "https://world.openpetfoodfacts.org", segment: "alimentos", kind: "Alimento para animais" },
];

const FIELDS = [
  "code",
  "product_name",
  "product_name_pt",
  "generic_name",
  "brands",
  "quantity",
  "categories",
  "categories_tags",
  "image_front_small_url",
  "image_url",
  "countries",
  "labels",
].join(",");

async function fetchProduct(source, gtin, timeout = 7000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const url = `${source.base}/api/v2/product/${gtin}.json?fields=${FIELDS}`;
    const res = await fetch(url, { signal: controller.signal, headers: { accept: "application/json" } });
    if (!res.ok) return null;
    const json = await res.json();
    if (json.status !== 1 || !json.product) return null;
    return { source, product: json.product };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function cleanTag(tag) {
  return String(tag)
    .replace(/^[a-z]{2}:/, "")
    .replace(/-/g, " ")
    .replace(/^\w/, (c) => c.toUpperCase());
}

export function normalizeProduct(source, product, gtin) {
  const tags = (product.categories_tags ?? []).slice(0, 8).map(cleanTag);
  const categories = tags.length
    ? tags
    : String(product.categories ?? "")
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean)
        .slice(0, 8);

  const name = product.product_name_pt || product.product_name || product.generic_name || "Produto sem nome";
  return {
    found: true,
    gtin,
    name,
    brand: product.brands || null,
    quantity: product.quantity || null,
    categories,
    labels: String(product.labels ?? "")
      .split(",")
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 6),
    image: product.image_front_small_url || product.image_url || null,
    countries: String(product.countries ?? "")
      .split(",")
      .map((c) => c.trim())
      .filter(Boolean),
    source: source.label,
    sourceId: source.id,
    sourceKind: source.kind,
    segmentHint: source.segment,
    url: `${source.base}/product/${gtin}`,
  };
}

export async function lookupGtin(value) {
  const validation = validateGtin(value);
  if (!validation.valid) {
    return { ok: false, found: false, validation, reason: validation.reason ?? "GTIN inválido." };
  }
  const gtin = onlyDigits(value);
  const results = await Promise.all(SOURCES.map((source) => fetchProduct(source, gtin)));
  const found = results.find(Boolean);
  if (found) return { ok: true, found: true, validation, product: normalizeProduct(found.source, found.product, gtin), checked: SOURCES.length };
  return { ok: true, found: false, validation, reason: "GTIN válido, mas nenhum produto encontrado nas bases abertas.", checked: SOURCES.length };
}

export async function checkGs1Health() {
  const started = performance.now();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(
      "https://world.openfoodfacts.org/api/v2/product/7891000100103.json?fields=code",
      { signal: controller.signal, headers: { accept: "application/json" } },
    );
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    if (json.status !== 1) throw new Error("Produto de referência não encontrado");
    return { ok: true, latency: Math.round(performance.now() - started) };
  } catch (error) {
    return { ok: false, latency: null, reason: error.message };
  }
}

export async function checkBrasilApiHealth() {
  const started = performance.now();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch("https://brasilapi.com.br/api/ncm/v1/85171300", { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    return { ok: Boolean(json.codigo), latency: Math.round(performance.now() - started) };
  } catch (error) {
    return { ok: false, latency: null, reason: error.message };
  }
}

/** Consulta pública do Comex Stat (MDIC) — usada apenas como sinal de status. */
export async function checkComexStatHealth() {
  const started = performance.now();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(
      "https://api-comexstat.mdic.gov.br/general?flow=import&period=%7B%22from%22%3A%222026-01%22%2C%22to%22%3A%222026-09%22%7D&detail=%7B%22ncm%22%3Atrue%7D",
      { signal: controller.signal, headers: { accept: "application/json" } },
    );
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return { ok: true, latency: Math.round(performance.now() - started) };
  } catch (error) {
    return { ok: false, latency: null, reason: error.message };
  }
}
