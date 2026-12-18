const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const LISTING_STATUSES = new Set(["Available", "Sold", "Hidden"]);
const ACCOUNT_STATUSES = new Set(["active", "suspended"]);
const ACCOUNT_ROLES = new Set(["student", "admin"]);

function invalid(field, message) {
  return { valid: false, error: { code: "VALIDATION_ERROR", message, field } };
}

export function validateAdminId(value) {
  return UUID_PATTERN.test(String(value || ""))
    ? { valid: true, id: value }
    : invalid("id", "A valid ID is required.");
}

export function validateListingReview(body) {
  if (!body || !["approve", "decline"].includes(body.decision)) {
    return invalid("decision", "Choose approve or decline.");
  }
  if (body.decision === "decline") {
    if (typeof body.reason !== "string" || !body.reason.trim()) {
      return invalid("reason", "A reason is required to decline a listing.");
    }
    if (body.reason.trim().length > 500) {
      return invalid("reason", "The reason cannot exceed 500 characters.");
    }
  }
  return {
    valid: true,
    decision: body.decision,
    reason: body.decision === "decline" ? body.reason.trim() : "",
  };
}

export function validateListingStatus(body) {
  return LISTING_STATUSES.has(body?.status)
    ? { valid: true, status: body.status }
    : invalid("status", "Status must be Available, Sold, or Hidden.");
}

export function validateAccountStatus(body) {
  return ACCOUNT_STATUSES.has(body?.status)
    ? { valid: true, status: body.status }
    : invalid("status", "Status must be active or suspended.");
}

export function validateAccountRole(body) {
  return ACCOUNT_ROLES.has(body?.role)
    ? { valid: true, role: body.role }
    : invalid("role", "Role must be student or admin.");
}
