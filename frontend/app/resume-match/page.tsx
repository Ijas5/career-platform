
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiRequest } from "../../lib/api";

interface MatchResult {
  success: boolean;
  matching_score: number;
  text_similarity_score: number;
  skill_coverage_score: number | null;
  matched_skills: string[];
  missing_skills: string[];
  resume_skills: string[];
  job_skills: string[];
  suggestions: string[];
}

export default function ResumeMatcherPage() {
  const router = useRouter();

  const [resume, setResume] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [result, setResult] = useState<MatchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      router.replace("/login");
      return;
    }

    setAuthorized(true);
  }, [router]);

  const handleMatch = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setError("");
    setResult(null);

    if (resume.trim().length < 30 || jobDescription.trim().length < 30) {
      setError("Both fields must contain at least 30 characters.");
      return;
    }

    if (resume.length > 20000 || jobDescription.length > 20000) {
      setError("Each field must contain no more than 20,000 characters.");
      return;
    }

    setLoading(true);

    try {
      const data = await apiRequest<MatchResult>("/ml/match", {
        method: "POST",
        body: JSON.stringify({
          resume_text: resume,
          job_description: jobDescription,
        }),
      });

      setResult(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to analyse your resume. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  if (!authorized) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f5f7fc] text-slate-600">
        <div className="flex items-center gap-3">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          Checking authentication...
        </div>
      </main>
    );
  }

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-800 placeholder:text-slate-400 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100";

  const score = Math.min(100, Math.max(0, result?.matching_score || 0));

  return (
    <main className="min-h-screen bg-[#f5f7fc] px-4 py-8 text-slate-800 md:px-8 md:py-10">
      <div className="mx-auto max-w-6xl">

        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-blue-600"
        >
          <span>←</span> Back to Dashboard
        </Link>

        <header className="mb-8 mt-6">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-blue-700">
            <span className="h-2 w-2 rounded-full bg-blue-600" />
            AI Career Tools
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">
            Resume Matcher
          </h1>

          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500 md:text-base">
            Compare your resume with a job description. Discover matching
            skills, missing requirements and opportunities to improve
            your resume.
          </p>
        </header>

        <form onSubmit={handleMatch}>
          <div className="grid gap-6 md:grid-cols-2">

            {/* Resume Input */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
              <div className="mb-5 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Your Resume
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Paste your resume content here.
                  </p>
                </div>

                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    className="h-5 w-5"
                  >
                    <path d="M7 3.5h7l5 5V20a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z" />
                    <path d="M14 3.5V9h5M9 13h6M9 17h6" />
                  </svg>
                </div>
              </div>

              <textarea
                value={resume}
                onChange={(e) => setResume(e.target.value)}
                placeholder="Example: Full Stack Developer with experience in React, Node.js, Python, MongoDB..."
                rows={14}
                maxLength={20000}
                required
                className={inputClass}
              />

              <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
                <span>Minimum 30 characters</span>
                <span>{resume.length.toLocaleString()}/20,000</span>
              </div>
            </section>

            {/* Job Description Input */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
              <div className="mb-5 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Job Description
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Paste the job description you want to compare.
                  </p>
                </div>

                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    className="h-5 w-5"
                  >
                    <path d="M5 4h14a1 1 0 0 1 1 1v15H4V5a1 1 0 0 1 1-1Z" />
                    <path d="M8 8h8M8 12h8M8 16h5" />
                  </svg>
                </div>
              </div>

              <textarea
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Example: Looking for a developer experienced in React, Node.js, Python, AWS and Docker..."
                rows={14}
                maxLength={20000}
                required
                className={inputClass}
              />

              <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
                <span>Minimum 30 characters</span>
                <span>{jobDescription.length.toLocaleString()}/20,000</span>
              </div>
            </section>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-4">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-7 py-4 font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 md:w-auto"
            >
              {loading ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Analysing your resume...
                </>
              ) : (
                <>
                  Analyse Resume
                  <span>→</span>
                </>
              )}
            </button>

            <p className="text-xs text-slate-400">
              Powered by your Python ML matching service
            </p>
          </div>
        </form>

        {/* Matching Results */}
        {result && (
          <section className="mt-10 space-y-6">

            {/* Overall Score */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-slate-500">
                    OVERALL RESUME MATCHING SCORE
                  </p>

                  <h2 className="mt-3 text-5xl font-bold tracking-tight text-blue-600">
                    {result.matching_score.toFixed(1)}%
                  </h2>

                  <p className="mt-2 text-sm text-slate-500">
                    Based on text similarity and skill coverage
                  </p>
                </div>

                <div className="rounded-2xl bg-blue-50 p-4 text-center">
                  <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
                    Match Result
                  </p>
                  <p className="mt-1 text-lg font-bold text-blue-800">
                    {result.matching_score >= 75
                      ? "Strong Match"
                      : result.matching_score >= 50
                      ? "Moderate Match"
                      : "Needs Improvement"}
                  </p>
                </div>
              </div>

              <div className="mt-6 h-3 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all duration-700"
                  style={{ width: `${score}%` }}
                />
              </div>

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-100 bg-slate-50 p-5">
                  <p className="text-sm font-medium text-slate-500">
                    Text Similarity
                  </p>
                  <p className="mt-2 text-2xl font-bold text-slate-900">
                    {result.text_similarity_score.toFixed(1)}%
                  </p>
                </div>

                <div className="rounded-xl border border-slate-100 bg-slate-50 p-5">
                  <p className="text-sm font-medium text-slate-500">
                    Skill Coverage
                  </p>
                  <p className="mt-2 text-2xl font-bold text-slate-900">
                    {result.skill_coverage_score === null
                      ? "N/A"
                      : `${result.skill_coverage_score.toFixed(1)}%`}
                  </p>
                </div>
              </div>

              <p className="mt-5 text-xs leading-5 text-slate-400">
                This score measures textual similarity and identified skill
                coverage. It is not a prediction of hiring probability.
              </p>
            </div>

            {/* Skill Analysis */}
            <div className="grid gap-6 md:grid-cols-2">

              {/* Matched Skills */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-lg font-bold text-slate-900">
                    Matched Skills
                  </h3>
                  <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
                    {result.matched_skills.length} Found
                  </span>
                </div>

                <p className="mt-1 text-sm text-slate-500">
                  Skills found in both your resume and the job description.
                </p>

                <div className="mt-5 flex flex-wrap gap-2">
                  {result.matched_skills.length > 0 ? (
                    result.matched_skills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-full border border-green-100 bg-green-50 px-3 py-2 text-sm font-medium text-green-700"
                      >
                        ✓ {skill}
                      </span>
                    ))
                  ) : (
                    <p className="text-sm text-slate-400">
                      No matching skills identified.
                    </p>
                  )}
                </div>
              </div>

              {/* Missing Skills */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-lg font-bold text-slate-900">
                    Missing Skills
                  </h3>
                  <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700">
                    {result.missing_skills.length} Missing
                  </span>
                </div>

                <p className="mt-1 text-sm text-slate-500">
                  Skills required by the job but not identified in your resume.
                </p>

                <div className="mt-5 flex flex-wrap gap-2">
                  {result.missing_skills.length > 0 ? (
                    result.missing_skills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-full border border-red-100 bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
                      >
                        {skill}
                      </span>
                    ))
                  ) : (
                    <p className="text-sm text-slate-400">
                      No missing skills identified.
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Recommendations */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  ✦
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    Improvement Suggestions
                  </h3>
                  <p className="text-sm text-slate-500">
                    Recommendations to help improve your resume alignment.
                  </p>
                </div>
              </div>

              {result.suggestions.length > 0 ? (
                <ul className="mt-5 space-y-3">
                  {result.suggestions.map((suggestion, index) => (
                    <li
                      key={index}
                      className="flex gap-3 rounded-xl border border-slate-100 bg-slate-50 p-4 text-sm leading-6 text-slate-700"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-700">
                        {index + 1}
                      </span>
                      {suggestion}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-5 text-sm text-slate-500">
                  No additional suggestions available.
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  setResult(null);
                  setError("");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Analyse Another Resume
              </button>

              <Link
                href="/resumes"
                className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700"
              >
                Open Resume Library →
              </Link>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
