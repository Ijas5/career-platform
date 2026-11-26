
export interface ResumeContentInput {
  type: "summary" | "experience" | "project";

  targetRole?: string;
  skills?: string[];
  experience?: string;
  jobDescription?: string;

  company?: string;
  position?: string;
  experienceNotes?: string;

  projectName?: string;
  technologies?: string[];
  projectNotes?: string;
}

export const generateResumeContent = async (
  input: ResumeContentInput
): Promise<string> => {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error("Gemini API key is not configured");
  }

  // Dynamically import the ES module.
  const { GoogleGenAI } = await import("@google/genai");

  const model =
    process.env.GEMINI_MODEL || "gemini-3.8-flash";

  const ai = new GoogleGenAI({ apiKey });

  let prompt = "";

  switch (input.type) {
    case "summary":
      prompt = `
Create a professional resume summary.

Target role: ${input.targetRole || "Not provided"}

Skills:
${(input.skills || []).join(", ")}

Actual experience:
${input.experience || "Not provided"}

Target job description:
${input.jobDescription || "Not provided"}

Requirements:
- Write 3 to 5 concise sentences.
- Use professional resume language.
- Include relevant skills naturally.
- Use only facts supplied by the user.
- Do not invent employers, qualifications, years of experience,
  certifications or achievements.
- Do not add a heading or introductory explanation.
- Return only the summary.
`;
      break;

    case "experience":
      prompt = `
Improve this work experience description for a resume.

Position: ${input.position || ""}
Company: ${input.company || ""}

Existing responsibilities and notes:
${input.experienceNotes || ""}

Requirements:
- Write 3 to 5 clear resume bullet points.
- Begin bullets with strong action verbs.
- Emphasize responsibilities and technical contributions.
- Use only details supplied by the user.
- Never invent metrics, percentages, business outcomes or technologies.
- Do not add unsupported achievements.
- Return only the bullet points.
`;
      break;

    case "project":
      prompt = `
Create a professional project description for a resume.

Project name: ${input.projectName || ""}

Technologies:
${(input.technologies || []).join(", ")}

Project details:
${input.projectNotes || ""}

Requirements:
- Write 2 to 4 concise bullet points.
- Explain the purpose, implementation and technical contribution.
- Include relevant technologies naturally.
- Use only facts provided by the user.
- Do not invent users, performance numbers or business results.
- Return only the bullet points.
`;
      break;

    default:
      throw new Error("Unsupported resume generation type");
  }

  try {
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        temperature: 0.4,
        maxOutputTokens: 700,
        systemInstruction:
          "You are a professional resume-writing assistant. " +
          "Improve clarity and professional presentation without " +
          "inventing or exaggerating the candidate's experience.",
      },
    });

    const generatedText = response.text?.trim();

    if (!generatedText) {
      throw new Error("Gemini returned an empty response");
    }

    return generatedText;
  } catch (error) {
    console.error("Gemini generation failed:", error);
    throw new Error("Unable to generate resume content using AI");
  }
};
