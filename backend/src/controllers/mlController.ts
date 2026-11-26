
import { Response } from "express";
import { AuthRequest } from "../middleware/authMiddleware";
import { matchResumeWithML } from "../services/mlService";

export const matchResume = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const { resume_text, job_description } = req.body ?? {};

    // Validate incoming request
    if (
      typeof resume_text !== "string" ||
      typeof job_description !== "string" ||
      resume_text.trim().length < 30 ||
      job_description.trim().length < 30 ||
      resume_text.length > 20000 ||
      job_description.length > 20000
    ) {
      res.status(400).json({
        success: false,
        message:
          "Resume and job description must each contain 30 to 20,000 characters.",
      });
      return;
    }

    // Call the Python ML service
    const result = await matchResumeWithML({
      resume_text,
      job_description,
    });

    res.status(200).json(result);
  } catch (error) {
    console.error("Resume matching error:", error);

    res.status(503).json({
      success: false,
      message: "Resume matching service is temporarily unavailable.",
    });
  }
};
