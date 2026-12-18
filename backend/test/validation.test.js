import assert from "node:assert/strict";
import test from "node:test";
import {
  validateRegistration,
  validateSignIn,
} from "../src/validators/auth.validation.js";
import {
  validateListingInput,
  validateListingId,
} from "../src/validators/listings.validation.js";
import { validateProfile } from "../src/validators/users.validation.js";
import { validateInquiry } from "../src/validators/inquiries.validation.js";
import { validateUploadSignatureRequest } from "../src/validators/uploads.validation.js";

const ID = "3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b";

test("registration normalizes email and rejects invalid or extra fields", () => {
  const valid = validateRegistration({
    name: "  Alex Student ",
    email: " Alex@Example.edu ",
    phone: "+20 100 123 4567",
    password: "a secure password",
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.data, {
    name: "Alex Student",
    email: "alex@example.edu",
    phone: "+20 100 123 4567",
    password: "a secure password",
  });

  assert.equal(
    validateRegistration({
      name: "A",
      email: "bad",
      phone: "x",
      password: "short",
    }).valid,
    false,
  );
  assert.equal(
    validateRegistration({
      name: "Alex",
      email: "a@example.edu",
      phone: "01000000000",
      password: "password",
      role: "admin",
    }).valid,
    false,
  );
});

test("sign-in accepts only email and password and caps bcrypt input bytes", () => {
  assert.equal(
    validateSignIn({ email: " A@Example.edu ", password: "12345678" }).data
      .email,
    "a@example.edu",
  );
  assert.equal(
    validateSignIn({ email: "a@example.edu", password: "é".repeat(37) }).valid,
    false,
  );
  assert.equal(
    validateSignIn({
      email: "a@example.edu",
      password: "password",
      role: "admin",
    }).valid,
    false,
  );
});

test("listing validation enforces required fields, enum values, and price bounds", () => {
  const valid = validateListingInput({
    title: "Algorithms",
    condition: "Good",
    description: "A useful textbook in good condition.",
    price: "25.50",
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.data.price, 25.5);
  assert.equal(
    validateListingInput({
      title: "",
      condition: "Broken",
      description: "short",
      price: -1,
    }).valid,
    false,
  );
  assert.equal(
    validateListingInput({
      title: "Book",
      condition: "Good",
      description: "Long enough description",
      price: 10,
      ownerId: ID,
    }).valid,
    false,
  );
  assert.equal(
    validateListingInput(
      { price: "12", status: "Pending approval" },
      { partial: true },
    ).valid,
    false,
  );
});

test("listing IDs must be UUIDs", () => {
  assert.equal(validateListingId(ID).valid, true);
  assert.equal(validateListingId("1 OR 1=1").valid, false);
});

test("profile validation accepts a valid profile and rejects unapproved fields", () => {
  assert.equal(
    validateProfile({ name: "Alex Student", phone: "+20 100 123 4567" }).valid,
    true,
  );
  assert.equal(
    validateProfile({
      name: "Alex Student",
      phone: "01000000000",
      role: "admin",
    }).valid,
    false,
  );
  assert.equal(
    validateProfile({
      name: "Alex Student",
      phone: "01000000000",
      avatar: "https://example.com/avatar.png",
    }).valid,
    false,
  );
});

test("inquiry validation checks UUID, message length, and extra fields", () => {
  assert.equal(
    validateInquiry({ listingId: ID, message: "Is this still available?" })
      .valid,
    true,
  );
  assert.equal(
    validateInquiry({ listingId: "bad", message: "Hi" }).valid,
    false,
  );
  assert.equal(
    validateInquiry({ listingId: ID, message: "x".repeat(1001) }).valid,
    false,
  );
  assert.equal(
    validateInquiry({ listingId: ID, message: "Hi", recipientId: ID }).valid,
    false,
  );
});

test("upload signatures allow only the supported purpose", () => {
  assert.deepEqual(validateUploadSignatureRequest({ purpose: "avatar" }), {
    valid: true,
    purpose: "avatar",
  });
  assert.deepEqual(validateUploadSignatureRequest({}), {
    valid: true,
    purpose: "book",
  });
  assert.equal(
    validateUploadSignatureRequest({ purpose: "video" }).valid,
    false,
  );
  assert.equal(
    validateUploadSignatureRequest({ folder: "admin" }).valid,
    false,
  );
});
