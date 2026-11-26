
"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

import { apiRequest } from "../../../lib/api";
import AITextGenerator from "../../../components/AITextGenerator";

interface EducationItem {
  institution: string;
  degree: string;
  fieldOfStudy: string;
  startDate: string;
  endDate: string;
  description: string;
}

interface ExperienceItem {
  company: string;
  position: string;
  location: string;
  startDate: string;
  endDate: string;
  description: string;
}

interface ProjectItem {
  name: string;
  description: string;
  technologies: string;
  projectUrl: string;
}

interface CertificationItem {
  name: string;
  issuer: string;
  date: string;
}

const emptyEducation: EducationItem = {
  institution: "",
  degree: "",
  fieldOfStudy: "",
  startDate: "",
  endDate: "",
  description: "",
};

const emptyExperience: ExperienceItem = {
  company: "",
  position: "",
  location: "",
  startDate: "",
  endDate: "",
  description: "",
};

const emptyProject: ProjectItem = {
  name: "",
  description: "",
  technologies: "",
  projectUrl: "",
};

const emptyCertification: CertificationItem = {
  name: "",
  issuer: "",
  date: "",
};

export default function CreateResumePage() {
  const router = useRouter();

  const [title, setTitle] = useState("My Professional Resume");
  const [template, setTemplate] = useState<"modern" | "classic">("modern");

  const [targetRole, setTargetRole] = useState("");
  const [jobDescription, setJobDescription] = useState("");

  const [personalInfo, setPersonalInfo] = useState({
    fullName: "",
    email: "",
    phone: "",
    location: "",
    linkedin: "",
    portfolio: "",
  });

  const [summary, setSummary] = useState("");
  const [skills, setSkills] = useState("");
  const [achievements, setAchievements] = useState("");

  const [education, setEducation] = useState<EducationItem[]>([
    { ...emptyEducation },
  ]);

  const [experience, setExperience] = useState<ExperienceItem[]>([
    { ...emptyExperience },
  ]);

  const [projects, setProjects] = useState<ProjectItem[]>([
    { ...emptyProject },
  ]);

  const [certifications, setCertifications] = useState<
    CertificationItem[]
  >([{ ...emptyCertification }]);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const token = localStorage.getItem("token");

    if (!token) {
      router.replace("/login");
      return;
    }

    const storedUser = localStorage.getItem("user");

    if (storedUser) {
      try {
        const user = JSON.parse(storedUser);

        setPersonalInfo((current) => ({
          ...current,
          fullName: user.name || "",
          email: user.email || "",
        }));
      } catch {
        console.error("Unable to read saved user information");
      }
    }
  }, [router]);

  const getSkills = () =>
    skills
      .split(",")
      .map((skill) => skill.trim())
      .filter(Boolean);

  const getTechnologies = (value: string) =>
    value
      .split(",")
      .map((tech) => tech.trim())
      .filter(Boolean);

  const updateEducation = (
    index: number,
    field: keyof EducationItem,
    value: string
  ) => {
    setEducation((current) =>
      current.map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      )
    );
  };

  const updateExperience = (
    index: number,
    field: keyof ExperienceItem,
    value: string
  ) => {
    setExperience((current) =>
      current.map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      )
    );
  };

  const updateProject = (
    index: number,
    field: keyof ProjectItem,
    value: string
  ) => {
    setProjects((current) =>
      current.map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      )
    );
  };

  const updateCertification = (
    index: number,
    field: keyof CertificationItem,
    value: string
  ) => {
    setCertifications((current) =>
      current.map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      )
    );
  };

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50";

  const labelClass =
    "mb-2 block text-sm font-semibold text-slate-700";

  const addButtonClass =
    "mt-4 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-700 transition hover:bg-blue-100";

  const sectionClass =
    "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6";

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (!localStorage.getItem("token")) {
      router.replace("/login");
      return;
    }

    if (!title.trim()) {
      setError("Please enter a resume title.");
      return;
    }

    setSaving(true);

    try {
      const payload = {
        title: title.trim(),
        template,
        personalInfo,
        summary,

        education: education.filter(
          (item) => item.institution || item.degree
        ),

        experience: experience.filter(
          (item) => item.company || item.position
        ),

        skills: getSkills(),

        projects: projects
          .filter((item) => item.name || item.description)
          .map((item) => ({
            name: item.name,
            description: item.description,
            technologies: getTechnologies(item.technologies),
            projectUrl: item.projectUrl,
          })),

        certifications: certifications.filter(
          (item) => item.name || item.issuer
        ),

        achievements: achievements
          .split("\n")
          .map((item) => item.trim())
          .filter(Boolean),
      };

      const data = await apiRequest<{
        success: boolean;
        message: string;
        resume: { _id: string };
      }>("/resumes", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setSuccess(data.message || "Resume created successfully!");

      router.push("/resumes");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create resume."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#f5f7fc] px-4 py-8 text-slate-800 md:px-8 md:py-10">
      <div className="mx-auto max-w-4xl">
        <div className="mb-6 flex items-center justify-between">
          <Link
            href="/resumes"
            className="text-sm font-semibold text-blue-600 hover:text-blue-700"
          >
            ← Back to My Resumes
          </Link>

          <span className="rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
            Resume Builder
          </span>
        </div>

        <header className="mb-8 rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 via-white to-indigo-50 p-6 md:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-blue-600">
            AI Resume Builder
          </p>

          <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">
            Create Your Resume
          </h1>

          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500 md:text-base">
            Build a professional resume, organize your experience,
            and use Gemini AI to improve your content.
          </p>

          <div className="mt-5 flex flex-wrap gap-2">
            {["Personal details", "Work experience", "AI assistance", "ATS templates"].map(
              (item) => (
                <span
                  key={item}
                  className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600"
                >
                  ✓ {item}
                </span>
              )
            )}
          </div>
        </header>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Resume Settings */}
          <section className={sectionClass}>
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-lg">
                ⚙️
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Resume Settings
                </h2>
                <p className="text-xs text-slate-500">
                  Name your resume and choose a design.
                </p>
              </div>
            </div>

            <label className={labelClass}>Resume Title</label>

            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              required
              className={inputClass}
              placeholder="My Professional Resume"
            />

            <label className={`${labelClass} mt-5`}>
              Choose Template
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setTemplate("modern")}
                className={`rounded-xl border p-4 text-left transition ${
                  template === "modern"
                    ? "border-blue-400 bg-blue-50 ring-2 ring-blue-100"
                    : "border-slate-200 hover:border-blue-200"
                }`}
              >
                <div className="mb-3 flex h-20 items-center justify-center rounded-lg bg-white shadow-sm">
                  <div className="w-28 space-y-2">
                    <div className="h-2 w-16 rounded bg-blue-500" />
                    <div className="h-1 w-full rounded bg-slate-200" />
                    <div className="h-1 w-4/5 rounded bg-slate-200" />
                    <div className="h-1 w-full rounded bg-slate-100" />
                  </div>
                </div>
                <p className="font-bold text-slate-800">Modern Professional</p>
                <p className="mt-1 text-xs text-slate-500">
                  Contemporary professional layout
                </p>
              </button>

              <button
                type="button"
                onClick={() => setTemplate("classic")}
                className={`rounded-xl border p-4 text-left transition ${
                  template === "classic"
                    ? "border-blue-400 bg-blue-50 ring-2 ring-blue-100"
                    : "border-slate-200 hover:border-blue-200"
                }`}
              >
                <div className="mb-3 flex h-20 items-center justify-center rounded-lg bg-white shadow-sm">
                  <div className="w-28 space-y-2">
                    <div className="mx-auto h-2 w-16 rounded bg-slate-700" />
                    <div className="h-px w-full bg-slate-300" />
                    <div className="h-1 w-full rounded bg-slate-200" />
                    <div className="h-1 w-4/5 rounded bg-slate-200" />
                  </div>
                </div>
                <p className="font-bold text-slate-800">ATS Classic</p>
                <p className="mt-1 text-xs text-slate-500">
                  Simple, traditional resume layout
                </p>
              </button>
            </div>
          </section>

          {/* Personal Information */}
          <section className={sectionClass}>
            <SectionHeading number="01" title="Personal Information" subtitle="Add your contact and professional details." />

            <div className="grid gap-4 md:grid-cols-2">
              {(
                [
                  ["fullName", "Full Name"],
                  ["email", "Email"],
                  ["phone", "Phone"],
                  ["location", "Location"],
                  ["linkedin", "LinkedIn URL"],
                  ["portfolio", "Portfolio URL"],
                ] as const
              ).map(([field, label]) => (
                <div key={field}>
                  <label className={labelClass}>{label}</label>
                  <input
                    type={field === "email" ? "email" : "text"}
                    value={personalInfo[field]}
                    onChange={(e) =>
                      setPersonalInfo((current) => ({
                        ...current,
                        [field]: e.target.value,
                      }))
                    }
                    maxLength={300}
                    className={inputClass}
                    placeholder={label}
                  />
                </div>
              ))}
            </div>
          </section>

          {/* Professional Summary */}
          <section className={sectionClass}>
            <SectionHeading number="02" title="Professional Summary" subtitle="Introduce yourself and tailor your profile to a target role." />

            <label className={labelClass}>Target Job Role</label>
            <input
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              maxLength={120}
              className={inputClass}
              placeholder="Example: Full Stack Developer"
            />

            <label className={`${labelClass} mt-4`}>
              Target Job Description (optional)
            </label>
            <textarea
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              rows={3}
              maxLength={5000}
              className={inputClass}
              placeholder="Paste the job requirements to tailor your summary..."
            />

            <label className={`${labelClass} mt-4`}>
              Professional Summary
            </label>
            <textarea
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              rows={5}
              maxLength={5000}
              className={inputClass}
              placeholder="Write your professional summary or generate one using AI..."
            />

            <AITextGenerator
              label="Generate Professional Summary"
              disabled={targetRole.trim().length < 2}
              request={{
                type: "summary",
                targetRole,
                skills: getSkills(),
                experience: experience
                  .map((item) =>
                    [
                      item.position,
                      item.company,
                      item.description,
                    ]
                      .filter(Boolean)
                      .join(" - ")
                  )
                  .filter(Boolean)
                  .join("\n")
                  .slice(0, 3000),
                jobDescription,
              }}
              onGenerated={setSummary}
            />

            <p className="mt-2 text-xs text-slate-500">
              Enter a target role and add relevant skills before generating.
            </p>
          </section>

          {/* Education */}
          <section className={sectionClass}>
            <SectionHeading number="03" title="Education" subtitle="Add your academic qualifications." />

            {education.map((item, index) => (
              <div
                key={index}
                className="mb-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
              >
                <ItemHeading
                  title={`Education ${index + 1}`}
                  onRemove={
                    education.length > 1
                      ? () =>
                          setEducation((current) =>
                            current.filter((_, i) => i !== index)
                          )
                      : undefined
                  }
                />

                <div className="grid gap-4 md:grid-cols-2">
                  {(
                    [
                      ["institution", "Institution"],
                      ["degree", "Degree"],
                      ["fieldOfStudy", "Field of Study"],
                      ["startDate", "Start Date"],
                      ["endDate", "End Date"],
                    ] as const
                  ).map(([field, label]) => (
                    <div key={field}>
                      <label className={labelClass}>{label}</label>
                      <input
                        value={item[field]}
                        onChange={(e) =>
                          updateEducation(index, field, e.target.value)
                        }
                        className={inputClass}
                        placeholder={label}
                      />
                    </div>
                  ))}
                </div>

                <label className={`${labelClass} mt-4`}>
                  Description
                </label>
                <textarea
                  rows={3}
                  value={item.description}
                  onChange={(e) =>
                    updateEducation(index, "description", e.target.value)
                  }
                  className={inputClass}
                  placeholder="Education details"
                />
              </div>
            ))}

            <button
              type="button"
              onClick={() =>
                setEducation((current) => [
                  ...current,
                  { ...emptyEducation },
                ])
              }
              className={addButtonClass}
            >
              + Add Education
            </button>
          </section>

          {/* Work Experience */}
          <section className={sectionClass}>
            <SectionHeading number="04" title="Work Experience" subtitle="Highlight your responsibilities and achievements." />

            {experience.map((item, index) => (
              <div
                key={index}
                className="mb-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
              >
                <ItemHeading
                  title={`Experience ${index + 1}`}
                  onRemove={
                    experience.length > 1
                      ? () =>
                          setExperience((current) =>
                            current.filter((_, i) => i !== index)
                          )
                      : undefined
                  }
                />

                <div className="grid gap-4 md:grid-cols-2">
                  {(
                    [
                      ["company", "Company"],
                      ["position", "Position"],
                      ["location", "Location"],
                      ["startDate", "Start Date"],
                      ["endDate", "End Date"],
                    ] as const
                  ).map(([field, label]) => (
                    <div key={field}>
                      <label className={labelClass}>{label}</label>
                      <input
                        value={item[field]}
                        onChange={(e) =>
                          updateExperience(index, field, e.target.value)
                        }
                        className={inputClass}
                        placeholder={label}
                      />
                    </div>
                  ))}
                </div>

                <label className={`${labelClass} mt-4`}>
                  Responsibilities and Work Notes
                </label>
                <textarea
                  rows={4}
                  value={item.description}
                  onChange={(e) =>
                    updateExperience(index, "description", e.target.value)
                  }
                  className={inputClass}
                  placeholder="Describe your responsibilities and actual contributions..."
                />

                <AITextGenerator
                  label="Improve Experience with AI"
                  disabled={
                    item.position.trim().length < 2 ||
                    item.description.trim().length < 10
                  }
                  request={{
                    type: "experience",
                    position: item.position,
                    company: item.company,
                    experienceNotes: item.description,
                  }}
                  onGenerated={(content) =>
                    updateExperience(index, "description", content)
                  }
                />

                <p className="mt-2 text-xs text-slate-500">
                  Add your role and at least 10 characters of work notes before generating.
                </p>
              </div>
            ))}

            <button
              type="button"
              onClick={() =>
                setExperience((current) => [
                  ...current,
                  { ...emptyExperience },
                ])
              }
              className={addButtonClass}
            >
              + Add Experience
            </button>
          </section>

          {/* Skills */}
          <section className={sectionClass}>
            <SectionHeading number="05" title="Skills" subtitle="List your technical and professional skills." />

            <textarea
              value={skills}
              onChange={(e) => setSkills(e.target.value)}
              rows={3}
              className={inputClass}
              placeholder="React, Node.js, Python, MongoDB, TypeScript"
            />

            <p className="mt-2 text-xs text-slate-500">
              Separate skills using commas.
            </p>
          </section>

          {/* Projects */}
          <section className={sectionClass}>
            <SectionHeading number="06" title="Projects" subtitle="Showcase projects and technologies you have worked with." />

            {projects.map((item, index) => (
              <div
                key={index}
                className="mb-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
              >
                <ItemHeading
                  title={`Project ${index + 1}`}
                  onRemove={
                    projects.length > 1
                      ? () =>
                          setProjects((current) =>
                            current.filter((_, i) => i !== index)
                          )
                      : undefined
                  }
                />

                <label className={labelClass}>Project Name</label>
                <input
                  value={item.name}
                  onChange={(e) =>
                    updateProject(index, "name", e.target.value)
                  }
                  className={inputClass}
                  placeholder="Project name"
                />

                <label className={`${labelClass} mt-4`}>
                  Project Notes and Description
                </label>
                <textarea
                  rows={3}
                  value={item.description}
                  onChange={(e) =>
                    updateProject(index, "description", e.target.value)
                  }
                  className={inputClass}
                  placeholder="Explain what the project does and what you implemented..."
                />

                <label className={`${labelClass} mt-4`}>
                  Technologies
                </label>
                <input
                  value={item.technologies}
                  onChange={(e) =>
                    updateProject(index, "technologies", e.target.value)
                  }
                  className={inputClass}
                  placeholder="React, Node.js, MongoDB"
                />

                <label className={`${labelClass} mt-4`}>
                  Project URL
                </label>
                <input
                  value={item.projectUrl}
                  onChange={(e) =>
                    updateProject(index, "projectUrl", e.target.value)
                  }
                  className={inputClass}
                  placeholder="https://github.com/..."
                />

                <AITextGenerator
                  label="Generate Project Description"
                  disabled={
                    item.name.trim().length < 2 ||
                    item.description.trim().length < 10
                  }
                  request={{
                    type: "project",
                    projectName: item.name,
                    technologies: getTechnologies(item.technologies),
                    projectNotes: item.description,
                  }}
                  onGenerated={(content) =>
                    updateProject(index, "description", content)
                  }
                />

                <p className="mt-2 text-xs text-slate-500">
                  Enter a project name and at least 10 characters of notes.
                </p>
              </div>
            ))}

            <button
              type="button"
              onClick={() =>
                setProjects((current) => [
                  ...current,
                  { ...emptyProject },
                ])
              }
              className={addButtonClass}
            >
              + Add Project
            </button>
          </section>

          {/* Certifications */}
          <section className={sectionClass}>
            <SectionHeading number="07" title="Certifications" subtitle="Add relevant certifications and professional training." />

            {certifications.map((item, index) => (
              <div
                key={index}
                className="mb-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
              >
                <ItemHeading
                  title={`Certification ${index + 1}`}
                  onRemove={
                    certifications.length > 1
                      ? () =>
                          setCertifications((current) =>
                            current.filter((_, i) => i !== index)
                          )
                      : undefined
                  }
                />

                <div className="grid gap-4 md:grid-cols-2">
                  {(
                    [
                      ["name", "Certification Name"],
                      ["issuer", "Issuing Organization"],
                      ["date", "Date"],
                    ] as const
                  ).map(([field, label]) => (
                    <div key={field}>
                      <label className={labelClass}>{label}</label>
                      <input
                        value={item[field]}
                        onChange={(e) =>
                          updateCertification(index, field, e.target.value)
                        }
                        className={inputClass}
                        placeholder={label}
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={() =>
                setCertifications((current) => [
                  ...current,
                  { ...emptyCertification },
                ])
              }
              className={addButtonClass}
            >
              + Add Certification
            </button>
          </section>

          {/* Achievements */}
          <section className={sectionClass}>
            <SectionHeading number="08" title="Achievements" subtitle="Include awards, milestones and notable accomplishments." />

            <textarea
              value={achievements}
              onChange={(e) => setAchievements(e.target.value)}
              rows={4}
              className={inputClass}
              placeholder="Enter one achievement per line..."
            />
          </section>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              {error}
            </p>
          )}

          {success && (
            <p
              role="status"
              className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
            >
              {success}
            </p>
          )}

          {/* Form actions */}
          <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap justify-end gap-3 border-t border-slate-200 bg-white/95 px-4 py-4 backdrop-blur md:-mx-8 md:px-8">
            <Link
              href="/resumes"
              className="rounded-xl border border-slate-200 px-6 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              Cancel
            </Link>

            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-blue-600 px-8 py-3 text-sm font-semibold text-white shadow-md shadow-blue-100 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Saving Resume..." : "Save Resume →"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}

function SectionHeading({
  number,
  title,
  subtitle,
}: {
  number: string;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="mb-6 flex items-start gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-xs font-bold text-blue-700">
        {number}
      </div>
      <div>
        <h2 className="text-lg font-bold text-slate-900">{title}</h2>
        <p className="mt-1 text-xs leading-5 text-slate-500">{subtitle}</p>
      </div>
    </div>
  );
}

function ItemHeading({
  title,
  onRemove,
}: {
  title: string;
  onRemove?: () => void;
}) {
  return (
    <div className="mb-4 flex items-center justify-between">
      <h3 className="text-sm font-bold text-slate-800">{title}</h3>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          className="rounded-lg px-3 py-1.5 text-xs font-semibold text-red-500 transition hover:bg-red-50"
        >
          Remove
        </button>
      )}
    </div>
  );
}
