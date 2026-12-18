import { query } from "../config/database.js";

export const cleanAccountName = (value = "") =>
  String(value).trim().replace(/^["'“”‘’]+|["'“”‘’]+$/g, "").trim();

export const cleanAccountPhone = (value = "") =>
  String(value).replace(/["'“”‘’=]/g, "").trim();

const publicUser = (row) =>
  row && {
    id: row.id,
    name: cleanAccountName(row.name),
    email: row.email,
    phone: cleanAccountPhone(row.phone),
    role: row.role,
    status: row.status === "active" ? "Active" : "Suspended",
    avatar: row.avatar_url || "",
    avatarPublicId: row.avatar_public_id || "",
    createdAt: row.created_at,
  };

export async function createUser({ name, email, phone, passwordHash }) {
  const { rows } = await query(
    `INSERT INTO users (name, email, phone, password_hash)
     VALUES ($1, lower($2), $3, $4)
     RETURNING id, name, email, phone, role, status, avatar_url, avatar_public_id, created_at`,
    [name, email, phone, passwordHash],
  );
  return publicUser(rows[0]);
}

export async function findUserByEmail(email) {
  const { rows } = await query(
    `SELECT id, name, email, phone, password_hash, role, status,
            avatar_url, avatar_public_id, created_at
     FROM users WHERE lower(email) = lower($1) LIMIT 1`,
    [email],
  );
  const row = rows[0];
  return row ? { ...publicUser(row), passwordHash: row.password_hash } : null;
}

export async function findUserById(id) {
  const { rows } = await query(
    `SELECT id, name, email, phone, role, status, avatar_url, avatar_public_id, created_at
     FROM users WHERE id = $1`,
    [id],
  );
  return publicUser(rows[0]);
}

export async function listUsers() {
  const { rows } = await query(
    `SELECT id, name, email, phone, role, status, avatar_url, avatar_public_id, created_at
     FROM users ORDER BY created_at DESC`,
  );
  return rows.map(publicUser);
}

export async function updateUserProfile(
  id,
  { name, phone, avatarUrl, avatarPublicId },
) {
  const { rows } = await query(
    `UPDATE users
     SET name = $2,
         phone = $3,
         avatar_url = $4,
         avatar_public_id = $5,
         updated_at = now()
     WHERE id = $1
     RETURNING id, name, email, phone, role, status, avatar_url, avatar_public_id, created_at`,
    [id, name, phone, avatarUrl || null, avatarPublicId || null],
  );
  return publicUser(rows[0]);
}

export async function setUserStatus(id, status) {
  const { rows } = await query(
    `UPDATE users SET status = $2, updated_at = now()
     WHERE id = $1
     RETURNING id, name, email, phone, role, status, avatar_url, avatar_public_id, created_at`,
    [id, status],
  );
  return publicUser(rows[0]);
}

export async function deleteUser(id) {
  const { rowCount } = await query("DELETE FROM users WHERE id = $1", [id]);
  return rowCount > 0;
}

export function toPublicUser(row) {
  return publicUser(row);
}
