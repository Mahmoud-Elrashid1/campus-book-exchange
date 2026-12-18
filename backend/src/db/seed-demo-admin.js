import bcrypt from "bcryptjs";
import { pool, query } from "../config/database.js";
import { env, validateEnvironment } from "../config/env.js";

const localDatabaseHosts = new Set(["localhost", "127.0.0.1", "::1"]);

function assertLocalDevelopmentDatabase() {
  if (env.nodeEnv.toLowerCase() === "production") {
    throw new Error(
      "The demo administrator can only be seeded outside production.",
    );
  }

  validateEnvironment({ requireSession: false });

  let database;
  try {
    database = new URL(env.databaseUrl);
  } catch {
    throw new Error("DATABASE_URL must point to a local PostgreSQL database.");
  }

  const hostname = database.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (
    !["postgres:", "postgresql:"].includes(database.protocol) ||
    !localDatabaseHosts.has(hostname)
  ) {
    throw new Error(
      "The demo administrator can only be seeded into localhost PostgreSQL.",
    );
  }
}

async function seedDemoAdmin() {
  assertLocalDevelopmentDatabase();

  const {
    DEMO_ADMIN_NAME,
    DEMO_ADMIN_EMAIL,
    DEMO_ADMIN_PHONE,
    DEMO_ADMIN_PASSWORD,
  } = process.env;
  if (
    !DEMO_ADMIN_NAME ||
    !DEMO_ADMIN_EMAIL ||
    !DEMO_ADMIN_PHONE ||
    !DEMO_ADMIN_PASSWORD
  ) {
    throw new Error(
      "Set DEMO_ADMIN_NAME, DEMO_ADMIN_EMAIL, DEMO_ADMIN_PHONE, and DEMO_ADMIN_PASSWORD in backend/.env.",
    );
  }
  if (DEMO_ADMIN_PASSWORD.length < 12) {
    throw new Error("DEMO_ADMIN_PASSWORD must contain at least 12 characters.");
  }

  const passwordHash = await bcrypt.hash(DEMO_ADMIN_PASSWORD, 12);
  const result = await query(
    `INSERT INTO users (name, email, phone, password_hash, role)
     VALUES ($1, lower($2), $3, $4, 'admin')
     ON CONFLICT (lower(email)) DO UPDATE
       SET name = EXCLUDED.name,
           phone = EXCLUDED.phone,
           password_hash = EXCLUDED.password_hash
       WHERE users.role = 'admin'
     RETURNING id`,
    [DEMO_ADMIN_NAME, DEMO_ADMIN_EMAIL, DEMO_ADMIN_PHONE, passwordHash],
  );

  if (result.rowCount === 0) {
    throw new Error(
      "DEMO_ADMIN_EMAIL belongs to a non-admin account; choose another email.",
    );
  }
  console.log(
    `Local demo administrator ensured for ${DEMO_ADMIN_EMAIL.toLowerCase()}.`,
  );
}

seedDemoAdmin()
  .catch((error) => {
    console.error("Demo admin seed failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
