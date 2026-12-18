import {
  createInquiry,
  listInquiriesForUser,
} from "../models/inquiries.model.js";
export async function sendInquiry(data, senderId) {
  const inquiry = await createInquiry({ ...data, senderId });
  if (!inquiry) {
    const error = new Error(
      "This book is unavailable or belongs to your account.",
    );
    error.status = 409;
    throw error;
  }
  return inquiry;
}

export function getInbox(userId) {
  return listInquiriesForUser({ userId });
}
