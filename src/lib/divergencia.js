// Divergência entre fontes.
// Compara o que o usuário cadastrou com o que as bases abertas GS1
// (Open Food/Beauty/Products/Pet Food Facts) informam para o mesmo GTIN e
// gera "evidências externas" para gravar no banco (tabela EVIDENCIA).
//
// Regras:
//  - Nome: comparação tolerante por palavras (ignora acentos, caixa,
//    pontuação e palavras curtas). Parecido → PRONTO; parcialmente
//    parecido → REVISAR; diferente → DIVERGENTE.
//  - Marca: igual ou contida (ex.: "Moça" em "Nestlé, Moça") → PRONTO;
//    diferente → DIVERGENTE.
//  - NCM: as bases GS1 não trazem NCM. Usamos a sugestão do próprio app a
//    partir dos dados encontrados; como é uma estimativa, a diferença gera
//    REVISAR (nunca DIVERGENTE).
//  - GTIN não localizado nas bases → NAO_ENCONTRADO (não quer dizer que o
//    código não existe).
import { lookupGtin } from "../services/gs1.js";
import { suggestNcm } from "./gs1-ncm.js";
import { validateGtin } from "./gs1.js";

const FONTE = "gs1";
const STOPWORDS = new Set([
  "de", "da", "do", "das", "dos", "e", "com", "sem", "para", "em", "a", "o", "as", "os", "un", "und",
  "the", "and", "of", "with",
]);

export const normalizeText = (value) =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const tokens = (value) =>
  new Set(
    normalizeText(value)
      // "500 g" e "500g" viram a mesma palavra
      .replace(/\b(\d+)\s+(kg|g|mg|ml|l|gb|tb|mah|w|v)\b/g, "$1$2")
      .split(" ")
      .filter((t) => t.length > 1 && !STOPWORDS.has(t)),
  );

/** Semelhança entre dois textos: parte das palavras do menor que aparecem no maior (0 a 1). */
export function similarity(a, b) {
  const ta = tokens(a);
  const tb = tokens(b);
  if (!ta.size || !tb.size) return 0;
  let common = 0;
  for (const t of ta) if (tb.has(t)) common += 1;
  return common / Math.min(ta.size, tb.size);
}

const quote = (v) => `“${v}”`;

function compareNome(nomeUsuario, gs1, origem) {
  if (!gs1.name || gs1.name === "Produto sem nome") return null;
  if (!nomeUsuario) {
    return { status: "REVISAR", observacao: `Campo vazio no cadastro; ${origem} informa ${quote(gs1.name)}.` };
  }
  const score = similarity(nomeUsuario, gs1.name);
  if (score >= 0.6) return { status: "PRONTO", observacao: `Compatível com ${origem}.` };
  if (score >= 0.34) {
    return { status: "REVISAR", observacao: `Parcialmente diferente de ${origem}: ${quote(gs1.name)}.` };
  }
  return { status: "DIVERGENTE", observacao: `Difere de ${origem}: ${quote(gs1.name)}.` };
}

function compareMarca(marcaUsuario, gs1, origem) {
  if (!gs1.brand) return null;
  const marcas = String(gs1.brand)
    .split(",")
    .map((m) => normalizeText(m))
    .filter(Boolean);
  if (!marcaUsuario) {
    return { status: "REVISAR", observacao: `Campo vazio no cadastro; ${origem} informa ${quote(gs1.brand)}.` };
  }
  const user = normalizeText(marcaUsuario);
  const ok = marcas.some((m) => m === user || m.includes(user) || user.includes(m));
  return ok
    ? { status: "PRONTO", observacao: `Compatível com ${origem}.` }
    : { status: "DIVERGENTE", observacao: `Difere de ${origem}: ${quote(gs1.brand)}.` };
}

function compareNcm(ncmUsuario, gs1, origem) {
  const categories = Array.isArray(gs1.categories) ? gs1.categories : [];
  const sugestoes = suggestNcm({
    text: `${gs1.name} ${gs1.brand ?? ""} ${categories.join(" ")}`,
    segment: gs1.segmentHint,
    source: gs1.sourceId,
  });
  if (!sugestoes.length) return null;
  const top = sugestoes[0];
  const valor = top.ncm;
  if (!ncmUsuario) {
    return { valor, status: "REVISAR", observacao: `Sugerida a partir dos dados de ${origem}: ${top.label}.` };
  }
  if (sugestoes.some((s) => s.ncm === ncmUsuario)) {
    return { valor: ncmUsuario, status: "PRONTO", observacao: `Compatível com a categoria informada por ${origem}.` };
  }
  return {
    valor,
    status: "REVISAR",
    observacao: `Pelos dados de ${origem}, a NCM provável seria ${valor} (${top.label}). Confira a classificação.`,
  };
}

// Cache por GTIN durante a sessão, para não consultar as bases a cada salvamento.
const cache = new Map();

function withTimeout(promise, ms) {
  return Promise.race([promise, new Promise((resolve) => setTimeout(() => resolve(null), ms))]);
}

/**
 * Consulta as bases GS1 e compara com o produto.
 * @returns {Promise<Array|null>} evidências externas; [] se não houver GTIN; null se não foi possível consultar.
 */
export async function compararFontesExternas(product, { timeout = 6000 } = {}) {
  const gtin = String(product.gtin ?? "").replace(/\D/g, "");
  if (!gtin || !validateGtin(gtin).valid) return [];

  let result = cache.get(gtin);
  if (!result) {
    result = await withTimeout(lookupGtin(gtin).catch(() => null), timeout);
    if (!result || !result.ok) return null; // falha de rede ou tempo esgotado: não altera o que já foi registrado
    cache.set(gtin, result);
  }

  if (!result.found) {
    return [
      {
        fonte: FONTE,
        campo: "ean",
        valor: gtin,
        status: "NAO_ENCONTRADO",
        observacao: "GTIN válido, mas não localizado nas bases abertas GS1 (não significa que o código não exista).",
      },
    ];
  }

  const gs1 = result.product;
  const origem = gs1.source ?? "base GS1";
  const externas = [
    { campo: "ean", valor: gtin, status: "PRONTO", observacao: `Produto localizado em ${origem}.` },
  ];

  const nome = compareNome(product.name, gs1, origem);
  if (nome) externas.push({ campo: "nome", valor: gs1.name, ...nome });

  const marca = compareMarca(product.brand, gs1, origem);
  if (marca) externas.push({ campo: "marca", valor: gs1.brand, ...marca });

  const ncm = compareNcm(product.ncm, gs1, origem);
  if (ncm) externas.push({ campo: "ncm", ...ncm });

  return externas.map((e) => ({ fonte: FONTE, ...e }));
}
