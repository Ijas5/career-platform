
import { Request, Response } from "express";
import Stripe from "stripe";
import { z } from "zod";

import { AuthRequest } from "../middleware/authMiddleware";
import Payment from "../models/Payment";
import {
  createCheckout,
  processPaymentEvent,
  simulateMockPayment,
} from "../services/stripeService";
import { getStripe } from "../config/stripe";

const checkoutSchema = z.object({
  bookingId: z.string().refine(
    (value) => /^[a-f\d]{24}$/i.test(value),
    "Invalid booking ID"
  ),
});

const mockPaymentSchema = z.object({
  bookingId: z.string().refine(
    (value) => /^[a-f\d]{24}$/i.test(value)
  ),
  paymentId: z.string().refine(
    (value) => /^[a-f\d]{24}$/i.test(value)
  ),
  outcome: z.enum(["success", "failure"]),
});

function getUserId(req: Request): string | null {
  const authReq = req as AuthRequest;
  return authReq.user?.userId ?? null;
}

// POST /api/payments/checkout
export async function createCheckoutSession(
  req: Request,
  res: Response
) {
  try {
    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const validation = checkoutSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking details",
        errors: validation.error.flatten(),
      });
    }

    const result = await createCheckout(
      validation.data.bookingId,
      userId
    );

    return res.status(200).json({
      success: true,
      message: "Checkout session created",
      ...result,
    });
  } catch (error) {
    console.error("Create checkout error:", error);

    const message =
      error instanceof Error ? error.message : "";

    const status =
      message === "Booking not found" ? 404 :
      message === "Booking is not available for payment" ||
      message === "Invalid payment amount" ? 409 :
      500;

    return res.status(status).json({
      success: false,
      message: status === 500
        ? "Unable to create checkout session"
        : message,
    });
  }
}

// POST /api/payments/mock/complete
export async function completeMockPayment(
  req: Request,
  res: Response
) {
  try {
    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const validation = mockPaymentSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid mock payment details",
        errors: validation.error.flatten(),
      });
    }

    const result = await simulateMockPayment(
      validation.data.bookingId,
      validation.data.paymentId,
      userId,
      validation.data.outcome
    );

    return res.status(200).json({
      success: true,
      message: result.processed
        ? "Mock payment processed"
        : "Payment event already processed",
      ...result,
    });
  } catch (error) {
    console.error("Mock payment error:", error);

    const message =
      error instanceof Error ? error.message : "";

    const status =
      message === "Mock payment not found" ? 404 :
      message === "Mock payments are disabled" ? 403 :
      400;

    return res.status(status).json({
      success: false,
      message: message || "Unable to process mock payment",
    });
  }
}

// POST /api/payments/webhook
// This endpoint must receive the original raw request body.
export async function stripeWebhook(
  req: Request,
  res: Response
) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret) {
    return res.status(503).json({
      success: false,
      message: "Stripe webhook is not configured",
    });
  }

  const signature = req.headers["stripe-signature"];

  if (!signature || typeof signature !== "string") {
    return res.status(400).json({
      success: false,
      message: "Missing Stripe signature",
    });
  }

  if (!Buffer.isBuffer(req.body)) {
    return res.status(400).json({
      success: false,
      message: "Webhook requires a raw request body",
    });
  }

  let event: Stripe.Event;

  try {
    event = getStripe().webhooks.constructEvent(
      req.body,
      signature,
      webhookSecret
    );
  } catch (error) {
    console.error("Stripe signature verification failed:", error);

    return res.status(400).json({
      success: false,
      message: "Invalid webhook signature",
    });
  }

  try {
    if (
      event.type !== "checkout.session.completed" &&
      event.type !== "checkout.session.expired" &&
      event.type !== "checkout.session.async_payment_failed"
    ) {
      return res.status(200).json({
        received: true,
        ignored: true,
      });
    }

    const session = event.data.object as Stripe.Checkout.Session;

    const payment = await Payment.findOne({
      stripeCheckoutSessionId: session.id,
    });

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment record not found",
      });
    }

    if (
      session.metadata?.paymentId !== payment._id.toString() ||
      session.metadata?.bookingId !== payment.bookingId.toString() ||
      session.metadata?.userId !== payment.userId.toString()
    ) {
      return res.status(400).json({
        success: false,
        message: "Payment metadata mismatch",
      });
    }

    if (
      session.amount_total !== payment.amount ||
      session.currency?.toLowerCase() !== payment.currency
    ) {
      return res.status(400).json({
        success: false,
        message: "Payment amount or currency mismatch",
      });
    }

    const paymentIntentId =
      typeof session.payment_intent === "string"
        ? session.payment_intent
        : session.payment_intent?.id ?? null;

    if (event.type === "checkout.session.completed") {
      if (session.payment_status !== "paid") {
        return res.status(200).json({
          received: true,
          message: "Checkout completed but payment is not paid",
        });
      }

      await processPaymentEvent(
        event.id,
        payment._id.toString(),
        "success",
        paymentIntentId
      );
    } else {
      await processPaymentEvent(
        event.id,
        payment._id.toString(),
        "failure",
        paymentIntentId
      );
    }

    return res.status(200).json({
      received: true,
      success: true,
    });
  } catch (error) {
    console.error("Stripe webhook processing error:", error);

    return res.status(500).json({
      success: false,
      message: "Webhook processing failed",
    });
  }
}
