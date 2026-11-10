import { Router } from "express";
import bcrypt from "bcryptjs";
import { query } from "../db.js";
import { HttpError, requireAuth, signToken } from "../auth.js";

export const authRouter = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const publicUser = (u) => ({ id: String(u.id_usuario), nome: u.nome, email: u.email, criadoEm: u.criado_em });

authRouter.post("/registrar", async (req, res) => {
  const nome = String(req.body?.nome ?? "").trim();
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const senha = String(req.body?.senha ?? "");

  if (nome.length < 2) throw new HttpError(400, "Informe seu nome.");
  if (!EMAIL_RE.test(email) || email.length > 180) throw new HttpError(400, "E-mail inválido.");
  if (senha.length < 6) throw new HttpError(400, "A senha precisa ter pelo menos 6 caracteres.");

  const senhaHash = await bcrypt.hash(senha, 10);
  try {
    const { rows } = await query(
      "INSERT INTO usuario (nome, email, senha_hash) VALUES ($1, $2, $3) RETURNING *",
      [nome.slice(0, 120), email, senhaHash],
    );
    res.status(201).json({ token: signToken(rows[0]), usuario: publicUser(rows[0]) });
  } catch (error) {
    if (error.code === "23505") throw new HttpError(409, "Já existe uma conta com este e-mail.");
    throw error;
  }
});

authRouter.post("/entrar", async (req, res) => {
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const senha = String(req.body?.senha ?? "");
  const { rows } = await query("SELECT * FROM usuario WHERE email = $1", [email]);
  const usuario = rows[0];
  if (!usuario || !(await bcrypt.compare(senha, usuario.senha_hash))) {
    throw new HttpError(401, "E-mail ou senha incorretos.");
  }
  res.json({ token: signToken(usuario), usuario: publicUser(usuario) });
});

authRouter.get("/eu", requireAuth, async (req, res) => {
  const { rows } = await query("SELECT * FROM usuario WHERE id_usuario = $1", [req.userId]);
  if (!rows[0]) throw new HttpError(401, "Usuário não encontrado.");
  res.json({ usuario: publicUser(rows[0]) });
});
