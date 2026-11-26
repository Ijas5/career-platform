
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiRequest } from "../../lib/api";

interface Consultant {
  _id: string;
  name: string;
  designation: string;
  expertise: string[];
  bio: string;
  sessionPrice: number;
  currency: string;
  durationMinutes: number;
}

interface PopulatedConsultant {
  _id: string;
  name: string;
  designation: string;
  expertise?: string[];
}

interface Booking {
  _id: string;
  consultantId: string | PopulatedConsultant;
  startAt: string;
  endAt: string;
  timezone: string;
  clientName: string;
  bookingStatus:
    | "PENDING_PAYMENT"
    | "PAYMENT_FAILED"
    | "PAID"
    | "CONFIRMED"
    | "CANCELLED"
    | "COMPLETED";
  paymentStatus: "PENDING" | "PAID" | "FAILED" | "REFUNDED";
  sessionPrice: number;
  currency: string;
  durationMinutes: number;
}

interface ConsultantsResponse {
  success: boolean;
  consultants: Consultant[];
}

interface BookingsResponse {
  success: boolean;
  bookings: Booking[];
  count: number;
}

interface CheckoutResponse {
  success: boolean;
  checkoutUrl?: string;
  url?: string;
  message?: string;
}

function formatPrice(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount}`;
  }
}

function formatDate(value: string, timezone: string) {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: timezone || "Asia/Kolkata",
  }).format(new Date(value));
}

function formatTime(value: string, timezone: string) {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: timezone || "Asia/Kolkata",
  }).format(new Date(value));
}

function getInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

function getConsultantName(booking: Booking) {
  if (
    typeof booking.consultantId === "object" &&
    booking.consultantId !== null
  ) {
    return booking.consultantId.name;
  }

  return "Consultant";
}

function getConsultantDesignation(booking: Booking) {
  if (
    typeof booking.consultantId === "object" &&
    booking.consultantId !== null
  ) {
    return booking.consultantId.designation;
  }

  return "Career Expert";
}

function getStatusStyle(status: Booking["bookingStatus"]) {
  switch (status) {
    case "CONFIRMED":
    case "COMPLETED":
    case "PAID":
      return "border-emerald-100 bg-emerald-50 text-emerald-700";

    case "PENDING_PAYMENT":
      return "border-amber-100 bg-amber-50 text-amber-700";

    case "PAYMENT_FAILED":
    case "CANCELLED":
      return "border-red-100 bg-red-50 text-red-700";

    default:
      return "border-slate-200 bg-slate-50 text-slate-600";
  }
}

function formatStatus(status: string) {
  return status
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export default function ConsultationsPage() {
  const router = useRouter();

  const [consultants, setConsultants] = useState<Consultant[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [payingBookingId, setPayingBookingId] = useState<string | null>(
    null
  );
  const [paymentError, setPaymentError] = useState("");

  // Set browser time only after hydration.
  const [currentTime, setCurrentTime] = useState<number | null>(null);

  useEffect(() => {
    const updateTime = () => {
      setCurrentTime(Date.now());
    };

    updateTime();

    const intervalId = window.setInterval(updateTime, 60000);

    return () => window.clearInterval(intervalId);
  }, []);

  // Fetch consultation dashboard data.
  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const [consultantResult, bookingResult] = await Promise.all([
        apiRequest<ConsultantsResponse>("/consultations/consultants"),
        apiRequest<BookingsResponse>("/consultations/bookings"),
      ]);

      setConsultants(consultantResult.consultants || []);
      setBookings(bookingResult.bookings || []);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Unable to load consultation information.";

      setError(message);

      if (
        message.toLowerCase().includes("token") ||
        message.toLowerCase().includes("unauthorized")
      ) {
        localStorage.removeItem("token");
        router.push("/login");
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  // Create payment checkout.
  const handlePayment = async (bookingId: string) => {
    try {
      setPayingBookingId(bookingId);
      setPaymentError("");

      const result = await apiRequest<CheckoutResponse>(
        "/payments/checkout",
        {
          method: "POST",
          body: JSON.stringify({ bookingId }),
        }
      );

      const checkoutUrl = result.checkoutUrl || result.url;

      if (!checkoutUrl) {
        throw new Error(
          result.message || "Payment checkout URL was not returned."
        );
      }

      // Redirect to the checkout page returned by the backend.
      window.location.assign(checkoutUrl);
    } catch (err) {
      setPaymentError(
        err instanceof Error
          ? err.message
          : "Unable to start payment."
      );

      setPayingBookingId(null);
    }
  };

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      router.push("/login");
      return;
    }

    loadDashboard();
  }, [loadDashboard, router]);

  // Calculate upcoming sessions and booking history.
  const upcomingBookings =
    currentTime === null
      ? []
      : bookings
          .filter(
            (booking) =>
              new Date(booking.startAt).getTime() >= currentTime &&
              ![
                "CANCELLED",
                "PAYMENT_FAILED",
                "COMPLETED",
              ].includes(booking.bookingStatus)
          )
          .sort(
            (a, b) =>
              new Date(a.startAt).getTime() -
              new Date(b.startAt).getTime()
          );

  const pastBookings =
    currentTime === null
      ? []
      : bookings
          .filter(
            (booking) =>
              new Date(booking.startAt).getTime() < currentTime ||
              [
                "CANCELLED",
                "PAYMENT_FAILED",
                "COMPLETED",
              ].includes(booking.bookingStatus)
          )
          .sort(
            (a, b) =>
              new Date(b.startAt).getTime() -
              new Date(a.startAt).getTime()
          );

  const completedCount = bookings.filter(
    (booking) => booking.bookingStatus === "COMPLETED"
  ).length;

  // Loading screen.
  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f5f7fc]">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" />

          <p className="mt-4 text-sm font-medium text-slate-600">
            Loading your consultations...
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f5f7fc] text-slate-900">
      {/* Navigation */}
      <nav className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-5 md:px-8">
          <Link href="/dashboard" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-lg font-bold text-white shadow-lg shadow-blue-200">
              C
            </div>

            <div>
              <p className="text-base font-bold tracking-tight">
                CareerPath
              </p>

              <p className="text-[11px] text-slate-500">
                Career growth platform
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Dashboard
            </Link>

            <Link
              href="/consultations/book"
              className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-blue-100 transition hover:bg-blue-700"
            >
              + Book consultation
            </Link>
          </div>
        </div>
      </nav>

      <div className="mx-auto max-w-7xl px-5 py-9 md:px-8 md:py-12">
        {/* Hero */}
        <div className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700">
              <span>✦</span>
              CAREER CONSULTATION CENTER
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-slate-950 md:text-4xl">
              Your consultations
            </h1>

            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500 md:text-base">
              Manage your expert sessions, explore career consultants,
              and keep track of your professional growth.
            </p>
          </div>

          <button
            onClick={loadDashboard}
            className="w-fit rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            ↻ Refresh
          </button>
        </div>

        {/* Dashboard error */}
        {error && (
          <div
            role="alert"
            className="mb-6 flex items-center justify-between rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            <span>{error}</span>

            <button
              onClick={loadDashboard}
              className="font-bold underline"
            >
              Retry
            </button>
          </div>
        )}

        {/* Payment error */}
        {paymentError && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            {paymentError}
          </div>
        )}

        {/* Statistics */}
        <section className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              label: "Total bookings",
              value: bookings.length,
              icon: "▤",
              color: "bg-blue-50 text-blue-700",
            },
            {
              label: "Upcoming sessions",
              value:
                currentTime === null ? "—" : upcomingBookings.length,
              icon: "◷",
              color: "bg-indigo-50 text-indigo-700",
            },
            {
              label: "Completed sessions",
              value: completedCount,
              icon: "✓",
              color: "bg-emerald-50 text-emerald-700",
            },
            {
              label: "Available experts",
              value: consultants.length,
              icon: "♙",
              color: "bg-violet-50 text-violet-700",
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-500">
                  {stat.label}
                </span>

                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-xl text-lg font-bold ${stat.color}`}
                >
                  {stat.icon}
                </span>
              </div>

              <p className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950">
                {stat.value}
              </p>
            </div>
          ))}
        </section>

        {/* Upcoming consultations */}
        <section className="mb-9 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-6 py-5 sm:flex-row sm:items-center md:px-7">
            <div>
              <h2 className="text-lg font-bold text-slate-950">
                Upcoming consultations
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                Your scheduled and pending expert sessions.
              </p>
            </div>

            <span className="w-fit rounded-full bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700">
              {currentTime === null
                ? "Checking..."
                : `${upcomingBookings.length} upcoming`}
            </span>
          </div>

          <div className="p-5 md:p-7">
            {currentTime === null ? (
              <p className="py-8 text-center text-sm text-slate-500">
                Checking appointment dates...
              </p>
            ) : upcomingBookings.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-5 py-10 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-2xl text-slate-500 shadow-sm">
                  ◷
                </div>

                <h3 className="mt-4 font-bold text-slate-900">
                  No upcoming consultations
                </h3>

                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                  You haven't scheduled a consultation yet. Find an expert
                  and book your first session.
                </p>

                <Link
                  href="/consultations/book"
                  className="mt-5 inline-flex rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-700"
                >
                  Book your first consultation →
                </Link>
              </div>
            ) : (
              <div className="grid gap-4">
                {upcomingBookings.map((booking) => (
                  <article
                    key={booking._id}
                    className="rounded-2xl border border-slate-200 p-5 transition hover:border-blue-200 hover:shadow-sm"
                  >
                    <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                      <div className="flex min-w-0 items-center gap-4">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 font-bold text-white">
                          {getInitials(getConsultantName(booking))}
                        </div>

                        <div className="min-w-0">
                          <h3 className="truncate font-bold text-slate-900">
                            {getConsultantName(booking)}
                          </h3>

                          <p className="mt-1 text-xs text-slate-500">
                            {getConsultantDesignation(booking)}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`w-fit rounded-full border px-3 py-1.5 text-xs font-bold ${getStatusStyle(booking.bookingStatus)}`}
                      >
                        {formatStatus(booking.bookingStatus)}
                      </span>
                    </div>

                    <div className="mt-5 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
                      <div>
                        <p className="text-xs text-slate-400">
                          Appointment date
                        </p>

                        <p className="mt-1 text-sm font-semibold text-slate-800">
                          {formatDate(booking.startAt, booking.timezone)}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-400">
                          Appointment time
                        </p>

                        <p className="mt-1 text-sm font-semibold text-slate-800">
                          {formatTime(booking.startAt, booking.timezone)} –{" "}
                          {formatTime(booking.endAt, booking.timezone)}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-400">
                          Session amount
                        </p>

                        <p className="mt-1 text-sm font-bold text-blue-700">
                          {formatPrice(
                            booking.sessionPrice,
                            booking.currency
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                      <p className="text-xs text-slate-500">
                        Payment:{" "}
                        <span className="font-semibold text-slate-800">
                          {formatStatus(booking.paymentStatus)}
                        </span>
                      </p>

                      <div className="flex flex-wrap items-center gap-3">
                        <span className="font-mono text-[11px] text-slate-400">
                          #{booking._id.slice(-8)}
                        </span>

                        {booking.bookingStatus === "PENDING_PAYMENT" &&
                          booking.paymentStatus === "PENDING" && (
                            <button
                              onClick={() => handlePayment(booking._id)}
                              disabled={payingBookingId !== null}
                              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              {payingBookingId === booking._id
                                ? "Processing..."
                                : `Pay Now · ${formatPrice(
                                    booking.sessionPrice,
                                    booking.currency
                                  )}`}
                            </button>
                          )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Consultant directory */}
        <section className="mb-9">
          <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-xl font-extrabold text-slate-950">
                Meet our career experts
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Get personalized guidance from experienced professionals.
              </p>
            </div>

            <Link
              href="/consultations/book"
              className="text-sm font-bold text-blue-700 hover:text-blue-800"
            >
              View booking options →
            </Link>
          </div>

          {consultants.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <p className="font-semibold text-slate-800">
                No active consultants available.
              </p>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {consultants.map((consultant) => (
                <article
                  key={consultant._id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
                >
                  <div className="flex items-start gap-4">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 text-lg font-bold text-white shadow-md shadow-blue-100">
                      {getInitials(consultant.name)}
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold text-slate-950">
                        {consultant.name}
                      </h3>

                      <p className="mt-1 text-xs font-medium text-blue-700">
                        {consultant.designation}
                      </p>
                    </div>

                    <span className="whitespace-nowrap text-sm font-extrabold text-slate-900">
                      {formatPrice(
                        consultant.sessionPrice,
                        consultant.currency
                      )}
                    </span>
                  </div>

                  <p className="mt-4 text-sm leading-6 text-slate-500">
                    {consultant.bio}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {consultant.expertise.map((item) => (
                      <span
                        key={item}
                        className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-medium text-slate-600"
                      >
                        {item}
                      </span>
                    ))}
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                    <span className="text-xs text-slate-500">
                      {consultant.durationMinutes} minute session
                    </span>

                    <Link
                      href="/consultations/book"
                      className="rounded-lg bg-blue-50 px-4 py-2 text-xs font-bold text-blue-700 transition hover:bg-blue-600 hover:text-white"
                    >
                      Book session →
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Booking history */}
        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-6 py-5 md:px-7">
            <h2 className="text-lg font-bold text-slate-950">
              Booking history
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Review your previous and completed consultations.
            </p>
          </div>

          {currentTime === null ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Checking booking history...
            </div>
          ) : pastBookings.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-slate-500">
                Your completed and previous bookings will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {pastBookings.map((booking) => (
                <div
                  key={booking._id}
                  className="flex flex-col justify-between gap-3 px-6 py-5 sm:flex-row sm:items-center md:px-7"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {getConsultantName(booking)}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {formatDate(booking.startAt, booking.timezone)} ·{" "}
                      {formatTime(booking.startAt, booking.timezone)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <span
                      className={`rounded-full border px-3 py-1.5 text-xs font-bold ${getStatusStyle(booking.bookingStatus)}`}
                    >
                      {formatStatus(booking.bookingStatus)}
                    </span>

                    <span className="text-sm font-bold text-slate-800">
                      {formatPrice(booking.sessionPrice, booking.currency)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Footer */}
        <footer className="mt-10 border-t border-slate-200 py-6 text-center">
          <p className="text-xs text-slate-400">
            CareerPath. Build your future with confidence.
          </p>
        </footer>
      </div>
    </main>
  );
}
