
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiRequest } from "../../lib/api";

interface UserProfile {
  name: string;
  email: string;
  headline?: string;
  location?: string;
  skills?: string[];
  targetRole?: string;
  experience?: string;
  education?: string;
}

interface ProfileResponse {
  success: boolean;
  user: UserProfile;
}

const features = [
  {
    title: "AI Career Assistant",
    description: "Get personalized career guidance and interview preparation with AI.",
    href: "/chat",
    icon: "✦",
    tag: "AI POWERED",
    color: "bg-blue-50 text-blue-600",
  },
  {
    title: "Resume Builder",
    description: "Create professional, ATS-friendly resumes and showcase your skills.",
    href: "/resumes",
    icon: "▤",
    tag: "CAREER TOOLS",
    color: "bg-violet-50 text-violet-600",
  },
  {
    title: "Consultations",
    description: "Connect with experienced career experts and book personal sessions.",
    href: "/consultations",
    icon: "◷",
    tag: "EXPERT GUIDANCE",
    color: "bg-emerald-50 text-emerald-600",
  },
  {
    title: "Resume Matcher",
    description: "Compare your resume with job requirements using machine learning.",
    href: "/resume-match",
    icon: "◎",
    tag: "MACHINE LEARNING",
    color: "bg-orange-50 text-orange-600",
  },
];

function getInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

export default function DashboardPage() {
  const router = useRouter();

  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadProfile = async () => {
      const token = localStorage.getItem("token");

      if (!token) {
        router.replace("/login");
        return;
      }

      try {
        const data = await apiRequest<ProfileResponse>("/users/me");
        setUser(data.user);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Unable to load profile"
        );
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    router.replace("/login");
  };

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f5f7fc] text-slate-800">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" />
          <p className="mt-4 text-sm text-slate-500">
            Preparing your dashboard...
          </p>
        </div>
      </main>
    );
  }

  if (error || !user) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#f5f7fc] text-slate-900">
        <p className="text-red-600">
          {error || "Unable to load your profile"}
        </p>
        <button
          onClick={() => router.push("/login")}
          className="rounded-xl bg-blue-600 px-5 py-2.5 font-semibold text-white hover:bg-blue-700"
        >
          Back to Login
        </button>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f5f7fc] text-slate-900">

      {/* Navigation */}
      <nav className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[76px] max-w-6xl items-center justify-between px-5 md:px-8">
          <Link href="/dashboard" className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-xl font-extrabold text-white shadow-lg shadow-blue-200">
              C
            </div>
            <div>
              <p className="text-lg font-bold tracking-tight text-slate-950">
                CareerPath
              </p>
              <p className="text-[11px] text-slate-500">
                AI-powered career platform
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/profile"
              className="hidden rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 sm:block"
            >
              My Profile
            </Link>

            <button
              onClick={handleLogout}
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-600 hover:text-white"
            >
              Logout
            </button>
          </div>
        </div>
      </nav>

      <div className="mx-auto max-w-6xl px-5 py-9 md:px-8 md:py-12">

        {/* Welcome */}
        <section className="relative mb-9 overflow-hidden rounded-3xl border border-blue-100 bg-gradient-to-br from-blue-50 via-white to-indigo-50 p-7 md:p-10">
          <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-blue-200/40 blur-3xl" />

          <div className="relative flex flex-col justify-between gap-7 md:flex-row md:items-center">
            <div>
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-100/70 px-3 py-1.5 text-xs font-bold text-blue-700">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                YOUR CAREER WORKSPACE
              </div>

              <h1 className="text-3xl font-extrabold tracking-tight text-slate-950 md:text-4xl">
                Welcome back,{" "}
                <span className="text-blue-600">
                  {user.name.split(" ")[0]}
                </span>
              </h1>

              <p className="mt-3 max-w-xl text-sm leading-6 text-slate-600 md:text-base">
                Your next career opportunity starts here. Explore your tools,
                improve your profile and take the next step in your career.
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 text-xl font-bold text-white shadow-lg">
                {getInitials(user.name)}
              </div>
              <div>
                <p className="font-bold text-slate-900">{user.name}</p>
                <p className="mt-1 max-w-[190px] truncate text-xs text-slate-500">
                  {user.email}
                </p>
                <p className="mt-1 text-xs text-blue-600">
                  {user.headline || "CareerPath Member"}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Profile */}
        <section className="mb-10">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600">
                Personal information
              </p>
              <h2 className="mt-1 text-xl font-bold text-slate-950">
                Your Profile
              </h2>
            </div>

            <Link
              href="/profile"
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-600"
            >
              Edit Profile →
            </Link>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
            <div className="grid gap-x-12 gap-y-7 sm:grid-cols-2">
              {[
                { label: "Target Role", value: user.targetRole },
                { label: "Location", value: user.location },
                { label: "Experience", value: user.experience },
                { label: "Education", value: user.education },
              ].map((item) => (
                <div key={item.label}>
                  <p className="text-xs font-medium text-slate-500">
                    {item.label}
                  </p>
                  <p className="mt-2 font-semibold text-slate-900">
                    {item.value || "Not specified"}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-8 border-t border-slate-100 pt-6">
              <p className="mb-3 text-xs font-medium text-slate-500">
                Professional Skills
              </p>

              <div className="flex flex-wrap gap-2">
                {user.skills?.length ? (
                  user.skills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700"
                    >
                      {skill}
                    </span>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">
                    No skills added yet. Update your profile to add skills.
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Career Tools */}
        <section>
          <div className="mb-6">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600">
              Explore the platform
            </p>
            <h2 className="mt-1 text-2xl font-bold text-slate-950">
              Your Career Tools
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Everything you need to prepare, improve and grow professionally.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            {features.map((feature, index) => (
              <Link
                href={feature.href}
                key={feature.title}
                className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-blue-300 hover:shadow-lg"
              >
                <div className="flex items-start justify-between">
                  <div className={`flex h-14 w-14 items-center justify-center rounded-2xl text-2xl font-bold ${feature.color}`}>
                    {feature.icon}
                  </div>
                  <span className="text-xs font-medium text-slate-400">
                    0{index + 1}
                  </span>
                </div>

                <p className="mt-6 text-[10px] font-bold tracking-[0.16em] text-blue-600">
                  {feature.tag}
                </p>

                <h3 className="mt-2 text-xl font-bold text-slate-950 transition group-hover:text-blue-600">
                  {feature.title}
                </h3>

                <p className="mt-3 max-w-md text-sm leading-6 text-slate-500">
                  {feature.description}
                </p>

                <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
                  <span className="text-sm font-semibold text-blue-600">
                    Explore feature
                  </span>
                  <span className="text-lg text-blue-600 transition-transform group-hover:translate-x-2">
                    →
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Footer */}
        <footer className="mt-12 border-t border-slate-200 py-7 text-center">
          <p className="text-xs text-slate-400">
            © {new Date().getFullYear()} CareerPath. Build your future with confidence.
          </p>
        </footer>

      </div>
    </main>
  );
}
