import {
  createListing,
  deleteListingByOwner,
  findListingById,
  listListings,
  setListingStatusByOwner,
  updateListingByOwner,
} from "../models/listings.model.js";

export class ListingsServiceError extends Error {
  constructor(code, message, statusCode) {
    super(message);
    this.name = "ListingsServiceError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

const missing = () =>
  new ListingsServiceError(
    "LISTING_NOT_FOUND",
    "This listing could not be found.",
    404,
  );

export async function getStudentListings(ownerId) {
  return listListings({ ownerId, includeUnavailable: true, sort: "newest" });
}

export async function getStudentListing(id, ownerId) {
  const listing = await findListingById(id);
  if (!listing || listing.ownerId !== ownerId) throw missing();
  return listing;
}

export async function createStudentListing(data, ownerId) {
  return createListing(data, ownerId);
}

export async function updateStudentListing(id, ownerId, data) {
  const listing = await findListingById(id);
  if (!listing || listing.ownerId !== ownerId) throw missing();
  if (Object.hasOwn(data, "status")) {
    if (Object.keys(data).length > 1)
      throw new ListingsServiceError(
        "INVALID_UPDATE",
        "Update listing details and status separately.",
        400,
      );
    const updated = await setListingStatusByOwner(id, ownerId, data.status);
    if (updated) return updated;
    throw new ListingsServiceError(
      "LISTING_NOT_APPROVED",
      "A listing must be approved before its status can be changed.",
      409,
    );
  }
  return updateListingByOwner(id, ownerId, data);
}

export async function deleteStudentListing(id, ownerId) {
  if (!(await deleteListingByOwner(id, ownerId))) throw missing();
  return { deleted: true };
}
