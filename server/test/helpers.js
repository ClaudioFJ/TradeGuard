// Preparação dos testes automáticos da API.
//
// Usa um banco SEPARADO (por padrão, o mesmo da DATABASE_URL com "_test" no
// fim do nome, ex.: tradeguard_test). Ele é criado se não existir e limpo a
// cada arquivo de teste. Por segurança, os testes se recusam a rodar num banco
// cujo nome não termine em "_test".
//
// Para usar outro banco: defina TEST_DATABASE_URL no server/.env.
import { readFile } from "node:fs/promises";
import pg from "pg";

try {
  process.loadEnvFile(new URL("../.env", import.meta.url));
} catch {
  /* sem .env */
}

function testDatabaseUrl() {
  if (process.env.TEST_DATABASE_URL) return process.env.TEST_DATABASE_URL;
  if (!process.env.DATABASE_URL) {
    throw new Error("Defina DATABASE_URL (ou TEST_DATABASE_URL) em server/.env para rodar os testes.");
  }
  const url = new URL(process.env.DATABASE_URL);
  const nome = url.pathname.replace(/^\//, "") || "tradeguard";
  url.pathname = `/${nome.endsWith("_test") ? nome : `${nome}_test`}`;
  return url.toString();
}

const TEST_URL = testDatabaseUrl();
const TEST_DB = new URL(TEST_URL).pathname.replace(/^\//, "");
if (!TEST_DB.endsWith("_test")) {
  throw new Error(`Por segurança, o banco de testes precisa terminar em "_test" (recebido: "${TEST_DB}").`);
}

async function ensureDatabase() {
  const admin = new URL(TEST_URL);
  admin.pathname = "/postgres";
  const client = new pg.Client({ connectionString: admin.toString() });
  await client.connect();
  try {
    const { rowCount } = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [TEST_DB]);
    if (!rowCount) await client.query(`CREATE DATABASE "${TEST_DB.replace(/"/g, "")}"`);
  } finally {
    await client.end();
  }
}

/**
 * Cria/limpa o banco de testes e sobe a API numa porta livre.
 * @returns {Promise<{ api: Function, query: Function, registrar: Function, close: Function }>}
 */
export async function setup() {
  await ensureDatabase();

  // A API passa a apontar para o banco de testes (antes de importar app.js)
  process.env.DATABASE_URL = TEST_URL;
  process.env.NODE_ENV = "test";
  process.env.JWT_SECRET ||= "segredo-dos-testes";

  const { pool } = await import("../src/db.js");
  const { rows } = await pool.query("SELECT current_database() AS db");
  if (!rows[0].db.endsWith("_test")) throw new Error(`Conectado ao banco errado: ${rows[0].db}`);

  const schema = await readFile(new URL("../db/schema.sql", import.meta.url), "utf8");
  await pool.query(schema);
  await pool.query("TRUNCATE usuario, produto, analise, classificacao, evidencia, informacao_relacionada RESTART IDENTITY CASCADE");

  const { app } = await import("../src/app.js");
  const { resetAllLimiters } = await import("../src/rateLimit.js");
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}/api`;

  /** Chama a API. Retorna { status, body, headers }. */
  async function api(path, { method = "GET", body, token, raw } = {}) {
    const headers = {};
    if (body !== undefined || raw !== undefined) headers["content-type"] = "application/json";
    if (token) headers.authorization = `Bearer ${token}`;
    const res = await fetch(`${base}${path}`, {
      method,
      headers,
      body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined),
    });
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = text;
    }
    return { status: res.status, body: json, headers: res.headers };
  }

  let contador = 0;
  /** Cria uma conta nova e devolve { token, usuario, email, senha }. */
  async function registrar(nome = "Pessoa Teste") {
    contador += 1;
    const email = `teste${contador}-${Date.now()}@exemplo.com`;
    const senha = "senha-segura-1";
    const res = await api("/auth/registrar", { method: "POST", body: { nome, email, senha } });
    if (res.status !== 201) throw new Error(`Falha ao registrar: ${res.status} ${JSON.stringify(res.body)}`);
    return { ...res.body, email, senha };
  }

  return {
    api,
    registrar,
    resetLimites: resetAllLimiters,
    query: (text, params) => pool.query(text, params),
    async close() {
      await new Promise((resolve) => server.close(resolve));
      await pool.end();
    },
  };
}

/** Produto de exemplo no formato que o app envia. */
export function produtoExemplo(extra = {}) {
  return {
    name: "Smartphone Galaxy A56 5G 128 GB",
    description: "Telefone celular inteligente com tela de 6,7 polegadas",
    brand: "Samsung",
    model: "SM-A566B",
    gtin: "7891234567895",
    unit: "UN",
    category: "eletronicos",
    ncm: "8517.13.00",
    ncmDescription: "Smartphones",
    classificationConfirmed: true,
    quantity: 10,
    unitValue: 200,
    currency: "USD",
    originIso: "CN",
    rates: { ii: 16, ipi: 15, pis: 2.1, cofins: 9.65, icms: 18, afrmm: 0 },
    ...extra,
  };
}

/** Metadados de análise como o app envia (base oficial carregada). */
export function analiseExemplo(extra = {}) {
  return { vigente: true, confianca: 90, descricaoOficial: "Smartphones", oficial: { ii: 16, ipi: 15 }, ...extra };
}
