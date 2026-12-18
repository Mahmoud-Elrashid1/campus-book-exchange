import { createImageUploadSignature } from "../services/cloudinary.service.js";
import { validateUploadSignatureRequest } from "../validators/uploads.validation.js";

export function createUploadSignature(req, res, next) {
  if (!req.user?.id) {
    return res.status(401).json({
      error: {
        code: "AUTHENTICATION_REQUIRED",
        message: "Sign in to upload a book photo.",
      },
    });
  }

  const validation = validateUploadSignatureRequest(req.body || {});
  if (!validation.valid) {
    return res.status(400).json({
      error: { code: "INVALID_UPLOAD_REQUEST", message: validation.message },
    });
  }

  try {
    return res
      .status(200)
      .json({ data: createImageUploadSignature(validation.purpose) });
  } catch (error) {
    return next(error);
  }
}
