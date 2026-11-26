
import Stripe from "stripe";
import { Types } from "mongoose";

import Booking from "../models/Booking";
import Payment from "../models/Payment";
import { getStripe } from "../config/stripe";
import { createCalendarEventForBooking } from "./googleCalendarService";
import { sendBookingConfirmationEmail } from "./emailService";

type PaymentOutcome = "success" | "failure";

function getFrontendUrl(): string {
  return process.env.FRONTEND_URL || "http://localhost:3000";
}

function getPaymentMode(): "mock" | "stripe" {
  return process.env.PAYMENT_MODE === "stripe" ? "stripe" : "mock";
}

export async function createCheckout(
  bookingId: string,
  userId: string
) {
  if (
    !Types.ObjectId.isValid(bookingId) ||
    !Types.ObjectId.isValid(userId)
  ) {
    throw new Error("Invalid booking or user ID");
  }

  const booking = await Booking.findOne({
    _id: bookingId,
    userId,
  });

  if (!booking) {
    throw new Error("Booking not found");
  }

  if (
    booking.bookingStatus !== "PENDING_PAYMENT" ||
    booking.paymentStatus !== "PENDING"
  ) {
    throw new Error("Booking is not available for payment");
  }

  let payment = await Payment.findOne({
    bookingId: booking._id,
    status: "PENDING",
  });

  if (payment?.stripeCheckoutSessionId) {
    if (getPaymentMode() === "mock") {
      return {
        mode: "mock",
        paymentId: payment._id.toString(),
        bookingId: booking._id.toString(),
        checkoutUrl:
          `${getFrontendUrl()}/payment/mock?bookingId=${booking._id}&paymentId=${payment._id}`,
      };
    }

    if (payment.stripeCheckoutSessionId.startsWith("cs_")) {
      const session = await getStripe().checkout.sessions.retrieve(
        payment.stripeCheckoutSessionId
      );

      if (session.status === "open" && session.url) {
        return {
          mode: "stripe",
          paymentId: payment._id.toString(),
          bookingId: booking._id.toString(),
          checkoutUrl: session.url,
        };
      }
    }
  }

  if (!payment) {
    const currency = booking.currency.toLowerCase();
    const amount = Math.round(booking.sessionPrice * 100);

    if (!Number.isSafeInteger(amount) || amount < 1) {
      throw new Error("Invalid payment amount");
    }

    payment = await Payment.create({
      bookingId: booking._id,
      userId: booking.userId,
      amount,
      currency,
      status: "PENDING",
    });
  }

  // Mock payment workflow.
  if (getPaymentMode() === "mock") {
    const mockSessionId = `mock_${payment._id}`;

    payment.stripeCheckoutSessionId = mockSessionId;
    await payment.save();

    booking.stripeCheckoutSessionId = mockSessionId;
    await booking.save();

    return {
      mode: "mock",
      paymentId: payment._id.toString(),
      bookingId: booking._id.toString(),
      checkoutUrl:
        `${getFrontendUrl()}/payment/mock?bookingId=${booking._id}&paymentId=${payment._id}`,
    };
  }

  // Stripe Checkout workflow.
  const stripe = getStripe();

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    line_items: [
      {
        price_data: {
          currency: payment.currency,
          unit_amount: payment.amount,
          product_data: {
            name: "Career Consultation",
            description: `Consultation booking ${booking._id}`,
          },
        },
        quantity: 1,
      },
    ],
    metadata: {
      bookingId: booking._id.toString(),
      paymentId: payment._id.toString(),
      userId: booking.userId.toString(),
    },
    success_url:
      `${getFrontendUrl()}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url:
      `${getFrontendUrl()}/payment/cancel?bookingId=${booking._id}`,
  });

  if (!session.url) {
    throw new Error("Stripe did not return a checkout URL");
  }

  payment.stripeCheckoutSessionId = session.id;
  await payment.save();

  booking.stripeCheckoutSessionId = session.id;
  await booking.save();

  return {
    mode: "stripe",
    paymentId: payment._id.toString(),
    bookingId: booking._id.toString(),
    checkoutUrl: session.url,
  };
}

// Process a verified payment event safely across webhook retries.
export async function processPaymentEvent(
  eventId: string,
  paymentId: string,
  outcome: PaymentOutcome,
  paymentIntentId?: string | null
) {
  if (!Types.ObjectId.isValid(paymentId)) {
    throw new Error("Invalid payment ID");
  }

  const existingPayment = await Payment.findById(paymentId);

  if (!existingPayment) {
    throw new Error("Payment not found");
  }

  // Record the event only once.
  await Payment.updateOne(
    {
      _id: paymentId,
      processedEventIds: { $ne: eventId },
    },
    {
      $addToSet: {
        processedEventIds: eventId,
      },
    }
  );

  // Successful payments must never be downgraded to FAILED.
  if (outcome === "success") {
    await Payment.findOneAndUpdate(
      {
        _id: paymentId,
        status: { $ne: "SUCCEEDED" },
      },
      {
        $set: {
          status: "SUCCEEDED",
          stripePaymentIntentId: paymentIntentId || null,
        },
      },
      { new: true }
    );
  } else {
    await Payment.findOneAndUpdate(
      {
        _id: paymentId,
        status: "PENDING",
      },
      {
        $set: {
          status: "FAILED",
          stripePaymentIntentId: paymentIntentId || null,
        },
      },
      { new: true }
    );
  }

  // Reload the final payment state.
  const payment = await Payment.findById(paymentId);

  if (!payment) {
    throw new Error("Payment not found");
  }

  const booking = await Booking.findById(payment.bookingId);

  if (!booking) {
    throw new Error("Booking not found for payment");
  }

  if (payment.status === "SUCCEEDED") {
    booking.paymentStatus = "PAID";
    booking.bookingStatus = "CONFIRMED";

    if (paymentIntentId) {
      booking.stripePaymentIntentId = paymentIntentId;
    }

    await booking.save();

    // Calendar synchronization.
    try {
      await createCalendarEventForBooking(
        booking._id.toString()
      );
    } catch (calendarError) {
      console.error(
        "Calendar synchronization failed. Payment remains successful:",
        calendarError
      );
    }

    // Branded booking confirmation email.
    try {
      await sendBookingConfirmationEmail(
        booking._id.toString()
      );
    } catch (emailError) {
      console.error(
        "Booking confirmation email failed. Payment remains successful:",
        emailError
      );
    }

  } else if (payment.status === "FAILED") {
    booking.paymentStatus = "FAILED";
    booking.bookingStatus = "PAYMENT_FAILED";

    await booking.save();
  }

  // Reload booking to return the latest calendar and email states.
  const updatedBooking = await Booking.findById(booking._id);

  return {
    processed: true,
    status: payment.status,
    bookingStatus: updatedBooking?.bookingStatus,
    calendarSyncStatus: updatedBooking?.calendarSyncStatus,
    meetingUrl: updatedBooking?.meetingUrl,
    confirmationEmailStatus:
      updatedBooking?.confirmationEmailStatus,
  };
}

// Mock-only payment simulation.
export async function simulateMockPayment(
  bookingId: string,
  paymentId: string,
  userId: string,
  outcome: PaymentOutcome
) {
  if (
    process.env.NODE_ENV === "production" ||
    getPaymentMode() !== "mock"
  ) {
    throw new Error("Mock payments are disabled");
  }

  const payment = await Payment.findOne({
    _id: paymentId,
    bookingId,
    userId,
    stripeCheckoutSessionId: `mock_${paymentId}`,
  });

  if (!payment) {
    throw new Error("Mock payment not found");
  }

  return processPaymentEvent(
    `mock_event_${paymentId}_${outcome}`,
    paymentId,
    outcome
  );
}
