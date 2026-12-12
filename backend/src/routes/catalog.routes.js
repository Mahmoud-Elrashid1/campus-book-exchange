import { Router } from "express";
import {
  browse,
  details,
  filters,
} from "../controllers/catalog.controller.js";

const router = Router();

// Public routes: no sign-in required.
router.get("/", browse);
// Keep "/filters" above "/:id" so it is not read as a book id.
router.get("/filters", filters);
router.get("/:id", details);

export default router;
