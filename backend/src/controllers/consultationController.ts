
import { Request, Response } from "express";
import { isValidObjectId, Types } from "mongoose";
import { z } from "zod";

import Consultant from "../models/Consultant";
import Booking from "../models/Booking";

type AvailabilityEntry = {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
};

// Convert local date/time in a timezone into UTC.
function localTimeToUTC(
  date: string,
  time: string,
  timezone: string
): Date {
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);

  const utcGuess = Date.UTC(
    year,
    month - 1,
    day,
    hour,
    minute
  );

  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  const parts = formatter.formatToParts(new Date(utcGuess));
  const values: Record<string, number> = {};

  for (const part of parts) {
    if (part.type !== "literal") {
      values[part.type] = Number(part.value);
    }
  }

  const formattedAsUTC = Date.UTC(
    values.year,
    values.month - 1,
    values.day,
    values.hour,
    values.minute,
    values.second
  );

  const offset = formattedAsUTC - utcGuess;

  return new Date(utcGuess - offset);
}

// GET ACTIVE CONSULTANTS
export async function getConsultants(
  _req: Request,
  res: Response
) {
  try {
    const consultants = await Consultant.find({
      isActive: true,
    })
      .select(
        "name designation expertise bio sessionPrice currency durationMinutes timezone availability"
      )
      .sort({ name: 1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: consultants.length,
      consultants,
    });
  } catch (error) {
    console.error("Get consultants error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load consultants",
    });
  }
}

// GET AVAILABLE CONSULTATION SLOTS
export async function getAvailableSlots(
  req: Request,
  res: Response
) {
  try {
    const { consultantId } = req.params;
    const date = req.query.date;

    if (!isValidObjectId(consultantId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid consultant ID",
      });
    }

    if (
      typeof date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid date in YYYY-MM-DD format",
      });
    }

    const [year, month, day] = date.split("-").map(Number);

    const calendarDate = new Date(
      Date.UTC(year, month - 1, day)
    );

    if (
      calendarDate.getUTCFullYear() !== year ||
      calendarDate.getUTCMonth() !== month - 1 ||
      calendarDate.getUTCDate() !== day
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid calendar date",
      });
    }

    const today = new Date();

    const requestedDayStart = new Date(
      Date.UTC(year, month - 1, day)
    );

    const todayDate = new Date(
      Date.UTC(
        today.getUTCFullYear(),
        today.getUTCMonth(),
        today.getUTCDate()
      )
    );

    if (requestedDayStart < todayDate) {
      return res.status(400).json({
        success: false,
        message: "Past dates are not allowed",
      });
    }

    const consultant = await Consultant.findOne({
      _id: consultantId,
      isActive: true,
    }).lean();

    if (!consultant) {
      return res.status(404).json({
        success: false,
        message: "Consultant not found",
      });
    }

    const timezone = consultant.timezone || "Asia/Kolkata";
    const dayOfWeek = calendarDate.getUTCDay();

    const schedules = consultant.availability.filter(
      (item: AvailabilityEntry) =>
        item.dayOfWeek === dayOfWeek
    );

    if (schedules.length === 0) {
      return res.status(200).json({
        success: true,
        date,
        timezone,
        slots: [],
        message: "Consultant is not available on this day",
      });
    }

    // Find existing active bookings for this consultant.
    const dayStart = localTimeToUTC(
      date,
      "00:00",
      timezone
    );

    const nextDate = new Date(
      Date.UTC(year, month - 1, day + 1)
    );

    const nextDateString = [
      nextDate.getUTCFullYear(),
      String(nextDate.getUTCMonth() + 1).padStart(2, "0"),
      String(nextDate.getUTCDate()).padStart(2, "0"),
    ].join("-");

    const dayEnd = localTimeToUTC(
      nextDateString,
      "00:00",
      timezone
    );

    const existingBookings = await Booking.find({
      consultantId,
      bookingStatus: {
        $in: [
          "PENDING_PAYMENT",
          "PAID",
          "CONFIRMED",
          "COMPLETED",
        ],
      },
      startAt: { $lt: dayEnd },
      endAt: { $gt: dayStart },
    })
      .select("startAt endAt")
      .lean();

    const duration = consultant.durationMinutes || 30;
    const now = new Date();

    const slots: {
      startAt: string;
      endAt: string;
      localStart: string;
      localEnd: string;
      timezone: string;
    }[] = [];

    const addedSlots = new Set<number>();

    for (const schedule of schedules) {
      const [startHour, startMinute] =
        schedule.startTime.split(":").map(Number);

      const [endHour, endMinute] =
        schedule.endTime.split(":").map(Number);

      const scheduleStart =
        startHour * 60 + startMinute;

      const scheduleEnd =
        endHour * 60 + endMinute;

      if (scheduleEnd <= scheduleStart) {
        continue;
      }

      for (
        let minutes = scheduleStart;
        minutes + duration <= scheduleEnd;
        minutes += duration
      ) {
        const startTime =
          `${String(Math.floor(minutes / 60)).padStart(2, "0")}:` +
          `${String(minutes % 60).padStart(2, "0")}`;

        const endMinutes = minutes + duration;

        const endTime =
          `${String(Math.floor(endMinutes / 60)).padStart(2, "0")}:` +
          `${String(endMinutes % 60).padStart(2, "0")}`;

        const startAt = localTimeToUTC(
          date,
          startTime,
          timezone
        );

        const endAt = localTimeToUTC(
          date,
          endTime,
          timezone
        );

        if (startAt <= now) {
          continue;
        }

        if (addedSlots.has(startAt.getTime())) {
          continue;
        }

        addedSlots.add(startAt.getTime());

        const isBooked = existingBookings.some(
          (booking) =>
            new Date(booking.startAt) < endAt &&
            new Date(booking.endAt) > startAt
        );

        if (!isBooked) {
          slots.push({
            startAt: startAt.toISOString(),
            endAt: endAt.toISOString(),
            localStart: startTime,
            localEnd: endTime,
            timezone,
          });
        }
      }
    }

    slots.sort(
      (a, b) =>
        new Date(a.startAt).getTime() -
        new Date(b.startAt).getTime()
    );

    return res.status(200).json({
      success: true,
      consultant: {
        id: consultant._id,
        name: consultant.name,
        durationMinutes: duration,
        sessionPrice: consultant.sessionPrice,
        currency: consultant.currency,
      },
      date,
      timezone,
      slots,
    });
  } catch (error) {
    console.error("Get available slots error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load available slots",
    });
  }
}

const createBookingSchema = z.object({
  consultantId: z.string().refine(
    isValidObjectId,
    "Invalid consultant ID"
  ),
  startAt: z.string().refine(
    (value) =>
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
      Number.isFinite(Date.parse(value)),
    "Invalid booking start date"
  ),
  clientName: z.string().trim().min(2).max(100),
  clientEmail: z.string().trim().email().max(150),
  clientPhone: z.string().trim().min(7).max(25),
  agenda: z.string().trim().min(10).max(2000),
});

function getAuthenticatedUserId(
  req: Request
): string | null {
  const authReq = req as Request & {
    userId?: string;
    user?: {
      id?: string;
      _id?: string;
      userId?: string;
    };
  };

  const value =
    authReq.userId ??
    authReq.user?.id ??
    authReq.user?._id ??
    authReq.user?.userId;

  return value ? value.toString() : null;
}

function getLocalBookingParts(
  date: Date,
  timezone: string
) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  const parts = formatter.formatToParts(date);
  const values: Record<string, string> = {};

  for (const part of parts) {
    if (part.type !== "literal") {
      values[part.type] = part.value;
    }
  }

  const weekdays: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };

  return {
    dayOfWeek: weekdays[values.weekday],
    minutes:
      Number(values.hour) * 60 +
      Number(values.minute),
    seconds: Number(values.second),
  };
}

// CREATE A PENDING CONSULTATION BOOKING
export async function createBooking(
  req: Request,
  res: Response
) {
  try {
    const userId = getAuthenticatedUserId(req);

    if (!userId || !isValidObjectId(userId)) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const validation = createBookingSchema.safeParse(
      req.body
    );

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking details",
        errors: validation.error.flatten(),
      });
    }

    const {
      consultantId,
      startAt: requestedStartAt,
      clientName,
      clientEmail,
      clientPhone,
      agenda,
    } = validation.data;

    const consultant = await Consultant.findOne({
      _id: consultantId,
      isActive: true,
    });

    if (!consultant) {
      return res.status(404).json({
        success: false,
        message: "Consultant not found or inactive",
      });
    }

    const startAt = new Date(requestedStartAt);
    const now = new Date();

    if (startAt <= now) {
      return res.status(400).json({
        success: false,
        message: "Past booking times are not allowed",
      });
    }

    if (
      startAt.getUTCSeconds() !== 0 ||
      startAt.getUTCMilliseconds() !== 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid available time slot",
      });
    }

    const timezone = consultant.timezone || "Asia/Kolkata";
    const duration = consultant.durationMinutes || 30;

    if (
      !Number.isInteger(duration) ||
      duration < 1 ||
      !Number.isFinite(consultant.sessionPrice) ||
      consultant.sessionPrice < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Consultant booking configuration is invalid",
      });
    }

    // Validate the selected time against consultant availability.
    let localParts: ReturnType<
      typeof getLocalBookingParts
    >;

    try {
      localParts = getLocalBookingParts(
        startAt,
        timezone
      );
    } catch {
      return res.status(400).json({
        success: false,
        message: "Consultant timezone is invalid",
      });
    }

    const endAt = new Date(
      startAt.getTime() + duration * 60 * 1000
    );

    const requestedStartMinutes = localParts.minutes;
    const requestedEndMinutes =
      requestedStartMinutes + duration;

    const validSchedule = consultant.availability.some(
      (schedule: AvailabilityEntry) => {
        if (
          schedule.dayOfWeek !== localParts.dayOfWeek
        ) {
          return false;
        }

        const [startHour, startMinute] =
          schedule.startTime.split(":").map(Number);

        const [endHour, endMinute] =
          schedule.endTime.split(":").map(Number);

        const scheduleStart =
          startHour * 60 + startMinute;

        const scheduleEnd =
          endHour * 60 + endMinute;

        return (
          requestedStartMinutes >= scheduleStart &&
          requestedEndMinutes <= scheduleEnd &&
          (requestedStartMinutes - scheduleStart) %
            duration ===
            0
        );
      }
    );

    if (!validSchedule) {
      return res.status(400).json({
        success: false,
        message: "Selected time is outside consultant availability",
      });
    }

    // Check overlapping active bookings.
    const overlappingBooking = await Booking.findOne({
      consultantId,
      bookingStatus: {
        $in: [
          "PENDING_PAYMENT",
          "PAID",
          "CONFIRMED",
          "COMPLETED",
        ],
      },
      startAt: { $lt: endAt },
      endAt: { $gt: startAt },
    });

    if (overlappingBooking) {
      return res.status(409).json({
        success: false,
        message: "This consultation slot is already booked",
      });
    }

    // Save using server-controlled price and duration.
    const booking = await Booking.create({
      userId: new Types.ObjectId(userId),
      consultantId: consultant._id,
      startAt,
      endAt,
      timezone,
      clientName,
      clientEmail,
      clientPhone,
      agenda,
      sessionPrice: consultant.sessionPrice,
      currency: consultant.currency,
      durationMinutes: duration,
      bookingStatus: "PENDING_PAYMENT",
      paymentStatus: "PENDING",
    });

    return res.status(201).json({
      success: true,
      message: "Consultation booking created",
      booking,
    });
  } catch (error: unknown) {
    // MongoDB duplicate-key protection.
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === 11000
    ) {
      return res.status(409).json({
        success: false,
        message: "This consultation slot has just been booked",
      });
    }

    console.error("Create booking error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create consultation booking",
    });
  }
}

// GET USER BOOKINGS
export async function getMyBookings(
  req: Request,
  res: Response
) {
  try {
    const userId = getAuthenticatedUserId(req);

    if (!userId || !isValidObjectId(userId)) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const bookings = await Booking.find({
      userId,
    })
      .populate(
        "consultantId",
        "name designation expertise"
      )
      .sort({ startAt: -1 })
      .limit(100)
      .lean();

    return res.status(200).json({
      success: true,
      count: bookings.length,
      bookings,
    });
  } catch (error) {
    console.error("Get user bookings error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load your bookings",
    });
  }
}
