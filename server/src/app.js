import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Readable } from "node:stream";
import express from "express";
import { config } from "./config.js";
import { pool } from "./db.js";
import { authRouter } from "./routes/auth.js";
import { produtosRouter } from "./routes/produtos.js";
import { linkRouter } from "./routes/link.js";

// Monta a aplicação Express (sem colocar no ar). index.js faz o listen;
// os testes importam este módulo e sobem a API numa porta livre.
export const app = express();
app.disable("x-powered-by");
// No Render a API fica atrás de um proxy: confia no primeiro salto para obter o IP real (req.ip).
app.set("trust proxy", 1);
app.use(express.json({ limit: "2mb" }));

// Cabeçalhos básicos de segurança
app.use((_req, res, next) => {
  res.set("X-Content-Type-Options", "nosniff");
  res.set("X-Frame-Options", "DENY");
  res.set("Referrer-Policy", "strict-origin-when-cross-origin");
  if (config.isProd) res.set("Strict-Transport-Security", "max-age=15552000; includeSubDomains");
  next();
});

// CORS — só necessário quando frontend e API estão em domínios diferentes.
if (config.corsOrigin) {
  const allowed = config.corsOrigin.split(",").map((s) => s.trim());
  app.use((req, res, next) => {
    const origin = req.get("origin");
    if (origin && allowed.includes(origin)) {
      res.set("Access-Control-Allow-Origin", origin);
      res.set("Vary", "Origin");
      res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
      res.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    }
    if (req.method === "OPTIONS") return res.status(204).end();
    next();
  });
}

app.get("/api/saude", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ ok: true, banco: "conectado" });
  } catch (error) {
    res.status(503).json({ ok: false, banco: "indisponível", erro: error.message });
  }
});

// Repasse para o Portal Único Siscomex (sincronização da base NCM em produção).
// Em desenvolvimento quem faz isso é o proxy do Vite. Só caminhos públicos do Classif.
app.get(/^\/api\/siscomex\/classif\/api\/publico\//, async (req, res) => {
  const target = `https://portalunico.siscomex.gov.br${req.originalUrl.replace(/^\/api\/siscomex/, "")}`;
  try {
    const upstream = await fetch(target, {
      headers: { accept: req.get("accept") ?? "application/json" },
      signal: AbortSignal.timeout(60_000),
    });
    res.status(upstream.status);
    const type = upstream.headers.get("content-type");
    if (type) res.set("content-type", type);
    if (!upstream.body) return res.end();
    Readable.fromWeb(upstream.body).pipe(res);
  } catch {
    res.status(502).json({ erro: "Portal Único Siscomex indisponível no momento." });
  }
});

app.use("/api/auth", authRouter);
app.use("/api/produtos", produtosRouter);
app.use("/api/link", linkRouter);
app.use("/api", (_req, res) => res.status(404).json({ erro: "Rota não encontrada." }));

// Em produção, a API também pode servir o build do frontend (pasta dist/).
const dist = fileURLToPath(new URL("../../dist", import.meta.url));
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(`${dist}/index.html`));
}

// Tratamento central de erros
app.use((error, _req, res, _next) => {
  if (error.type === "entity.parse.failed") return res.status(400).json({ erro: "JSON inválido." });
  const status = error.status ?? 500;
  if (error.retryAfter) res.set("Retry-After", String(error.retryAfter));
  if (status >= 500) console.error(error);
  res.status(status).json({ erro: status >= 500 ? "Erro interno no servidor." : error.message });
});
