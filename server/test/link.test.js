// Testes da leitura de link (RF-01): extração dos dados e proteções de segurança.
import { after, before, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { setup } from "./helpers.js";

let ctx;
let conta;
let loja; // site falso local que imita páginas de produto
let lojaUrl;

const PAGINAS = {
  "/jsonld": `<!doctype html><html><head><title>Loja X</title>
    <script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebSite","name":"Loja"},
      {"@type":"Product","name":"Fone de Ouvido Bluetooth JBL Tune 520BT","description":"Fone sem fio com até 57 horas de bateria &amp; Pure Bass.",
       "brand":{"@type":"Brand","name":"JBL"},"mpn":"JBLT520BTBLK","gtin13":"6925281999999","category":"Eletrônicos > Áudio > Fones"}]}</script>
    </head><body>...</body></html>`,
  "/og": `<html><head><meta property="og:title" content="Panela de Pressão 4,5L Tramontina"/>
    <meta property="og:description" content="Panela de alumínio com fechamento externo"><meta property="product:brand" content="Tramontina"></head></html>`,
  "/so-titulo": `<html><head><title>Garrafa Térmica Inox 1L</title></head></html>`,
  "/vazio": `<html><head></head><body>sem dados</body></html>`,
  "/jsonld-quebrado": `<html><head><script type="application/ld+json">{quebrado</script><title>Mouse sem fio</title></head></html>`,
};

before(async () => {
  ctx = await setup();
  conta = await ctx.registrar("Leitora");
  loja = http.createServer((req, res) => {
    if (req.url === "/bloqueado") return res.writeHead(403).end("captcha");
    if (req.url === "/redireciona") return res.writeHead(302, { location: "/og" }).end();
    if (req.url === "/imagem") return res.writeHead(200, { "content-type": "image/png" }).end("png");
    const html = PAGINAS[req.url];
    if (!html) return res.writeHead(404).end();
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(html);
  });
  await new Promise((resolve) => loja.listen(0, "127.0.0.1", resolve));
  lojaUrl = `http://127.0.0.1:${loja.address().port}`;
});
after(async () => {
  await new Promise((resolve) => loja.close(resolve));
  await ctx.close();
});
beforeEach(() => {
  ctx.resetLimites();
  process.env.LINK_ALLOW_PRIVATE = "true"; // o site falso roda em 127.0.0.1
});

const ler = (url, token = conta.token) => ctx.api("/link", { method: "POST", token, body: { url } });

describe("Leitura de link: extração", () => {
  test("lê produto do JSON-LD (nome, marca, modelo, GTIN, categoria)", async () => {
    const res = await ler(`${lojaUrl}/jsonld`);
    assert.equal(res.status, 200);
    const p = res.body.produto;
    assert.equal(p.titulo, "Fone de Ouvido Bluetooth JBL Tune 520BT");
    assert.equal(p.marca, "JBL");
    assert.equal(p.modelo, "JBLT520BTBLK");
    assert.equal(p.gtin, "6925281999999");
    assert.match(p.descricao, /57 horas de bateria & Pure Bass/, "entidades HTML decodificadas");
    assert.equal(p.estruturado, true);
  });

  test("usa Open Graph quando não há JSON-LD", async () => {
    const p = (await ler(`${lojaUrl}/og`)).body.produto;
    assert.equal(p.titulo, "Panela de Pressão 4,5L Tramontina");
    assert.equal(p.marca, "Tramontina");
    assert.equal(p.estruturado, false);
  });

  test("usa o <title> como último recurso e tolera JSON-LD malformado", async () => {
    assert.equal((await ler(`${lojaUrl}/so-titulo`)).body.produto.titulo, "Garrafa Térmica Inox 1L");
    assert.equal((await ler(`${lojaUrl}/jsonld-quebrado`)).body.produto.titulo, "Mouse sem fio");
  });

  test("segue redirecionamento", async () => {
    assert.equal((await ler(`${lojaUrl}/redireciona`)).body.produto.titulo, "Panela de Pressão 4,5L Tramontina");
  });

  test("explica quando o site bloqueia ou a página não tem produto", async () => {
    const bloqueado = await ler(`${lojaUrl}/bloqueado`);
    assert.equal(bloqueado.status, 422);
    assert.match(bloqueado.body.erro, /não permitiu a leitura/);
    assert.equal((await ler(`${lojaUrl}/vazio`)).status, 422);
    assert.equal((await ler(`${lojaUrl}/imagem`)).status, 422);
    assert.equal((await ler(`${lojaUrl}/nao-existe`)).status, 422);
  });
});

describe("Leitura de link: segurança", () => {
  test("exige login", async () => {
    assert.equal((await ctx.api("/link", { method: "POST", body: { url: `${lojaUrl}/og` } })).status, 401);
  });

  test("bloqueia endereços internos (localhost, rede privada, metadados de nuvem)", async () => {
    delete process.env.LINK_ALLOW_PRIVATE;
    for (const url of [
      `${lojaUrl}/og`,
      "http://localhost/",
      "http://10.0.0.5/",
      "http://192.168.0.1/",
      "http://169.254.169.254/latest/meta-data/",
      "http://[::1]/",
      "http://servidor.internal/",
    ]) {
      const res = await ler(url);
      assert.equal(res.status, 400, `${url} deveria ser bloqueado`);
    }
  });

  test("bloqueia redirecionamento para endereço interno", async () => {
    // a loja falsa está em 127.0.0.1; sem a liberação de testes, até o primeiro salto é bloqueado
    delete process.env.LINK_ALLOW_PRIVATE;
    assert.equal((await ler(`${lojaUrl}/redireciona`)).status, 400);
  });

  test("aceita só http/https", async () => {
    for (const url of ["ftp://exemplo.com/produto", "file:///etc/passwd", "javascript:alert(1)", "não é link"]) {
      assert.equal((await ler(url)).status, 400, url);
    }
  });

  test("limita a 20 leituras por minuto por usuário", async () => {
    for (let i = 0; i < 20; i += 1) await ler(`${lojaUrl}/og`);
    assert.equal((await ler(`${lojaUrl}/og`)).status, 429);
    const outra = await ctx.registrar("Outra pessoa");
    assert.equal((await ler(`${lojaUrl}/og`, outra.token)).status, 200, "limite é por usuário");
  });
});

describe("Fonte 'link' no histórico", () => {
  test("evidências lidas do link ficam registradas e sobrevivem a uma edição sem link", async () => {
    const produto = { name: "Panela de Pressão 4,5L Tramontina", brand: "Tramontina", ncm: "7615.10.00", rates: { ii: 14.4, ipi: 6.5 } };
    const analise = {
      vigente: true,
      oficial: { ii: 14.4, ipi: 6.5 },
      externas: [
        { fonte: "link", campo: "nome", valor: produto.name, status: "PRONTO", observacao: "Lido de loja.com." },
        { fonte: "link", campo: "marca", valor: "Tramontina", status: "PRONTO", observacao: "Lido de loja.com." },
      ],
    };
    const criado = await ctx.api("/produtos", { method: "POST", token: conta.token, body: { produto, analise } });
    assert.equal(criado.status, 201);
    const id = criado.body.produto.id;

    // edição posterior (NCM nova, consulta GS1 sem resultado, sem link): a evidência do link é levada para a análise nova
    await ctx.api(`/produtos/${id}`, {
      method: "PUT",
      token: conta.token,
      body: { produto: { ...produto, ncm: "7323.93.00" }, analise: { ...analise, externas: [] } },
    });
    const { analises } = (await ctx.api(`/produtos/${id}/historico`, { token: conta.token })).body;
    assert.equal(analises.length, 2, "NCM mudou → análise nova");
    const doLink = analises[0].evidencias.filter((e) => e.fonte === "Página do produto (link informado)");
    assert.deepEqual(doLink.map((e) => e.campo).sort(), ["marca", "nome"]);
  });
});
