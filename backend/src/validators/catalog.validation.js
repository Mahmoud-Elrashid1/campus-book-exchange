export const CONDITIONS = ["New", "Like new", "Good", "Fair", "Worn"];
export const SORT_OPTIONS = [
  "newest",
  "oldest",
  "price-low",
  "price-high",
  "title-asc",
  "title-desc",
];
export const AVAILABILITY_OPTIONS = ["available", "sold", "all"];

export const DEFAULT_PAGE_SIZE = 12;
export const MAX_PAGE_SIZE = 48;

const MAX_PRICE = 100000;
const MAX_PAGE = 10000;
const pricePattern = /^\d+(\.\d{1,2})?$/;
const wholeNumberPattern = /^\d+$/;
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Express gives an array when a parameter repeats (?q=a&q=b). Use the first.
const firstValue = (value) => (Array.isArray(value) ? value[0] : value);
const isBlank = (value) =>
  value === undefined || value === null || String(value).trim() === "";

function readText(value, field, maxLength, errors, label) {
  if (isBlank(value)) return "";
  if (typeof value !== "string") {
    errors[field] = `${label} must be text.`;
    return "";
  }
  const text = value.trim().replace(/\s+/g, " ");
  if (text.length > maxLength) {
    errors[field] = `${label} must be ${maxLength} characters or fewer.`;
    return "";
  }
  return text;
}

function readPrice(value, field, errors, label) {
  if (isBlank(value)) return undefined;
  const text = String(value).trim();
  if (!pricePattern.test(text) || Number(text) > MAX_PRICE) {
    errors[field] = `${label} must be a price between 0 and ${MAX_PRICE}.`;
    return undefined;
  }
  return Number(text);
}

function readWholeNumber(value, field, { min, max, fallback }, errors, label) {
  if (isBlank(value)) return fallback;
  const text = String(value).trim();
  if (!wholeNumberPattern.test(text)) {
    errors[field] = `${label} must be a whole number.`;
    return fallback;
  }
  const number = Number(text);
  if (number < min || number > max) {
    errors[field] = `${label} must be between ${min} and ${max}.`;
    return fallback;
  }
  return number;
}

function readChoice(value, field, choices, fallback, errors, label) {
  if (isBlank(value)) return fallback;
  const text = String(value).trim().toLowerCase();
  const match = choices.find((choice) => choice.toLowerCase() === text);
  if (!match) {
    errors[field] = `${label} must be one of: ${choices.join(", ")}.`;
    return fallback;
  }
  return match;
}

/**
 * Validates the query string of GET /api/catalog.
 * Returns { valid, data, errors } like the auth validators.
 * Parameter names match the frontend filter state: query, course, condition,
 * min, max, sort, plus page, limit and availability.
 */
export function validateCatalogQuery(rawQuery) {
  const source =
    rawQuery && typeof rawQuery === "object" && !Array.isArray(rawQuery)
      ? rawQuery
      : {};
  const errors = {};
  const read = (name) => firstValue(source[name]);

  const data = {
    query: readText(read("query"), "query", 100, errors, "Search"),
    course: readText(read("course"), "course", 80, errors, "Course"),
    condition: readChoice(
      read("condition"),
      "condition",
      CONDITIONS,
      "",
      errors,
      "Condition",
    ),
    min: readPrice(read("min"), "min", errors, "Minimum price"),
    max: readPrice(read("max"), "max", errors, "Maximum price"),
    sort: readChoice(
      read("sort"),
      "sort",
      SORT_OPTIONS,
      "newest",
      errors,
      "Sort",
    ),
    availability: readChoice(
      read("availability"),
      "availability",
      AVAILABILITY_OPTIONS,
      "available",
      errors,
      "Availability",
    ),
    page: readWholeNumber(
      read("page"),
      "page",
      { min: 1, max: MAX_PAGE, fallback: 1 },
      errors,
      "Page",
    ),
    limit: readWholeNumber(
      read("limit"),
      "limit",
      { min: 1, max: MAX_PAGE_SIZE, fallback: DEFAULT_PAGE_SIZE },
      errors,
      "Page size",
    ),
  };

  if (
    data.min !== undefined &&
    data.max !== undefined &&
    data.min > data.max &&
    !errors.min &&
    !errors.max
  ) {
    errors.min = "Minimum price cannot be higher than the maximum price.";
  }

  return { valid: Object.keys(errors).length === 0, data, errors };
}

/** Validates the :id route parameter (listings use UUID primary keys). */
export function validateListingId(rawId) {
  const id = typeof rawId === "string" ? rawId.trim() : "";
  if (!uuidPattern.test(id)) {
    return {
      valid: false,
      data: null,
      errors: { id: "Use a valid book id." },
    };
  }
  return { valid: true, data: { id: id.toLowerCase() }, errors: {} };
}
