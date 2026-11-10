import { Router } from "express";
import { pool, transaction } from "../db.js";
import { HttpError, requireAuth } from "../auth.js";
import { deleteProduto, getHistorico, getProduto, listProdutos, saveProduto } from "../produtos.js";

export const produtosRouter = Router();
produtosRouter.use(requireAuth);

// RF-10 — listar e pesquisar produtos salvos (?q=nome, marca, NCM ou GTIN)
produtosRouter.get("/", async (req, res) => {
  res.json({ produtos: await listProdutos(pool, req.userId, req.query.q) });
});

produtosRouter.get("/:id", async (req, res) => {
  res.json({ produto: await getProduto(pool, req.userId, req.params.id) });
});

// RF-08 / RF-13 — análises, fontes, datas e estados de cada campo
produtosRouter.get("/:id/historico", async (req, res) => {
  res.json({ analises: await getHistorico(pool, req.userId, req.params.id) });
});

// RF-09 — salvar a análise
produtosRouter.post("/", async (req, res) => {
  const produto = await transaction((client) => saveProduto(client, req.userId, req.body?.produto, req.body?.analise));
  res.status(201).json({ produto });
});

produtosRouter.put("/:id", async (req, res) => {
  const produto = await transaction((client) =>
    saveProduto(client, req.userId, req.body?.produto, req.body?.analise, req.params.id),
  );
  res.json({ produto });
});

// Importação em lote (dados de exemplo ou produtos do localStorage)
produtosRouter.post("/importar", async (req, res) => {
  const itens = req.body?.produtos;
  if (!Array.isArray(itens)) throw new HttpError(400, "Envie { produtos: [...] }.");
  if (itens.length > 500) throw new HttpError(400, "Máximo de 500 produtos por importação.");
  await transaction(async (client) => {
    if (req.body?.substituir) await client.query("DELETE FROM produto WHERE id_usuario = $1", [req.userId]);
    for (const item of itens) await saveProduto(client, req.userId, item?.produto, item?.analise);
  });
  res.status(201).json({ produtos: await listProdutos(pool, req.userId) });
});

produtosRouter.delete("/:id", async (req, res) => {
  await deleteProduto(pool, req.userId, req.params.id);
  res.status(204).end();
});

produtosRouter.delete("/", async (req, res) => {
  const { rowCount } = await pool.query("DELETE FROM produto WHERE id_usuario = $1", [req.userId]);
  res.json({ removidos: rowCount });
});
