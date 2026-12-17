import { randomUUID } from "node:crypto";
import { env } from "../config/env.js";
import { CLOUDINARY_BOOKS_FOLDER, getCloudinary } from "../config/cloudinary.js";

export function createBookImageUploadSignature() {
  const cloudinary = getCloudinary();
  const timestamp = Math.floor(Date.now() / 1000);
  const publicId = randomUUID();
  const paramsToSign = {
    asset_folder: CLOUDINARY_BOOKS_FOLDER,
    overwrite: false,
    public_id: publicId,
    timestamp,
    upload_preset: env.cloudinaryUploadPreset,
  };

  return {
    cloudName: env.cloudinaryCloudName,
    apiKey: env.cloudinaryApiKey,
    timestamp,
    assetFolder: CLOUDINARY_BOOKS_FOLDER,
    overwrite: false,
    publicId,
    uploadPreset: env.cloudinaryUploadPreset,
    signature: cloudinary.utils.api_sign_request(
      paramsToSign,
      env.cloudinaryApiSecret,
    ),
  };
}
