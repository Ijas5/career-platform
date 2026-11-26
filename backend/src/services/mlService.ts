
export interface ResumeMatchInput {
  resume_text: string;
  job_description: string;
}

export interface ResumeMatchResult {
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

const ML_SERVICE_URL =
  process.env.ML_SERVICE_URL || "http://127.0.0.1:8000";

export const matchResumeWithML = async (
  input: ResumeMatchInput
): Promise<ResumeMatchResult> => {
  try {
    const response = await fetch(
      `${ML_SERVICE_URL}/api/ml/match`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(input),
        signal: AbortSignal.timeout(10000),
      }
    );

    if (!response.ok) {
      throw new Error(
        `Python ML service returned status ${response.status}`
      );
    }

    const result =
      (await response.json()) as ResumeMatchResult;

    return result;
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new Error("Python ML service request timed out");
    }

    if (error instanceof Error) {
      throw new Error(
        `ML service error: ${error.message}`
      );
    }

    throw new Error("Unable to communicate with Python ML service");
  }
};
