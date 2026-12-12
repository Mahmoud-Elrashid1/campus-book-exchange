import bcrypt from "bcryptjs";
import { pool, query } from "../config/database.js";
import { validateEnvironment } from "../config/env.js";

async function seedAdmin() {
  validateEnvironment({ requireSession: false });
  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PHONE, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_NAME || !ADMIN_EMAIL || !ADMIN_PHONE || !ADMIN_PASSWORD) {
    throw new Error(
      "Set ADMIN_NAME, ADMIN_EMAIL, ADMIN_PHONE, and ADMIN_PASSWORD before seeding.",
    );
  }
  if (ADMIN_PASSWORD.length < 12) {
    throw new Error("ADMIN_PASSWORD must contain at least 12 characters.");
  }

  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
  await query(
    `INSERT INTO users (name, email, phone, password_hash, role)
     VALUES ($1, lower($2), $3, $4, 'admin')
     ON CONFLICT (lower(email)) DO NOTHING`,
    [ADMIN_NAME, ADMIN_EMAIL, ADMIN_PHONE, passwordHash],
  );
  console.log(`Admin account ensured for ${ADMIN_EMAIL.toLowerCase()}.`);
}

seedAdmin()
  .catch((error) => {
    console.error("Admin seed failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
