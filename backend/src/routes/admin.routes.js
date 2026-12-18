import { Router } from "express";
import * as controller from "../controllers/admin.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireRole } from "../middleware/requireRole.js";

const router = Router();

router.use(requireAuth, requireRole("admin"));

router.get("/summary", controller.summary);
router.get("/listings", controller.listings);
router.post("/listings", controller.createListing);
router.patch("/listings/:id", controller.updateListing);
router.patch("/listings/:id/review", controller.reviewListing);
router.patch("/listings/:id/status", controller.updateListingStatus);
router.delete("/listings/:id", controller.deleteListing);

router.get("/accounts", controller.accounts);
router.patch("/accounts/:id/status", controller.updateAccountStatus);
router.patch("/accounts/:id/role", controller.updateAccountRole);
router.delete("/accounts/:id", controller.deleteAccount);

router.get("/inquiries", controller.inquiries);
router.delete("/inquiries/:id", controller.deleteInquiry);

export default router;
