export function validateProfile(body) {
  const uuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const errors = {};
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {
      valid: false,
      errors: { _form: "Send profile details as a JSON object." },
    };
  }

  const allowed = new Set(["name", "phone", "avatar", "avatarPublicId"]);
  if (Object.keys(body).some((key) => !allowed.has(key))) {
    errors._form = "The request contains unsupported fields.";
  }

  const name = typeof body.name === "string"
    ? body.name.trim().replace(/^["'“”‘’]+|["'“”‘’]+$/g, "").trim()
    : "";
  const phone = typeof body.phone === "string"
    ? body.phone.replace(/["'“”‘’=]/g, "").trim()
    : "";
  const avatar = typeof body.avatar === "string" ? body.avatar : "";
  const avatarPublicId =
    typeof body.avatarPublicId === "string" ? body.avatarPublicId : "";

  if (name.length < 2 || name.length > 120) {
    errors.name = "Name must be between 2 and 120 characters.";
  }
  if (phone.length < 7 || phone.length > 40 || !/^[+()\d\s.-]+$/.test(phone)) {
    errors.phone = "Enter a valid phone number.";
  }

  if (
    avatar &&
    !/^https:\/\/res\.cloudinary\.com\/[a-z0-9_-]+\/image\/upload\/[^\s]+$/i.test(
      avatar,
    )
  ) {
    errors.avatar = "Choose a profile image uploaded to Cloudinary.";
  }
  if (avatar && !uuid.test(avatarPublicId)) {
    errors.avatarPublicId = "The profile image reference is invalid.";
  }
  if (avatarPublicId.length > 255) {
    errors.avatarPublicId = "Avatar reference is too long.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    data: { name, phone, avatarUrl: avatar, avatarPublicId },
    errors,
  };
}
