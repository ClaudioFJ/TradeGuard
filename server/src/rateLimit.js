// Limite de tentativas em memória (sem dependências).
// Suficiente para uma única instância da API (como no plano gratuito do Render).
// Se a API rodar em várias instâncias, troque por um armazenamento compartilhado.
import { HttpError } from "./auth.js";

const registry = new Set();

/** Zera todos os limites (usado pelos testes automáticos). */
export function resetAllLimiters() {
  for (const limiter of registry) limiter.hits.clear();
}

export class RateLimiter {
  /**
   * @param {object} opts
   * @param {number} opts.max       tentativas permitidas na janela
   * @param {number} opts.windowMs  tamanho da janela em milissegundos
   */
  constructor({ max, windowMs }) {
    this.max = max;
    this.windowMs = windowMs;
    this.hits = new Map(); // chave → { count, resetAt }
    registry.add(this);
    // Limpeza periódica para não acumular chaves antigas
    this.timer = setInterval(() => this.cleanup(), Math.min(windowMs, 10 * 60_000));
    this.timer.unref?.();
  }

  cleanup(now = Date.now()) {
    for (const [key, entry] of this.hits) if (entry.resetAt <= now) this.hits.delete(key);
  }

  /** Lança 429 se a chave já esgotou as tentativas. */
  check(key, message) {
    const entry = this.hits.get(key);
    if (entry && entry.resetAt > Date.now() && entry.count >= this.max) {
      const minutos = Math.max(1, Math.ceil((entry.resetAt - Date.now()) / 60_000));
      const error = new HttpError(429, `${message} Tente novamente em ${minutos} minuto${minutos > 1 ? "s" : ""}.`);
      error.retryAfter = Math.ceil((entry.resetAt - Date.now()) / 1000);
      throw error;
    }
  }

  /** Conta uma tentativa. */
  hit(key) {
    const now = Date.now();
    const entry = this.hits.get(key);
    if (!entry || entry.resetAt <= now) this.hits.set(key, { count: 1, resetAt: now + this.windowMs });
    else entry.count += 1;
  }

  reset(key) {
    this.hits.delete(key);
  }
}
