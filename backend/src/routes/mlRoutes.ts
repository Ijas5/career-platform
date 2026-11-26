
import { Router } from "express";
import { matchResume } from "../controllers/mlController";
import { protect } from "../middleware/authMiddleware";

const router = Router();

router.post("/match", protect, matchResume);

export default router;
