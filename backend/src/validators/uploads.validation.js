const allowedKeys = new Set(["purpose"]);

export function validateUploadSignatureRequest(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, message: "Invalid upload request." };
  }
  const unexpected = Object.keys(body).filter((key) => !allowedKeys.has(key));
  if (unexpected.length) {
    return {
      valid: false,
      message: "Upload options are configured by the server.",
    };
  }

  const purpose = body.purpose ?? "book";
  if (!["book", "avatar"].includes(purpose)) {
    return { valid: false, message: "Choose a supported image upload type." };
  }

  return { valid: true, purpose };
}
