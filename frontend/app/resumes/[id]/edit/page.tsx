
"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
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
  }[];
  certifications?: {
    name: string;
    issuer: string;
    date: string;
  }[];
  achievements?: string[];
}

interface ResumeResponse {
  success: boolean;
  message?: string;
  resume: ResumeData;
}

function textNode(text: string): JSONContent {
  return { type: "text", text };
}

function paragraph(text: string): JSONContent {
  return {
    type: "paragraph",
    content: text ? [textNode(text)] : [],
  };
}

function heading(text: string, level: 1 | 2 | 3): JSONContent {
  return {
    type: "heading",
    attrs: { level },
    content: [textNode(text)],
  };
}

function buildInitialContent(resume: ResumeData): JSONContent {
  const blocks: JSONContent[] = [];
  const info = resume.personalInfo;

  if (info?.fullName) blocks.push(heading(info.fullName, 1));

  const contact = [
    info?.email,
    info?.phone,
    info?.location,
  ].filter(Boolean).join(" | ");

  if (contact) blocks.push(paragraph(contact));

  if (resume.summary) {
    blocks.push(heading("Professional Summary", 2));
    blocks.push(paragraph(resume.summary));
  }

  if (resume.experience?.length) {
    blocks.push(heading("Work Experience", 2));

    resume.experience.forEach((item) => {
      blocks.push(heading(`${item.position} - ${item.company}`, 3));
      blocks.push(
        paragraph(
          [item.location, item.startDate, item.endDate]
            .filter(Boolean).join(" | ")
        )
      );
      blocks.push(paragraph(item.description));
    });
  }

  if (resume.education?.length) {
    blocks.push(heading("Education", 2));

    resume.education.forEach((item) => {
      blocks.push(
        heading(
          [item.degree, item.fieldOfStudy]
            .filter(Boolean).join(" - ") || item.institution,
          3
        )
      );
      blocks.push(paragraph(item.institution));
      blocks.push(paragraph(item.description));
    });
  }

  if (resume.skills?.length) {
    blocks.push(heading("Skills", 2));
    blocks.push(paragraph(resume.skills.join(", ")));
  }

  if (resume.projects?.length) {
    blocks.push(heading("Projects", 2));

    resume.projects.forEach((item) => {
      blocks.push(heading(item.name, 3));
      blocks.push(paragraph(item.description));
      blocks.push(paragraph(item.technologies.join(", ")));
    });
  }

  if (resume.certifications?.length) {
    blocks.push(heading("Certifications", 2));

    resume.certifications.forEach((item) => {
      blocks.push(
        paragraph(
          [item.name, item.issuer, item.date]
            .filter(Boolean).join(" - ")
        )
      );
    });
  }

  if (resume.achievements?.length) {
    blocks.push(heading("Achievements", 2));
    resume.achievements.forEach((item) => blocks.push(paragraph(item)));
  }

  if (!blocks.length) {
    blocks.push(paragraph("Start editing your resume..."));
  }

  return { type: "doc", content: blocks };
}

function EditResumeContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const resumeId = params.id;

  const [resume, setResume] = useState<ResumeData | null>(null);
  const [title, setTitle] = useState("");
  const [template, setTemplate] = useState<"modern" | "classic">("modern");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const editor = useEditor({
    extensions: [StarterKit],
    content: "<p>Loading resume...</p>",
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: "tiptap",
        spellcheck: "true",
      },
    },
  });

  useEffect(() => {
    let cancelled = false;

    const loadResume = async () => {
      if (!localStorage.getItem("token")) {
        router.replace("/login");
        return;
      }

      try {
        const data = await apiRequest<ResumeResponse>(
          `/resumes/${resumeId}`
        );

        if (cancelled) return;

        setResume(data.resume);
        setTitle(data.resume.title);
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

  useEffect(() => {
    if (!editor || !resume) return;

    const savedContent = resume.editorContent as JSONContent | undefined;

    const hasSavedText = (node: JSONContent): boolean => {
      if (typeof node.text === "string" && node.text.trim()) {
        return true;
      }

      return node.content?.some(hasSavedText) ?? false;
    };

    const content =
      savedContent &&
      savedContent.type === "doc" &&
      hasSavedText(savedContent)
        ? savedContent
        : buildInitialContent(resume);

    editor.commands.setContent(content);
  }, [editor, resume]);

  const handleSave = async () => {
    if (!editor || !resume) return;

    if (!title.trim()) {
      setError("Please enter a resume title.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const data = await apiRequest<ResumeResponse>(
        `/resumes/${resumeId}`,
        {
          method: "PUT",
          body: JSON.stringify({
            title: title.trim(),
            template,
            editorContent: editor.getJSON(),
          }),
        }
      );

      setResume(data.resume);
      setSuccess("Resume saved successfully!");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save resume"
      );
    } finally {
      setSaving(false);
    }
  };

  const toolbarButton = (
    label: string,
    action: () => void,
    active = false
  ) => (
    <button
      type="button"
      onMouseDown={(event) => event.preventDefault()}
      onClick={action}
      aria-pressed={active}
      className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${
        active
          ? "border-blue-300 bg-blue-50 text-blue-700"
          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-blue-700"
      }`}
    >
      {label}
    </button>
  );

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f5f7fc]">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" />
          <p className="text-sm font-medium text-slate-600">
            Loading your resume...
          </p>
        </div>
      </main>
    );
  }

  if (error && !resume) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#f5f7fc] p-6">
        <div className="rounded-2xl border border-red-100 bg-white p-8 text-center shadow-sm">
          <div className="text-3xl">⚠️</div>
          <p className="mt-3 font-semibold text-red-600">{error}</p>
          <Link
            href="/resumes"
            className="mt-5 inline-block rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white"
          >
            Back to My Resumes
          </Link>
        </div>
      </main>
    );
  }

  if (!resume || !editor) return null;

  return (
    <main className="min-h-screen bg-[#f5f7fc] px-4 py-7 text-slate-800 md:px-8 md:py-10">
      <div className="mx-auto max-w-6xl">
        {/* Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/resumes"
            className="text-sm font-semibold text-blue-600 hover:text-blue-700"
          >
            ← Back to My Resumes
          </Link>

          <span className="rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700">
            RESUME EDITOR
          </span>
        </div>

        {/* Header */}
        <header className="my-7 rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 via-white to-indigo-50 p-6 md:p-8">
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-blue-600">
                Resume Management
              </p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">
                Edit Your Resume
              </h1>
              <p className="mt-2 text-sm text-slate-500">
                Customize your content and create a professional resume.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link
                href={`/resumes/${resumeId}/preview`}
                className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
              >
                Preview Resume
              </Link>

              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-md shadow-blue-100 transition hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Changes →"}
              </button>
            </div>
          </div>
        </header>

        {/* Resume settings */}
        <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
          <div className="mb-5">
            <h2 className="text-lg font-bold text-slate-900">
              Resume Settings
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Update the title and choose your resume layout.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">
                Resume Title
              </label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={120}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50"
                placeholder="Resume title"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">
                Resume Template
              </label>
              <select
                value={template}
                onChange={(e) =>
                  setTemplate(e.target.value as "modern" | "classic")
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50"
              >
                <option value="modern">Modern Professional</option>
                <option value="classic">ATS Classic</option>
              </select>
            </div>
          </div>
        </section>

        {/* Editor */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-2 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-bold text-slate-900">
                Resume Content Editor
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Select text and use the toolbar to format your content.
              </p>
            </div>

            <span className="w-fit rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              Rich Text Editor
            </span>
          </div>

          {/* Formatting toolbar */}
          <div className="flex flex-wrap gap-2 border-b border-slate-200 bg-slate-50 p-3">
            {toolbarButton(
              "Bold",
              () => editor.chain().focus().toggleBold().run(),
              editor.isActive("bold")
            )}

            {toolbarButton(
              "Italic",
              () => editor.chain().focus().toggleItalic().run(),
              editor.isActive("italic")
            )}

            {toolbarButton(
              "Heading 1",
              () => editor.chain().focus().toggleHeading({ level: 1 }).run(),
              editor.isActive("heading", { level: 1 })
            )}

            {toolbarButton(
              "Heading 2",
              () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
              editor.isActive("heading", { level: 2 })
            )}

            {toolbarButton(
              "Heading 3",
              () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
              editor.isActive("heading", { level: 3 })
            )}

            {toolbarButton(
              "Bullet List",
              () => editor.chain().focus().toggleBulletList().run(),
              editor.isActive("bulletList")
            )}

            {toolbarButton(
              "Numbered List",
              () => editor.chain().focus().toggleOrderedList().run(),
              editor.isActive("orderedList")
            )}

            {toolbarButton(
              "Undo",
              () => editor.chain().focus().undo().run()
            )}

            {toolbarButton(
              "Redo",
              () => editor.chain().focus().redo().run()
            )}
          </div>

          <div className="min-h-[550px] bg-white p-5 md:p-10">
            <div className="mx-auto min-h-[650px] max-w-3xl rounded-lg border border-slate-100 bg-white p-5 shadow-sm md:p-10">
              <EditorContent editor={editor} />
            </div>
          </div>
        </section>

        <p className="mt-3 text-xs leading-5 text-slate-400">
          Select text before applying formatting. Remember to save your changes
          before leaving the editor.
        </p>

        {error && (
          <p
            role="alert"
            className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            {error}
          </p>
        )}

        {success && (
          <p
            role="status"
            className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
          >
            ✓ {success}
          </p>
        )}

        {/* Bottom actions */}
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Link
            href="/resumes"
            className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
          >
            Back to Resumes
          </Link>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-md shadow-blue-100 transition hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>
    </main>
  );
}

export default function EditResumePage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#f5f7fc] text-slate-600">
          Loading resume editor...
        </main>
      }
    >
      <EditResumeContent />
    </Suspense>
  );
}
