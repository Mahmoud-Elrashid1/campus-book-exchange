import { query } from "../config/database.js";
import { toListing } from "./listings.model.js";
import { listUsers } from "./users.model.js";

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

export async function getAdminAccounts() {
  return listUsers();
}
