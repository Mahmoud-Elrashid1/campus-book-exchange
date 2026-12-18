import {
  changeAdminAccountRole as changeAdminAccountRoleInModel,
  deleteAdminAccount,
  getAdminAccounts,
  getAdminListings,
  getAdminSummary,
  createListingAsAdmin,
  setAdminAccountStatus,
  setAdminListingStatus,
  updateListingAsAdmin,
} from "../models/admin.model.js";
import {
  deleteListingAsAdmin,
  findListingById,
  reviewListing,
} from "../models/listings.model.js";
import {
  deleteInquiry,
  listInquiriesForUser,
} from "../models/inquiries.model.js";
import { findUserById } from "../models/users.model.js";

export class AdminServiceError extends Error {
  constructor(code, message, statusCode) {
    super(message);
    this.name = "AdminServiceError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

const notFound = (entity) =>
  new AdminServiceError(
    `${entity.toUpperCase()}_NOT_FOUND`,
    `${entity} not found.`,
    404,
  );

export async function getDashboardSummary() {
  return getAdminSummary();
}

export async function listAdminListings() {
  return getAdminListings();
}

export async function createAdminListing(data, adminId) {
  return createListingAsAdmin(data, adminId);
}

export async function updateAdminListing(id, data) {
  if (!(await findListingById(id))) throw notFound("Listing");
  const updated = await updateListingAsAdmin(id, data);
  if (!updated) throw notFound("Listing");
  return updated;
}

export async function reviewAdminListing(id, adminId, decision, reason = "") {
  const listing = await findListingById(id);
  if (!listing) throw notFound("Listing");
  if (listing.status !== "Pending approval") {
    throw new AdminServiceError(
      "LISTING_ALREADY_REVIEWED",
      "Only pending listings can be approved or declined.",
      409,
    );
  }

  const updated = await reviewListing(id, adminId, decision, reason);
  if (!updated) {
    throw new AdminServiceError(
      "LISTING_ALREADY_REVIEWED",
      "This listing was already reviewed. Refresh the page and try again.",
      409,
    );
  }
  return updated;
}

export async function changeAdminListingStatus(id, status) {
  const updated = await setAdminListingStatus(id, status);
  if (updated) return updated;

  const listing = await findListingById(id);
  if (!listing) throw notFound("Listing");
  throw new AdminServiceError(
    "INVALID_LISTING_TRANSITION",
    "Only approved listings can be marked available, sold, or hidden.",
    409,
  );
}

export async function removeAdminListing(id) {
  if (!(await deleteListingAsAdmin(id))) throw notFound("Listing");
  return { deleted: true };
}

export async function listAdminAccounts() {
  return getAdminAccounts();
}

export async function changeAdminAccountStatus(id, actingAdminId, status) {
  if (String(id) === String(actingAdminId)) {
    throw new AdminServiceError(
      "CANNOT_CHANGE_OWN_STATUS",
      "You cannot change your own account status.",
      400,
    );
  }
  const account = await findUserById(id);
  if (!account) throw notFound("Account");
  try {
    const updated = await setAdminAccountStatus(id, status);
    if (!updated) throw notFound("Account");
    return updated;
  } catch (error) {
    if (error.code === "LAST_ACTIVE_ADMIN") {
      throw new AdminServiceError("LAST_ACTIVE_ADMIN", error.message, 409);
    }
    throw error;
  }
}

export async function changeAdminAccountRole(id, actingAdminId, role) {
  if (String(id) === String(actingAdminId)) {
    throw new AdminServiceError(
      "CANNOT_CHANGE_OWN_ROLE",
      "You cannot change your own role.",
      400,
    );
  }
  try {
    const updated = await changeAdminAccountRoleInModel(id, role);
    if (!updated) throw notFound("Account");
    return updated;
  } catch (error) {
    if (error.code === "LAST_ADMIN" || error.code === "LAST_ACTIVE_ADMIN") {
      throw new AdminServiceError("LAST_ADMIN", error.message, 409);
    }
    throw error;
  }
}

export async function removeAdminAccount(id, actingAdminId) {
  if (String(id) === String(actingAdminId)) {
    throw new AdminServiceError(
      "CANNOT_DELETE_OWN_ACCOUNT",
      "You cannot delete your own account.",
      400,
    );
  }
  try {
    const deleted = await deleteAdminAccount(id);
    if (!deleted) throw notFound("Account");
    return { deleted: true };
  } catch (error) {
    if (error.code === "LAST_ADMIN" || error.code === "LAST_ACTIVE_ADMIN") {
      throw new AdminServiceError("LAST_ADMIN", error.message, 409);
    }
    if (error.code === "23503") {
      throw new AdminServiceError(
        "ACCOUNT_IN_USE",
        "This account still owns listings or appears in inquiry history, so it cannot be deleted.",
        409,
      );
    }
    throw error;
  }
}

export async function listAdminInquiries() {
  return listInquiriesForUser({ isAdmin: true });
}

export async function removeAdminInquiry(id) {
  if (!(await deleteInquiry(id))) throw notFound("Inquiry");
  return { deleted: true };
}
