import express from "express";
import authRoutes from "./routes/auth.routes.js";
import catalogRoutes from "./routes/catalog.routes.js";
import uploadsRoutes from "./routes/uploads.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import listingsRoutes from "./routes/listings.routes.js";
import usersRoutes from "./routes/users.routes.js";
import inquiriesRoutes from "./routes/inquiries.routes.js";
import { requireAuth } from "./middleware/requireAuth.js";
import { sessionMiddleware } from "./config/session.js";
import { query } from "./config/database.js";

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(express.json({ limit: "32kb" }));
app.use(sessionMiddleware);

app.get("/api/health", async (_req, res, next) => {
  try {
    await query("SELECT 1");
    return res.status(200).json({ data: { status: "ok", database: "ok" } });
  } catch (error) {
    return next(error);
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/catalog", catalogRoutes);
app.use("/api/listings", listingsRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/inquiries", inquiriesRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/uploads", requireAuth, uploadsRoutes);

app.use("/api", (_req, res) => {
  res.status(404).json({
    error: { code: "ROUTE_NOT_FOUND", message: "API endpoint not found." },
  });
});

app.use((error, _req, res, next) => {
  if (res.headersSent) return next(error);

  const status = Number.isInteger(error.status) ? error.status : 500;
  if (status >= 500) console.error("API request failed:", error.message);

  const code = status === 413 ? "REQUEST_TOO_LARGE" : "INVALID_REQUEST";
  const message =
    status === 413
      ? "Request body is too large."
      : status < 500
        ? "The request could not be processed."
        : "An unexpected error occurred.";

  return res.status(status).json({ error: { code, message } });
});

export default app;
