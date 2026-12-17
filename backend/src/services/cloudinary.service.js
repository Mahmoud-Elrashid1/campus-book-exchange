import { randomUUID } from "node:crypto";
import { env } from "../config/env.js";
import {
  CLOUDINARY_AVATARS_FOLDER,
  CLOUDINARY_BOOKS_FOLDER,
  getCloudinary,
} from "../config/cloudinary.js";

const uploadFolders = {
  book: CLOUDINARY_BOOKS_FOLDER,
  avatar: CLOUDINARY_AVATARS_FOLDER,
};

export function createImageUploadSignature(purpose = "book") {
  const assetFolder = uploadFolders[purpose];
  if (!assetFolder) throw new Error("Unsupported image upload purpose.");

  const cloudinary = getCloudinary();
  const timestamp = Math.floor(Date.now() / 1000);
  const publicId = randomUUID();
  const paramsToSign = {
    asset_folder: assetFolder,
    overwrite: false,
    public_id: publicId,
    timestamp,
    upload_preset: env.cloudinaryUploadPreset,
  };

  return {
    cloudName: env.cloudinaryCloudName,
    apiKey: env.cloudinaryApiKey,
    timestamp,
    assetFolder,
    overwrite: false,
    publicId,
    purpose,
    uploadPreset: env.cloudinaryUploadPreset,
    signature: cloudinary.utils.api_sign_request(
      paramsToSign,
      env.cloudinaryApiSecret,
    ),
  };
}
