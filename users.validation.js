export function validateProfile(body) {
  const errors = {};
  if (!body || typeof body !== "object" || Array.isArray(body)) return { valid: false, errors: { _form: "Send profile details as a JSON object." } };
  const allowed = new Set(["name", "phone", "avatar", "avatarPublicId"]);
  if (Object.keys(body).some((key) => !allowed.has(key))) errors._form = "The request contains unsupported fields.";
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const avatar = typeof body.avatar === "string" ? body.avatar : "";
  const avatarPublicId = typeof body.avatarPublicId === "string" ? body.avatarPublicId : "";
  if (name.length < 2 || name.length > 120) errors.name = "Name must be between 2 and 120 characters.";
  if (phone.length < 7 || phone.length > 40 || !/^[+()\d\s.-]+$/.test(phone)) errors.phone = "Enter a valid phone number.";
  const encodedImage = avatar.split(",")[1] || "";
  const imageBytes = Math.floor((encodedImage.length * 3) / 4);
  if (avatar.length > 3_000_000 || (avatar && (!/^data:image\/(png|jpeg|webp);base64,/.test(avatar) || imageBytes > 2 * 1024 * 1024))) errors.avatar = "Choose a PNG, JPG, or WebP image smaller than 2 MB.";
  if (avatarPublicId.length > 255) errors.avatarPublicId = "Avatar reference is too long.";
  return { valid: Object.keys(errors).length === 0, data: { name, phone, avatarUrl: avatar, avatarPublicId }, errors };
}
