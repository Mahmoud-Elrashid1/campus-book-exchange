const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function validateInquiry(body) {
  const errors = {};
  if (!body || typeof body !== "object" || Array.isArray(body))
    return {
      valid: false,
      errors: { _form: "Send inquiry details as a JSON object." },
    };
  if (Object.keys(body).some((key) => !["listingId", "message"].includes(key)))
    errors._form = "The request contains unsupported fields.";
  const listingId = typeof body.listingId === "string" ? body.listingId : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!UUID.test(listingId))
    errors.listingId = "A valid listing ID is required.";
  if (message.length < 1 || message.length > 1000)
    errors.message = "Message must be between 1 and 1000 characters.";
  return {
    valid: Object.keys(errors).length === 0,
    data: { listingId, message },
    errors,
  };
}
