import "dotenv/config";

const positiveInteger = (name, fallback) => {
  const value = process.env[name];
  if (value === undefined || value === "") return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error(`${name} must be a positive integer.`);
  }
  return parsed;
};

export const env = Object.freeze({
  nodeEnv: process.env.NODE_ENV || "development",
  port: positiveInteger("PORT", 3000),
  databaseUrl: process.env.DATABASE_URL || "",
  databaseSsl: process.env.DATABASE_SSL === "true",
  databasePoolMax: positiveInteger("DATABASE_POOL_MAX", 10),
  sessionSecret: process.env.SESSION_SECRET || "",
  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || "",
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY || "",
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET || "",
  cloudinaryUploadPreset: process.env.CLOUDINARY_UPLOAD_PRESET || "",
});

export function validateEnvironment({
  requireCloudinary = false,
  requireSession = true,
} = {}) {
  const missing = [];
  if (!env.databaseUrl) missing.push("DATABASE_URL");
  if (requireSession && !env.sessionSecret) missing.push("SESSION_SECRET");

  const cloudinaryValues = [
    env.cloudinaryCloudName,
    env.cloudinaryApiKey,
    env.cloudinaryApiSecret,
    env.cloudinaryUploadPreset,
  ];
  const configuredCloudinary = cloudinaryValues.every(Boolean);
  const partiallyConfiguredCloudinary = cloudinaryValues.some(Boolean);

  if (requireCloudinary && !configuredCloudinary) {
    missing.push(
      "CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET, and CLOUDINARY_UPLOAD_PRESET",
    );
  } else if (partiallyConfiguredCloudinary && !configuredCloudinary) {
    missing.push(
      "all Cloudinary variables (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET, CLOUDINARY_UPLOAD_PRESET)",
    );
  }

  if (missing.length) {
    throw new Error(
      `Missing or incomplete environment configuration: ${missing.join("; ")}`,
    );
  }
}
