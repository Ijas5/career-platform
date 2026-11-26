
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
  message?: string;
}

export default function ProfilePage() {
  const router = useRouter();

  const [form, setForm] = useState({
    headline: "",
    location: "",
    targetRole: "",
    skills: "",
    experience: "",
    education: "",
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const loadProfile = async () => {
      if (!localStorage.getItem("token")) {
        router.replace("/login");
        return;
      }

      try {
        const data = await apiRequest<ProfileResponse>("/users/me");
        const user = data.user;

        setForm({
          headline: user.headline || "",
          location: user.location || "",
          targetRole: user.targetRole || "",
          skills: user.skills?.join(", ") || "",
          experience: user.experience || "",
          education: user.education || "",
        });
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

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);

    try {
      const payload = {
        headline: form.headline,
        location: form.location,
        targetRole: form.targetRole,
        skills: form.skills
          .split(",")
          .map((skill) => skill.trim())
          .filter(Boolean),
        experience: form.experience,
        education: form.education,
      };

      const data = await apiRequest<ProfileResponse>("/users/me", {
        method: "PATCH",
        body: JSON.stringify(payload),
      });

      setSuccess(data.message || "Profile updated successfully!");

      setTimeout(() => router.push("/dashboard"), 1000);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update profile"
      );
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none focus:border-blue-500";

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        Loading profile...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-10 text-white">
      <div className="mx-auto max-w-2xl">

        <div className="mb-8">
          <Link
            href="/dashboard"
            className="text-sm text-blue-400 hover:underline"
          >
            ← Back to Dashboard
          </Link>

          <h1 className="mt-5 text-3xl font-bold">
            Edit Your Profile
          </h1>

          <p className="mt-2 text-slate-400">
            Add your professional information to improve your AI career recommendations.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900 p-6"
        >
          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Professional Headline
            </label>
            <input
              name="headline"
              value={form.headline}
              onChange={handleChange}
              placeholder="Full Stack Developer"
              maxLength={120}
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Location
            </label>
            <input
              name="location"
              value={form.location}
              onChange={handleChange}
              placeholder="Kozhikode, Kerala"
              maxLength={100}
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Target Job Role
            </label>
            <input
              name="targetRole"
              value={form.targetRole}
              onChange={handleChange}
              placeholder="Senior Full Stack Developer"
              maxLength={100}
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Skills
            </label>
            <input
              name="skills"
              value={form.skills}
              onChange={handleChange}
              placeholder="React, Node.js, Python, MongoDB"
              className={inputClass}
            />
            <p className="mt-1 text-xs text-slate-500">
              Separate skills with commas.
            </p>
          </div>

          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Experience
            </label>
            <textarea
              name="experience"
              value={form.experience}
              onChange={handleChange}
              placeholder="Describe your professional experience..."
              rows={4}
              maxLength={2000}
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Education
            </label>
            <textarea
              name="education"
              value={form.education}
              onChange={handleChange}
              placeholder="B.Tech in Computer Science..."
              rows={3}
              maxLength={2000}
              className={inputClass}
            />
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-400">
              {error}
            </p>
          )}

          {success && (
            <p role="status" className="text-sm text-green-400">
              {success}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-lg bg-blue-600 py-3 font-semibold text-white transition hover:bg-blue-500 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Profile"}
          </button>
        </form>
      </div>
    </main>
  );
}

