
import { Router } from "express";

import { protect } from "../middleware/authMiddleware";
import {
  createCheckoutSession,
  completeMockPayment,
  stripeWebhook,
} from "../controllers/paymentController";

const router = Router();

// Stripe webhook is public because Stripe does not send your JWT.
// Its authenticity is verified using the Stripe signature.
router.post("/webhook", stripeWebhook);

// All remaining payment routes require authentication.
router.use(protect);

router.post("/checkout", createCheckoutSession);
router.post("/mock/complete", completeMockPayment);

export default router;
