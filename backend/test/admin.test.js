import assert from "node:assert/strict";
import test from "node:test";
import {
  validateAccountRole,
  validateAccountStatus,
  validateAdminId,
  validateListingReview,
  validateListingStatus,
} from "../src/validators/admin.validation.js";

const ID = "3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b";

test("admin routes accept UUID identifiers and reject malformed IDs", () => {
  assert.equal(validateAdminId(ID).valid, true);
  assert.equal(validateAdminId(ID.toUpperCase()).valid, true);
  for (const value of ["12", "abc", "", undefined]) {
    assert.equal(validateAdminId(value).valid, false);
  }
});

test("listing reviews require a valid decision and decline reason", () => {
  assert.equal(validateListingReview({ decision: "approve" }).valid, true);
  assert.equal(validateListingReview({ decision: "decline" }).valid, false);
  assert.equal(
    validateListingReview({ decision: "decline", reason: "   " }).valid,
    false,
  );
  assert.equal(
    validateListingReview({ decision: "decline", reason: "  Poor condition  " })
      .reason,
    "Poor condition",
  );
  assert.equal(
    validateListingReview({ decision: "decline", reason: "x".repeat(501) })
      .valid,
    false,
  );
});

test("listing status changes accept only admin-managed states", () => {
  for (const status of ["Available", "Sold", "Hidden"]) {
    assert.equal(validateListingStatus({ status }).valid, true);
  }
  for (const status of ["Pending approval", "Declined", "deleted"]) {
    assert.equal(validateListingStatus({ status }).valid, false);
  }
});

test("account status and role are restricted to schema values", () => {
  assert.equal(validateAccountStatus({ status: "active" }).valid, true);
  assert.equal(validateAccountStatus({ status: "suspended" }).valid, true);
  assert.equal(validateAccountStatus({ status: "banned" }).valid, false);
  assert.equal(validateAccountRole({ role: "student" }).valid, true);
  assert.equal(validateAccountRole({ role: "admin" }).valid, true);
  assert.equal(validateAccountRole({ role: "owner" }).valid, false);
});
