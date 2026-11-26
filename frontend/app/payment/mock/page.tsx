
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiRequest } from "../../../lib/api";

interface Booking {
  _id: string;
  startAt: string;
  endAt: string;
  timezone: string;
  sessionPrice: number;
  currency: string;
  bookingStatus: string;
  paymentStatus: string;
}

interface BookingsResponse {
  success: boolean;
  bookings: Booking[];
}

interface PaymentResponse {
  success: boolean;
  message: string;
  processed?: boolean;
}

export default function MockPaymentPage() {
  const [bookingId, setBookingId] = useState("");
  const [paymentId, setPaymentId] = useState("");

  const [booking, setBooking] = useState<Booking | null>(null);

  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);

  const [error, setError] = useState("");
  const [result, setResult] = useState<
    "success" | "failure" | null
  >(null);

  useEffect(() => {
    const initializePage = async () => {
      try {
        const token = localStorage.getItem("token");

        if (!token) {
          window.location.assign("/login");
          return;
        }

        const params = new URLSearchParams(window.location.search);

        const currentBookingId = params.get("bookingId");
        const currentPaymentId = params.get("paymentId");

        if (!currentBookingId || !currentPaymentId) {
          throw new Error("Missing booking or payment information.");
        }

        setBookingId(currentBookingId);
        setPaymentId(currentPaymentId);

        const response = await apiRequest<BookingsResponse>(
          "/consultations/bookings"
        );

        const currentBooking = response.bookings?.find(
          (item) => item._id === currentBookingId
        );

        if (!currentBooking) {
          throw new Error("Booking not found.");
        }

        setBooking(currentBooking);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load payment details."
        );
      } finally {
        setLoading(false);
      }
    };

    initializePage();
  }, []);

  const formatPrice = (amount: number, currency: string) => {
    try {
      return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: currency || "INR",
        maximumFractionDigits: 0,
      }).format(amount);
    } catch {
      return `${currency} ${amount}`;
    }
  };

  const formatDate = (value: string, timezone: string) => {
    return new Intl.DateTimeFormat("en-IN", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: timezone || "Asia/Kolkata",
    }).format(new Date(value));
  };

  const formatTime = (value: string, timezone: string) => {
    return new Intl.DateTimeFormat("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: timezone || "Asia/Kolkata",
    }).format(new Date(value));
  };

  const completePayment = async (
    outcome: "success" | "failure"
  ) => {
    try {
      setProcessing(true);
      setError("");

      const response = await apiRequest<PaymentResponse>(
        "/payments/mock/complete",
        {
          method: "POST",
          body: JSON.stringify({
            bookingId,
            paymentId,
            outcome,
          }),
        }
      );

      if (!response.success) {
        throw new Error(
          response.message || "Payment could not be processed."
        );
      }

      if (outcome === "success") {
        setResult("success");
      } else {
        setResult("failure");
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to process payment."
      );
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" />
          <p className="mt-4 text-sm text-slate-600">
            Loading payment details...
          </p>
        </div>
      </main>
    );
  }

  if (result === "success") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-5 py-10">
        <section className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-4xl text-emerald-600">
            ✓
          </div>

          <h1 className="mt-6 text-2xl font-extrabold text-slate-900">
            Payment successful!
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-500">
            Your mock payment was processed successfully.
            Your booking has been updated by the backend.
          </p>

          {booking && (
            <div className="mt-6 rounded-2xl bg-slate-50 p-5 text-left">
              <div className="flex justify-between gap-3">
                <span className="text-sm text-slate-500">
                  Amount
                </span>
                <strong className="text-blue-700">
                  {formatPrice(
                    booking.sessionPrice,
                    booking.currency
                  )}
                </strong>
              </div>

              <div className="mt-3 flex justify-between gap-3">
                <span className="text-sm text-slate-500">
                  Payment status
                </span>
                <strong className="text-emerald-600">
                  Processed
                </strong>
              </div>
            </div>
          )}

          <Link
            href="/consultations"
            className="mt-7 block rounded-xl bg-blue-600 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-blue-700"
          >
            Go to consultations
          </Link>
        </section>
      </main>
    );
  }

  if (result === "failure") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-5 py-10">
        <section className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-red-100 text-4xl text-red-600">
            ✕
          </div>

          <h1 className="mt-6 text-2xl font-extrabold text-slate-900">
            Payment failed
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-500">
            The mock payment was marked as failed. Your booking
            has not been confirmed.
          </p>

          <Link
            href="/consultations"
            className="mt-7 block rounded-xl bg-blue-600 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-blue-700"
          >
            Return to consultations
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f5f7fc] px-5 py-10">
      <section className="w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl">
        <div className="bg-gradient-to-r from-blue-600 to-indigo-700 px-7 py-8 text-center text-white">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15 text-2xl font-bold">
            C
          </div>

          <h1 className="mt-4 text-2xl font-extrabold">
            CareerPath Checkout
          </h1>

          <p className="mt-2 text-sm text-blue-100">
            Mock payment environment
          </p>
        </div>

        <div className="p-7">
          <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4">
            <p className="text-sm font-bold text-amber-800">
              Test Mode
            </p>
            <p className="mt-1 text-xs leading-5 text-amber-700">
              This is a simulated payment. No real money will
              be charged.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {booking ? (
            <>
              <h2 className="text-lg font-bold text-slate-900">
                Booking summary
              </h2>

              <div className="mt-4 space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-5">
                <div>
                  <p className="text-xs text-slate-500">
                    Booking reference
                  </p>
                  <p className="mt-1 break-all font-mono text-xs font-semibold text-slate-800">
                    {booking._id}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-500">
                    Appointment date
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-800">
                    {formatDate(
                      booking.startAt,
                      booking.timezone
                    )}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-500">
                    Appointment time
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-800">
                    {formatTime(
                      booking.startAt,
                      booking.timezone
                    )}{" "}
                    –{" "}
                    {formatTime(
                      booking.endAt,
                      booking.timezone
                    )}
                  </p>
                </div>

                <div className="border-t border-slate-200 pt-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-slate-600">
                      Total amount
                    </span>

                    <span className="text-2xl font-extrabold text-blue-700">
                      {formatPrice(
                        booking.sessionPrice,
                        booking.currency
                      )}
                    </span>
                  </div>
                </div>
              </div>

              <h2 className="mt-7 text-sm font-bold text-slate-900">
                Choose a test payment result
              </h2>

              <div className="mt-4 grid gap-3">
                <button
                  onClick={() => completePayment("success")}
                  disabled={processing}
                  className="rounded-xl bg-emerald-600 px-5 py-4 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {processing
                    ? "Processing..."
                    : "✓ Complete Mock Payment"}
                </button>

                <button
                  onClick={() => completePayment("failure")}
                  disabled={processing}
                  className="rounded-xl border border-red-200 bg-white px-5 py-4 text-sm font-bold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Simulate Payment Failure
                </button>
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-600">
              Booking information is unavailable.
            </p>
          )}

          <Link
            href="/consultations"
            className="mt-6 block text-center text-sm font-semibold text-slate-500 hover:text-blue-700"
          >
            ← Back to consultations
          </Link>
        </div>
      </section>
    </main>
  );
}
