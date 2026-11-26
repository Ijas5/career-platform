
import { Request, Response } from "express";
import { Types } from "mongoose";

import Booking from "../models/Booking";
import { AuthRequest } from "../middleware/authMiddleware";
import { createCalendarEventForBooking } from "../services/googleCalendarService";

export async function retryCalendarSync(
  req: Request,
  res: Response
) {
  try {
    const authReq = req as AuthRequest;
    const userId = authReq.user?.userId;
    const bookingId = req.params.bookingId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    // Express may type route parameters as string | string[].
    if (
      typeof bookingId !== "string" ||
      !Types.ObjectId.isValid(bookingId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID",
      });
    }

    const booking = await Booking.findOne({
      _id: bookingId,
      userId,
    });

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found",
      });
    }

    if (
      booking.paymentStatus !== "PAID" ||
      !["PAID", "CONFIRMED"].includes(booking.bookingStatus)
    ) {
      return res.status(409).json({
        success: false,
        message: "Only paid and confirmed bookings can be synchronized",
      });
    }

    if (
      booking.calendarSyncStatus === "SYNCED" &&
      booking.calendarEventId
    ) {
      return res.status(200).json({
        success: true,
        message: "Calendar event is already synchronized",
        eventId: booking.calendarEventId,
        meetingUrl: booking.meetingUrl,
      });
    }

    const result = await createCalendarEventForBooking(
      booking._id.toString()
    );

    return res.status(200).json({
      message: "Calendar synchronization successful",
      ...result,
    });
  } catch (error) {
    console.error("Calendar retry error:", error);

    return res.status(500).json({
      success: false,
      message: "Calendar synchronization failed. You can retry later.",
    });
  }
}
