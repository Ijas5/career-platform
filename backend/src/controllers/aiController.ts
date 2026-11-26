
import type { Response } from "express";
import { z } from "zod";

import type { AuthRequest } from "../middleware/authMiddleware";
import { generateResumeContent } from "../services/geminiService";

const aiRequestSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("summary"),
    targetRole: z.string().trim().min(2).max(120),
    skills: z.array(z.string().trim().min(1).max(80)).max(30),
    experience: z.string().max(3000),
    jobDescription: z.string().max(5000).optional(),
  }),

  z.object({
    type: z.literal("experience"),
    position: z.string().trim().min(2).max(150),
    company: z.string().trim().max(200),
    experienceNotes: z.string().trim().min(10).max(3000),
  }),

  z.object({
    type: z.literal("project"),
    projectName: z.string().trim().min(2).max(150),
    technologies: z.array(z.string().trim().min(1).max(80)).max(30),
    projectNotes: z.string().trim().min(10).max(3000),
  }),
]);

export const generateResumeAI = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    if (!req.user?.userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    const parsed = aiRequestSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid AI generation request",
        errors: parsed.error.flatten(),
      });
      return;
    }

    const generatedContent = await generateResumeContent(
      parsed.data
    );

    res.status(200).json({
      success: true,
      type: parsed.data.type,
      generatedContent,
    });
  } catch (error) {
    console.error("AI resume controller error:", error);

    res.status(503).json({
      success: false,
      message:
        "AI generation is temporarily unavailable. Please try again.",
    });
  }
};
