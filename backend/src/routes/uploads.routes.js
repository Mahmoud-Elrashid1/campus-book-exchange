import { Router } from "express";
import { createUploadSignature } from "../controllers/uploads.controller.js";

const router = Router();

// The controller checks req.user; the session/auth middleware must populate it.
router.post("/signature", createUploadSignature);

export default router;
