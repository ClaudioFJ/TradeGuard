import pg from "pg";
import { config } from "./config.js";

// BIGINT/BIGSERIAL chegam como string por padrão; NUMERIC também.
// Convertemos NUMERIC (confiança) para número.
pg.types.setTypeParser(pg.types.builtins.NUMERIC, (value) => (value == null ? null : Number(value)));

export const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  ssl: config.databaseSsl ? { rejectUnauthorized: false } : undefined,
  max: 10,
});

export const query = (text, params) => pool.query(text, params);

/** Executa `fn(client)` dentro de uma transação. */
export async function transaction(fn) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
