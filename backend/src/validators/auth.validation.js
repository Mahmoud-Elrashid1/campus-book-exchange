const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^[+()\d\s.-]+$/;

const registrationFields = new Set(["name", "email", "phone", "password"]);
const signInFields = new Set(["email", "password"]);

function validateBody(body, allowedFields) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {
      valid: false,
      data: null,
      errors: { _form: "Send the request data as a JSON object." },
    };
  }

  const unexpectedFields = Object.keys(body).filter(
    (field) => !allowedFields.has(field),
  );
  if (unexpectedFields.length) {
    return {
      valid: false,
      data: null,
      errors: { _form: "The request contains unsupported fields." },
    };
  }

  return { valid: true, data: {}, errors: {} };
}

function validateEmail(email, errors) {
  if (typeof email !== "string" || !email.trim()) {
    errors.email = "Enter your email address.";
    return "";
  }

  const normalized = email.trim().toLowerCase();
  if (normalized.length > 254 || !emailPattern.test(normalized)) {
    errors.email = "Enter a valid email address.";
  }
  return normalized;
}

export function validateRegistration(body) {
  const result = validateBody(body, registrationFields);
  if (!result.valid) return result;

  const { errors } = result;
  const name = typeof body.name === "string"
    ? body.name.trim().replace(/^["'“”‘’]+|["'“”‘’]+$/g, "").trim()
    : "";
  const email = validateEmail(body.email, errors);
  const phone = typeof body.phone === "string"
    ? body.phone.replace(/["'“”‘’=]/g, "").trim()
    : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (name.length < 2 || name.length > 120) {
    errors.name = "Name must be between 2 and 120 characters.";
  }
  if (phone.length < 7 || phone.length > 40 || !phonePattern.test(phone)) {
    errors.phone = "Enter a valid phone number.";
  }
  const passwordBytes = Buffer.byteLength(password, "utf8");
  if (password.length < 8 || passwordBytes > 72) {
    errors.password =
      "Password must be at least 8 characters and no more than 72 bytes.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    data: { name, email, phone, password },
    errors,
  };
}

export function validateSignIn(body) {
  const result = validateBody(body, signInFields);
  if (!result.valid) return result;

  const { errors } = result;
  const email = validateEmail(body.email, errors);
  const password = typeof body.password === "string" ? body.password : "";

  if (!password) errors.password = "Enter your password.";
  if (Buffer.byteLength(password, "utf8") > 72) {
    errors.password = "Password is too long.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    data: { email, password },
    errors,
  };
}
