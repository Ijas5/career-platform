
import { Schema, model, models } from "mongoose";

const bookingSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    consultantId: {
      type: Schema.Types.ObjectId,
      ref: "Consultant",
      required: true,
    },

    startAt: {
      type: Date,
      required: true,
    },

    endAt: {
      type: Date,
      required: true,
    },

    timezone: {
      type: String,
      required: true,
      default: "Asia/Kolkata",
    },

    clientName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    clientEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },

    clientPhone: {
      type: String,
      required: true,
      trim: true,
      maxlength: 25,
    },

    agenda: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },

    sessionPrice: {
      type: Number,
      required: true,
      min: 0,
    },

    currency: {
      type: String,
      required: true,
      uppercase: true,
    },

    durationMinutes: {
      type: Number,
      required: true,
    },

    bookingStatus: {
      type: String,
      enum: [
        "PENDING_PAYMENT",
        "PAYMENT_FAILED",
        "PAID",
        "CONFIRMED",
        "CANCELLED",
        "COMPLETED",
      ],
      default: "PENDING_PAYMENT",
      required: true,
    },

    paymentStatus: {
      type: String,
      enum: ["PENDING", "PAID", "FAILED", "REFUNDED"],
      default: "PENDING",
      required: true,
    },

    stripeCheckoutSessionId: {
      type: String,
      default: null,
    },

    stripePaymentIntentId: {
      type: String,
      default: null,
    },

    calendarEventId: {
      type: String,
      default: null,
    },

    meetingUrl: {
      type: String,
      default: null,
    },

    calendarSyncStatus: {
      type: String,
      enum: ["PENDING", "SYNCED", "FAILED"],
      default: "PENDING",
    },

    calendarLastError: {
      type: String,
      default: null,
    },

    confirmationEmailSentAt: {
      type: Date,
      default: null,
    },

    confirmationEmailStatus: {
      type: String,
      enum: ["PENDING", "SENDING", "SENT", "FAILED"],
      default: "PENDING",
    },

    confirmationEmailLastError: {
      type: String,
      default: null,
    },

    confirmationEmailAttemptedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent two active bookings for the same consultant and time.
bookingSchema.index(
  { consultantId: 1, startAt: 1 },
  {
    unique: true,
    partialFilterExpression: {
      bookingStatus: {
        $in: [
          "PENDING_PAYMENT",
          "PAID",
          "CONFIRMED",
          "COMPLETED",
        ],
      },
    },
  }
);

bookingSchema.index({ userId: 1, createdAt: -1 });
bookingSchema.index({ consultantId: 1, startAt: 1, bookingStatus: 1 });

const Booking = models.Booking || model("Booking", bookingSchema);

export default Booking;
