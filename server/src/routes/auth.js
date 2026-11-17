import { Router } from "express";
import bcrypt from "bcryptjs";
import { query } from "../db.js";
import { HttpError, requireAuth, signToken } from "../auth.js";
import { RateLimiter } from "../rateLimit.js";

export const authRouter = Router();

const MINUTO = 60_000;
// Login: 5 erros por e-mail+IP em 15 min; 30 erros por IP em 15 min (vários e-mails)
const loginPorConta = new RateLimiter({ max: 5, windowMs: 15 * MINUTO });
const loginPorIp = new RateLimiter({ max: 30, windowMs: 15 * MINUTO });
// Cadastro: 5 contas por IP por hora
const cadastroPorIp = new RateLimiter({ max: 5, windowMs: 60 * MINUTO });

// bcrypt só usa os primeiros 72 bytes da senha
const SENHA_MAX_BYTES = 72;
// Hash usado quando o e-mail não existe, para o tempo de resposta não revelar se a conta existe
const DUMMY_HASH = bcrypt.hashSync("senha-inexistente-tradeguard", 10);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const publicUser = (u) => ({ id: String(u.id_usuario), nome: u.nome, email: u.email, criadoEm: u.criado_em });

authRouter.post("/registrar", async (req, res) => {
  const nome = String(req.body?.nome ?? "").trim();
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const senha = String(req.body?.senha ?? "");

  if (nome.length < 2) throw new HttpError(400, "Informe seu nome.");
  if (!EMAIL_RE.test(email) || email.length > 180) throw new HttpError(400, "E-mail inválido.");
  if (senha.length < 6) throw new HttpError(400, "A senha precisa ter pelo menos 6 caracteres.");
  if (Buffer.byteLength(senha) > SENHA_MAX_BYTES) throw new HttpError(400, "A senha pode ter no máximo 72 caracteres.");

  cadastroPorIp.check(req.ip, "Muitas contas criadas a partir desta rede.");
  cadastroPorIp.hit(req.ip);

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
  const chaveConta = `${req.ip}|${email}`;

  const mensagem = "Muitas tentativas de login.";
  loginPorIp.check(req.ip, mensagem);
  loginPorConta.check(chaveConta, mensagem);

  const { rows } = await query("SELECT * FROM usuario WHERE email = $1", [email]);
  const usuario = rows[0];
  const senhaOk = await bcrypt.compare(senha.slice(0, 200), usuario?.senha_hash ?? DUMMY_HASH);
  if (!usuario || !senhaOk) {
    loginPorIp.hit(req.ip);
    loginPorConta.hit(chaveConta);
    throw new HttpError(401, "E-mail ou senha incorretos.");
  }
  loginPorConta.reset(chaveConta);
  res.json({ token: signToken(usuario), usuario: publicUser(usuario) });
});

authRouter.get("/eu", requireAuth, async (req, res) => {
  const { rows } = await query("SELECT * FROM usuario WHERE id_usuario = $1", [req.userId]);
  if (!rows[0]) throw new HttpError(401, "Usuário não encontrado.");
  res.json({ usuario: publicUser(rows[0]) });
});
