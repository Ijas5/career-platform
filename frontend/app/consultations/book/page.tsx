
"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiRequest } from "../../../lib/api";

interface Consultant {
  _id: string;
  name: string;
  designation: string;
  expertise: string[];
  bio: string;
  sessionPrice: number;
  currency: string;
  durationMinutes: number;
  timezone: string;
}

interface Slot {
  startAt: string;
  endAt: string;
  localStart: string;
  localEnd: string;
  timezone: string;
}

interface Booking {
  _id: string;
  clientName: string;
  startAt: string;
  endAt: string;
  bookingStatus: string;
  paymentStatus: string;
  sessionPrice: number;
  currency: string;
}

interface ConsultantResponse {
  success: boolean;
  consultants: Consultant[];
}

interface SlotsResponse {
  success: boolean;
  slots: Slot[];
  timezone: string;
}

interface BookingResponse {
  success: boolean;
  message?: string;
  booking: Booking;
}

function getLocalDate(): string {
  const date = new Date();

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function formatPrice(price: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
      maximumFractionDigits: 0,
    }).format(price);
  } catch {
    return `${currency} ${price}`;
  }
}

function formatBookingDate(date: string, timezone: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: timezone || "Asia/Kolkata",
  }).format(new Date(date));
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

export default function ConsultationBookingPage() {
  const router = useRouter();

  const [consultants, setConsultants] = useState<Consultant[]>([]);
  const [consultantId, setConsultantId] = useState("");
  const [date, setDate] = useState("");
  const [today, setToday] = useState("");

  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState("");

  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [agenda, setAgenda] = useState("");

  const [loadingConsultants, setLoadingConsultants] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState("");
  const [successBooking, setSuccessBooking] = useState<Booking | null>(null);

  const selectedConsultant = consultants.find(
    (consultant) => consultant._id === consultantId
  );

  const selectedTime = slots.find(
    (slot) => slot.startAt === selectedSlot
  );

  // Load consultants.
  useEffect(() => {
    let mounted = true;

    async function loadConsultants() {
      const token = localStorage.getItem("token");

      if (!token) {
        router.push("/login");
        return;
      }

      setToday(getLocalDate());
      setDate(getLocalDate());

      try {
        setLoadingConsultants(true);
        setError("");

        const result = await apiRequest<ConsultantResponse>(
          "/consultations/consultants"
        );

        if (!mounted) return;

        setConsultants(result.consultants || []);

        if (result.consultants?.length) {
          setConsultantId(result.consultants[0]._id);
        }
      } catch (err) {
        if (!mounted) return;

        const message =
          err instanceof Error
            ? err.message
            : "Unable to load consultants.";

        setError(message);

        if (
          message.toLowerCase().includes("token") ||
          message.toLowerCase().includes("unauthorized")
        ) {
          localStorage.removeItem("token");
          router.push("/login");
        }
      } finally {
        if (mounted) {
          setLoadingConsultants(false);
        }
      }
    }

    loadConsultants();

    return () => {
      mounted = false;
    };
  }, [router]);

  // Load available slots for the selected consultant and date.
  const loadSlots = useCallback(async () => {
    if (!consultantId || !date) {
      setSlots([]);
      setSelectedSlot("");
      return;
    }

    try {
      setLoadingSlots(true);
      setError("");
      setSlots([]);
      setSelectedSlot("");

      const result = await apiRequest<SlotsResponse>(
        `/consultations/consultants/${consultantId}/slots?date=${encodeURIComponent(date)}`
      );

      setSlots(result.slots || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load available time slots."
      );
    } finally {
      setLoadingSlots(false);
    }
  }, [consultantId, date]);

  useEffect(() => {
    let active = true;

    if (!consultantId || !date) {
      setSlots([]);
      setSelectedSlot("");
      return;
    }

    async function fetchSlots() {
      try {
        setLoadingSlots(true);
        setError("");
        setSlots([]);
        setSelectedSlot("");

        const result = await apiRequest<SlotsResponse>(
          `/consultations/consultants/${consultantId}/slots?date=${encodeURIComponent(date)}`
        );

        if (active) {
          setSlots(result.slots || []);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load available time slots."
          );
        }
      } finally {
        if (active) setLoadingSlots(false);
      }
    }

    fetchSlots();

    return () => {
      active = false;
    };
  }, [consultantId, date]);

  // Create booking.
  async function handleBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!consultantId || !selectedSlot) {
      setError("Please select a consultant and available time slot.");
      return;
    }

    try {
      setSubmitting(true);
      setError("");

      const result = await apiRequest<BookingResponse>(
        "/consultations/bookings",
        {
          method: "POST",
          body: JSON.stringify({
            consultantId,
            startAt: selectedSlot,
            clientName: clientName.trim(),
            clientEmail: clientEmail.trim(),
            clientPhone: clientPhone.trim(),
            agenda: agenda.trim(),
          }),
        }
      );

      if (!result.booking) {
        throw new Error("Booking response was incomplete.");
      }

      setSuccessBooking(result.booking);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Unable to create booking.";

      setError(message);

      // Refresh slots after a conflict so the user sees
      // the latest availability.
      if (message.toLowerCase().includes("booked")) {
        setSelectedSlot("");
        void loadSlots();
      }
    } finally {
      setSubmitting(false);
    }
  }

  function startAnotherBooking() {
    setSuccessBooking(null);
    setClientName("");
    setClientEmail("");
    setClientPhone("");
    setAgenda("");
    setSelectedSlot("");
    setDate(getLocalDate());
    setError("");
  }

  if (loadingConsultants) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" />
          <p className="mt-4 text-sm font-medium text-slate-600">
            Preparing your consultation experience...
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f5f7fc] text-slate-900">

      {/* Top navigation */}
      <nav className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-5 md:px-8">

          <Link href="/dashboard" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-lg font-bold text-white shadow-lg shadow-blue-200">
              C
            </div>

            <div>
              <p className="text-base font-bold tracking-tight text-slate-900">
                CareerPath
              </p>
              <p className="text-[11px] text-slate-500">
                Career growth platform
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-full bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 sm:flex">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Expert consultation
            </div>

            <Link
              href="/dashboard"
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Dashboard
            </Link>
          </div>
        </div>
      </nav>

      <div className="mx-auto max-w-7xl px-5 py-8 md:px-8 md:py-12">

        {/* Page heading */}
        <div className="mb-9">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
            <span>✦</span>
            YOUR NEXT CAREER MOVE STARTS HERE
          </div>

          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <h1 className="max-w-2xl text-3xl font-extrabold tracking-tight text-slate-950 md:text-4xl">
                Book an expert session.
                <span className="block bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                  Move your career forward.
                </span>
              </h1>

              <p className="mt-3 max-w-xl text-sm leading-6 text-slate-500 md:text-base">
                Get personalized advice from experienced professionals.
                Choose your expert, pick a convenient time, and tell us
                what you want to achieve.
              </p>
            </div>

            <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-lg text-emerald-700">
                ✓
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">
                  Secure booking
                </p>
                <p className="text-xs text-slate-500">
                  Flexible expert sessions
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Progress indicator */}
        <div className="mb-7 grid grid-cols-3 gap-2 md:gap-4">
          {[
            { number: "01", title: "Choose expert", subtitle: "Find your match" },
            { number: "02", title: "Pick a time", subtitle: "Select availability" },
            { number: "03", title: "Your details", subtitle: "Complete booking" },
          ].map((step) => (
            <div
              key={step.number}
              className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 md:gap-3 md:p-4"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-xs font-bold text-blue-700">
                {step.number}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-slate-800 md:text-sm">
                  {step.title}
                </p>
                <p className="hidden text-xs text-slate-400 sm:block">
                  {step.subtitle}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Success state */}
        {successBooking ? (
          <section className="mx-auto max-w-2xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-200/50">
            <div className="bg-gradient-to-br from-blue-700 to-indigo-800 px-8 py-10 text-center text-white">
              <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 text-3xl">
                ✓
              </div>

              <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-100">
                Booking created
              </p>

              <h2 className="mt-3 text-3xl font-extrabold">
                You’re one step closer!
              </h2>

              <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-blue-100">
                Your consultation request has been saved. Complete payment
                in the next step to finalize your booking.
              </p>
            </div>

            <div className="p-6 md:p-9">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm text-slate-500">Booking reference</span>
                  <span className="max-w-[190px] truncate font-mono text-xs font-bold text-slate-800">
                    {successBooking._id}
                  </span>
                </div>

                <div className="my-4 border-t border-dashed border-slate-300" />

                <div className="space-y-4">
                  <div className="flex justify-between gap-3">
                    <span className="text-sm text-slate-500">Name</span>
                    <span className="text-right text-sm font-semibold text-slate-900">
                      {successBooking.clientName}
                    </span>
                  </div>

                  <div className="flex justify-between gap-3">
                    <span className="text-sm text-slate-500">Date</span>
                    <span className="text-right text-sm font-semibold text-slate-900">
                      {formatBookingDate(
                        successBooking.startAt,
                        selectedConsultant?.timezone || "Asia/Kolkata"
                      )}
                    </span>
                  </div>

                  <div className="flex justify-between gap-3">
                    <span className="text-sm text-slate-500">Time</span>
                    <span className="text-right text-sm font-semibold text-slate-900">
                      {new Date(successBooking.startAt).toLocaleTimeString(
                        "en-IN",
                        {
                          hour: "2-digit",
                          minute: "2-digit",
                          timeZone: selectedConsultant?.timezone || "Asia/Kolkata",
                        }
                      )}
                    </span>
                  </div>

                  <div className="flex justify-between gap-3">
                    <span className="text-sm text-slate-500">Amount</span>
                    <span className="text-right text-lg font-extrabold text-blue-700">
                      {formatPrice(
                        successBooking.sessionPrice,
                        successBooking.currency
                      )}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <p className="text-sm font-bold text-amber-900">
                  Payment pending
                </p>
                <p className="mt-1 text-xs leading-5 text-amber-800">
                  Your booking is not yet confirmed. Stripe payment will be
                  integrated next.
                </p>
              </div>

              <button
                onClick={startAnotherBooking}
                className="mt-6 w-full rounded-xl bg-blue-600 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-200 transition hover:bg-blue-700"
              >
                Book another consultation
              </button>
            </div>
          </section>
        ) : (
          <div className="grid items-start gap-7 xl:grid-cols-[minmax(0,1fr)_360px]">

            {/* Main form */}
            <form onSubmit={handleBooking} className="space-y-6">

              {/* Error message */}
              {error && (
                <div
                  role="alert"
                  className="flex items-start justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
                >
                  <div className="flex gap-3">
                    <span className="font-bold">!</span>
                    <span>{error}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setError("")}
                    className="font-bold text-red-600"
                    aria-label="Dismiss error"
                  >
                    ×
                  </button>
                </div>
              )}

              {/* Consultant selection */}
              <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-100 px-6 py-5 md:px-7">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 font-bold text-blue-700">
                      01
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-slate-950">
                        Choose your expert
                      </h2>
                      <p className="text-xs text-slate-500">
                        Select the consultant who best matches your goals.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3 p-5 md:p-7">
                  {consultants.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
                      <p className="font-semibold text-slate-800">
                        No consultants available
                      </p>
                      <p className="mt-2 text-sm text-slate-500">
                        Please check again later.
                      </p>
                    </div>
                  ) : (
                    consultants.map((consultant) => {
                      const selected = consultantId === consultant._id;

                      return (
                        <button
                          key={consultant._id}
                          type="button"
                          onClick={() => setConsultantId(consultant._id)}
                          aria-pressed={selected}
                          className={`w-full rounded-2xl border p-4 text-left transition duration-200 md:p-5 ${
                            selected
                              ? "border-blue-500 bg-blue-50/70 ring-2 ring-blue-100"
                              : "border-slate-200 bg-white hover:border-blue-300 hover:bg-slate-50"
                          }`}
                        >
                          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 text-lg font-extrabold text-white shadow-md shadow-blue-100">
                              {getInitials(consultant.name)}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                  <h3 className="font-bold text-slate-950">
                                    {consultant.name}
                                  </h3>
                                  <p className="mt-1 text-xs font-medium text-blue-700">
                                    {consultant.designation}
                                  </p>
                                </div>

                                <div className="flex items-center gap-2">
                                  <span className="text-base font-extrabold text-slate-950">
                                    {formatPrice(
                                      consultant.sessionPrice,
                                      consultant.currency
                                    )}
                                  </span>

                                  <span
                                    className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                                      selected
                                        ? "border-blue-600 bg-blue-600 text-white"
                                        : "border-slate-300 bg-white text-transparent"
                                    }`}
                                  >
                                    ✓
                                  </span>
                                </div>
                              </div>

                              <p className="mt-3 text-sm leading-6 text-slate-600">
                                {consultant.bio}
                              </p>

                              <div className="mt-3 flex flex-wrap gap-2">
                                {consultant.expertise.map((skill) => (
                                  <span
                                    key={skill}
                                    className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600"
                                  >
                                    {skill}
                                  </span>
                                ))}
                              </div>

                              <p className="mt-3 text-xs text-slate-500">
                                {consultant.durationMinutes} minute session
                              </p>
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </section>

              {/* Date and time */}
              <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-100 px-6 py-5 md:px-7">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 font-bold text-indigo-700">
                      02
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-slate-950">
                        Select date and time
                      </h2>
                      <p className="text-xs text-slate-500">
                        Choose a convenient available appointment.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-5 md:p-7">
                  <label
                    htmlFor="bookingDate"
                    className="mb-2 block text-sm font-bold text-slate-800"
                  >
                    Consultation date
                  </label>

                  <div className="relative max-w-sm">
                    <input
                      id="bookingDate"
                      type="date"
                      min={today}
                      value={date}
                      onChange={(event) => setDate(event.target.value)}
                      required
                      className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3.5 text-sm font-medium text-slate-900 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                    />
                  </div>

                  <div className="mb-3 mt-7 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        Available time slots
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        Pick one of the available sessions below.
                      </p>
                    </div>

                    {selectedConsultant && (
                      <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600">
                        {selectedConsultant.timezone}
                      </span>
                    )}
                  </div>

                  {loadingSlots ? (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                      {Array.from({ length: 8 }).map((_, index) => (
                        <div
                          key={index}
                          className="h-12 animate-pulse rounded-xl bg-slate-100"
                        />
                      ))}
                    </div>
                  ) : slots.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-5 py-8 text-center">
                      <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-white text-xl text-slate-500 shadow-sm">
                        ◷
                      </div>
                      <p className="text-sm font-bold text-slate-800">
                        No available slots
                      </p>
                      <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-slate-500">
                        Please choose another date to view available
                        consultation times.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                      {slots.map((slot) => {
                        const active = selectedSlot === slot.startAt;

                        return (
                          <button
                            key={slot.startAt}
                            type="button"
                            onClick={() => setSelectedSlot(slot.startAt)}
                            aria-pressed={active}
                            className={`rounded-xl border px-3 py-3.5 text-sm font-semibold transition ${
                              active
                                ? "border-blue-600 bg-blue-600 text-white shadow-lg shadow-blue-100"
                                : "border-slate-200 bg-white text-slate-700 hover:border-blue-400 hover:bg-blue-50"
                            }`}
                          >
                            {slot.localStart}
                            <span className={`mt-1 block text-[10px] font-normal ${
                              active ? "text-blue-100" : "text-slate-400"
                            }`}>
                              {slot.localEnd}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {selectedTime && (
                    <div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
                      <span className="font-bold">✓</span>
                      Selected: {selectedTime.localStart} – {selectedTime.localEnd}
                    </div>
                  )}
                </div>
              </section>

              {/* Contact details */}
              <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-100 px-6 py-5 md:px-7">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 font-bold text-violet-700">
                      03
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-slate-950">
                        Your details
                      </h2>
                      <p className="text-xs text-slate-500">
                        Tell us how to contact you before the session.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid gap-5 p-5 md:grid-cols-2 md:p-7">
                  <div>
                    <label
                      htmlFor="clientName"
                      className="mb-2 block text-sm font-semibold text-slate-800"
                    >
                      Full name
                    </label>
                    <input
                      id="clientName"
                      type="text"
                      autoComplete="name"
                      value={clientName}
                      onChange={(event) => setClientName(event.target.value)}
                      required
                      minLength={2}
                      maxLength={100}
                      placeholder="Enter your full name"
                      className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="clientEmail"
                      className="mb-2 block text-sm font-semibold text-slate-800"
                    >
                      Email address
                    </label>
                    <input
                      id="clientEmail"
                      type="email"
                      autoComplete="email"
                      value={clientEmail}
                      onChange={(event) => setClientEmail(event.target.value)}
                      required
                      maxLength={150}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label
                      htmlFor="clientPhone"
                      className="mb-2 block text-sm font-semibold text-slate-800"
                    >
                      Phone number
                    </label>
                    <input
                      id="clientPhone"
                      type="tel"
                      autoComplete="tel"
                      value={clientPhone}
                      onChange={(event) => setClientPhone(event.target.value)}
                      required
                      minLength={7}
                      maxLength={25}
                      placeholder="+91 98765 43210"
                      className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label
                      htmlFor="agenda"
                      className="mb-2 block text-sm font-semibold text-slate-800"
                    >
                      What would you like to discuss?
                    </label>
                    <textarea
                      id="agenda"
                      value={agenda}
                      onChange={(event) => setAgenda(event.target.value)}
                      required
                      minLength={10}
                      maxLength={2000}
                      rows={4}
                      placeholder="For example: I need guidance on improving my resume, preparing for technical interviews, or planning my next career move..."
                      className="w-full resize-y rounded-xl border border-slate-300 bg-white px-4 py-3.5 text-sm leading-6 text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                    />
                    <p className="mt-1 text-right text-[11px] text-slate-400">
                      {agenda.length}/2000 characters
                    </p>
                  </div>
                </div>
              </section>

              {/* Submit */}
              <button
                type="submit"
                disabled={
                  submitting ||
                  !consultantId ||
                  !selectedSlot ||
                  consultants.length === 0
                }
                className="group flex w-full items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-700 px-6 py-4 text-sm font-bold text-white shadow-xl shadow-blue-200/70 transition hover:-translate-y-0.5 hover:from-blue-700 hover:to-indigo-800 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
              >
                {submitting ? "Creating your booking..." : "Confirm consultation booking"}
                {!submitting && (
                  <span className="transition group-hover:translate-x-1">
                    →
                  </span>
                )}
              </button>

              <p className="text-center text-xs leading-5 text-slate-400">
                Your booking will be saved as pending payment. You will not
                be charged at this stage.
              </p>
            </form>

            {/* Sticky booking summary */}
            <aside className="space-y-5 xl:sticky xl:top-24">

              <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
                <div className="bg-gradient-to-br from-slate-900 to-slate-800 p-6 text-white">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-200">
                    Your appointment
                  </p>
                  <h2 className="mt-2 text-xl font-bold">
                    Booking summary
                  </h2>
                  <p className="mt-1 text-xs text-slate-300">
                    Review your session details.
                  </p>
                </div>

                <div className="space-y-5 p-6">

                  {selectedConsultant ? (
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 font-bold text-white">
                        {getInitials(selectedConsultant.name)}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {selectedConsultant.name}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {selectedConsultant.designation}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">
                      Select a consultant to see your summary.
                    </p>
                  )}

                  <div className="border-t border-dashed border-slate-200" />

                  <div className="space-y-4">
                    <div className="flex gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                        ▦
                      </div>
                      <div>
                        <p className="text-xs text-slate-400">Date</p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">
                          {date && selectedConsultant
                            ? formatBookingDate(date + "T12:00:00", selectedConsultant.timezone)
                            : "Not selected"}
                        </p>
                      </div>
                    </div>

                    <div className="flex gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
                        ◷
                      </div>
                      <div>
                        <p className="text-xs text-slate-400">Time</p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">
                          {selectedTime
                            ? `${selectedTime.localStart} – ${selectedTime.localEnd}`
                            : "Choose a time slot"}
                        </p>
                        {selectedConsultant && (
                          <p className="mt-1 text-[11px] text-slate-400">
                            {selectedConsultant.timezone}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-700">
                        ◴
                      </div>
                      <div>
                        <p className="text-xs text-slate-400">Duration</p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">
                          {selectedConsultant
                            ? `${selectedConsultant.durationMinutes} minutes`
                            : "Not selected"}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-dashed border-slate-200" />

                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-700">
                        Total amount
                      </p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        Per consultation session
                      </p>
                    </div>

                    <p className="text-2xl font-extrabold tracking-tight text-blue-700">
                      {selectedConsultant
                        ? formatPrice(
                            selectedConsultant.sessionPrice,
                            selectedConsultant.currency
                          )
                        : "—"}
                    </p>
                  </div>

                  <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4">
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-800">
                      <span>✓</span>
                      Secure booking process
                    </div>
                    <p className="mt-1 text-xs leading-5 text-emerald-700">
                      You can review your booking before proceeding to the
                      payment step.
                    </p>
                  </div>
                </div>
              </section>

              <section className="rounded-2xl border border-blue-100 bg-blue-50/70 p-5">
                <div className="flex items-center gap-2">
                  <span className="text-lg text-blue-700">✦</span>
                  <h3 className="text-sm font-bold text-slate-900">
                    Make the most of your session
                  </h3>
                </div>
                <p className="mt-2 text-xs leading-6 text-slate-600">
                  Share your career goals and important questions in advance.
                  This helps your consultant prepare meaningful guidance
                  for your meeting.
                </p>
              </section>
            </aside>
          </div>
        )}

        {/* Footer */}
        <footer className="mt-12 border-t border-slate-200 py-6 text-center">
          <p className="text-xs text-slate-400">
            © {new Date().getFullYear()} CareerPath. Build your future with confidence.
          </p>
        </footer>
      </div>
    </main>
  );
}
