import { env } from "../config/env.js";
import { CLOUDINARY_BOOKS_FOLDER, getCloudinary } from "../config/cloudinary.js";

export function createBookImageUploadSignature() {
  const cloudinary = getCloudinary();
  const timestamp = Math.floor(Date.now() / 1000);
  const paramsToSign = {
    folder: CLOUDINARY_BOOKS_FOLDER,
    timestamp,
    upload_preset: env.cloudinaryUploadPreset,
  };

  return {
    cloudName: env.cloudinaryCloudName,
    apiKey: env.cloudinaryApiKey,
    timestamp,
    folder: CLOUDINARY_BOOKS_FOLDER,
    uploadPreset: env.cloudinaryUploadPreset,
    signature: cloudinary.utils.api_sign_request(
      paramsToSign,
      env.cloudinaryApiSecret,
    ),
  };
}
