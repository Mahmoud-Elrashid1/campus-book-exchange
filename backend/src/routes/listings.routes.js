import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireRole } from "../middleware/requireRole.js";
import * as controller from "../controllers/listings.controller.js";

const router = Router();
router.use(requireAuth, requireRole("student"));
router.get("/", controller.list);
router.post("/", controller.create);
router.get("/:id", controller.details);
router.patch("/:id", controller.update);
router.delete("/:id", controller.remove);
export default router;
