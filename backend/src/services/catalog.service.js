import {
  findListingById,
  findPublicListingDetails,
  listListings,
} from "../models/listings.model.js";
import { findUserById } from "../models/users.model.js";
import { CONDITIONS, SORT_OPTIONS } from "../validators/catalog.validation.js";

export class CatalogServiceError extends Error {
  constructor(code, message, statusCode) {
    super(message);
    this.name = "CatalogServiceError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

// The model wraps search text in %...% for ILIKE. Escape the wildcard
// characters so a search for "100%" or "CS_301" matches literally.
const escapeLike = (text) => (text ? text.replace(/[\\%_]/g, "\\$&") : text);

const byNewest = (a, b) => new Date(b.createdAt) - new Date(a.createdAt);
const byTitle = (a, b) =>
  a.title.localeCompare(b.title, undefined, { sensitivity: "base" });

const comparators = {
  newest: byNewest,
  oldest: (a, b) => -byNewest(a, b),
  "price-low": (a, b) => a.price - b.price || byNewest(a, b),
  "price-high": (a, b) => b.price - a.price || byNewest(a, b),
  "title-asc": (a, b) => byTitle(a, b) || byNewest(a, b),
  "title-desc": (a, b) => byTitle(b, a) || byNewest(a, b),
};

// Public shape of a book. Internal fields (coverPublicId, reviewedAt,
// declineReason, updatedAt) never leave the service.
function toCatalogBook(listing) {
  return {
    id: listing.id,
    title: listing.title,
    author: listing.author,
    isbn: listing.isbn,
    course: listing.course,
    condition: listing.condition,
    price: listing.price,
    status: listing.status,
    isAvailable: listing.status === "Available",
    cover: listing.cover,
    color: listing.color,
    createdAt: listing.createdAt,
  };
}

function toBookDetails(listing) {
  return {
    ...toCatalogBook(listing),
    description: listing.description,
    ownerId: listing.ownerId,
    seller: {
      id: listing.seller.id,
      name: listing.seller.name,
      avatar: listing.seller.avatar,
    },
  };
}

const bookNotFound = () =>
  new CatalogServiceError("BOOK_NOT_FOUND", "This book could not be found.", 404);

export function createCatalogService(model) {
  /**
   * Browse the public shelf. Only "Available" books are shown by default.
   * availability=sold|all additionally exposes sold books; pending, hidden
   * and declined listings are never public.
   */
  async function browseCatalog(filters) {
    const base = {
      query: escapeLike(filters.query),
      course: escapeLike(filters.course),
      condition: filters.condition,
      min: filters.min,
      max: filters.max,
      sort: "newest",
    };

    const lookups = [];
    if (filters.availability !== "sold") lookups.push(model.listListings(base));
    if (filters.availability !== "available") {
      lookups.push(
        model.listListings({
          ...base,
          includeUnavailable: true,
          status: "Sold",
        }),
      );
    }

    const listings = (await Promise.all(lookups)).flat();
    listings.sort(comparators[filters.sort] || comparators.newest);

    const total = listings.length;
    const totalPages = Math.max(1, Math.ceil(total / filters.limit));
    const start = (filters.page - 1) * filters.limit;
    const items = listings
      .slice(start, start + filters.limit)
      .map(toCatalogBook);

    return {
      items,
      meta: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages,
        hasMore: filters.page < totalPages,
        sort: filters.sort,
        availability: filters.availability,
      },
    };
  }

  /**
   * Book details. Available books are returned normally. A sold book is still
   * viewable (the details screen shows a "Sold" notice). Anything pending,
   * hidden, declined or missing gets the same 404 so private listings are not
   * revealed.
   */
  async function getBookDetails(id) {
    const available = await model.findPublicListingDetails(id);
    if (available) return toBookDetails(available);

    const listing = await model.findListingById(id);
    if (!listing || listing.status !== "Sold") throw bookNotFound();

    const owner = await model.findUserById(listing.ownerId);
    return toBookDetails({
      ...listing,
      seller: {
        id: listing.ownerId,
        name: owner?.name || "Campus student",
        avatar: owner?.avatar || "",
      },
    });
  }

  /** Values for the filter form, derived from the books on the public shelf. */
  async function getFilterOptions() {
    const listings = await model.listListings({ sort: "newest" });

    const courses = new Map();
    for (const { course } of listings) {
      const key = course.trim().toLowerCase();
      if (key && !courses.has(key)) courses.set(key, course.trim());
    }
    const prices = listings.map((listing) => listing.price);

    return {
      courses: [...courses.values()].sort((a, b) =>
        a.localeCompare(b, undefined, { sensitivity: "base" }),
      ),
      conditions: CONDITIONS,
      sorts: SORT_OPTIONS,
      price: {
        min: prices.length ? Math.min(...prices) : 0,
        max: prices.length ? Math.max(...prices) : 0,
      },
    };
  }

  return { browseCatalog, getBookDetails, getFilterOptions };
}

export const { browseCatalog, getBookDetails, getFilterOptions } =
  createCatalogService({
    listListings,
    findListingById,
    findPublicListingDetails,
    findUserById,
  });
