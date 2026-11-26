
import { Router } from "express";

import {
  startGoogleCalendarOAuth,
  googleCalendarOAuthCallback,
} from "../controllers/googleCalendarController";

import { retryCalendarSync } from "../controllers/calendarRetryController";
import { protect } from "../middleware/authMiddleware";

const router = Router();

// Google Calendar OAuth
router.get("/oauth/start", startGoogleCalendarOAuth);
router.get("/oauth/callback", googleCalendarOAuthCallback);

// Retry synchronization for an existing paid booking
router.post("/retry/:bookingId", protect, retryCalendarSync);

export default router;
