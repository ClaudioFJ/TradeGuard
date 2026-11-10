// Carrega o arquivo .env (se existir) sem dependências externas.
try {
  process.loadEnvFile(new URL("../.env", import.meta.url));
} catch {
  /* sem .env — usa as variáveis do ambiente */
}

const isProd = process.env.NODE_ENV === "production";

if (!process.env.DATABASE_URL) {
  console.error("✖ DATABASE_URL não definida. Copie server/.env.example para server/.env e ajuste.");
  process.exit(1);
}

if (isProd && !process.env.JWT_SECRET) {
  console.error("✖ JWT_SECRET é obrigatório em produção.");
  process.exit(1);
}

export const config = {
  port: Number(process.env.PORT) || 3001,
  databaseUrl: process.env.DATABASE_URL,
  databaseSsl: process.env.DATABASE_SSL === "true",
  jwtSecret: process.env.JWT_SECRET || "dev-secret-troque-em-producao",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  corsOrigin: process.env.CORS_ORIGIN || "",
  isProd,
};
