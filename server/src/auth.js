import jwt from "jsonwebtoken";
import { config } from "./config.js";

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function signToken(usuario) {
  return jwt.sign({ sub: String(usuario.id_usuario), nome: usuario.nome }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

/** Middleware: exige `Authorization: Bearer <token>` e define req.userId. */
export function requireAuth(req, _res, next) {
  const header = req.get("authorization") ?? "";
  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token) throw new HttpError(401, "Faça login para continuar.");
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    req.userId = payload.sub;
    next();
  } catch {
    throw new HttpError(401, "Sessão expirada. Entre novamente.");
  }
}
