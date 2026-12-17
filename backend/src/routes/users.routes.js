import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireRole } from "../middleware/requireRole.js";
import { updateProfile } from "../controllers/users.controller.js";
const router = Router();

router.use(requireAuth, requireRole("student"));
router.patch("/me", updateProfile);

export default router;
