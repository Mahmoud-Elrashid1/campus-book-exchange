import { Router } from "express";
import { browse, details, filters } from "../controllers/catalog.controller.js";

const router = Router();

router.get("/", browse);

router.get("/filters", filters);
router.get("/:id", details);

export default router;
