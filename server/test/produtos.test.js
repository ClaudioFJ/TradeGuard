// Testes de produtos, análises, histórico (evidências) e divergência entre fontes.
import { after, before, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { analiseExemplo, produtoExemplo, setup } from "./helpers.js";

let ctx;
let ana; // conta principal
let bia; // segunda conta, para testar isolamento

before(async () => {
  ctx = await setup();
  ana = await ctx.registrar("Ana");
  bia = await ctx.registrar("Bia");
});
after(async () => {
  await ctx.close();
});
beforeEach(() => ctx.resetLimites());

const criar = (token, produto = produtoExemplo(), analise = analiseExemplo()) =>
  ctx.api("/produtos", { method: "POST", token, body: { produto, analise } });

const atualizar = (token, id, produto, analise = analiseExemplo()) =>
  ctx.api(`/produtos/${id}`, { method: "PUT", token, body: { produto, analise } });

const historico = async (token, id) => (await ctx.api(`/produtos/${id}/historico`, { token })).body.analises;

/** Última evidência do usuário para um campo, na análise mais recente. */
const evidenciaUsuario = (analises, campo) =>
  analises[0].evidencias.filter((e) => e.campo === campo && e.fonteTipo === "USUARIO").at(-1);

describe("Criar e ler produtos", () => {
  test("salva o produto com classificação, tributos e evidências", async () => {
    const res = await criar(ana.token);
    assert.equal(res.status, 201);
    const p = res.body.produto;
    assert.equal(p.name, "Smartphone Galaxy A56 5G 128 GB");
    assert.equal(p.ncm, "8517.13.00", "NCM devolvida formatada");
    assert.equal(p.quantity, 10, "dados da operação preservados (dados_operacao)");
    assert.equal(p.analise.classificacao.status, "SUGERIDA");

    const { rows } = await ctx.query("SELECT ncm FROM classificacao c JOIN analise a USING (id_analise) WHERE a.id_produto = $1", [p.id]);
    assert.equal(rows[0].ncm, "85171300", "NCM gravada sem pontuação");

    const [analise] = await historico(ana.token, p.id);
    assert.equal(analise.informacoes.find((i) => i.nome.startsWith("II")).status, "PRONTO");
    assert.equal(evidenciaUsuario([analise], "marca").valor, "Samsung");
  });

  test("NCM não vigente fica BLOQUEADA", async () => {
    const res = await criar(ana.token, produtoExemplo({ ncm: "9999.99.99" }), analiseExemplo({ vigente: false }));
    assert.equal(res.body.produto.analise.classificacao.status, "BLOQUEADA");
  });

  test("NCM não conferida fica REVISAR", async () => {
    const res = await criar(ana.token, produtoExemplo({ classificationConfirmed: false }));
    assert.equal(res.body.produto.analise.classificacao.status, "REVISAR");
  });

  test("pesquisa por nome, marca e NCM", async () => {
    await criar(ana.token, produtoExemplo({ name: "Leite Condensado Moça", brand: "Nestlé", ncm: "0402.99.00" }));
    const porNome = await ctx.api("/produtos?q=condensado", { token: ana.token });
    const porMarca = await ctx.api("/produtos?q=nestl", { token: ana.token });
    const porNcm = await ctx.api("/produtos?q=0402", { token: ana.token });
    for (const res of [porNome, porMarca, porNcm]) {
      assert.equal(res.status, 200);
      assert.ok(res.body.produtos.some((p) => p.name === "Leite Condensado Moça"));
    }
    const nada = await ctx.api("/produtos?q=inexistente-xyz", { token: ana.token });
    assert.equal(nada.body.produtos.length, 0);
  });
});

describe("Isolamento entre usuários", () => {
  test("um usuário não vê, edita nem exclui produtos de outro", async () => {
    const { body } = await criar(ana.token);
    const id = body.produto.id;

    const lista = await ctx.api("/produtos", { token: bia.token });
    assert.ok(!lista.body.produtos.some((p) => p.id === id));
    assert.equal((await ctx.api(`/produtos/${id}`, { token: bia.token })).status, 404);
    assert.equal((await ctx.api(`/produtos/${id}/historico`, { token: bia.token })).status, 404);
    assert.equal((await atualizar(bia.token, id, produtoExemplo({ name: "Invadido" }))).status, 404);
    assert.equal((await ctx.api(`/produtos/${id}`, { method: "DELETE", token: bia.token })).status, 404);

    const intacto = await ctx.api(`/produtos/${id}`, { token: ana.token });
    assert.equal(intacto.body.produto.name, produtoExemplo().name);
  });

  test("apagar todos só apaga os do próprio usuário", async () => {
    await criar(ana.token);
    const deBia = await criar(bia.token);
    await ctx.api("/produtos", { method: "DELETE", token: ana.token });
    assert.equal((await ctx.api("/produtos", { token: ana.token })).body.produtos.length, 0);
    assert.equal((await ctx.api(`/produtos/${deBia.body.produto.id}`, { token: bia.token })).status, 200);
  });
});

describe("Histórico (evidências nunca sobrescritas)", () => {
  test("editar um campo guarda o valor antigo e não cria análise nova", async () => {
    const { body } = await criar(ana.token);
    const id = body.produto.id;
    await atualizar(ana.token, id, produtoExemplo({ brand: "Samsung Brasil" }));

    const analises = await historico(ana.token, id);
    assert.equal(analises.length, 1, "mesma NCM e alíquotas → mesma análise");
    const marcas = analises[0].evidencias.filter((e) => e.campo === "marca").map((e) => e.valor);
    assert.deepEqual(marcas, ["Samsung", "Samsung Brasil"], "valor antigo preservado");
  });

  test("salvar sem mudanças não grava nada novo", async () => {
    const { body } = await criar(ana.token);
    const antes = (await historico(ana.token, body.produto.id))[0].evidencias.length;
    await atualizar(ana.token, body.produto.id, produtoExemplo());
    const depois = (await historico(ana.token, body.produto.id))[0].evidencias.length;
    assert.equal(depois, antes);
  });

  test("mudar a NCM cria uma nova análise", async () => {
    const { body } = await criar(ana.token);
    await atualizar(ana.token, body.produto.id, produtoExemplo({ ncm: "8517.14.00" }));
    const analises = await historico(ana.token, body.produto.id);
    assert.equal(analises.length, 2);
    assert.equal(analises[0].classificacao.ncm, "8517.14.00", "a mais recente vem primeiro");
    assert.equal(analises[1].classificacao.ncm, "8517.13.00");
  });

  test("alíquota diferente da oficial fica DIVERGENTE", async () => {
    const { body } = await criar(ana.token, produtoExemplo({ rates: { ii: 20, ipi: 15, pis: 2.1, cofins: 9.65, icms: 18 } }));
    const [analise] = await historico(ana.token, body.produto.id);
    const ii = analise.informacoes.find((i) => i.nome.startsWith("II"));
    assert.equal(ii.status, "DIVERGENTE");
    assert.match(ii.condicao, /oficial 16%/);
  });
});

describe("Divergência entre fontes (GS1)", () => {
  const externas = (marcaGs1, status) => [
    { fonte: "gs1", campo: "ean", valor: "7891234567895", status: "PRONTO", observacao: "Localizado." },
    { fonte: "gs1", campo: "marca", valor: marcaGs1, status, observacao: `Difere de Open Products Facts: “${marcaGs1}”.` },
  ];

  test("marca diferente da base GS1 deixa o campo do usuário DIVERGENTE", async () => {
    const res = await criar(ana.token, produtoExemplo(), analiseExemplo({ externas: externas("Motorola", "DIVERGENTE") }));
    const analises = await historico(ana.token, res.body.produto.id);
    const marca = evidenciaUsuario(analises, "marca");
    assert.equal(marca.valor, "Samsung", "o valor do cadastro continua o do usuário");
    assert.equal(marca.status, "DIVERGENTE", "dado divergente nunca fica pronto");
    const gs1 = analises[0].evidencias.find((e) => e.campo === "marca" && e.fonteTipo !== "USUARIO");
    assert.equal(gs1.valor, "Motorola");
    assert.equal(gs1.fonte, "GS1 Open Data (Open Facts)");
  });

  test("repetir a mesma comparação não cria análise nova", async () => {
    const meta = analiseExemplo({ externas: externas("Motorola", "DIVERGENTE") });
    const { body } = await criar(ana.token, produtoExemplo(), meta);
    await atualizar(ana.token, body.produto.id, produtoExemplo(), meta);
    assert.equal((await historico(ana.token, body.produto.id)).length, 1);
  });

  test("sem consulta (offline) mantém a comparação anterior", async () => {
    const { body } = await criar(ana.token, produtoExemplo(), analiseExemplo({ externas: externas("Motorola", "DIVERGENTE") }));
    // muda a NCM (força análise nova) sem nova consulta GS1
    await atualizar(ana.token, body.produto.id, produtoExemplo({ ncm: "8517.14.00" }), analiseExemplo({ externas: null }));
    const analises = await historico(ana.token, body.produto.id);
    assert.equal(analises.length, 2);
    assert.ok(
      analises[0].evidencias.some((e) => e.campo === "marca" && e.fonteTipo !== "USUARIO" && e.valor === "Motorola"),
      "comparação anterior repetida na nova análise",
    );
    assert.equal(evidenciaUsuario(analises, "marca").status, "DIVERGENTE");
  });

  test("recusa fonte externa desconhecida", async () => {
    const res = await criar(
      ana.token,
      produtoExemplo(),
      analiseExemplo({ externas: [{ fonte: "inventada", campo: "marca", valor: "x", status: "PRONTO" }] }),
    );
    assert.equal(res.status, 400);
  });
});

describe("Excluir e importar", () => {
  test("excluir apaga o produto e todo o histórico dele", async () => {
    const { body } = await criar(ana.token);
    const id = body.produto.id;
    assert.equal((await ctx.api(`/produtos/${id}`, { method: "DELETE", token: ana.token })).status, 204);
    assert.equal((await ctx.api(`/produtos/${id}`, { token: ana.token })).status, 404);
    const { rows } = await ctx.query("SELECT count(*)::int AS n FROM analise WHERE id_produto = $1", [id]);
    assert.equal(rows[0].n, 0, "análises removidas em cascata");
  });

  test("importar com substituir troca a lista inteira", async () => {
    await criar(ana.token);
    const itens = ["A", "B", "C"].map((l) => ({ produto: produtoExemplo({ name: `Importado ${l}` }), analise: analiseExemplo() }));
    const res = await ctx.api("/produtos/importar", { method: "POST", token: ana.token, body: { produtos: itens, substituir: true } });
    assert.equal(res.status, 201);
    assert.deepEqual(res.body.produtos.map((p) => p.name).sort(), ["Importado A", "Importado B", "Importado C"]);
  });
});
