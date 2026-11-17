// Motor da "Nova análise" (Ficha Certa): texto → candidatas → perguntas → NCM sugerida.
//
// Atende aos requisitos da Atividade #8:
//   RF-01 entrada única (nome, descrição ou link) · RF-02 até 3 perguntas com "Não sei"
//   RF-03 identidade organizada · RF-04 NCM candidata · RF-05 verificação na base oficial
//   RF-06 informações relacionadas · RF-07 estado de cada informação · RF-15 orientação
// Regras: RN-01 a NCM é sempre sugestão · RN-02 "não encontrado" ≠ "não aplicável" ·
//         RN-06 só exibe dado com fonte registrada ou identificado como sugestão.
//
// O motor é "puro": recebe a base NCM já carregada (estado de services/siscomex.js)
// e não faz chamadas de rede. Assim pode ser testado automaticamente.
import { NCM_RULES } from "./gs1-ncm.js";
import { agenciesFor, segmentForNcm } from "./constants.js";
import { validateGtin } from "./gs1.js";

export const NAO_SEI = "__nao_sei__";
export const MAX_PERGUNTAS = 3;

// ---------------------------------------------------------------------------
// Texto
// ---------------------------------------------------------------------------

const STOPWORDS = new Set(
  (
    "de da do das dos e em no na nos nas nao um uma uns umas o a os as com sem para por pra pro tipo modelo " +
    "produto item kit novo nova original unidade unidades cor tamanho pacote embalagem caixa lata frasco " +
    "litro litros grama gramas quilo quilos metro metros polegada polegadas volts watts " +
    "the and of with for new original pack set size color"
  ).split(" "),
);
// Palavras depois destas indicam complemento, não o núcleo ("capinha DE celular")
const LIGACOES = new Set(["de", "da", "do", "das", "dos", "para", "pra", "p", "com", "em", "sem"]);

export const normalizar = (texto) =>
  String(texto ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

const palavras = (texto) => normalizar(texto).split(/[^a-z0-9]+/).filter(Boolean);

/** Palavras úteis para busca (sem números, unidades, palavras curtas ou genéricas). */
function termos(texto) {
  return palavras(texto).filter((p) => p.length >= 3 && !STOPWORDS.has(p) && !/\d/.test(p));
}

/**
 * Núcleo do nome: a primeira palavra que diz o que o produto é
 * ("fone" em "fone de ouvido", "capinha" em "capinha de celular").
 */
function nucleo(texto) {
  const lista = palavras(String(texto).split(/[.;\n]/)[0]).slice(0, 10);
  for (const p of lista) {
    if (LIGACOES.has(p)) break;
    if (p.length >= 3 && !STOPWORDS.has(p) && !/\d/.test(p)) return new Set([p]);
  }
  return new Set();
}

/** Radical simples: tira plural e vogal final ("panelas" → "panel", "fone" → "fon"). */
const radical = (p) => p.replace(/(oes|aes|ais|eis|ns|es|s)$/, "").replace(/[aeo]$/, "");

/** Mesma palavra, admitindo só variação de plural/gênero ("panela" ~ "panelas"; "raça" ≠ "ração"). */
function mesmaPalavra(a, b) {
  if (a === b) return true;
  const ra = radical(a);
  return ra.length >= 3 && ra === radical(b);
}

export const isUrl = (texto) => /^https?:\/\/\S+$/i.test(String(texto ?? "").trim());

export function detectarTipoEntrada(texto) {
  const t = String(texto ?? "").trim();
  if (isUrl(t)) return "LINK";
  return t.split(/\s+/).length > 8 || t.length > 70 ? "DESCRICAO" : "NOME";
}

/** Primeiro GTIN válido encontrado no texto (8, 12, 13 ou 14 dígitos). */
export function extrairGtin(texto) {
  for (const m of String(texto ?? "").matchAll(/\b(\d{8}|\d{12,14})\b/g)) {
    if (validateGtin(m[1]).valid) return m[1];
  }
  return "";
}

const UNIDADES_MEDIDA = /^(\d+(?:[.,]\d+)?)(kg|g|mg|ml|l|lt|cm|mm|m|gb|tb|w|v|mah|un|pcs)$/i;

/** "leite condensado moça 395g" → "Leite Condensado Moça 395g" */
export function organizarNome(texto) {
  const minusculas = new Set(["de", "da", "do", "das", "dos", "e", "em", "com", "sem", "para", "a", "o"]);
  return String(texto ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .map((p, i) => {
      if (UNIDADES_MEDIDA.test(p)) return p.toLowerCase();
      if (/^[A-Z0-9-]{2,}$/.test(p) && /\d/.test(p)) return p; // códigos de modelo (SM-A566B)
      if (i > 0 && minusculas.has(p.toLowerCase())) return p.toLowerCase();
      return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();
    })
    .join(" ");
}

function frase(texto) {
  const t = String(texto ?? "").replace(/\s+/g, " ").trim();
  if (!t) return "";
  const comMaiuscula = t.charAt(0).toUpperCase() + t.slice(1);
  return /[.!?]$/.test(comMaiuscula) ? comMaiuscula : `${comMaiuscula}.`;
}

function cortar(texto, max) {
  const t = String(texto ?? "").trim();
  if (t.length <= max) return t;
  const corte = t.slice(0, max);
  return `${corte.slice(0, Math.max(corte.lastIndexOf(" "), max * 0.6)).replace(/[,;:\s]+$/, "")}…`;
}

// ---------------------------------------------------------------------------
// Base NCM (índice próprio, construído uma vez por base carregada)
// ---------------------------------------------------------------------------

const ehFolha = (code) => /^\d{4}\.\d{2}\.\d{2}$/.test(code);
const digitos = (code) => String(code ?? "").replace(/\D/g, "");
const limparDescricao = (d) =>
  String(d ?? "")
    .replace(/^[\s\-–—]+/, "")
    .replace(/[:*]+$/, "")
    .replace(/\*/g, "")
    .trim();
/** Descrição que não diz o que é o produto ("Outros", "De algodão", "Não descafeinado"). */
const generica = (d) => /^(outr[oa]s?|partes|demais|de|da|do|em|com|sem|n[aã]o|exceto)\b/i.test(limparDescricao(d));
/** Para a busca, descrições curtas ("Panelas") também ganham as palavras do nível de cima. */
const curtaParaBusca = (d) => generica(d) || limparDescricao(d).length < 18;
const ehParte = (d) => /^partes\b/i.test(limparDescricao(d));
const PEDE_PARTE = /\b(parte|partes|peca|pecas|refil|reposicao|acessorio|acessorios)\b/;

const indices = new WeakMap();

function indice(base) {
  let idx = indices.get(base.catalog);
  if (idx) return idx;
  const descricoes = new Map(base.catalog.map(([code, description]) => [digitos(code), description]));
  const folhas = [];
  for (const [code, description] of base.catalog) {
    if (!ehFolha(code)) continue;
    const d = digitos(code);
    const ancestrais = [];
    for (let n = 2; n < d.length; n += 1) {
      const anc = descricoes.get(d.slice(0, n));
      if (anc) ancestrais.push(anc);
    }
    // Descrição genérica ("Outros", "Não descafeinado", "De algodão"): o que diz o produto está no nível de cima
    const pai = ancestrais.at(-1) ?? "";
    const diretas = curtaParaBusca(description) ? termos(`${pai} ${description}`) : termos(description);
    folhas.push({
      code,
      description,
      ancestrais,
      diretas,
      todas: [...new Set(termos([description, ...ancestrais].join(" ")))],
      parte: ehParte(description) || ehParte(pai),
    });
  }
  idx = { folhas, descricoes, df: new Map() };
  indices.set(base.catalog, idx);
  return idx;
}

/** Em quantas folhas o termo aparece (para pesar termos raros mais que comuns). */
function frequencia(idx, termo) {
  if (idx.df.has(termo)) return idx.df.get(termo);
  let n = 0;
  for (const f of idx.folhas) if (f.todas.some((p) => mesmaPalavra(p, termo))) n += 1;
  idx.df.set(termo, n);
  return n;
}

/** Dados oficiais de um código: descrição, ancestrais, vigência e tributos. */
export function consultarNcm(base, code) {
  const d = digitos(code);
  const entry = base.byDigits?.get(d);
  if (!entry) return null;
  const idx = indice(base);
  const ancestrais = [];
  for (let n = 2; n < d.length; n += 1) {
    const anc = idx.descricoes.get(d.slice(0, n));
    if (anc) ancestrais.push(limparDescricao(anc));
  }
  return {
    code: entry.code,
    description: limparDescricao(entry.description),
    ancestrais,
    folha: ehFolha(entry.code),
    tributos: base.tributos?.[entry.code] ?? null,
  };
}

/** Rótulo legível de uma folha: "Outros" vira "Leite concentrado… — outros". */
export function rotuloNcm(base, code) {
  const info = consultarNcm(base, code);
  if (!info) return code;
  if (!generica(info.description)) return cortar(info.description, 90);
  const pai = [...info.ancestrais].reverse().find((a) => !generica(a)) ?? info.ancestrais.at(-1) ?? "";
  return `${cortar(pai, 70)} — ${info.description.toLowerCase()}`;
}

function rotuloPosicao(base, posicao) {
  const desc = limparDescricao(indice(base).descricoes.get(posicao) ?? "");
  return cortar(desc.split(/[;(]/)[0], 70);
}

/** Contexto de uma posição para as opções: "capítulo › posição" ("Alumínio e suas obras › Artigos de uso doméstico…"). */
function contextoPosicao(base, posicao) {
  const capitulo = limparDescricao(indice(base).descricoes.get(posicao.slice(0, 2)) ?? "");
  const cap = cortar(capitulo.split(/[;(]/)[0], 55);
  const pos = rotuloPosicao(base, posicao);
  return cap && cap !== pos ? `${cap} › ${pos}` : pos;
}

// ---------------------------------------------------------------------------
// Candidatas
// ---------------------------------------------------------------------------

function porRegras(base, texto, principal) {
  const t = ` ${normalizar(texto).replace(/[^a-z0-9]+/g, " ")} `;
  const idx = indice(base);
  // termos do texto que existem na base (marcas e apelidos ficam de fora)
  const relevantes = [...new Set(termos(texto))].filter((p) => p.length >= 4 && frequencia(idx, p) > 0);
  const lista = [];
  for (const regra of NCM_RULES) {
    let melhor = 0;
    let palavra = null;
    let especifica = false;
    for (const kw of regra.keywords) {
      const k = normalizar(kw).replace(/[^a-z0-9]+/g, " ").trim();
      // palavra inteira (evita "fan" em "fanta" e "cola" em "escola"), aceita plural simples
      if (!new RegExp(`\\s${k.replace(/ /g, "\\s")}(s|es)?\\s`).test(t)) continue;
      const noNucleo = k.split(" ").some((p) => [...principal].some((n) => mesmaPalavra(n, p)));
      const composta = k.includes(" ") ? 6 : 0;
      const pontos = noNucleo ? 82 + Math.min(12, k.length) + composta : 40 + Math.min(10, k.length);
      if (pontos > melhor) {
        melhor = pontos;
        palavra = kw;
        especifica = Boolean(composta);
      }
    }
    if (melhor) {
      // regra genérica ("garrafa") perde para candidatas que cobrem mais do texto ("garrafa térmica")
      const cobertos = normalizar(palavra).split(/[^a-z0-9]+/);
      const sobra = relevantes.filter((p) => !cobertos.some((c) => mesmaPalavra(c, p))).length;
      lista.push({
        ncm: regra.ncm,
        score: melhor - Math.min(18, sobra * 6),
        rotulo: regra.label,
        origem: "regra",
        nucleoOk: melhor >= 82,
        especifica, // palavra-chave composta ("leite condensado") é mais específica que "mouse"
        motivo: `Reconhece “${palavra}”`,
      });
    }
  }
  return lista;
}

function naBase(base, texto, principal, conhecidos = new Set()) {
  const idx = indice(base);
  const q = [...new Set(termos(texto))].filter((t) => t.length >= 4).slice(0, 12);
  if (!q.length) return [];
  const N = idx.folhas.length;
  const pesos = new Map();
  let desconhecidos = 0;
  for (const t of q) {
    const df = frequencia(idx, t);
    if (!df) {
      // fora da base: marca/apelido pesa pouco; termo que uma regra reconhece ("condensado") pesa como os demais
      desconhecidos += [...conhecidos].some((k) => mesmaPalavra(k, t)) ? 6 : 1;
      continue;
    }
    if (df > N * 0.08) continue; // comum demais ("aparelho", "outros")
    const nucleoBonus = [...principal].some((n) => mesmaPalavra(n, t)) ? 1.6 : 1;
    pesos.set(t, Math.log(N / df) * nucleoBonus);
  }
  if (!pesos.size) return [];
  // termos desconhecidos pesam pouco, mas impedem que um único termo comum pareça 100% de cobertura
  const pesoTotal = [...pesos.values()].reduce((a, b) => a + b, 0) + desconhecidos * 2;
  const pedeParte = PEDE_PARTE.test(normalizar(texto));

  const resultados = [];
  for (const f of idx.folhas) {
    let soma = 0;
    let diretos = 0;
    let nucleoOk = false;
    for (const [t, peso] of pesos) {
      const direto = f.diretas.some((p) => mesmaPalavra(p, t));
      const qualquer = direto || f.todas.some((p) => mesmaPalavra(p, t));
      if (!qualquer) continue;
      soma += peso * (direto ? 1.3 : 1);
      if (direto) diretos += 1;
      if ([...principal].some((n) => mesmaPalavra(n, t))) nucleoOk = true;
    }
    if (!soma) continue;
    const cobertura = soma / pesoTotal;
    if (cobertura < 0.45 && !(nucleoOk && diretos)) continue;
    const comecaComNucleo = [...principal].some((n) => mesmaPalavra(n, f.diretas[0] ?? ""));
    let score = 25 + cobertura * 45 + (diretos ? 8 : 0) + (nucleoOk ? 10 : 0) + (comecaComNucleo ? 8 : 0);
    // "Ampolas de vidro PARA GARRAFAS térmicas": o núcleo aparece só como complemento
    if (nucleoOk && !comecaComNucleo) score -= 12;
    // "Partes" de um produto só quando a pessoa pediu parte/peça/refil
    if (f.parte && !pedeParte) score -= 25;
    score = Math.round(score);
    resultados.push({
      ncm: f.code,
      score,
      origem: "base",
      nucleoOk,
      citaNucleo: f.diretas.some((p) => [...principal].some((n) => mesmaPalavra(n, p))),
      motivo: "Termos encontrados na descrição oficial",
    });
  }
  return resultados.sort((a, b) => b.score - a.score).slice(0, 15);
}

/** Candidatas para um texto, já verificadas na base oficial. */
export function buscarCandidatas(base, texto, { nucleoDe = texto } = {}) {
  const principal = nucleo(nucleoDe);
  const regras = porRegras(base, texto, principal);
  const conhecidos = new Set(regras.flatMap((c) => termos(c.motivo)));
  const mapa = new Map();
  for (const c of [...regras, ...naBase(base, texto, principal, conhecidos)]) {
    const atual = mapa.get(c.ncm);
    if (!atual) mapa.set(c.ncm, c);
    else {
      // regra e base concordam → mais confiança
      mapa.set(c.ncm, {
        ...atual,
        score: Math.max(atual.score, c.score) + 12,
        rotulo: atual.rotulo ?? c.rotulo,
        origem: "regra+base",
        nucleoOk: atual.nucleoOk || c.nucleoOk,
        motivo: `${atual.motivo} · confirmado na descrição oficial`,
      });
    }
  }
  // Regra que aponta para um "Outros" perde para o código da mesma posição que cita o produto
  // (regra "mouse" → 8471.60.90 "Outras"; base → 8471.60.53 "Indicadores (mouse…)")
  const lista = [...mapa.values()];
  for (const c of lista) {
    if (c.origem !== "regra" || c.especifica) continue;
    const posicao = digitos(c.ncm).slice(0, 4);
    if (lista.some((b) => b.origem === "base" && b.citaNucleo && digitos(b.ncm).slice(0, 4) === posicao)) c.score -= 12;
  }
  return lista
    .map((c) => {
      const info = consultarNcm(base, c.ncm);
      if (!info?.folha) return null; // código inexistente ou não vigente na base → descartado
      return { ...c, posicao: digitos(c.ncm).slice(0, 4), rotulo: c.rotulo ?? rotuloNcm(base, c.ncm), oficial: rotuloNcm(base, c.ncm) };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || a.ncm.localeCompare(b.ncm));
}

// ---------------------------------------------------------------------------
// Fluxo: iniciar → (perguntas) → resultado
// ---------------------------------------------------------------------------

/**
 * Inicia a análise.
 * @param {object} base   estado da base NCM (ensureCatalog())
 * @param {object} entrada { texto, link?: dados lidos da página, gs1?: produto encontrado pelo GTIN }
 */
export function iniciarAnalise(base, { texto, link = null, gs1 = null }) {
  const original = String(texto ?? "").trim();
  const tipoEntrada = detectarTipoEntrada(original);
  const identidade = montarIdentidade({ texto: original, tipoEntrada, link, gs1 });

  const textoBusca = [identidade.nome, tipoEntrada === "DESCRICAO" ? original : "", identidade.categoriaExterna]
    .filter(Boolean)
    .join(" ");
  const candidatas = buscarCandidatas(base, textoBusca, { nucleoDe: identidade.nome || original });

  const estado = {
    entrada: { texto: original, tipo: tipoEntrada },
    identidade,
    candidatas,
    perguntas: [],
    textoBusca,
  };
  return { ...estado, pergunta: proximaPergunta(base, estado) };
}

function montarIdentidade({ texto, tipoEntrada, link, gs1 }) {
  const fontes = {};
  const set = (campo, valor, fonte) => {
    if (valor && !fontes[campo]) {
      fontes[campo] = fonte;
      return valor;
    }
    return undefined;
  };

  const id = { nome: "", descricao: "", marca: "", modelo: "", gtin: "", unidade: "UN", categoriaExterna: "" };

  // 1) página do link, 2) base GS1, 3) texto digitado
  if (link) {
    id.nome = set("nome", link.titulo && cortar(link.titulo, 120), "link") ?? id.nome;
    id.descricao = set("descricao", link.descricao && frase(cortar(link.descricao, 400)), "link") ?? id.descricao;
    id.marca = set("marca", link.marca, "link") ?? id.marca;
    id.modelo = set("modelo", link.modelo, "link") ?? id.modelo;
    id.gtin = set("gtin", link.gtin && validateGtin(link.gtin).valid ? link.gtin : "", "link") ?? id.gtin;
    id.categoriaExterna = link.categoria ?? "";
  }
  if (gs1) {
    id.nome = id.nome || (set("nome", gs1.name !== "Produto sem nome" ? gs1.name : "", "gs1") ?? "");
    id.marca = id.marca || (set("marca", gs1.brand, "gs1") ?? "");
    id.categoriaExterna = [id.categoriaExterna, ...(gs1.categories ?? [])].join(" ").replace(/\ben:/g, " ").replace(/-/g, " ");
  }
  if (tipoEntrada !== "LINK") {
    const gtin = extrairGtin(texto);
    id.gtin = id.gtin || (set("gtin", gtin, "texto") ?? "");
    const semGtin = texto.replace(gtin, "").replace(/\s+/g, " ").trim();
    if (tipoEntrada === "NOME") {
      id.nome = id.nome || (set("nome", organizarNome(semGtin), "texto") ?? "");
    } else {
      const primeira = semGtin.split(/[.;\n]|,\s/)[0];
      id.nome = id.nome || (set("nome", organizarNome(cortar(primeira, 60)), "texto-resumido") ?? "");
      id.descricao = id.descricao || (set("descricao", frase(semGtin), "texto") ?? "");
    }
  }
  if (/\b(par|pares)\b/i.test(texto)) id.unidade = "PAR";
  if (/\bduzia\b/i.test(normalizar(texto))) id.unidade = "DZ";
  return { ...id, fontes };
}

/** Agrupa candidatas por posição (4 dígitos) mantendo a melhor de cada grupo. */
function grupos(candidatas) {
  const mapa = new Map();
  for (const c of candidatas) {
    const g = mapa.get(c.posicao);
    if (!g) mapa.set(c.posicao, { posicao: c.posicao, score: c.score, itens: [c] });
    else {
      g.itens.push(c);
      g.score = Math.max(g.score, c.score);
    }
  }
  return [...mapa.values()]
    .map((g) => {
      const melhor = [...g.itens].sort((a, b) => b.score - a.score)[0];
      const regra = g.itens.find((c) => c.origem !== "base");
      return { ...g, rotulo: regra?.rotulo ?? melhor.oficial };
    })
    .sort((a, b) => b.score - a.score);
}

const perguntou = (estado, tipo) => estado.perguntas.some((p) => p.tipo === tipo);

/** Decide a próxima pergunta (ou null se já dá para mostrar o resultado). */
export function proximaPergunta(base, estado) {
  if (estado.perguntas.length >= MAX_PERGUNTAS) return null;
  const naoSei = { valor: NAO_SEI, rotulo: "Não sei" };

  // Nada encontrado, ou só achamos palavras secundárias ("celular" em "capinha de celular"):
  // pede uma descrição curta do que é o produto
  const reconhecido = estado.candidatas.some((c) => c.nucleoOk);
  if (!reconhecido && !perguntou(estado, "descrever")) {
    const [termo] = [...nucleo(estado.identidade.nome || estado.entrada.texto)];
    return {
      id: `p${estado.perguntas.length + 1}`,
      tipo: "descrever",
      texto: "O que é o produto, em poucas palavras?",
      ajuda: `${termo ? `Não reconhecemos “${termo}”. ` : "Não reconhecemos o produto pelo texto informado. "}Diga o tipo de produto, sem marca. Ex.: “fone de ouvido”, “shampoo”, “panela de pressão”.`,
      livre: true,
      opcoes: [naoSei],
    };
  }
  // Só perguntamos sobre candidatas em que reconhecemos o produto
  const reconhecidas = estado.candidatas.filter((c) => c.nucleoOk || c.escolhida);
  if (!reconhecidas.length) return null;

  // Tipos de produto diferentes com pontuação parecida → qual é?
  const gs = grupos(reconhecidas);
  const concorrentesGrupo = gs.filter((g) => g.score >= gs[0].score * 0.85);
  if (!perguntou(estado, "tipo") && concorrentesGrupo.length >= 2) {
    return {
      id: `p${estado.perguntas.length + 1}`,
      tipo: "tipo",
      texto: "Qual destas opções descreve melhor o produto?",
      ajuda: "Encontramos mais de um tipo de produto possível para o que foi informado.",
      opcoes: [
        ...concorrentesGrupo.slice(0, 4).map((g) => ({ valor: g.posicao, rotulo: g.rotulo, detalhe: contextoPosicao(base, g.posicao) })),
        naoSei,
      ],
    };
  }

  // Mesmo tipo, variações diferentes dentro da posição → qual se aproxima mais?
  if (!perguntou(estado, "variante")) {
    const alvo = gs[0];
    const variantes = alvo.itens.filter((c, i, arr) => arr.findIndex((x) => x.oficial === c.oficial) === i);
    const topo = variantes[0];
    const concorrentes = variantes.filter((c) => c.score >= topo.score * 0.85);
    if (concorrentes.length >= 2) {
      return {
        id: `p${estado.perguntas.length + 1}`,
        tipo: "variante",
        texto: "Qual descrição oficial se aproxima mais do seu produto?",
        ajuda: "Dentro desse tipo de produto, a base oficial tem mais de uma classificação.",
        opcoes: [...concorrentes.slice(0, 4).map((c) => ({ valor: c.ncm, rotulo: c.oficial, detalhe: c.ncm })), naoSei],
      };
    }
  }
  return null;
}

/** Registra a resposta e devolve o novo estado (com a próxima pergunta, se houver). */
export function responder(base, estado, valor, textoLivre = "") {
  const pergunta = estado.pergunta;
  if (!pergunta) return estado;
  const resposta = valor === NAO_SEI ? NAO_SEI : pergunta.livre ? String(textoLivre || valor || "").trim() || NAO_SEI : valor;
  const rotuloResposta =
    resposta === NAO_SEI ? "Não sei" : pergunta.livre ? resposta : (pergunta.opcoes.find((o) => o.valor === resposta)?.rotulo ?? resposta);

  let { candidatas, textoBusca } = estado;
  if (resposta !== NAO_SEI) {
    if (pergunta.tipo === "descrever") {
      textoBusca = `${resposta} ${textoBusca}`;
      candidatas = buscarCandidatas(base, textoBusca, { nucleoDe: resposta });
    } else if (pergunta.tipo === "tipo") {
      candidatas = candidatas.filter((c) => c.posicao === resposta);
      // completa com outras variações oficiais da mesma posição
      const extras = buscarCandidatas(base, `${textoBusca} ${rotuloPosicao(base, resposta)}`).filter(
        (c) => c.posicao === resposta && !candidatas.some((x) => x.ncm === c.ncm),
      );
      candidatas = [...candidatas, ...extras];
    } else if (pergunta.tipo === "variante") {
      candidatas = [
        ...candidatas.filter((c) => c.ncm === resposta).map((c) => ({ ...c, score: c.score + 30, escolhida: true })),
        ...candidatas.filter((c) => c.ncm !== resposta),
      ];
    }
  }

  const perguntas = [...estado.perguntas, { id: pergunta.id, tipo: pergunta.tipo, texto: pergunta.texto, resposta, rotuloResposta }];
  const novo = { ...estado, candidatas, textoBusca, perguntas };
  const terminou = pergunta.tipo === "variante" && resposta !== NAO_SEI;
  return { ...novo, pergunta: terminou ? null : proximaPergunta(base, novo) };
}

// ---------------------------------------------------------------------------
// Resultado
// ---------------------------------------------------------------------------

const MSG = {
  PRONTO: "Pronto para usar.",
  REVISAR: "Confira antes de usar.",
  NAO_ENCONTRADO: "Não encontrado nas fontes consultadas. Isso não quer dizer que não se aplica ao produto.",
  DIVERGENTE: "As fontes informam valores diferentes. Confira antes de usar.",
};

/**
 * Resultado da análise: identidade com estados, NCM sugerida verificada na base,
 * informações relacionadas, alternativas e orientações.
 * @param {string|null} ncmEscolhida  troca manual pela pessoa entre as alternativas
 */
export function montarResultado(base, estado, ncmEscolhida = null) {
  const { identidade: id, candidatas, perguntas } = estado;
  const naoSeis = perguntas.filter((p) => p.resposta === NAO_SEI).length;
  const escolhidaManual = ncmEscolhida ? candidatas.find((c) => c.ncm === ncmEscolhida) : null;
  // RN-06: sem reconhecer o produto (só palavras secundárias), não sugerimos nada por conta própria
  const reconhecida = candidatas.find((c) => c.nucleoOk || c.escolhida) ?? null;
  const principal = escolhidaManual || reconhecida;
  const oficial = principal ? consultarNcm(base, principal.ncm) : null;

  const campo = (chave, rotulo, valor, status, fonte, observacao) => ({
    chave,
    rotulo,
    valor: valor || null,
    status: valor ? status : "NAO_ENCONTRADO",
    fonte: valor ? fonte : null,
    observacao: valor ? (observacao ?? MSG[status]) : MSG.NAO_ENCONTRADO,
  });
  const fonteNome = (chave) =>
    ({ link: "Página do produto", gs1: "Base aberta GS1", texto: "Informado por você", "texto-resumido": "Resumo do texto informado" })[
      id.fontes[chave]
    ] ?? "Informado por você";

  let confianca = principal ? principal.score : 0;
  confianca -= naoSeis * 12;
  if (perguntas.some((p) => p.resposta !== NAO_SEI)) confianca += 5;
  if (escolhidaManual && !escolhidaManual.nucleoOk) confianca = Math.min(confianca, 45);
  confianca = Math.max(0, Math.min(95, Math.round(confianca)));
  const nivelConfianca = confianca >= 80 ? "alta" : confianca >= 60 ? "média" : "baixa";

  const gtinValido = id.gtin ? validateGtin(id.gtin).valid : false;
  const campos = [
    campo("nome", "Nome", id.nome, id.fontes.nome === "texto-resumido" ? "REVISAR" : "PRONTO", fonteNome("nome"),
      id.fontes.nome === "texto-resumido" ? "Nome resumido a partir da descrição. Ajuste se necessário." : undefined),
    campo("descricao", "Descrição", id.descricao, "PRONTO", fonteNome("descricao")),
    campo("marca", "Marca", id.marca, "PRONTO", fonteNome("marca")),
    campo("modelo", "Modelo", id.modelo, "PRONTO", fonteNome("modelo")),
    campo("gtin", "Código de barras (GTIN/EAN)", id.gtin, gtinValido ? "PRONTO" : "REVISAR", fonteNome("gtin"),
      gtinValido ? undefined : "O dígito verificador não confere."),
    campo("unidade", "Unidade", id.unidade, "REVISAR", "Padrão do sistema", "Unidade assumida pelo sistema. Confira a unidade de venda."),
    oficial
      ? {
          chave: "ncm",
          rotulo: "NCM sugerida",
          valor: oficial.code,
          status: "REVISAR",
          fonte: "Portal Único Siscomex (base oficial)",
          observacao:
            naoSeis > 0
              ? "Sugestão com informação incompleta (houve resposta “Não sei”). Confira a descrição oficial ou consulte um contador."
              : "Sugestão, não confirmação oficial. Confira se a descrição oficial corresponde ao seu produto.",
        }
      : campo("ncm", "NCM sugerida", null),
    campo("cest", "CEST", null),
  ];

  const relacionadas = [];
  if (oficial) {
    const t = oficial.tributos;
    const tributo = (nome, valor, fonte) =>
      relacionadas.push({
        categoria: "TRIBUTO",
        nome,
        valor: valor == null ? null : `${String(valor).replace(".", ",")}%`,
        status: valor == null ? "NAO_ENCONTRADO" : "PRONTO",
        fonte,
        observacao: valor == null ? MSG.NAO_ENCONTRADO : "Alíquota de importação para esta NCM.",
      });
    tributo("II — Imposto de Importação", t?.ii ?? null, "MDIC · TEC");
    tributo("IPI", t?.ipi ?? null, "Receita Federal · TIPI");
    for (const ag of agenciesFor(oficial.code, `${oficial.description} ${id.nome}`)) {
      relacionadas.push({
        categoria: "EXIGENCIA",
        nome: `Possível anuência: ${ag.sigla}`,
        valor: ag.nome,
        status: "REVISAR",
        fonte: "Regra do sistema por capítulo NCM",
        observacao: ag.motivo,
      });
    }
  }

  const orientacoes = [];
  if (!oficial) {
    orientacoes.push(
      candidatas.length
        ? "Não reconhecemos o produto com segurança, então não sugerimos uma NCM. Se uma das possibilidades abaixo corresponder ao produto, escolha-a; se não, descreva o produto de outro jeito ou procure em “Consulta NCM”."
        : "Não conseguimos sugerir uma NCM. Tente descrever o produto de outro jeito ou procure em “Consulta NCM”.",
    );
  } else {
    if (nivelConfianca === "baixa") orientacoes.push("A confiança desta sugestão é baixa. Confirme a NCM com um contador antes de usar.");
    orientacoes.push("Leia a descrição oficial da NCM. Se ela corresponder ao seu produto, marque a confirmação abaixo.");
    if (naoSeis) orientacoes.push("Você respondeu “Não sei” em alguma pergunta. Em caso de dúvida, confirme a NCM com um contador.");
  }
  if (!id.marca) orientacoes.push("A marca não foi encontrada. Se souber, complete depois na edição do produto.");
  if (!id.gtin) orientacoes.push("Sem código de barras. Se o produto tiver, informe-o para comparar com a base GS1.");
  orientacoes.push("O CEST não é consultado nesta versão. Verifique se o seu produto precisa dele.");

  return {
    identidade: id,
    campos,
    ncm: oficial
      ? {
          codigo: oficial.code,
          descricao: oficial.description,
          descricaoLegivel: rotuloNcm(base, oficial.code),
          caminho: oficial.ancestrais.map((a) => cortar(a.split(/[;(]/)[0], 60)),
          vigente: oficial.folha,
          motivo: principal.motivo,
          rotulo: principal.rotulo,
        }
      : null,
    confianca: oficial ? confianca : 0,
    nivelConfianca: oficial ? nivelConfianca : null,
    relacionadas,
    alternativas: candidatas.filter((c) => c.ncm !== principal?.ncm).slice(0, 4),
    perguntas,
    orientacoes,
    segmento: oficial ? segmentForNcm(oficial.code)?.id ?? "" : "",
  };
}

/** Produto no formato do app, pronto para salvar (RF-09). */
export function resultadoParaProduto(estado, resultado, { ncmConferida = false } = {}) {
  const id = resultado.identidade;
  const tributo = (nome) => resultado.relacionadas.find((r) => r.nome.startsWith(nome))?.valor;
  const pct = (v) => (v == null ? undefined : Number(String(v).replace("%", "").replace(",", ".")));
  return {
    inputType: estado.entrada.tipo,
    input: estado.entrada.texto,
    name: id.nome || cortar(estado.entrada.texto, 120),
    description: id.descricao || "",
    brand: id.marca || "",
    model: id.modelo || "",
    gtin: id.gtin || "",
    unit: id.unidade || "UN",
    category: resultado.segmento || "",
    ncm: resultado.ncm?.codigo ?? "",
    ncmDescription: resultado.ncm?.descricaoLegivel ?? resultado.ncm?.descricao ?? "",
    classificationConfirmed: Boolean(ncmConferida && resultado.ncm),
    rates: {
      ii: pct(tributo("II")) ?? 0,
      ipi: pct(tributo("IPI")) ?? 0,
    },
    analiseFichaCerta: {
      perguntas: resultado.perguntas.map((p) => ({ pergunta: p.texto, resposta: p.rotuloResposta })),
      confianca: resultado.confianca,
      motivo: resultado.ncm?.motivo ?? null,
    },
  };
}
