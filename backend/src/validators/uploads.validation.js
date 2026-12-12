const allowedKeys = new Set();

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
  return { valid: true };
}
