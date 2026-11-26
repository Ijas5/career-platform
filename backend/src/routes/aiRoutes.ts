
import { Router } from "express";
import rateLimit from "express-rate-limit";

import { generateResumeAI } from "../controllers/aiController";
import { protect } from "../middleware/authMiddleware";

const router = Router();

// Limit AI requests to control usage and protect the API quota.
const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many AI requests. Please try again later.",
  },
});

router.use(protect);

router.post("/resume-content", aiLimiter, generateResumeAI);

export default router;
