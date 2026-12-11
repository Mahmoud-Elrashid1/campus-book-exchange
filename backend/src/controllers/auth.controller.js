import {
  AuthServiceError,
  authenticateAccount,
  getSessionAccount,
  registerAccount,
} from "../services/auth.service.js";
import {
  validateRegistration,
  validateSignIn,
} from "../validators/auth.validation.js";

const SESSION_COOKIE_NAME = "connect.sid";

function sendValidationError(res, errors) {
  return res.status(400).json({
    error: {
      code: "VALIDATION_ERROR",
      message: "Check the submitted fields and try again.",
      fields: errors,
    },
  });
}

function handleAuthError(error, res, next) {
  if (!(error instanceof AuthServiceError)) return next(error);

  const fields =
    error.code === "EMAIL_ALREADY_REGISTERED"
      ? { email: error.message }
      : undefined;

  return res.status(error.statusCode).json({
    error: {
      code: error.code,
      message: error.message,
      ...(fields ? { fields } : {}),
    },
  });
}

async function startUserSession(req, user) {
  if (!req.session) {
    throw new Error("Session middleware is not enabled for the auth routes.");
  }

  await new Promise((resolve, reject) => {
    req.session.regenerate((error) => (error ? reject(error) : resolve()));
  });

  req.session.userId = user.id;
  await new Promise((resolve, reject) => {
    req.session.save((error) => (error ? reject(error) : resolve()));
  });
}

export async function register(req, res, next) {
  const validation = validateRegistration(req.body);
  if (!validation.valid) return sendValidationError(res, validation.errors);

  try {
    const user = await registerAccount(validation.data);
    await startUserSession(req, user);
    return res.status(201).json({ data: user });
  } catch (error) {
    return handleAuthError(error, res, next);
  }
}

export async function signIn(req, res, next) {
  const validation = validateSignIn(req.body);
  if (!validation.valid) return sendValidationError(res, validation.errors);

  try {
    const user = await authenticateAccount(validation.data);
    await startUserSession(req, user);
    return res.status(200).json({ data: user });
  } catch (error) {
    return handleAuthError(error, res, next);
  }
}

export async function signOut(req, res, next) {
  try {
    if (req.session) {
      await new Promise((resolve, reject) => {
        req.session.destroy((error) => (error ? reject(error) : resolve()));
      });
    }

    res.clearCookie(SESSION_COOKIE_NAME, { path: "/" });
    return res.status(200).json({ data: { signedOut: true } });
  } catch (error) {
    return next(error);
  }
}

export async function getCurrentSession(req, res, next) {
  try {
    const userId = req.session?.userId;
    if (!userId) {
      return res.status(401).json({
        error: { code: "AUTHENTICATION_REQUIRED", message: "Please sign in." },
      });
    }

    const user = await getSessionAccount(userId);
    if (!user) {
      return res.status(401).json({
        error: { code: "AUTHENTICATION_REQUIRED", message: "Please sign in." },
      });
    }
    return res.status(200).json({ data: user });
  } catch (error) {
    return next(error);
  }
}
