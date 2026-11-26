
"use client";

import { useState } from "react";
import { apiRequest } from "../lib/api";

type AIRequest =
  | {
      type: "summary";
      targetRole: string;
      skills: string[];
      experience: string;
      jobDescription?: string;
    }
  | {
      type: "experience";
      position: string;
      company: string;
      experienceNotes: string;
    }
  | {
      type: "project";
      projectName: string;
      technologies: string[];
      projectNotes: string;
    };

interface AIResponse {
  success: boolean;
  type: string;
  generatedContent: string;
}

interface AITextGeneratorProps {
  request: AIRequest;
  onGenerated: (content: string) => void;
  label?: string;
  disabled?: boolean;
}

export default function AITextGenerator({
  request,
  onGenerated,
  label = "Generate with AI",
  disabled = false,
}: AITextGeneratorProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleGenerate = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await apiRequest<AIResponse>(
        "/ai/resume-content",
        {
          method: "POST",
          body: JSON.stringify(request),
        }
      );

      if (!response.generatedContent) {
        throw new Error("AI returned empty content");
      }

      onGenerated(response.generatedContent);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to generate content"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={handleGenerate}
        disabled={loading || disabled}
        className="inline-flex items-center gap-2 rounded-lg border border-purple-500/50 bg-purple-500/10 px-4 py-2 text-sm font-semibold text-purple-300 transition hover:bg-purple-500/20 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? (
          <>
            <span className="animate-spin">⏳</span>
            Generating...
          </>
        ) : (
          <>
            ✨ {label}
          </>
        )}
      </button>

      {error && (
        <p role="alert" className="mt-2 text-sm text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
