import { Router } from "express";
import {
  getCurrentSession,
  register,
  signIn,
  signOut,
} from "../controllers/auth.controller.js";

const router = Router();

router.post("/register", register);
router.post("/sign-in", signIn);
router.post("/sign-out", signOut);
router.get("/me", getCurrentSession);

export default router;
