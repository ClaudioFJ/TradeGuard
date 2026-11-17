// Camada de dados de PRODUTO, ANALISE, CLASSIFICACAO, EVIDENCIA e INFORMACAO_RELACIONADA.
//
// O frontend continua trabalhando com o objeto "produto" que já usava
// (name, gtin, ncm, rates, …). Este módulo converte esse objeto para o
// modelo relacional da Atividade #14 e vice-versa.
import { HttpError } from "./auth.js";

// ---------------------------------------------------------------------------
// Mapeamentos
// ---------------------------------------------------------------------------

/** Campos do app que viram colunas de PRODUTO. */
const IDENTITY = {
  name: "nome",
  description: "descricao",
  brand: "marca",
  model: "modelo",
  gtin: "ean",
  unit: "unidade",
  category: "categoria",
};

/** Campos que não vão para dados_operacao (já têm lugar próprio). */
const NOT_OPERATION = new Set([
  ...Object.keys(IDENTITY),
  "id",
  "createdAt",
  "updatedAt",
  "analise",
  "inputType",
  "input",
]);

/** Campos registrados como EVIDENCIA a cada análise. */
const EVIDENCE_FIELDS = ["nome", "descricao", "marca", "modelo", "ean", "unidade", "categoria", "ncm"];

const TIPOS_ENTRADA = new Set(["NOME", "DESCRICAO", "LINK"]);

const FONTES = {
  usuario: "Informado pelo usuário",
  siscomex: "Portal Único Siscomex · Classif",
  tec: "MDIC · TEC (Resolução Gecex 272/2021)",
  tipi: "Receita Federal · TIPI",
  legislacao: "Legislação federal (PIS/COFINS-Importação)",
  gs1: "GS1 Open Data (Open Facts)",
  link: "Página do produto (link informado)",
};

/** Fontes externas que o frontend pode enviar como evidência. */
const FONTES_EXTERNAS = new Set(["gs1", "link"]);
const STATUS_EVIDENCIA = new Set(["PRONTO", "REVISAR", "NAO_ENCONTRADO", "DIVERGENTE"]);
/** Gravidade para combinar status (NAO_ENCONTRADO da fonte externa não rebaixa o campo). */
const GRAVIDADE = { PRONTO: 0, REVISAR: 1, DIVERGENTE: 2 };

const digits = (value) => String(value ?? "").replace(/\D/g, "");
const text = (value, max) => {
  const clean = String(value ?? "").trim();
  if (!clean) return null;
  return max ? clean.slice(0, max) : clean;
};
const num = (value) => (value === "" || value == null || Number.isNaN(Number(value)) ? null : Number(value));

export const formatNcm = (ncm8) =>
  ncm8 && ncm8.length === 8 ? `${ncm8.slice(0, 4)}.${ncm8.slice(4, 6)}.${ncm8.slice(6)}` : null;

// ---------------------------------------------------------------------------
// Fontes (cache simples por nome)
// ---------------------------------------------------------------------------

let fonteCache = null;
async function fonteId(client, key) {
  if (!fonteCache) {
    const { rows } = await client.query("SELECT id_fonte, nome FROM fonte");
    fonteCache = new Map(rows.map((r) => [r.nome, r.id_fonte]));
  }
  const id = fonteCache.get(FONTES[key]);
  if (!id) {
    fonteCache = null;
    throw new Error(`Fonte "${FONTES[key]}" não cadastrada. Rode "npm run db:migrate".`);
  }
  return id;
}

// ---------------------------------------------------------------------------
// Conversão app → banco
// ---------------------------------------------------------------------------

function toColumns(produto) {
  const ncm8 = digits(produto.ncm);
  const ncmValida = ncm8.length === 8;

  const dados = {};
  for (const [key, value] of Object.entries(produto)) {
    if (NOT_OPERATION.has(key)) continue;
    // NCM válida vive em CLASSIFICACAO; só guardamos aqui se não for válida.
    if ((key === "ncm" || key === "ncmDescription") && ncmValida) continue;
    dados[key] = value;
  }

  const ean = digits(produto.gtin).slice(0, 14);
  return {
    tipo_entrada: TIPOS_ENTRADA.has(produto.inputType) ? produto.inputType : "NOME",
    entrada_original: text(produto.input) ?? text(produto.name) ?? text(produto.description) ?? "(sem identificação)",
    nome: text(produto.name, 200),
    descricao: text(produto.description),
    marca: text(produto.brand, 120),
    modelo: text(produto.model, 120),
    ean: ean || null,
    unidade: text(produto.unit, 10),
    categoria: text(produto.category, 60),
    dados_operacao: dados,
    ncm8: ncmValida ? ncm8 : null,
  };
}

/** Situação da classificação (SUGERIDA / REVISAR / BLOQUEADA). */
function classificationStatus(produto, meta) {
  const known = typeof meta.vigente === "boolean";
  if (known && !meta.vigente) return { status: "BLOQUEADA", vigente: false };
  const vigente = known ? meta.vigente : true;
  const status = known && produto.classificationConfirmed ? "SUGERIDA" : "REVISAR";
  return { status, vigente };
}

/** Informações relacionadas (tributos) derivadas das alíquotas do produto. */
function buildInformacoes(produto, meta, classif) {
  const rates = produto.rates ?? {};
  const oficial = meta.oficial ?? {};
  const list = [];

  const oficialItem = (nome, key, fonte) => {
    const valor = num(rates[key]);
    const ref = num(oficial[key]);
    let status = classif.status === "BLOQUEADA" ? "REVISAR" : "PRONTO";
    let condicao = null;
    if (valor == null) status = "NAO_ENCONTRADO";
    else if (ref != null && ref !== valor) {
      status = "DIVERGENTE";
      condicao = `Alíquota oficial ${ref}%; informada no cadastro ${valor}%.`;
    } else if (typeof meta.vigente !== "boolean") {
      status = "REVISAR";
      condicao = "Base oficial não carregada no momento do salvamento.";
    }
    list.push({ fonte, categoria: "TRIBUTO", nome, valor, unidade: "%", status, condicao });
  };

  oficialItem("II — Imposto de Importação", "ii", "tec");
  oficialItem("IPI — Imposto sobre Produtos Industrializados", "ipi", "tipi");

  const estimado = (nome, key, fonte, condicao) => {
    const valor = num(rates[key]);
    if (valor == null) return;
    list.push({ fonte, categoria: "TRIBUTO", nome, valor, unidade: "%", status: "REVISAR", condicao });
  };
  estimado("PIS-Importação", "pis", "legislacao", "Alíquota padrão; conferir regime específico do produto.");
  estimado("COFINS-Importação", "cofins", "legislacao", "Alíquota padrão; conferir regime específico do produto.");
  estimado("ICMS", "icms", "usuario", `UF de destino: ${produto.destinationUf || "não informada"}.`);
  if (num(rates.afrmm)) {
    estimado("AFRMM", "afrmm", "usuario", "Depende do modal de transporte e da operação.");
  }

  return list.map((item) => ({ ...item, valor: item.valor == null ? null : String(item.valor) }));
}

/** Evidências (valores por campo) do produto. */
/**
 * Valida as evidências externas enviadas pelo frontend.
 * Retorna null quando não foram enviadas (consulta não realizada), [] quando
 * a consulta foi feita e não trouxe nada.
 */
function parseExternas(raw) {
  if (raw == null) return null;
  if (!Array.isArray(raw)) throw new HttpError(400, "analise.externas deve ser uma lista.");
  return raw.slice(0, 20).map((e) => {
    if (!FONTES_EXTERNAS.has(e?.fonte)) throw new HttpError(400, "Fonte externa desconhecida.");
    if (!EVIDENCE_FIELDS.includes(e.campo)) throw new HttpError(400, `Campo de evidência inválido: ${e.campo}.`);
    if (!STATUS_EVIDENCIA.has(e.status)) throw new HttpError(400, `Status de evidência inválido: ${e.status}.`);
    return {
      fonte: e.fonte,
      campo: e.campo,
      valor: text(e.valor, 500),
      status: e.status,
      observacao: text(e.observacao, 500),
    };
  });
}

/** Assinatura para saber se a comparação com fontes externas mudou. */
const assinaturaExternas = (lista) =>
  lista
    .map((e) => `${e.fonteNome ?? FONTES[e.fonte]}|${e.campo}|${e.valor ?? ""}|${e.status}`)
    .sort()
    .join("\n");

function buildEvidencias(cols, classif, meta, externas = []) {
  return EVIDENCE_FIELDS.map((campo) => {
    const valor = campo === "ncm" ? formatNcm(cols.ncm8) : cols[campo];
    let status = valor ? "PRONTO" : "NAO_ENCONTRADO";
    let observacao = valor ? "Informado no cadastro." : "Campo não preenchido.";
    if (campo === "ncm" && valor) {
      if (classif.status === "SUGERIDA") observacao = "Classificação sugerida e conferida pelo usuário (não é decisão oficial).";
      else if (classif.status === "BLOQUEADA") {
        status = "REVISAR";
        observacao = "Código não localizado ou não vigente na base oficial.";
      } else {
        status = "REVISAR";
        observacao = "Classificação sugerida ainda não conferida.";
      }
    }
    if (campo === "ean" && valor && meta.gtinValido === false) {
      status = "REVISAR";
      observacao = "Dígito verificador do GTIN não confere.";
    }
    // Conflito com fonte externa: dado divergente nunca fica "pronto".
    if (valor && status !== "NAO_ENCONTRADO") {
      for (const ext of externas) {
        if (ext.campo !== campo) continue;
        if ((GRAVIDADE[ext.status] ?? -1) > (GRAVIDADE[status] ?? -1)) {
          status = ext.status;
          observacao = ext.observacao ?? "Diferente do informado por outra fonte.";
        }
      }
    }
    return { campo, valor: valor ?? null, status, observacao };
  });
}

// ---------------------------------------------------------------------------
// Conversão banco → app
// ---------------------------------------------------------------------------

const SELECT_PRODUTO = `
  SELECT p.*,
         a.id_analise, a.status AS analise_status, a.confianca AS analise_confianca, a.iniciado_em AS analise_em,
         c.ncm, c.descricao_oficial, c.status AS classificacao_status, c.vigente
    FROM produto p
    LEFT JOIN LATERAL (
      SELECT * FROM analise WHERE id_produto = p.id_produto
       ORDER BY iniciado_em DESC, id_analise DESC LIMIT 1
    ) a ON true
    LEFT JOIN classificacao c ON c.id_analise = a.id_analise`;

function toApp(row) {
  const dados = row.dados_operacao ?? {};
  return {
    ...dados,
    id: String(row.id_produto),
    inputType: row.tipo_entrada,
    input: row.entrada_original,
    name: row.nome ?? "",
    description: row.descricao ?? "",
    brand: row.marca ?? "",
    model: row.modelo ?? "",
    gtin: row.ean ?? "",
    unit: row.unidade ?? "UN",
    category: row.categoria ?? "",
    ncm: formatNcm(row.ncm) ?? dados.ncm ?? "",
    ncmDescription: row.ncm ? row.descricao_oficial : (dados.ncmDescription ?? ""),
    createdAt: row.criado_em?.toISOString?.() ?? row.criado_em,
    updatedAt: row.atualizado_em?.toISOString?.() ?? row.atualizado_em,
    analise: row.id_analise
      ? {
          id: String(row.id_analise),
          status: row.analise_status,
          confianca: row.analise_confianca,
          realizadaEm: row.analise_em,
          classificacao: row.ncm ? { status: row.classificacao_status, vigente: row.vigente } : null,
        }
      : null,
  };
}

// ---------------------------------------------------------------------------
// Operações
// ---------------------------------------------------------------------------

export async function listProdutos(db, userId, busca = "") {
  const params = [userId];
  let where = "WHERE p.id_usuario = $1";
  const q = String(busca ?? "").trim();
  if (q) {
    params.push(`%${q}%`);
    let codigo = "";
    if (digits(q)) {
      params.push(`${digits(q)}%`);
      codigo = " OR c.ncm LIKE $3 OR p.ean LIKE $3";
    }
    where += ` AND (p.nome ILIKE $2 OR p.entrada_original ILIKE $2 OR p.marca ILIKE $2${codigo})`;
  }
  const { rows } = await db.query(`${SELECT_PRODUTO} ${where} ORDER BY p.atualizado_em DESC, p.id_produto DESC`, params);
  return rows.map(toApp);
}

export async function getProduto(db, userId, id) {
  if (!/^\d+$/.test(String(id))) throw new HttpError(404, "Produto não encontrado.");
  const { rows } = await db.query(`${SELECT_PRODUTO} WHERE p.id_usuario = $1 AND p.id_produto = $2`, [userId, id]);
  if (!rows[0]) throw new HttpError(404, "Produto não encontrado.");
  return toApp(rows[0]);
}

/**
 * Cria ou atualiza um produto e registra a análise.
 *  - Nova ANALISE (+ CLASSIFICACAO + INFORMACAO_RELACIONADA + EVIDENCIAs) quando
 *    não há análise anterior ou quando NCM, situação da classificação ou
 *    alíquotas mudaram.
 *  - Caso contrário, só registra EVIDENCIAs dos campos que mudaram — nunca
 *    sobrescreve valores antigos (Atividade #14).
 */
export async function saveProduto(client, userId, produto, meta = {}, id = null) {
  if (!produto || typeof produto !== "object") throw new HttpError(400, "Produto inválido.");
  const cols = toColumns(produto);

  let idProduto;
  if (id) {
    if (!/^\d+$/.test(String(id))) throw new HttpError(404, "Produto não encontrado.");
    const { rows } = await client.query(
      `UPDATE produto SET nome = $3, descricao = $4, marca = $5, modelo = $6, ean = $7, unidade = $8,
              categoria = $9, dados_operacao = $10, atualizado_em = now()
        WHERE id_produto = $1 AND id_usuario = $2 RETURNING id_produto`,
      [id, userId, cols.nome, cols.descricao, cols.marca, cols.modelo, cols.ean, cols.unidade, cols.categoria, cols.dados_operacao],
    );
    if (!rows[0]) throw new HttpError(404, "Produto não encontrado.");
    idProduto = rows[0].id_produto;
  } else {
    const { rows } = await client.query(
      `INSERT INTO produto (id_usuario, tipo_entrada, entrada_original, nome, descricao, marca, modelo, ean, unidade, categoria, dados_operacao)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING id_produto`,
      [userId, cols.tipo_entrada, cols.entrada_original, cols.nome, cols.descricao, cols.marca, cols.modelo, cols.ean,
        cols.unidade, cols.categoria, cols.dados_operacao],
    );
    idProduto = rows[0].id_produto;
  }

  const classif = classificationStatus(produto, meta);
  const informacoes = cols.ncm8 ? buildInformacoes(produto, meta, classif) : [];
  const externasNovas = parseExternas(meta.externas);

  // Última análise do produto
  const { rows: [ultima] } = await client.query(
    `SELECT a.id_analise, c.ncm, c.status AS c_status
       FROM analise a LEFT JOIN classificacao c ON c.id_analise = a.id_analise
      WHERE a.id_produto = $1 ORDER BY a.iniciado_em DESC, a.id_analise DESC LIMIT 1`,
    [idProduto],
  );

  // Evidências externas da última análise (para comparar ou reaproveitar)
  const externasAnteriores = ultima
    ? (
        await client.query(
          `SELECT DISTINCT ON (e.id_fonte, e.campo) e.campo, e.valor, e.status, e.observacao, e.consultado_em, f.nome AS fonte_nome
             FROM evidencia e JOIN fonte f USING (id_fonte)
            WHERE e.id_analise = $1 AND f.tipo <> 'USUARIO'
            ORDER BY e.id_fonte, e.campo, e.id_evidencia DESC`,
          [ultima.id_analise],
        )
      ).rows.map((r) => ({ ...r, fonteNome: r.fonte_nome }))
    : [];

  // Fontes não consultadas agora (ou consulta indisponível: null) mantêm a comparação anterior.
  const nomesNovos = new Set((externasNovas ?? []).map((e) => FONTES[e.fonte]));
  const externasMantidas = externasAnteriores.filter((e) => !nomesNovos.has(e.fonteNome));
  const externas = [...(externasNovas ?? []).map((e) => ({ ...e, fonteNome: FONTES[e.fonte] })), ...externasMantidas];
  const evidencias = buildEvidencias(cols, classif, meta, externas);

  let novaAnalise = !ultima || (ultima.ncm ?? null) !== cols.ncm8 || (cols.ncm8 && ultima.c_status !== classif.status);
  if (!novaAnalise && externasNovas) {
    // compara só as fontes consultadas agora
    novaAnalise =
      assinaturaExternas(externasNovas.map((e) => ({ ...e, fonteNome: FONTES[e.fonte] }))) !==
      assinaturaExternas(externasAnteriores.filter((e) => nomesNovos.has(e.fonteNome)));
  }
  if (!novaAnalise && ultima) {
    const { rows } = await client.query(
      "SELECT nome, valor, status FROM informacao_relacionada WHERE id_analise = $1",
      [ultima.id_analise],
    );
    const antes = new Map(rows.map((r) => [r.nome, `${r.valor}|${r.status}`]));
    novaAnalise =
      antes.size !== informacoes.length || informacoes.some((i) => antes.get(i.nome) !== `${i.valor}|${i.status}`);
  }

  const confianca = num(meta.confianca);
  const usuarioFonte = await fonteId(client, "usuario");

  if (novaAnalise) {
    const { rows: [analise] } = await client.query(
      `INSERT INTO analise (id_produto, status, confianca, concluido_em)
       VALUES ($1, 'CONCLUIDA', $2, now()) RETURNING id_analise`,
      [idProduto, confianca],
    );

    if (cols.ncm8) {
      await client.query(
        `INSERT INTO classificacao (id_analise, ncm, descricao_oficial, vigente, status, confianca)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [analise.id_analise, cols.ncm8, text(meta.descricaoOficial) ?? text(produto.ncmDescription) ?? "",
          classif.vigente, classif.status, confianca],
      );
    }

    for (const info of informacoes) {
      await client.query(
        `INSERT INTO informacao_relacionada (id_analise, id_fonte, categoria, nome, valor, unidade, status, condicao)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [analise.id_analise, await fonteId(client, info.fonte), info.categoria, info.nome, info.valor, info.unidade,
          info.status, info.condicao],
      );
    }

    // Fontes externas primeiro; o valor do usuário (o que vai para o cadastro) por último.
    for (const ev of externasNovas ?? []) {
      await client.query(
        `INSERT INTO evidencia (id_analise, id_fonte, campo, valor, status, observacao)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [analise.id_analise, await fonteId(client, ev.fonte), ev.campo, ev.valor, ev.status, ev.observacao],
      );
    }
    {
      // Fontes não consultadas agora: repete a comparação anterior com a data original da consulta.
      for (const ev of externasMantidas) {
        await client.query(
          `INSERT INTO evidencia (id_analise, id_fonte, campo, valor, status, observacao, consultado_em)
           SELECT $1, id_fonte, $3, $4, $5, $6, $7 FROM fonte WHERE nome = $2`,
          [analise.id_analise, ev.fonteNome, ev.campo, ev.valor, ev.status, ev.observacao, ev.consultado_em],
        );
      }
    }

    for (const ev of evidencias) {
      await client.query(
        `INSERT INTO evidencia (id_analise, id_fonte, campo, valor, status, observacao)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [analise.id_analise, usuarioFonte, ev.campo, ev.valor, ev.status, ev.observacao],
      );
    }
  } else {
    // Mesma análise: registra só os campos que mudaram (histórico preservado).
    const { rows } = await client.query(
      `SELECT DISTINCT ON (e.campo) e.campo, e.valor, e.status
         FROM evidencia e JOIN analise a ON a.id_analise = e.id_analise
        WHERE a.id_produto = $1 AND e.id_fonte = $2
        ORDER BY e.campo, e.id_evidencia DESC`,
      [idProduto, usuarioFonte],
    );
    const anterior = new Map(rows.map((r) => [r.campo, `${r.valor ?? ""}|${r.status}`]));
    for (const ev of evidencias) {
      if (anterior.get(ev.campo) === `${ev.valor ?? ""}|${ev.status}`) continue;
      await client.query(
        `INSERT INTO evidencia (id_analise, id_fonte, campo, valor, status, observacao)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [ultima.id_analise, usuarioFonte, ev.campo, ev.valor, ev.status, ev.observacao],
      );
    }
  }

  return getProduto(client, userId, idProduto);
}

export async function deleteProduto(db, userId, id) {
  if (!/^\d+$/.test(String(id))) throw new HttpError(404, "Produto não encontrado.");
  const { rowCount } = await db.query("DELETE FROM produto WHERE id_produto = $1 AND id_usuario = $2", [id, userId]);
  if (!rowCount) throw new HttpError(404, "Produto não encontrado.");
}

/** Histórico completo: análises, classificação, evidências e informações (RF-08, RF-13). */
export async function getHistorico(db, userId, id) {
  await getProduto(db, userId, id); // valida posse
  const { rows: analises } = await db.query(
    `SELECT a.id_analise, a.status, a.confianca, a.iniciado_em, a.concluido_em,
            c.ncm, c.descricao_oficial, c.vigente, c.status AS classificacao_status, c.consultado_em
       FROM analise a LEFT JOIN classificacao c ON c.id_analise = a.id_analise
      WHERE a.id_produto = $1 ORDER BY a.iniciado_em DESC, a.id_analise DESC`,
    [id],
  );
  const ids = analises.map((a) => a.id_analise);
  const [{ rows: evidencias }, { rows: informacoes }] = await Promise.all([
    db.query(
      `SELECT e.*, f.nome AS fonte, f.tipo AS fonte_tipo, f.url_base FROM evidencia e JOIN fonte f USING (id_fonte)
        WHERE e.id_analise = ANY($1) ORDER BY e.id_evidencia`,
      [ids],
    ),
    db.query(
      `SELECT i.*, f.nome AS fonte, f.tipo AS fonte_tipo, f.url_base FROM informacao_relacionada i JOIN fonte f USING (id_fonte)
        WHERE i.id_analise = ANY($1) ORDER BY i.id_informacao`,
      [ids],
    ),
  ]);

  return analises.map((a) => ({
    id: String(a.id_analise),
    status: a.status,
    confianca: a.confianca,
    iniciadoEm: a.iniciado_em,
    concluidoEm: a.concluido_em,
    classificacao: a.ncm
      ? {
          ncm: formatNcm(a.ncm),
          descricaoOficial: a.descricao_oficial,
          vigente: a.vigente,
          status: a.classificacao_status,
          consultadoEm: a.consultado_em,
        }
      : null,
    evidencias: evidencias
      .filter((e) => e.id_analise === a.id_analise)
      .map((e) => ({
        campo: e.campo, valor: e.valor, status: e.status, observacao: e.observacao,
        fonte: e.fonte, fonteTipo: e.fonte_tipo, consultadoEm: e.consultado_em,
      })),
    informacoes: informacoes
      .filter((i) => i.id_analise === a.id_analise)
      .map((i) => ({
        categoria: i.categoria, nome: i.nome, valor: i.valor, unidade: i.unidade, status: i.status,
        condicao: i.condicao, fonte: i.fonte, consultadoEm: i.consultado_em,
      })),
  }));
}
