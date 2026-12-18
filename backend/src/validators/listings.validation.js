const CONDITIONS = new Set(["New", "Like new", "Good", "Fair", "Worn"]);
const STATUSES = new Set(["Available", "Sold", "Hidden"]);
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const text = (value, max) =>
  typeof value === "string" && value.trim().length <= max;

export function validateListingId(value) {
  return UUID.test(String(value || ""))
    ? { valid: true, id: value }
    : { valid: false, errors: { id: "A valid listing ID is required." } };
}

export function validateListingInput(body, { partial = false } = {}) {
  const errors = {};
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {
      valid: false,
      errors: { _form: "Send the listing as a JSON object." },
    };
  }
  const allowed = new Set([
    "title",
    "author",
    "isbn",
    "course",
    "condition",
    "description",
    "price",
    "cover",
    "coverPublicId",
    "status",
  ]);
  if (Object.keys(body).some((key) => !allowed.has(key)))
    errors._form = "The request contains unsupported fields.";
  const data = {};
  for (const key of [
    "title",
    "author",
    "isbn",
    "course",
    "condition",
    "description",
    "cover",
    "coverPublicId",
  ]) {
    if (!Object.hasOwn(body, key)) continue;
    const value = body[key];
    const limits = {
      title: 180,
      author: 160,
      isbn: 32,
      course: 80,
      condition: 24,
      description: 3000,
      cover: 2048,
      coverPublicId: 255,
    };
    if (!text(value, limits[key]))
      errors[key] =
        `${key} must be text of ${limits[key]} characters or fewer.`;
    else data[key] = value.trim();
  }
  if (!partial || Object.hasOwn(body, "title")) {
    if (!data.title?.trim()) errors.title = "Book title is required.";
  }
  if (!partial || Object.hasOwn(body, "condition")) {
    if (!CONDITIONS.has(data.condition))
      errors.condition = "Choose a valid book condition.";
  }
  if (!partial || Object.hasOwn(body, "description")) {
    if (!data.description || data.description.trim().length < 10)
      errors.description = "Description must be at least 10 characters.";
  }
  if (!partial || Object.hasOwn(body, "price")) {
    const price = Number(body.price);
    if (
      body.price === "" ||
      !Number.isFinite(price) ||
      price < 0 ||
      price > 100000 ||
      !/^\d+(\.\d{1,2})?$/.test(String(body.price))
    )
      errors.price = "Price must be between 0 and 100000.";
    else data.price = price;
  }
  if (Object.hasOwn(body, "status")) {
    if (!STATUSES.has(body.status))
      errors.status = "Status must be Available, Sold, or Hidden.";
    else data.status = body.status;
  }
  return { valid: Object.keys(errors).length === 0, data, errors };
}
