// Monta a "ficha do produto" pronta para copiar no cadastro (Bling, loja, marketplace).
// A ficha não é uma tabela do banco: ela é montada a partir do produto e da
// última análise (classificação, evidências e informações relacionadas),
// conforme a Atividade #14.
//
// Regras aplicadas:
//  - A NCM é sempre apresentada como sugestão.
//  - "Não encontrado" não vira valor inventado: o campo sai em branco.
//  - Dado "Revisar" ou "Divergente" nunca sai como pronto: vai marcado na
//    ficha e listado em "Pendências".
import { SEGMENTS, countryByIso } from "./constants.js";
import { formatDateTime } from "./utils.js";

const SEGMENT_LABEL = Object.fromEntries(SEGMENTS.map((s) => [s.id, s.label]));

/** Ordem e rótulos dos campos na ficha. */
export const FICHA_CAMPOS = [
  { key: "nome", label: "Nome" },
  { key: "descricao", label: "Descrição" },
  { key: "marca", label: "Marca" },
  { key: "modelo", label: "Modelo" },
  { key: "ean", label: "GTIN / EAN" },
  { key: "unidade", label: "Unidade" },
  { key: "ncm", label: "NCM" },
  { key: "origem", label: "Origem" },
  { key: "categoria", label: "Categoria" },
];

const MARCA_STATUS = {
  REVISAR: "REVISAR",
  DIVERGENTE: "DIVERGENTE — conferir",
};

const isUsuario = (ev) => !ev.fonteTipo || ev.fonteTipo === "USUARIO";

/**
 * Última evidência informada pelo usuário para cada campo, considerando todas
 * as análises (mais antiga → mais recente). É o valor que vai para o cadastro.
 */
export function latestEvidenceByCampo(analises = []) {
  const map = new Map();
  for (const analise of [...analises].reverse()) {
    for (const ev of analise.evidencias ?? []) if (isUsuario(ev)) map.set(ev.campo, ev);
  }
  return map;
}

/** Evidências de outras fontes (ex.: base GS1) na última análise, agrupadas por campo. */
export function externalEvidenceByCampo(analises = []) {
  const map = new Map();
  for (const ev of analises[0]?.evidencias ?? []) {
    if (isUsuario(ev)) continue;
    if (!map.has(ev.campo)) map.set(ev.campo, []);
    map.get(ev.campo).push(ev);
  }
  return map;
}

/**
 * @param {object} product  produto como o app usa (name, ncm, origin…)
 * @param {Array}  analises resposta de GET /api/produtos/:id/historico
 */
export function buildFicha(product, analises = []) {
  const ultima = analises[0] ?? null;
  const evidencias = latestEvidenceByCampo(analises);
  const externas = externalEvidenceByCampo(analises);
  const classif = ultima?.classificacao ?? null;

  const campos = FICHA_CAMPOS.map(({ key, label }) => {
    if (key === "origem") {
      const country = countryByIso(product.originIso);
      const valor = country?.nome ?? product.origin ?? "";
      return {
        key,
        label,
        valor: valor || null,
        status: valor ? "PRONTO" : "NAO_ENCONTRADO",
        observacao: valor ? null : "Origem não informada.",
        fonte: "Cadastro do produto",
      };
    }

    const ev = evidencias.get(key);
    let valor = ev?.valor ?? null;
    if (key === "categoria" && valor) valor = SEGMENT_LABEL[valor] ?? valor;
    return {
      key,
      label,
      valor,
      status: ev?.status ?? "NAO_ENCONTRADO",
      observacao: ev?.observacao ?? "Sem registro na análise.",
      fonte: ev?.fonte ?? null,
      complemento: key === "ncm" && classif?.descricaoOficial ? classif.descricaoOficial : null,
      externas: externas.get(key) ?? [],
    };
  });

  const tributos = (ultima?.informacoes ?? []).map((info) => ({
    nome: info.nome,
    valor: info.valor,
    unidade: info.unidade,
    status: info.status,
    condicao: info.condicao,
    fonte: info.fonte,
  }));

  const pendencias = [
    ...campos
      .filter((c) => c.status !== "PRONTO")
      .map((c) => ({ origem: c.label, status: c.status, mensagem: c.observacao })),
    ...tributos
      .filter((t) => t.status === "DIVERGENTE" || t.status === "NAO_ENCONTRADO")
      .map((t) => ({ origem: t.nome, status: t.status, mensagem: t.condicao ?? "Conferir alíquota." })),
  ];

  // "Bloqueantes" = o que não pode ir para o cadastro sem conferência
  const bloqueantes = pendencias.filter((p) => p.status === "REVISAR" || p.status === "DIVERGENTE").length;

  return {
    produtoNome: product.name,
    analiseEm: ultima?.iniciadoEm ?? null,
    classificacao: classif,
    campos,
    tributos,
    pendencias,
    bloqueantes,
    pronta: bloqueantes === 0,
  };
}

const fmtPercent = (valor) => (valor == null ? "—" : `${String(valor).replace(".", ",")}%`);

/** Texto puro da ficha, para colar em qualquer sistema. */
export function fichaToText(ficha, { incluirTributos = true, incluirPendencias = true } = {}) {
  const linhas = [];
  linhas.push("FICHA DO PRODUTO · TradeGuard");
  linhas.push(
    `Gerada em ${formatDateTime(new Date())}${ficha.analiseEm ? ` · análise de ${formatDateTime(ficha.analiseEm)}` : ""}`,
  );
  linhas.push("");

  for (const campo of ficha.campos) {
    let valor = campo.valor ?? "";
    if (campo.complemento) valor = `${valor} · ${campo.complemento}`;
    const marca = MARCA_STATUS[campo.status];
    linhas.push(`${campo.label}: ${valor}${marca ? `  [${marca}]` : ""}`.trimEnd());
  }

  if (incluirTributos && ficha.tributos.length) {
    linhas.push("");
    linhas.push("TRIBUTOS DE REFERÊNCIA (importação)");
    for (const t of ficha.tributos) {
      const marca = MARCA_STATUS[t.status];
      linhas.push(`${t.nome}: ${fmtPercent(t.valor)} · ${t.fonte}${marca ? `  [${marca}]` : ""}`);
    }
  }

  if (incluirPendencias && ficha.pendencias.length) {
    linhas.push("");
    linhas.push(`PENDÊNCIAS (${ficha.pendencias.length})`);
    for (const p of ficha.pendencias) linhas.push(`- ${p.origem}: ${p.mensagem}`);
  }

  linhas.push("");
  linhas.push("A NCM é uma sugestão e não substitui a conferência de um contador ou despachante.");
  return linhas.join("\n");
}

/** Copia texto para a área de transferência (com alternativa para navegadores antigos). */
export async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* tenta a alternativa abaixo */
  }
  const field = document.createElement("textarea");
  field.value = text;
  field.setAttribute("readonly", "");
  field.style.position = "fixed";
  field.style.opacity = "0";
  document.body.appendChild(field);
  field.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    field.remove();
  }
}
