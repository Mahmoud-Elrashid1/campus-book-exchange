import { pool, query } from "../config/database.js";
import { toListing } from "./listings.model.js";
import { listUsers, toPublicUser } from "./users.model.js";

export async function getAdminSummary() {
  const { rows } = await query(
    `SELECT
       (SELECT count(*)::int FROM users) AS accounts,
       (SELECT count(*)::int FROM listings WHERE status = 'available') AS available,
       (SELECT count(*)::int FROM listings WHERE status = 'sold') AS sold,
       (SELECT count(*)::int FROM listings WHERE status = 'pending_approval') AS pending`,
  );
  return rows[0];
}

export async function getAdminListings() {
  const { rows } = await query(
    `SELECT l.id, l.owner_id, l.title, l.author, l.isbn, l.course, l.condition,
            l.description, l.price, l.status, l.cover_url, l.cover_public_id,
            l.color, l.reviewed_by, l.reviewed_at, l.decline_reason,
            l.created_at, l.updated_at, u.name AS owner_name
     FROM listings l
     JOIN users u ON u.id = l.owner_id
     ORDER BY (l.status = 'pending_approval') DESC, l.created_at DESC`,
  );
  return rows.map((row) => ({ ...toListing(row), ownerName: row.owner_name }));
}

export async function createListingAsAdmin(data, adminId) {
  const { rows } = await query(
    `INSERT INTO listings
       (owner_id, title, author, isbn, course, condition, description, price,
        cover_url, cover_public_id, color, status, reviewed_by, reviewed_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'available', $1, now())
     RETURNING id, owner_id, title, author, isbn, course, condition,
               description, price, status, cover_url, cover_public_id,
               color, reviewed_by, reviewed_at, decline_reason,
               created_at, updated_at`,
    [
      adminId,
      data.title,
      data.author || null,
      data.isbn || null,
      data.course || null,
      data.condition,
      data.description,
      data.price,
      data.cover || null,
      data.coverPublicId || null,
      data.color || "#E4472B",
    ],
  );
  return toListing(rows[0]);
}

export async function updateListingAsAdmin(id, data) {
  const columns = {
    title: "title",
    author: "author",
    isbn: "isbn",
    course: "course",
    condition: "condition",
    description: "description",
    price: "price",
    cover: "cover_url",
    coverPublicId: "cover_public_id",
  };
  const values = [id];
  const setters = [];
  for (const [field, column] of Object.entries(columns)) {
    if (!Object.hasOwn(data, field)) continue;
    values.push(data[field] || null);
    setters.push(`${column} = $${values.length}`);
  }
  if (!setters.length) return null;

  const { rows } = await query(
    `UPDATE listings
     SET ${setters.join(", ")},
         status = CASE WHEN status = 'declined' THEN 'pending_approval' ELSE status END,
         reviewed_by = CASE WHEN status = 'declined' THEN NULL ELSE reviewed_by END,
         reviewed_at = CASE WHEN status = 'declined' THEN NULL ELSE reviewed_at END,
         decline_reason = CASE WHEN status = 'declined' THEN NULL ELSE decline_reason END,
         updated_at = now()
     WHERE id = $1
     RETURNING id, owner_id, title, author, isbn, course, condition,
               description, price, status, cover_url, cover_public_id,
               color, reviewed_by, reviewed_at, decline_reason,
               created_at, updated_at`,
    values,
  );
  return toListing(rows[0]);
}

export async function getAdminAccounts() {
  return listUsers();
}

export async function setAdminListingStatus(id, status) {
  const databaseStatus = {
    Available: "available",
    Sold: "sold",
    Hidden: "hidden",
  }[status];
  if (!databaseStatus) return null;

  const { rows } = await query(
    `UPDATE listings
     SET status = $2, updated_at = now()
     WHERE id = $1 AND status IN ('available', 'sold', 'hidden')
     RETURNING id, owner_id, title, author, isbn, course, condition,
               description, price, status, cover_url, cover_public_id,
               color, reviewed_by, reviewed_at, decline_reason,
               created_at, updated_at`,
    [id, databaseStatus],
  );
  return toListing(rows[0]);
}

export async function setAdminAccountStatus(id, status) {
  const databaseStatus = { active: "active", suspended: "suspended" }[status];
  if (!databaseStatus) return null;

  return withAdminLock(async (client) => {
    const { rows: accountRows } = await client.query(
      "SELECT id, role, status FROM users WHERE id = $1 FOR UPDATE",
      [id],
    );
    const account = accountRows[0];
    if (!account) return null;

    if (
      account.role === "admin" &&
      account.status === "active" &&
      databaseStatus === "suspended"
    ) {
      const { rows } = await client.query(
        "SELECT count(*)::int AS count FROM users WHERE role = 'admin' AND status = 'active'",
      );
      if (rows[0].count <= 1) {
        const error = new Error(
          "There must always be at least one active admin.",
        );
        error.code = "LAST_ACTIVE_ADMIN";
        throw error;
      }
    }

    const { rows } = await client.query(
      `UPDATE users SET status = $2, updated_at = now()
       WHERE id = $1
       RETURNING id, name, email, phone, role, status, avatar_url,
                 avatar_public_id, created_at`,
      [id, databaseStatus],
    );
    return toPublicUser(rows[0]);
  });
}

async function withAdminLock(operation) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock($1)", [810231]);
    const result = await operation(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function changeAdminAccountRole(id, role) {
  return withAdminLock(async (client) => {
    const { rows: accountRows } = await client.query(
      "SELECT id, role, status FROM users WHERE id = $1 FOR UPDATE",
      [id],
    );
    const account = accountRows[0];
    if (!account) return null;

    if (account.role === "admin" && role !== "admin") {
      const { rows } = await client.query(
        "SELECT count(*)::int AS count FROM users WHERE role = 'admin'",
      );
      if (rows[0].count <= 1) {
        const error = new Error("There must always be at least one admin.");
        error.code = "LAST_ADMIN";
        throw error;
      }
      if (account.status === "active") {
        const { rows: activeRows } = await client.query(
          "SELECT count(*)::int AS count FROM users WHERE role = 'admin' AND status = 'active'",
        );
        if (activeRows[0].count <= 1) {
          const error = new Error(
            "There must always be at least one active admin.",
          );
          error.code = "LAST_ACTIVE_ADMIN";
          throw error;
        }
      }
    }

    const { rows } = await client.query(
      `UPDATE users SET role = $2, updated_at = now()
       WHERE id = $1
       RETURNING id, name, email, phone, role, status, avatar_url,
                 avatar_public_id, created_at`,
      [id, role],
    );
    return toPublicUser(rows[0]);
  });
}

export async function deleteAdminAccount(id) {
  return withAdminLock(async (client) => {
    const { rows: accountRows } = await client.query(
      "SELECT id, role, status FROM users WHERE id = $1 FOR UPDATE",
      [id],
    );
    const account = accountRows[0];
    if (!account) return false;

    if (account.role === "admin") {
      const { rows } = await client.query(
        "SELECT count(*)::int AS count FROM users WHERE role = 'admin'",
      );
      if (rows[0].count <= 1) {
        const error = new Error("There must always be at least one admin.");
        error.code = "LAST_ADMIN";
        throw error;
      }
      if (account.status === "active") {
        const { rows: activeRows } = await client.query(
          "SELECT count(*)::int AS count FROM users WHERE role = 'admin' AND status = 'active'",
        );
        if (activeRows[0].count <= 1) {
          const error = new Error(
            "There must always be at least one active admin.",
          );
          error.code = "LAST_ACTIVE_ADMIN";
          throw error;
        }
      }
    }

    await client.query("DELETE FROM users WHERE id = $1", [id]);
    return true;
  });
}
