
import nodemailer from "nodemailer";
import Booking from "../models/Booking";
import Consultant from "../models/Consultant";

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[char];
  });
}

function getTransporter() {
  const {
    SMTP_HOST,
    SMTP_PORT,
    SMTP_USER,
    SMTP_PASS,
  } = process.env;

  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) {
    throw new Error("Email SMTP configuration is incomplete");
  }

  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: process.env.SMTP_SECURE === "true",
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
  });
}

export async function sendBookingConfirmationEmail(
  bookingId: string
) {
  const booking = await Booking.findById(bookingId);

  if (!booking) {
    throw new Error("Booking not found");
  }

  if (
    booking.paymentStatus !== "PAID" ||
    !["PAID", "CONFIRMED"].includes(booking.bookingStatus)
  ) {
    throw new Error("Cannot send confirmation for unpaid booking");
  }

  if (booking.confirmationEmailSentAt) {
    return { sent: false, reason: "Already sent" };
  }

  // Atomically claim the email task to avoid concurrent duplicate sends.
  const staleSendingTime = new Date(
    Date.now() - 5 * 60 * 1000
  );

  const claimedBooking = await Booking.findOneAndUpdate(
    {
      _id: booking._id,
      confirmationEmailSentAt: null,
      $or: [
        {
          confirmationEmailStatus: {
            $in: ["PENDING", "FAILED"],
          },
        },
        {
          confirmationEmailStatus: { $exists: false },
        },
        {
          confirmationEmailStatus: "SENDING",
          confirmationEmailAttemptedAt: {
            $lt: staleSendingTime,
          },
        },
      ],
    },
    {
      $set: {
        confirmationEmailStatus: "SENDING",
        confirmationEmailAttemptedAt: new Date(),
        confirmationEmailLastError: null,
      },
    },
    { new: true }
  );

  if (!claimedBooking) {
    return {
      sent: false,
      reason: "Email already sending or sent",
    };
  }

  try {
    const consultant = await Consultant.findById(
      claimedBooking.consultantId
    );

    if (!consultant) {
      throw new Error("Consultant not found");
    }

    const transporter = getTransporter();

    const timezone =
      claimedBooking.timezone || "Asia/Kolkata";

    const date = new Intl.DateTimeFormat("en-IN", {
      dateStyle: "full",
      timeZone: timezone,
    }).format(claimedBooking.startAt);

    const timeFormatter = new Intl.DateTimeFormat("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
      timeZone: timezone,
    });

    const startTime = timeFormatter.format(
      claimedBooking.startAt
    );

    const endTime = timeFormatter.format(
      claimedBooking.endAt
    );

    const clientName = escapeHtml(
      claimedBooking.clientName
    );

    const consultantName = escapeHtml(consultant.name);
    const designation = escapeHtml(consultant.designation);
    const agenda = escapeHtml(claimedBooking.agenda);
    const bookingReference = claimedBooking._id.toString();

    const meetingSection = claimedBooking.meetingUrl
      ? `
        <p>
          <strong>Google Meet:</strong>
          <a href="${escapeHtml(claimedBooking.meetingUrl)}">
            Join your consultation
          </a>
        </p>
      `
      : `
        <p>Your meeting details will be shared separately.</p>
      `;

    await transporter.sendMail({
      from:
        process.env.EMAIL_FROM ||
        process.env.SMTP_USER,

      to: claimedBooking.clientEmail,

      subject: "Your CareerPath consultation is confirmed",

      text: `
Hello ${claimedBooking.clientName},

Your CareerPath consultation is confirmed!

Consultant: ${consultant.name}
Designation: ${consultant.designation}
Date: ${date}
Time: ${startTime} - ${endTime}
Timezone: ${timezone}
Duration: ${claimedBooking.durationMinutes} minutes
Agenda: ${claimedBooking.agenda}

Booking reference: ${bookingReference}

${
  claimedBooking.meetingUrl
    ? `Google Meet: ${claimedBooking.meetingUrl}`
    : "Meeting details will be shared separately."
}

Thank you for choosing CareerPath.
      `,

      html: `
        <div style="
          font-family:Arial,sans-serif;
          max-width:600px;
          margin:auto;
          color:#243047;
          border:1px solid #e5e7eb;
        ">

          <div style="
            background:#172554;
            padding:25px;
            text-align:center;
            color:white;
          ">
            <h1 style="margin:0;">CareerPath</h1>
            <p>Your career journey starts here</p>
          </div>

          <div style="padding:28px;">

            <h2>Consultation Confirmed!</h2>

            <p>Hello ${clientName},</p>

            <p>
              Your payment was successful and your
              consultation is confirmed.
            </p>

            <div style="
              background:#f8fafc;
              padding:18px;
              border-radius:8px;
            ">

              <p><strong>Consultant:</strong> ${consultantName}</p>

              <p><strong>Designation:</strong> ${designation}</p>

              <p><strong>Date:</strong> ${date}</p>

              <p><strong>Time:</strong> ${startTime} - ${endTime}</p>

              <p><strong>Timezone:</strong> ${escapeHtml(timezone)}</p>

              <p>
                <strong>Duration:</strong>
                ${claimedBooking.durationMinutes} minutes
              </p>

              <p><strong>Agenda:</strong> ${agenda}</p>

              <p>
                <strong>Booking reference:</strong>
                ${bookingReference}
              </p>

            </div>

            ${meetingSection}

            <p>Thank you for choosing CareerPath.</p>

          </div>

          <div style="
            background:#f8fafc;
            padding:15px;
            text-align:center;
            color:#64748b;
            font-size:12px;
          ">
            CareerPath — AI-Powered Career & Consultation Platform
          </div>

        </div>
      `,
    });

    await Booking.updateOne(
      { _id: claimedBooking._id },
      {
        $set: {
          confirmationEmailStatus: "SENT",
          confirmationEmailSentAt: new Date(),
          confirmationEmailLastError: null,
        },
      }
    );

    return { sent: true };

  } catch (error) {
    await Booking.updateOne(
      { _id: claimedBooking._id },
      {
        $set: {
          confirmationEmailStatus: "FAILED",
          confirmationEmailLastError:
            error instanceof Error
              ? error.message
              : "Email sending failed",
        },
      }
    );

    throw error;
  }
}
