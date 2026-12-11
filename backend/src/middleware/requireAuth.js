import { getSessionAccount } from "../services/auth.service.js";

const SESSION_COOKIE_NAME = "connect.sid";

function sendUnauthenticated(res) {
  res.clearCookie(SESSION_COOKIE_NAME, { path: "/" });
  return res.status(401).json({
    error: { code: "AUTHENTICATION_REQUIRED", message: "Please sign in." },
  });
}

async function discardSession(req) {
  if (!req.session) return;
  await new Promise((resolve) => {
    req.session.destroy(() => resolve());
  });
}

export async function requireAuth(req, res, next) {
  const userId = req.session?.userId;
  if (!userId) return sendUnauthenticated(res);

  try {
    const user = await getSessionAccount(userId);
    if (!user) {
      await discardSession(req);
      return sendUnauthenticated(res);
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}
