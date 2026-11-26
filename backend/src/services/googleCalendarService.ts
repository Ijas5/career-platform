
import { Types } from "mongoose";

import Booking from "../models/Booking";
import Consultant from "../models/Consultant";
import { getGoogleCalendarClient } from "../config/googleCalendar";

function getMeetLink(event: any): string | null {
  return (
    event.hangoutLink ||
    event.conferenceData?.entryPoints?.find(
      (entry: any) => entry.entryPointType === "video"
    )?.uri ||
    null
  );
}

function getCalendarEventId(bookingId: string): string {
  return `a${bookingId.toLowerCase()}`;
}

function getSafeErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message.slice(0, 500);
  }

  return "Unknown Google Calendar error";
}

function getGoogleErrorCode(error: any): number | null {
  const code = error?.code ?? error?.response?.status;

  return typeof code === "number" ? code : null;
}

export async function createCalendarEventForBooking(
  bookingId: string
) {
  if (!Types.ObjectId.isValid(bookingId)) {
    throw new Error("Invalid booking ID");
  }

  const booking = await Booking.findById(bookingId);

  if (!booking) {
    throw new Error("Booking not found");
  }

  if (
    booking.paymentStatus !== "PAID" ||
    !["PAID", "CONFIRMED"].includes(booking.bookingStatus)
  ) {
    throw new Error("Calendar event requires a paid booking");
  }

  if (
    booking.calendarEventId &&
    booking.calendarSyncStatus === "SYNCED"
  ) {
    return {
      success: true,
      eventId: booking.calendarEventId,
      meetingUrl: booking.meetingUrl,
      alreadyCreated: true,
    };
  }

  try {
    const consultant = await Consultant.findById(
      booking.consultantId
    );

    if (!consultant) {
      throw new Error("Consultant not found");
    }

    const calendar = getGoogleCalendarClient();

    const eventId = getCalendarEventId(
      booking._id.toString()
    );

    const attendees = [
      booking.clientEmail,
      consultant.email,
    ]
      .filter(
        (email, index, emails) =>
          Boolean(email) && emails.indexOf(email) === index
      )
      .map((email) => ({ email }));

    const conferenceRequest = {
      requestId: `career-${booking._id.toString()}`,
      conferenceSolutionKey: {
        type: "hangoutsMeet",
      },
    };

    const eventResource = {
      id: eventId,
      summary: `Career Consultation - ${consultant.name}`,
      description: [
        `Consultant: ${consultant.name}`,
        `Client: ${booking.clientName}`,
        `Agenda: ${booking.agenda}`,
        `Booking ID: ${booking._id}`,
      ].join("\n\n"),
      start: {
        dateTime: booking.startAt.toISOString(),
        timeZone: booking.timezone,
      },
      end: {
        dateTime: booking.endAt.toISOString(),
        timeZone: booking.timezone,
      },
      attendees,
      conferenceData: {
        createRequest: conferenceRequest,
      },
    };

    let calendarEvent: any;

    // First check whether an event already exists.
    try {
      const existingEvent = await calendar.events.get({
        calendarId: "primary",
        eventId,
      });

      calendarEvent = existingEvent.data;
    } catch (error: any) {
      if (getGoogleErrorCode(error) !== 404) {
        throw error;
      }

      // Create the event if it does not exist.
      try {
        const createdEvent = await calendar.events.insert({
          calendarId: "primary",
          requestBody: eventResource,
          conferenceDataVersion: 1,
          sendUpdates: "all",
        });

        calendarEvent = createdEvent.data;
      } catch (insertError: any) {
        // Another attempt may have created the same event.
        if (getGoogleErrorCode(insertError) !== 409) {
          throw insertError;
        }

        const existingEvent = await calendar.events.get({
          calendarId: "primary",
          eventId,
        });

        calendarEvent = existingEvent.data;
      }
    }

    // If an existing event has no Meet link, request conference data.
    if (!getMeetLink(calendarEvent)) {
      const updatedEvent = await calendar.events.patch({
        calendarId: "primary",
        eventId,
        requestBody: {
          conferenceData: {
            createRequest: conferenceRequest,
          },
        },
        conferenceDataVersion: 1,
        sendUpdates: "all",
      });

      calendarEvent = updatedEvent.data;
    }

    const meetingUrl = getMeetLink(calendarEvent);

    booking.calendarEventId = eventId;
    booking.meetingUrl = meetingUrl;
    booking.calendarSyncStatus = "SYNCED";
    booking.calendarLastError = null;

    await booking.save();

    return {
      success: true,
      eventId,
      meetingUrl,
      alreadyCreated: false,
    };
  } catch (error) {
    booking.calendarSyncStatus = "FAILED";
    booking.calendarLastError = getSafeErrorMessage(error);

    await booking.save();

    throw error;
  }
}
