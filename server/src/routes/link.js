import { Router } from "express";
import { HttpError, requireAuth } from "../auth.js";
import { lerLink } from "../link.js";
import { RateLimiter } from "../rateLimit.js";

export const linkRouter = Router();
linkRouter.use(requireAuth);

// 20 leituras por minuto por usuário (o servidor faz a requisição ao site)
const leiturasPorUsuario = new RateLimiter({ max: 20, windowMs: 60_000 });

// RF-01 — ler os dados do produto a partir de um link
linkRouter.post("/", async (req, res) => {
  const url = String(req.body?.url ?? "").trim();
  if (!url) throw new HttpError(400, "Informe o link do produto.");
  if (url.length > 2000) throw new HttpError(400, "Link longo demais.");
  leiturasPorUsuario.check(req.userId, "Muitas leituras de link seguidas.");
  leiturasPorUsuario.hit(req.userId);
  res.json({ produto: await lerLink(url) });
});
