import { Router } from "express";
import { protect } from "../middleware/authMiddleware";

import {
  getConsultants,
  getAvailableSlots,
  createBooking,
  getMyBookings,
} from "../controllers/consultationController";

const router = Router();

// Protect all consultation routes.
router.use(protect);

// Get all active consultants.
router.get("/consultants", getConsultants);

// Get available slots for a consultant.
router.get(
  "/consultants/:consultantId/slots",
  getAvailableSlots
);

// Create a consultation booking.
router.post("/bookings", createBooking);

// Get bookings belonging to the logged-in user.
router.get("/bookings", getMyBookings);

export default router;