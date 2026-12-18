import { query } from "../config/database.js";

const inquiry = (row) =>
  row && {
    id: row.id,
    listingId: row.listing_id,
    senderId: row.sender_id,
    recipientId: row.recipient_id,
    message: row.message,
    createdAt: row.created_at,
    listingTitle: row.listing_title,
    sender: row.sender_name
      ? {
          id: row.sender_id,
          name: row.sender_name,
          email: row.sender_email,
          phone: row.sender_phone,
        }
      : undefined,
    recipient: row.recipient_name
      ? {
          id: row.recipient_id,
          name: row.recipient_name,
          email: row.recipient_email,
          phone: row.recipient_phone,
        }
      : undefined,
  };

export async function createInquiry({ listingId, senderId, message }) {
  const { rows } = await query(
    `INSERT INTO inquiries (listing_id, sender_id, recipient_id, message)
     SELECT l.id, $2, l.owner_id, $3
     FROM listings l
     WHERE l.id = $1 AND l.status = 'available' AND l.owner_id <> $2
     RETURNING id, listing_id, sender_id, recipient_id, message, created_at`,
    [listingId, senderId, message],
  );
  return inquiry(rows[0]);
}

export async function listInquiriesForUser({ userId, isAdmin = false }) {
  const values = [];
  const where = isAdmin ? "" : "WHERE i.sender_id = $1 OR i.recipient_id = $1";
  if (!isAdmin) values.push(userId);
  const { rows } = await query(
    `SELECT i.id, i.listing_id, i.sender_id, i.recipient_id, i.message, i.created_at,
            l.title AS listing_title,
            sender.name AS sender_name, sender.email AS sender_email, sender.phone AS sender_phone,
            recipient.name AS recipient_name, recipient.email AS recipient_email,
            recipient.phone AS recipient_phone
     FROM inquiries i
     JOIN listings l ON l.id = i.listing_id
     JOIN users sender ON sender.id = i.sender_id
     JOIN users recipient ON recipient.id = i.recipient_id
     ${where}
     ORDER BY i.created_at DESC`,
    values,
  );
  return rows.map(inquiry);
}

export async function deleteInquiry(id) {
  const { rowCount } = await query("DELETE FROM inquiries WHERE id = $1", [id]);
  return rowCount > 0;
}
