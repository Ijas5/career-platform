
"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import type { ReactNode } from "react";
import type { JSONContent } from "@tiptap/core";
import { apiRequest } from "../../../../lib/api";

interface ResumeData {
  _id: string;
  title: string;
  template: "modern" | "classic";
  summary?: string;
  editorContent?: Record<string, unknown>;
  personalInfo?: {
    fullName?: string;
    email?: string;
    phone?: string;
    location?: string;
    linkedin?: string;
    portfolio?: string;
  };
  education?: {
    institution: string;
    degree: string;
    fieldOfStudy: string;
    startDate: string;
    endDate: string;
    description: string;
  }[];
  experience?: {
    company: string;
    position: string;
    location: string;
    startDate: string;
    endDate: string;
    description: string;
  }[];
  skills?: string[];
  projects?: {
    name: string;
    description: string;
    technologies: string[];
    projectUrl?: string;
  }[];
  certifications?: {
    name: string;
    issuer: string;
    date: string;
  }[];
  achievements?: string[];
}

interface ApiResponse {
  success: boolean;
  message?: string;
  resume: ResumeData;
}

function buildResumeContent(resume: ResumeData): JSONContent {
  const blocks: JSONContent[] = [];
  const info = resume.personalInfo;

  const addHeading = (text: string, level: 1 | 2 | 3) => {
    if (!text) return;

    blocks.push({
      type: "heading",
      attrs: { level },
      content: [{ type: "text", text }],
    });
  };

  const addParagraph = (text: string) => {
    if (!text) return;

    blocks.push({
      type: "paragraph",
      content: [{ type: "text", text }],
    });
  };

  if (info?.fullName) addHeading(info.fullName, 1);

  addParagraph(
    [info?.email, info?.phone, info?.location]
      .filter(Boolean)
      .join(" | ")
  );

  if (info?.linkedin) addParagraph(info.linkedin);
  if (info?.portfolio) addParagraph(info.portfolio);

  if (resume.summary) {
    addHeading("Professional Summary", 2);
    addParagraph(resume.summary);
  }

  if (resume.experience?.length) {
    addHeading("Work Experience", 2);

    resume.experience.forEach((item) => {
      addHeading(`${item.position} - ${item.company}`, 3);
      addParagraph(
        [item.location, item.startDate, item.endDate]
          .filter(Boolean)
          .join(" | ")
      );
      addParagraph(item.description);
    });
  }

  if (resume.education?.length) {
    addHeading("Education", 2);

    resume.education.forEach((item) => {
      addHeading(
        [item.degree, item.fieldOfStudy]
          .filter(Boolean)
          .join(" - ") || item.institution,
        3
      );
      addParagraph(item.institution);
      addParagraph(
        [item.startDate, item.endDate]
          .filter(Boolean)
          .join(" - ")
      );
      addParagraph(item.description);
    });
  }

  if (resume.skills?.length) {
    addHeading("Skills", 2);
    addParagraph(resume.skills.join(", "));
  }

  if (resume.projects?.length) {
    addHeading("Projects", 2);

    resume.projects.forEach((item) => {
      addHeading(item.name, 3);
      addParagraph(item.description);
      addParagraph(item.technologies.join(", "));
      if (item.projectUrl) addParagraph(item.projectUrl);
    });
  }

  if (resume.certifications?.length) {
    addHeading("Certifications", 2);

    resume.certifications.forEach((item) => {
      addParagraph(
        [item.name, item.issuer, item.date]
          .filter(Boolean)
          .join(" - ")
      );
    });
  }

  if (resume.achievements?.length) {
    addHeading("Achievements", 2);
    resume.achievements.forEach(addParagraph);
  }

  return {
    type: "doc",
    content: blocks.length
      ? blocks
      : [
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "No resume content available.",
              },
            ],
          },
        ],
  };
}

function renderNode(node: JSONContent, key: string): ReactNode {
  if (node.type === "text") {
    let content: ReactNode = node.text || "";

    (node.marks || []).forEach((mark, index) => {
      const markKey = `${key}-${index}`;

      switch (mark.type) {
        case "bold":
          content = <strong key={markKey}>{content}</strong>;
          break;
        case "italic":
          content = <em key={markKey}>{content}</em>;
          break;
        case "strike":
          content = <s key={markKey}>{content}</s>;
          break;
        case "underline":
          content = <u key={markKey}>{content}</u>;
          break;
        case "code":
          content = <code key={markKey}>{content}</code>;
          break;
      }
    });

    return content;
  }

  if (node.type === "hardBreak") return <br key={key} />;

  const children = (node.content || []).map((child, index) =>
    renderNode(child, `${key}-${index}`)
  );

  switch (node.type) {
    case "doc":
      return <div key={key}>{children}</div>;

    case "paragraph":
      return <p key={key}>{children.length ? children : <br />}</p>;

    case "heading": {
      const level = Number(node.attrs?.level);

      if (level === 1) return <h1 key={key}>{children}</h1>;
      if (level === 3) return <h3 key={key}>{children}</h3>;
      return <h2 key={key}>{children}</h2>;
    }

    case "bulletList":
      return <ul key={key}>{children}</ul>;

    case "orderedList":
      return <ol key={key}>{children}</ol>;

    case "listItem":
      return <li key={key}>{children}</li>;

    case "blockquote":
      return <blockquote key={key}>{children}</blockquote>;

    case "horizontalRule":
      return <hr key={key} />;

    default:
      return <div key={key}>{children}</div>;
  }
}

function ResumePreviewContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const resumeId = params.id;

  const [resume, setResume] = useState<ResumeData | null>(null);
  const [template, setTemplate] = useState<"modern" | "classic">("modern");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let cancelled = false;

    const loadResume = async () => {
      if (!localStorage.getItem("token")) {
        router.replace("/login");
        return;
      }

      try {
        const data = await apiRequest<ApiResponse>(
          `/resumes/${resumeId}`
        );

        if (cancelled) return;

        setResume(data.resume);
        setTemplate(data.resume.template || "modern");
      } catch (err) {
        if (cancelled) return;

        setError(
          err instanceof Error ? err.message : "Unable to load resume"
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    if (resumeId) loadResume();

    return () => {
      cancelled = true;
    };
  }, [resumeId, router]);

  const handleSaveTemplate = async () => {
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const data = await apiRequest<ApiResponse>(
        `/resumes/${resumeId}`,
        {
          method: "PUT",
          body: JSON.stringify({ template }),
        }
      );

      setResume(data.resume);
      setSuccess("Resume template saved successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save template"
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f5f7fc] text-slate-600">
        <div className="flex items-center gap-3">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          Loading resume preview...
        </div>
      </main>
    );
  }

  if (!resume) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#f5f7fc] p-6">
        <div className="rounded-2xl border border-red-100 bg-white p-8 text-center shadow-sm">
          <p className="font-medium text-red-600">
            {error || "Resume not found"}
          </p>
          <Link
            href="/resumes"
            className="mt-5 inline-flex rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Back to My Resumes
          </Link>
        </div>
      </main>
    );
  }

  const savedContent = resume.editorContent as JSONContent | undefined;

  const content =
    savedContent?.type === "doc" && savedContent.content?.length
      ? savedContent
      : buildResumeContent(resume);

  return (
    <main className="min-h-screen bg-[#f5f7fc] px-4 py-6 text-slate-800 md:px-8 md:py-8">
      <div className="no-print mx-auto mb-8 max-w-5xl">
        <Link
          href={`/resumes/${resumeId}/edit`}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-blue-600"
        >
          <span>←</span> Back to Resume Editor
        </Link>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
              <span className="h-2 w-2 rounded-full bg-blue-600" />
              RESUME BUILDER
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
              Resume Preview
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              Preview and customize your professional resume.
            </p>
            <p className="mt-1 text-sm font-medium text-slate-700">
              {resume.title}
            </p>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
          >
            <span>↓</span>
            Print / Save as PDF
          </button>
        </div>

        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-end gap-4">
            <div className="min-w-[220px] flex-1">
              <label className="mb-2 block text-sm font-semibold text-slate-700">
                Choose Resume Template
              </label>

              <select
                value={template}
                onChange={(e) =>
                  setTemplate(e.target.value as "modern" | "classic")
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
              >
                <option value="modern">Modern Professional</option>
                <option value="classic">ATS Classic</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleSaveTemplate}
              disabled={saving || template === resume.template}
              className="rounded-xl border border-blue-200 bg-blue-50 px-5 py-3 text-sm font-semibold text-blue-700 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Template"}
            </button>
          </div>

          {error && (
            <p role="alert" className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">
              {error}
            </p>
          )}

          {success && (
            <p role="status" className="mt-4 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700">
              {success}
            </p>
          )}
        </section>
      </div>

      <div className="resume-print-area">
        <article
          className={`resume-paper ${
            template === "modern" ? "resume-modern" : "resume-classic"
          }`}
        >
          <div className="resume-content">
            {renderNode(content, "resume-root")}
          </div>
        </article>
      </div>
    </main>
  );
}

export default function ResumePreviewPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#f5f7fc] text-slate-600">
          Loading preview...
        </main>
      }
    >
      <ResumePreviewContent />
    </Suspense>
  );
}
