import { findUserById, updateUserProfile } from "../models/users.model.js";
export async function updateProfile(userId, data) {
  const existing = await findUserById(userId);
  if (!existing) return null;
  return updateUserProfile(userId, data);
}
