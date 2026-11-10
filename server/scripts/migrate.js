// Cria/atualiza as tabelas executando server/db/schema.sql.
import { readFile } from "node:fs/promises";
import { pool } from "../src/db.js";

const sql = await readFile(new URL("../db/schema.sql", import.meta.url), "utf8");

try {
  await pool.query(sql);
  const { rows } = await pool.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name",
  );
  console.log("✔ Esquema aplicado. Tabelas:", rows.map((r) => r.table_name).join(", "));
} catch (error) {
  console.error("✖ Falha ao aplicar o esquema:", error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
