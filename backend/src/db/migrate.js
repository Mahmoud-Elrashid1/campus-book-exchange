import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { pool } from "../config/database.js";
import { validateEnvironment } from "../config/env.js";

const migrationsDirectory = fileURLToPath(
  new URL("./migrations/", import.meta.url),
);
const migrationPattern = /^\d{3}_[a-z0-9_]+\.sql$/;

async function migrate() {
  validateEnvironment({ requireSession: false });
  const client = await pool.connect();

  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name varchar(255) PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `);

    const files = (await readdir(migrationsDirectory))
      .filter((file) => migrationPattern.test(file))
      .sort();

    for (const file of files) {
      await client.query("BEGIN");
      try {
        await client.query("SELECT pg_advisory_xact_lock($1)", [834_221_607]);
        const existing = await client.query(
          "SELECT 1 FROM schema_migrations WHERE name = $1",
          [file],
        );

        if (existing.rowCount === 0) {
          const sql = await readFile(
            new URL(`./migrations/${file}`, import.meta.url),
            "utf8",
          );
          await client.query(sql);
          await client.query(
            "INSERT INTO schema_migrations (name) VALUES ($1)",
            [file],
          );
          console.log(`Applied migration ${file}`);
        } else {
          console.log(`Already applied ${file}`);
        }

        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    }
  } finally {
    client.release();
    await pool.end();
  }
}

migrate().catch((error) => {
  console.error("Database migration failed:", error.message);
  process.exitCode = 1;
});
