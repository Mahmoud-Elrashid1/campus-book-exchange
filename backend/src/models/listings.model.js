import { query } from "../config/database.js";
import { cleanAccountName } from "./users.model.js";

const statusToApi = {
  pending_approval: "Pending approval",
  available: "Available",
  sold: "Sold",
  hidden: "Hidden",
  declined: "Declined",
};

const statusToDatabase = Object.fromEntries(
  Object.entries(statusToApi).map(([database, api]) => [api, database]),
);

export const toListing = (row) =>
  row && {
    id: row.id,
    ownerId: row.owner_id,
    title: row.title,
    author: row.author || "",
    isbn: row.isbn || "",
    course: row.course || "",
    condition: row.condition,
    description: row.description,
    price: Number(row.price),
    status: statusToApi[row.status] || row.status,
    cover: row.cover_url || "",
    coverPublicId: row.cover_public_id || "",
    color: row.color,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    reviewedAt: row.reviewed_at || null,
    declineReason: row.decline_reason || "",
  };

const listingColumns = `id, owner_id, title, author, isbn, course, condition,
  description, price, status, cover_url, cover_public_id, color, reviewed_by,
  reviewed_at, decline_reason, created_at, updated_at`;

export async function listListings(filters = {}) {
  const clauses = [];
  const values = [];
  const add = (clause, value) => {
    values.push(value);
    clauses.push(clause.replace("?", `$${values.length}`));
  };

  if (!filters.includeUnavailable) add("status = ?", "available");
  if (filters.ownerId) add("owner_id = ?", filters.ownerId);
  if (filters.status) {
    const normalized = statusToDatabase[filters.status] || filters.status;
    add("status = ?", normalized);
  }
  if (filters.query) {
    values.push(`%${filters.query}%`);
    const p = `$${values.length}`;
    clauses.push(`(title ILIKE ${p} OR author ILIKE ${p} OR isbn ILIKE ${p})`);
  }
  if (filters.course) {
    values.push(`%${filters.course}%`);
    clauses.push(`course ILIKE $${values.length}`);
  }
  if (filters.condition) add("condition = ?", filters.condition);
  if (filters.min !== "" && filters.min != null) add("price >= ?", filters.min);
  if (filters.max !== "" && filters.max != null) add("price <= ?", filters.max);

  const sort =
    {
      newest: "created_at DESC",
      "price-low": "price ASC, created_at DESC",
      "price-high": "price DESC, created_at DESC",
    }[filters.sort] || "created_at DESC";

  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const { rows } = await query(
    `SELECT ${listingColumns} FROM listings ${where} ORDER BY ${sort}`,
    values,
  );
  return rows.map(toListing);
}

export async function findListingById(id) {
  const { rows } = await query(
    `SELECT ${listingColumns} FROM listings WHERE id = $1`,
    [id],
  );
  return toListing(rows[0]);
}

export async function findPublicListingDetails(id) {
  const { rows } = await query(
    `SELECT l.id, l.owner_id, l.title, l.author, l.isbn, l.course, l.condition,
            l.description, l.price, l.status, l.cover_url, l.cover_public_id,
            l.color, l.reviewed_by, l.reviewed_at, l.decline_reason,
            l.created_at, l.updated_at,
            u.name AS seller_name, u.avatar_url AS seller_avatar
     FROM listings l
     JOIN users u ON u.id = l.owner_id
     WHERE l.id = $1 AND l.status = 'available'`,
    [id],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    ...toListing(row),
    seller: {
      id: row.owner_id,
      name: cleanAccountName(row.seller_name),
      avatar: row.seller_avatar || "",
    },
  };
}

export async function createListing(data, ownerId) {
  const { rows } = await query(
    `INSERT INTO listings
       (owner_id, title, author, isbn, course, condition, description, price,
        cover_url, cover_public_id, color)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     RETURNING ${listingColumns}`,
    [
      ownerId,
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

export async function updateListingByOwner(id, ownerId, data) {
  const allowed = {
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
  const values = [id, ownerId];
  const setters = [];
  for (const [key, column] of Object.entries(allowed)) {
    if (Object.hasOwn(data, key)) {
      values.push(data[key] ?? null);
      setters.push(`${column} = $${values.length}`);
    }
  }
  if (!setters.length) {
    const { rows } = await query(
      `SELECT ${listingColumns} FROM listings WHERE id = $1 AND owner_id = $2`,
      [id, ownerId],
    );
    return toListing(rows[0]);
  }

  const { rows } = await query(
    `UPDATE listings
     SET ${setters.join(", ")}, status = 'pending_approval', reviewed_by = NULL,
         reviewed_at = NULL, decline_reason = NULL, updated_at = now()
     WHERE id = $1 AND owner_id = $2
     RETURNING ${listingColumns}`,
    values,
  );
  return toListing(rows[0]);
}

export async function setListingStatusByOwner(id, ownerId, status) {
  const dbStatus = statusToDatabase[status];
  if (!["available", "sold", "hidden"].includes(dbStatus)) return null;
  const { rows } = await query(
    `UPDATE listings SET status = $3, updated_at = now()
     WHERE id = $1 AND owner_id = $2 AND status IN ('available', 'sold', 'hidden')
     RETURNING ${listingColumns}`,
    [id, ownerId, dbStatus],
  );
  return toListing(rows[0]);
}

export async function deleteListingByOwner(id, ownerId) {
  const { rowCount } = await query(
    "DELETE FROM listings WHERE id = $1 AND owner_id = $2",
    [id, ownerId],
  );
  return rowCount > 0;
}

export async function deleteListingAsAdmin(id) {
  const { rowCount } = await query("DELETE FROM listings WHERE id = $1", [id]);
  return rowCount > 0;
}

export async function reviewListing(
  id,
  reviewerId,
  decision,
  declineReason = "",
) {
  const nextStatus = decision === "approve" ? "available" : "declined";
  const { rows } = await query(
    `UPDATE listings
     SET status = $3, reviewed_by = $2, reviewed_at = now(),
         decline_reason = $4, updated_at = now()
     WHERE id = $1 AND status = 'pending_approval'
     RETURNING ${listingColumns}`,
    [id, reviewerId, nextStatus, decision === "decline" ? declineReason : null],
  );
  return toListing(rows[0]);
}
