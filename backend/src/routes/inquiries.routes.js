import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireRole } from "../middleware/requireRole.js";
import * as controller from "../controllers/inquiries.controller.js";
const router = Router();

router.use(requireAuth, requireRole("student"));
router.get("/", controller.list);
router.post("/", controller.create);

export default router;
