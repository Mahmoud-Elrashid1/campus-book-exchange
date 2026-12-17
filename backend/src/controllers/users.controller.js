import * as service from "../services/users.service.js";
import { validateProfile } from "../validators/users.validation.js";

export async function updateProfile(req, res, next) {
  const result = validateProfile(req.body);
  if (!result.valid) {
    return res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Check the submitted fields and try again.",
        fields: result.errors,
      },
    });
  }

  try {
    const user = await service.updateProfile(req.user.id, result.data);
    if (!user) {
      return res.status(404).json({
        error: { code: "USER_NOT_FOUND", message: "Account not found." },
      });
    }
    return res.json({ data: user });
  } catch (error) {
    return next(error);
  }
}
