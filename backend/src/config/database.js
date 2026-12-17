import pg from "pg";
import { readFileSync } from "node:fs";
import { env } from "./env.js";

const { Pool } = pg;

export const pool = new Pool({
  // node-postgres treats sslmode=require as certificate verification. Supabase
  // uses its own CA, so remove that URL option and supply the project CA below.
  connectionString: (() => {
    const url = new URL(env.databaseUrl);
    if (env.databaseSsl) url.searchParams.delete("sslmode");
    return url.toString();
  })(),
  max: env.databasePoolMax,
  connectionTimeoutMillis: 5_000,
  idleTimeoutMillis: 30_000,
  ...(env.databaseSsl
    ? {
        ssl: {
          ca: readFileSync(new URL("./certs/supabase-prod-ca.crt", import.meta.url), "utf8"),
          rejectUnauthorized: true,
        },
      }
    : {}),
});

pool.on("error", (error) => {
  console.error("Unexpected idle PostgreSQL client error:", error.message);
});

export async function query(text, values = []) {
  return pool.query(text, values);
}
