
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiRequest } from "../../lib/api";

interface Resume {
  _id: string;
  title: string;
  template: "modern" | "classic";
  summary?: string;
  personalInfo?: {
    fullName?: string;
  };
  updatedAt: string;
}

interface ResumeResponse {
  success: boolean;
  resumes: Resume[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export default function ResumesPage() {
  const router = useRouter();

  const [resumes, setResumes] = useState<Resume[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [template, setTemplate] = useState("");
  const [page, setPage] = useState(1);

  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const loadResumes = useCallback(async () => {
    if (!localStorage.getItem("token")) {
      router.replace("/login");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "6",
        sortBy: "updatedAt",
        order: "desc",
      });

      if (search) params.set("search", search);
      if (template) params.set("template", template);

      const data = await apiRequest<ResumeResponse>(
        `/resumes?${params.toString()}`
      );

      setResumes(data.resumes);
      setTotalPages(Math.max(1, data.pagination.totalPages));
      setTotal(data.pagination.total);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load resumes"
      );
    } finally {
      setLoading(false);
    }
  }, [page, search, template, router]);

  useEffect(() => {
    loadResumes();
  }, [loadResumes]);

  const handleSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const handleDelete = async (id: string) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this resume?"
    );

    if (!confirmed) return;

    try {
      await apiRequest(`/resumes/${id}`, {
        method: "DELETE",
      });

      await loadResumes();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete resume"
      );
    }
  };

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  return (
    <main className="min-h-screen bg-[#f5f7fc] text-slate-800">
      {/* Top navigation */}
      <nav className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 px-5 py-4 backdrop-blur md:px-10">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <Link href="/dashboard" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-xl text-white shadow-md shadow-blue-100">
              ✦
            </div>
            <div>
              <p className="font-bold tracking-tight text-slate-900">
                CareerPath
              </p>
              <p className="text-[11px] text-slate-500">
                Career development platform
              </p>
            </div>
          </Link>

          <Link
            href="/dashboard"
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
          >
            ← Dashboard
          </Link>
        </div>
      </nav>

      <div className="mx-auto max-w-7xl px-5 py-8 md:px-10 md:py-10">
        {/* Page heading */}
        <header className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
              <span>📄</span>
              RESUME MANAGEMENT
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">
              My Resumes
            </h1>

            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500 md:text-base">
              Create, customize and manage professional resumes that help you
              stand out to employers.
            </p>
          </div>

          <Link
            href="/resumes/create"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-200 transition hover:-translate-y-0.5 hover:shadow-xl"
          >
            <span className="text-lg">＋</span>
            Create New Resume
          </Link>
        </header>

        {/* Overview cards */}
        <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">
                  Total Resumes
                </p>
                <h2 className="mt-2 text-3xl font-bold text-slate-900">
                  {total}
                </h2>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-2xl">
                📄
              </div>
            </div>
            <p className="mt-3 text-xs text-slate-400">
              Your saved professional profiles
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">
                  Modern Templates
                </p>
                <h2 className="mt-2 text-3xl font-bold text-slate-900">
                  {resumes.filter((r) => r.template === "modern").length}
                </h2>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-2xl">
                ✨
              </div>
            </div>
            <p className="mt-3 text-xs text-slate-400">
              Modern designs on this page
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:col-span-2 lg:col-span-1">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">
                  Classic Templates
                </p>
                <h2 className="mt-2 text-3xl font-bold text-slate-900">
                  {resumes.filter((r) => r.template === "classic").length}
                </h2>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-2xl">
                📋
              </div>
            </div>
            <p className="mt-3 text-xs text-slate-400">
              Classic designs on this page
            </p>
          </div>
        </section>

        {/* Resume library */}
        <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 p-5 md:p-6">
            <div className="flex flex-col justify-between gap-2 md:flex-row md:items-center">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Your Resume Library
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Manage and update your saved resumes.
                </p>
              </div>

              <span className="w-fit rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
                {total} {total === 1 ? "resume" : "resumes"} found
              </span>
            </div>

            <form
              onSubmit={handleSearch}
              className="mt-5 flex flex-col gap-3 md:flex-row"
            >
              <div className="relative flex-1">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                  ⌕
                </span>
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search by resume title..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50"
                />
              </div>

              <select
                value={template}
                onChange={(e) => {
                  setTemplate(e.target.value);
                  setPage(1);
                }}
                className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50"
              >
                <option value="">All templates</option>
                <option value="modern">Modern</option>
                <option value="classic">Classic</option>
              </select>

              <button
                type="submit"
                className="rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
              >
                Search
              </button>
            </form>
          </div>

          <div className="p-5 md:p-6">
            {error && (
              <div
                role="alert"
                className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
              >
                <p>{error}</p>
                <button
                  onClick={() => setError("")}
                  className="font-bold"
                  aria-label="Dismiss error"
                >
                  ×
                </button>
              </div>
            )}

            {loading ? (
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {[1, 2, 3].map((item) => (
                  <div
                    key={item}
                    className="animate-pulse rounded-2xl border border-slate-200 p-5"
                  >
                    <div className="h-28 rounded-xl bg-slate-100" />
                    <div className="mt-5 h-4 w-2/3 rounded bg-slate-100" />
                    <div className="mt-3 h-3 w-1/2 rounded bg-slate-100" />
                    <div className="mt-6 h-9 rounded-lg bg-slate-100" />
                  </div>
                ))}
              </div>
            ) : resumes.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-blue-50 text-4xl">
                  📄
                </div>

                <h3 className="mt-5 text-xl font-bold text-slate-900">
                  {search || template
                    ? "No matching resumes found"
                    : "Your resume library is empty"}
                </h3>

                <p className="mt-2 max-w-sm text-sm leading-6 text-slate-500">
                  {search || template
                    ? "Try changing your search or template filter."
                    : "Create your first professional resume and start building your career profile."}
                </p>

                {search || template ? (
                  <button
                    onClick={() => {
                      setSearchInput("");
                      setSearch("");
                      setTemplate("");
                      setPage(1);
                    }}
                    className="mt-6 rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
                  >
                    Clear filters
                  </button>
                ) : (
                  <Link
                    href="/resumes/create"
                    className="mt-6 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-md shadow-blue-100 transition hover:bg-blue-700"
                  >
                    ＋ Create Your First Resume
                  </Link>
                )}
              </div>
            ) : (
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {resumes.map((resume) => (
                  <article
                    key={resume._id}
                    className="group overflow-hidden rounded-2xl border border-slate-200 bg-white transition duration-200 hover:-translate-y-1 hover:border-blue-200 hover:shadow-xl hover:shadow-blue-50"
                  >
                    {/* Resume visual preview */}
                    <div className="relative flex h-36 items-center justify-center overflow-hidden bg-gradient-to-br from-slate-50 to-blue-50">
                      <div className="relative h-[105px] w-[145px] rounded-md border border-slate-200 bg-white p-3 shadow-md transition duration-300 group-hover:-translate-y-1">
                        <div className="flex gap-2">
                          <div className="h-5 w-5 rounded-full bg-blue-100" />
                          <div className="flex-1 pt-0.5">
                            <div className="h-1.5 w-16 rounded bg-slate-300" />
                            <div className="mt-1 h-1 w-10 rounded bg-slate-200" />
                          </div>
                        </div>
                        <div className="mt-3 h-1 w-full rounded bg-blue-100" />
                        <div className="mt-2 h-1 w-4/5 rounded bg-slate-200" />
                        <div className="mt-1.5 h-1 w-full rounded bg-slate-100" />
                        <div className="mt-1.5 h-1 w-3/4 rounded bg-slate-100" />
                        <div className="mt-3 h-1 w-1/3 rounded bg-blue-200" />
                        <div className="mt-2 h-1 w-full rounded bg-slate-100" />
                        <div className="mt-1.5 h-1 w-2/3 rounded bg-slate-100" />
                      </div>

                      <span
                        className={`absolute right-3 top-3 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${
                          resume.template === "modern"
                            ? "bg-blue-100 text-blue-700"
                            : "bg-emerald-100 text-emerald-700"
                        }`}
                      >
                        {resume.template}
                      </span>
                    </div>

                    <div className="p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="truncate text-base font-bold text-slate-900">
                            {resume.title}
                          </h3>
                          <p className="mt-1 text-xs font-medium text-slate-500">
                            {resume.personalInfo?.fullName ||
                              "Name not added"}
                          </p>
                        </div>
                        <span className="text-xl">📄</span>
                      </div>

                      <p className="mt-4 line-clamp-2 min-h-10 text-xs leading-5 text-slate-500">
                        {resume.summary ||
                          "No professional summary added yet. Edit this resume to add your career summary."}
                      </p>

                      <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-4 text-xs text-slate-400">
                        <span>◷</span>
                        Last updated {formatDate(resume.updatedAt)}
                      </div>

                      <div className="mt-4 flex gap-2">
                        <Link
                          href={`/resumes/${resume._id}/edit`}
                          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
                        >
                          ✎ Edit Resume
                        </Link>

                        <button
                          type="button"
                          onClick={() => handleDelete(resume._id)}
                          title="Delete resume"
                          aria-label={`Delete ${resume.title}`}
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-red-100 bg-red-50 text-red-500 transition hover:border-red-200 hover:bg-red-100"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}

            {/* Pagination */}
            {!loading && totalPages > 1 && (
              <div className="mt-8 flex flex-col items-center justify-between gap-4 border-t border-slate-100 pt-6 sm:flex-row">
                <p className="text-xs text-slate-500">
                  Page <span className="font-bold text-slate-800">{page}</span>{" "}
                  of{" "}
                  <span className="font-bold text-slate-800">
                    {totalPages}
                  </span>
                </p>

                <div className="flex items-center gap-2">
                  <button
                    disabled={page <= 1}
                    onClick={() => setPage((current) => current - 1)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    ← Previous
                  </button>

                  <button
                    disabled={page >= totalPages}
                    onClick={() => setPage((current) => current + 1)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Next →
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Helpful footer */}
        <div className="mt-6 flex flex-col items-center justify-between gap-2 text-xs text-slate-400 sm:flex-row">
          <p>CareerPath · Build a resume that moves your career forward.</p>
          <Link
            href="/resume-match"
            className="font-semibold text-blue-600 hover:text-blue-700"
          >
            Try Resume Matcher →
          </Link>
        </div>
      </div>
    </main>
  );
}
