import { v2 as cloudinary } from "cloudinary";
import { env, validateEnvironment } from "./env.js";

let configured = false;

export function getCloudinary() {
  if (!configured) {
    validateEnvironment({ requireCloudinary: true });
    cloudinary.config({
      cloud_name: env.cloudinaryCloudName,
      api_key: env.cloudinaryApiKey,
      api_secret: env.cloudinaryApiSecret,
      secure: true,
    });
    configured = true;
  }
  return cloudinary;
}

export const CLOUDINARY_BOOKS_FOLDER = "campus-book-exchange/books";
export const CLOUDINARY_AVATARS_FOLDER = "campus-book-exchange/avatars";
