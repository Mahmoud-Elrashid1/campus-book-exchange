import bcrypt from "bcryptjs";
import {
  createUser,
  findUserByEmail,
  findUserById,
} from "../models/users.model.js";

const BCRYPT_WORK_FACTOR = 12;

export class AuthServiceError extends Error {
  constructor(code, message, statusCode) {
    super(message);
    this.name = "AuthServiceError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export async function registerAccount({ name, email, phone, password }) {
  const passwordHash = await bcrypt.hash(password, BCRYPT_WORK_FACTOR);

  try {
    return await createUser({ name, email, phone, passwordHash });
  } catch (error) {
    if (error.code === "23505") {
      throw new AuthServiceError(
        "EMAIL_ALREADY_REGISTERED",
        "This email is already registered.",
        409,
      );
    }
    throw error;
  }
}

export async function authenticateAccount({ email, password }) {
  const user = await findUserByEmail(email);
  const passwordMatches = user
    ? await bcrypt.compare(password, user.passwordHash)
    : false;

  if (!user || !passwordMatches) {
    throw new AuthServiceError(
      "INVALID_CREDENTIALS",
      "Email or password is incorrect.",
      401,
    );
  }

  if (user.status === "Suspended") {
    throw new AuthServiceError(
      "ACCOUNT_SUSPENDED",
      "This account is suspended. Please contact the library desk.",
      403,
    );
  }

  const { passwordHash, ...safeUser } = user;
  return safeUser;
}

export async function getSessionAccount(userId) {
  const user = await findUserById(userId);
  if (!user || user.status !== "Active") return null;
  return user;
}
