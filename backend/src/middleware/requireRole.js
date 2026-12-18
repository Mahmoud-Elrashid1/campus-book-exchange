const validRoles = new Set(["student", "admin"]);

export function requireRole(...allowedRoles) {
  if (
    allowedRoles.length === 0 ||
    allowedRoles.some((role) => !validRoles.has(role))
  ) {
    throw new TypeError(
      "requireRole needs one or more valid application roles.",
    );
  }

  return function roleAuthorization(req, res, next) {
    if (!req.user) {
      return res.status(401).json({
        error: { code: "AUTHENTICATION_REQUIRED", message: "Please sign in." },
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: {
          code: "ROLE_NOT_ALLOWED",
          message: "You don’t have permission to do that.",
        },
      });
    }

    return next();
  };
}
