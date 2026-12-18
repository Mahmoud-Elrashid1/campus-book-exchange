import { Router } from "express";
import { createUploadSignature } from "../controllers/uploads.controller.js";

const router = Router();

router.post("/signature", createUploadSignature);

export default router;
