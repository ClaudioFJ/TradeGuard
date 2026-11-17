// Testes de conta, login, bloqueio de tentativas e itens gerais da API.
import { after, before, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { setup } from "./helpers.js";

let ctx;
before(async () => {
  ctx = await setup();
});
after(async () => {
  await ctx.close();
});
beforeEach(() => ctx.resetLimites());

describe("Cadastro de conta", () => {
  test("cria a conta e devolve token, sem expor a senha", async () => {
    const res = await ctx.api("/auth/registrar", {
      method: "POST",
      body: { nome: "Ana", email: "Ana@Exemplo.com", senha: "123456" },
    });
    assert.equal(res.status, 201);
    assert.ok(res.body.token);
    assert.equal(res.body.usuario.email, "ana@exemplo.com", "e-mail salvo em minúsculas");
    assert.equal(res.body.usuario.senha_hash, undefined);

    const { rows } = await ctx.query("SELECT senha_hash FROM usuario WHERE email = 'ana@exemplo.com'");
    assert.notEqual(rows[0].senha_hash, "123456", "senha nunca em texto puro");
    assert.match(rows[0].senha_hash, /^\$2[aby]\$/, "senha guardada com bcrypt");
  });

  test("recusa e-mail repetido", async () => {
    const { email } = await ctx.registrar();
    const res = await ctx.api("/auth/registrar", { method: "POST", body: { nome: "Outra", email, senha: "123456" } });
    assert.equal(res.status, 409);
  });

  test("valida nome, e-mail e tamanho da senha", async () => {
    const casos = [
      [{ nome: "A", email: "a@b.com", senha: "123456" }, /nome/i],
      [{ nome: "Ana", email: "invalido", senha: "123456" }, /e-mail/i],
      [{ nome: "Ana", email: "a@b.com", senha: "123" }, /6 caracteres/],
      [{ nome: "Ana", email: "a@b.com", senha: "x".repeat(73) }, /72 caracteres/],
    ];
    for (const [body, erro] of casos) {
      const res = await ctx.api("/auth/registrar", { method: "POST", body });
      assert.equal(res.status, 400);
      assert.match(res.body.erro, erro);
    }
  });

  test("bloqueia o 6º cadastro seguido da mesma rede", async () => {
    for (let i = 0; i < 5; i += 1) await ctx.registrar();
    const res = await ctx.api("/auth/registrar", {
      method: "POST",
      body: { nome: "Excesso", email: `excesso-${Date.now()}@exemplo.com`, senha: "123456" },
    });
    assert.equal(res.status, 429);
  });
});

describe("Login", () => {
  test("entra com a senha certa", async () => {
    const conta = await ctx.registrar();
    const res = await ctx.api("/auth/entrar", { method: "POST", body: { email: conta.email, senha: conta.senha } });
    assert.equal(res.status, 200);
    assert.ok(res.body.token);
  });

  test("mesma mensagem para senha errada e e-mail inexistente", async () => {
    const conta = await ctx.registrar();
    const errada = await ctx.api("/auth/entrar", { method: "POST", body: { email: conta.email, senha: "errada" } });
    const inexistente = await ctx.api("/auth/entrar", {
      method: "POST",
      body: { email: "ninguem@exemplo.com", senha: "qualquer" },
    });
    assert.equal(errada.status, 401);
    assert.equal(inexistente.status, 401);
    assert.equal(errada.body.erro, inexistente.body.erro, "não revela se o e-mail tem conta");
  });

  test("bloqueia após 5 senhas erradas, mesmo que a 6ª esteja certa", async () => {
    const conta = await ctx.registrar();
    for (let i = 0; i < 5; i += 1) {
      const res = await ctx.api("/auth/entrar", { method: "POST", body: { email: conta.email, senha: "errada" } });
      assert.equal(res.status, 401);
    }
    const bloqueado = await ctx.api("/auth/entrar", { method: "POST", body: { email: conta.email, senha: conta.senha } });
    assert.equal(bloqueado.status, 429);
    assert.match(bloqueado.body.erro, /Muitas tentativas/);
    assert.ok(Number(bloqueado.headers.get("retry-after")) > 0, "informa quando tentar de novo");
  });

  test("o bloqueio de uma conta não afeta outra", async () => {
    const a = await ctx.registrar();
    const b = await ctx.registrar();
    for (let i = 0; i < 5; i += 1) {
      await ctx.api("/auth/entrar", { method: "POST", body: { email: a.email, senha: "errada" } });
    }
    const res = await ctx.api("/auth/entrar", { method: "POST", body: { email: b.email, senha: b.senha } });
    assert.equal(res.status, 200);
  });

  test("login certo zera os erros anteriores", async () => {
    const conta = await ctx.registrar();
    for (let i = 0; i < 4; i += 1) {
      await ctx.api("/auth/entrar", { method: "POST", body: { email: conta.email, senha: "errada" } });
    }
    await ctx.api("/auth/entrar", { method: "POST", body: { email: conta.email, senha: conta.senha } });
    for (let i = 0; i < 4; i += 1) {
      const res = await ctx.api("/auth/entrar", { method: "POST", body: { email: conta.email, senha: "errada" } });
      assert.equal(res.status, 401, `tentativa ${i + 1} ainda não deveria bloquear`);
    }
  });
});

describe("Sessão (token)", () => {
  test("/auth/eu exige token válido", async () => {
    const conta = await ctx.registrar("Carla");
    assert.equal((await ctx.api("/auth/eu")).status, 401);
    assert.equal((await ctx.api("/auth/eu", { token: "token-falso" })).status, 401);
    const ok = await ctx.api("/auth/eu", { token: conta.token });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.usuario.nome, "Carla");
  });

  test("rotas de produtos exigem login", async () => {
    assert.equal((await ctx.api("/produtos")).status, 401);
  });
});

describe("Geral", () => {
  test("/saude confirma o banco conectado", async () => {
    const res = await ctx.api("/saude");
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { ok: true, banco: "conectado" });
  });

  test("rota inexistente responde 404 em JSON", async () => {
    const res = await ctx.api("/nao-existe");
    assert.equal(res.status, 404);
    assert.ok(res.body.erro);
  });

  test("JSON malformado responde 400", async () => {
    const res = await ctx.api("/auth/entrar", { method: "POST", raw: "{quebrado", body: undefined });
    assert.equal(res.status, 400);
  });

  test("envia cabeçalhos de segurança", async () => {
    const res = await ctx.api("/saude");
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.equal(res.headers.get("x-frame-options"), "DENY");
    assert.equal(res.headers.get("x-powered-by"), null);
  });

  test("repasse ao Siscomex só aceita caminhos públicos do Classif", async () => {
    const res = await ctx.api("/siscomex/outro/caminho");
    assert.equal(res.status, 404);
  });
});
