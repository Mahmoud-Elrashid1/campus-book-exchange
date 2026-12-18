import assert from "node:assert/strict";
import test from "node:test";
import {
  CatalogServiceError,
  createCatalogService,
} from "../src/services/catalog.service.js";
import {
  validateCatalogQuery,
  validateListingId,
} from "../src/validators/catalog.validation.js";

const ID = "3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b";

test("browse query: defaults", () => {
  const { valid, data } = validateCatalogQuery({});
  assert.equal(valid, true);
  assert.deepEqual(
    {
      sort: data.sort,
      availability: data.availability,
      page: data.page,
      limit: data.limit,
    },
    { sort: "newest", availability: "available", page: 1, limit: 12 },
  );
});

test("browse query: valid filters are cleaned and typed", () => {
  const { valid, data } = validateCatalogQuery({
    query: "  data   structures ",
    course: "CS-301",
    condition: "like new",
    min: "50",
    max: "300.50",
    sort: "price-low",
    availability: "ALL",
    page: "2",
    limit: "24",
  });
  assert.equal(valid, true);
  assert.equal(data.query, "data structures");
  assert.equal(data.condition, "Like new");
  assert.equal(data.min, 50);
  assert.equal(data.max, 300.5);
  assert.equal(data.availability, "all");
  assert.equal(data.page, 2);
  assert.equal(data.limit, 24);
});

test("browse query: invalid values are reported per field", () => {
  const { valid, errors } = validateCatalogQuery({
    condition: "Broken",
    min: "-5",
    sort: "cheapest",
    limit: "500",
    page: "0",
    availability: "hidden",
  });
  assert.equal(valid, false);
  assert.deepEqual(Object.keys(errors).sort(), [
    "availability",
    "condition",
    "limit",
    "min",
    "page",
    "sort",
  ]);
});

test("browse query: min above max is rejected", () => {
  const { valid, errors } = validateCatalogQuery({ min: "200", max: "100" });
  assert.equal(valid, false);
  assert.ok(errors.min);
});

test("browse query: SQL-looking input never becomes a sort value", () => {
  const { valid, errors } = validateCatalogQuery({
    sort: "price; DROP TABLE listings",
  });
  assert.equal(valid, false);
  assert.ok(errors.sort);
});

test("browse query: repeated params use the first value; objects are rejected", () => {
  assert.equal(validateCatalogQuery({ query: ["a", "b"] }).data.query, "a");
  assert.equal(validateCatalogQuery({ query: { $ne: "" } }).valid, false);
});

test("listing id: accepts UUIDs only", () => {
  assert.equal(validateListingId(ID).valid, true);
  assert.equal(validateListingId(ID.toUpperCase()).data.id, ID);
  for (const bad of ["42", "abc", "", undefined, `${ID}x`, "1 OR 1=1"]) {
    assert.equal(validateListingId(bad).valid, false);
  }
});

const book = (overrides) => ({
  id: ID,
  ownerId: "owner-1",
  title: "Algorithms",
  author: "CLRS",
  isbn: "9780262046305",
  course: "CS-301",
  condition: "Good",
  description: "Light highlighting.",
  price: 250,
  status: "Available",
  cover: "",
  coverPublicId: "secret-public-id",
  color: "#E4472B",
  createdAt: "2026-10-01T00:00:00Z",
  updatedAt: "2026-10-02T00:00:00Z",
  reviewedAt: "2026-10-02T00:00:00Z",
  declineReason: "internal note",
  ...overrides,
});

function fakeModel(rows = [], extra = {}) {
  const calls = [];
  return {
    calls,
    async listListings(filters) {
      calls.push(filters);
      const wantsSold = filters.includeUnavailable && filters.status === "Sold";
      return rows.filter((row) =>
        wantsSold ? row.status === "Sold" : row.status === "Available",
      );
    },
    async findPublicListingDetails(id) {
      const row = rows.find((r) => r.id === id && r.status === "Available");
      return (
        row && { ...row, seller: { id: row.ownerId, name: "Sara", avatar: "" } }
      );
    },
    async findListingById(id) {
      return rows.find((r) => r.id === id) || null;
    },
    async findUserById() {
      return { name: "Omar", avatar: "" };
    },
    ...extra,
  };
}

const query = (overrides = {}) => validateCatalogQuery(overrides).data;

test("service.browse: default shelf shows available books only", async () => {
  const model = fakeModel([
    book({ id: "a", title: "A" }),
    book({ id: "b", title: "B", status: "Sold" }),
  ]);
  const { items, meta } =
    await createCatalogService(model).browseCatalog(query());
  assert.deepEqual(
    items.map((i) => i.id),
    ["a"],
  );
  assert.equal(meta.total, 1);
});

test("service.browse: availability=all merges available and sold; others stay private", async () => {
  const model = fakeModel([
    book({ id: "a", status: "Available" }),
    book({ id: "b", status: "Sold" }),
    book({ id: "c", status: "Pending approval" }),
    book({ id: "d", status: "Hidden" }),
    book({ id: "e", status: "Declined" }),
  ]);
  const { items } = await createCatalogService(model).browseCatalog(
    query({ availability: "all" }),
  );
  assert.deepEqual(items.map((i) => i.id).sort(), ["a", "b"]);
});

test("service.browse: sorting", async () => {
  const model = fakeModel([
    book({ id: "1", title: "banana", price: 30, createdAt: "2026-01-01" }),
    book({ id: "2", title: "Apple", price: 10, createdAt: "2026-03-01" }),
    book({ id: "3", title: "cherry", price: 20, createdAt: "2026-02-01" }),
  ]);
  const service = createCatalogService(model);
  const order = async (sort) =>
    (await service.browseCatalog(query({ sort }))).items.map((i) => i.id);
  assert.deepEqual(await order("newest"), ["2", "3", "1"]);
  assert.deepEqual(await order("oldest"), ["1", "3", "2"]);
  assert.deepEqual(await order("price-low"), ["2", "3", "1"]);
  assert.deepEqual(await order("price-high"), ["1", "3", "2"]);
  assert.deepEqual(await order("title-asc"), ["2", "1", "3"]);
  assert.deepEqual(await order("title-desc"), ["3", "1", "2"]);
});

test("service.browse: pagination meta and slicing", async () => {
  const rows = Array.from({ length: 25 }, (_, i) =>
    book({
      id: `id-${i}`,
      createdAt: `2026-01-${String(i + 1).padStart(2, "0")}`,
    }),
  );
  const service = createCatalogService(fakeModel(rows));
  const page3 = await service.browseCatalog(query({ page: "3", limit: "10" }));
  assert.equal(page3.items.length, 5);
  assert.deepEqual(
    {
      total: page3.meta.total,
      totalPages: page3.meta.totalPages,
      hasMore: page3.meta.hasMore,
    },
    { total: 25, totalPages: 3, hasMore: false },
  );
  const beyond = await service.browseCatalog(query({ page: "9", limit: "10" }));
  assert.deepEqual(beyond.items, []);
});

test("service.browse: search text is escaped so % and _ match literally", async () => {
  const model = fakeModel([]);
  await createCatalogService(model).browseCatalog(
    query({ query: "100%_off", course: "CS_1" }),
  );
  assert.equal(model.calls[0].query, "100\\%\\_off");
  assert.equal(model.calls[0].course, "CS\\_1");
});

test("service.browse: public items hide internal fields", async () => {
  const { items } = await createCatalogService(
    fakeModel([book()]),
  ).browseCatalog(query());
  const json = JSON.stringify(items);
  for (const secret of [
    "secret-public-id",
    "internal note",
    "owner-1",
    "reviewedAt",
  ]) {
    assert.equal(json.includes(secret), false, `${secret} leaked`);
  }
  assert.equal(items[0].isAvailable, true);
});

test("service.details: available book includes the seller", async () => {
  const result = await createCatalogService(fakeModel([book()])).getBookDetails(
    ID,
  );
  assert.equal(result.seller.name, "Sara");
  assert.equal(result.ownerId, "owner-1");
  assert.equal(JSON.stringify(result).includes("secret-public-id"), false);
});

test("service.details: sold book is viewable with status Sold", async () => {
  const result = await createCatalogService(
    fakeModel([book({ status: "Sold" })]),
  ).getBookDetails(ID);
  assert.equal(result.status, "Sold");
  assert.equal(result.isAvailable, false);
  assert.equal(result.seller.name, "Omar");
});

test("service.details: pending, hidden, declined and missing books are all 404", async () => {
  for (const status of ["Pending approval", "Hidden", "Declined"]) {
    const service = createCatalogService(fakeModel([book({ status })]));
    await assert.rejects(
      () => service.getBookDetails(ID),
      (error) =>
        error instanceof CatalogServiceError &&
        error.statusCode === 404 &&
        error.code === "BOOK_NOT_FOUND",
    );
  }
  await assert.rejects(
    () => createCatalogService(fakeModel([])).getBookDetails(ID),
    { statusCode: 404 },
  );
});

test("service.filters: unique courses, fixed conditions and price range", async () => {
  const model = fakeModel([
    book({ id: "1", course: "CS-301", price: 40 }),
    book({ id: "2", course: "cs-301", price: 120 }),
    book({ id: "3", course: "MATH-101", price: 0 }),
  ]);
  const options = await createCatalogService(model).getFilterOptions();
  assert.deepEqual(options.courses, ["CS-301", "MATH-101"]);
  assert.deepEqual(options.price, { min: 0, max: 120 });
  assert.ok(options.conditions.includes("Like new"));
});
