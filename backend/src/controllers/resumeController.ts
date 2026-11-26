
import mongoose from "mongoose";
import type { Response } from "express";
import { z } from "zod";

import Resume from "../models/Resume";
import type { AuthRequest } from "../middleware/authMiddleware";

// Validation schemas

const personalInfoSchema = z.object({
  fullName: z.string().max(150).optional(),
  email: z.string().email().or(z.literal("")).optional(),
  phone: z.string().max(30).optional(),
  location: z.string().max(150).optional(),
  linkedin: z.string().max(300).optional(),
  portfolio: z.string().max(300).optional(),
});

const educationSchema = z.object({
  institution: z.string().max(200).optional(),
  degree: z.string().max(150).optional(),
  fieldOfStudy: z.string().max(150).optional(),
  startDate: z.string().max(30).optional(),
  endDate: z.string().max(30).optional(),
  description: z.string().max(2000).optional(),
});

const experienceSchema = z.object({
  company: z.string().max(200).optional(),
  position: z.string().max(150).optional(),
  location: z.string().max(150).optional(),
  startDate: z.string().max(30).optional(),
  endDate: z.string().max(30).optional(),
  description: z.string().max(3000).optional(),
});

const projectSchema = z.object({
  name: z.string().max(150).optional(),
  description: z.string().max(2000).optional(),
  technologies: z.array(z.string().max(80)).max(30).optional(),
  projectUrl: z.string().max(300).optional(),
});

const certificationSchema = z.object({
  name: z.string().max(150).optional(),
  issuer: z.string().max(150).optional(),
  date: z.string().max(30).optional(),
});

const resumeSchema = z.object({
  title: z.string().trim().min(1).max(120),
  template: z.enum(["modern", "classic"]).optional(),
  personalInfo: personalInfoSchema.optional(),
  summary: z.string().max(5000).optional(),
  education: z.array(educationSchema).max(20).optional(),
  experience: z.array(experienceSchema).max(20).optional(),
  skills: z.array(z.string().trim().min(1).max(80)).max(100).optional(),
  projects: z.array(projectSchema).max(30).optional(),
  certifications: z.array(certificationSchema).max(30).optional(),
  achievements: z.array(z.string().max(500)).max(50).optional(),
  editorContent: z.record(z.string(), z.unknown()).optional(),

});

const updateResumeSchema = resumeSchema.partial();

// Authenticated user ID validation

function getUserId(req: AuthRequest): string | null {
  const userId = req.user?.userId;

  if (!userId || !mongoose.isValidObjectId(userId)) {
    return null;
  }

  return userId;
}

// 1. CREATE RESUME

export const createResume = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const userId = getUserId(req);

    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    const parsed = resumeSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid resume information",
        errors: parsed.error.flatten(),
      });
      return;
    }

    const resume = await Resume.create({
      ...parsed.data,
      userId,
    });

    res.status(201).json({
      success: true,
      message: "Resume created successfully",
      resume,
    });
  } catch (error) {
    console.error("Create resume error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to create resume",
    });
  }
};

// 2. GET ALL RESUMES WITH SEARCH AND PAGINATION

export const getResumes = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const userId = getUserId(req);

    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    const page = Math.max(1, Number(req.query.page) || 1);

    const limit = Math.min(
      50,
      Math.max(1, Number(req.query.limit) || 10)
    );

    // Build separate queries for results and count
    const resumeQuery = Resume.find()
      .where("userId")
      .equals(userId);

    const countQuery = Resume.countDocuments()
      .where("userId")
      .equals(userId);

    // Search by resume title
    if (typeof req.query.search === "string") {
      const search = req.query.search.trim().slice(0, 100);

      if (search) {
        // Escape regular expression special characters
        const escapedSearch = search.replace(
          /[.*+?^${}()|[\]\\]/g,
          "\\$&"
        );

        const searchRegex = new RegExp(escapedSearch, "i");

        resumeQuery.where("title", searchRegex);
        countQuery.where("title", searchRegex);
      }
    }

    // Filter by template
    if (
      req.query.template === "modern" ||
      req.query.template === "classic"
    ) {
      resumeQuery.where("template").equals(req.query.template);
      countQuery.where("template").equals(req.query.template);
    }

    // Restrict sorting to approved fields
    const requestedSort =
      typeof req.query.sortBy === "string"
        ? req.query.sortBy
        : "updatedAt";

    const sortField = [
      "title",
      "createdAt",
      "updatedAt",
    ].includes(requestedSort)
      ? requestedSort
      : "updatedAt";

    const sortDirection = req.query.order === "asc" ? 1 : -1;

    const sortString =
      `${sortDirection === 1 ? "" : "-"}${sortField}`;

    const [resumes, total] = await Promise.all([
      resumeQuery
        .select("-editorContent")
        .sort(sortString)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),

      countQuery,
    ]);

    res.status(200).json({
      success: true,
      resumes,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Get resumes error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to fetch resumes",
    });
  }
};

// 3. GET SINGLE RESUME

export const getResumeById = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const userId = getUserId(req);

    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      res.status(400).json({
        success: false,
        message: "Invalid resume ID",
      });
      return;
    }

    const resume = await Resume.findOne({
      _id: id,
      userId,
    });

    if (!resume) {
      res.status(404).json({
        success: false,
        message: "Resume not found",
      });
      return;
    }

    res.status(200).json({
      success: true,
      resume,
    });
  } catch (error) {
    console.error("Get resume error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to fetch resume",
    });
  }
};

// 4. UPDATE RESUME

export const updateResume = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const userId = getUserId(req);

    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      res.status(400).json({
        success: false,
        message: "Invalid resume ID",
      });
      return;
    }

    const parsed = updateResumeSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid resume information",
        errors: parsed.error.flatten(),
      });
      return;
    }

    if (Object.keys(parsed.data).length === 0) {
      res.status(400).json({
        success: false,
        message: "Provide at least one field to update",
      });
      return;
    }

    const resume = await Resume.findOneAndUpdate(
      {
        _id: id,
        userId,
      },
      {
        $set: parsed.data,
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!resume) {
      res.status(404).json({
        success: false,
        message: "Resume not found",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Resume updated successfully",
      resume,
    });
  } catch (error) {
    console.error("Update resume error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to update resume",
    });
  }
};

// 5. DELETE RESUME

export const deleteResume = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const userId = getUserId(req);

    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      res.status(400).json({
        success: false,
        message: "Invalid resume ID",
      });
      return;
    }

    const resume = await Resume.findOneAndDelete({
      _id: id,
      userId,
    });

    if (!resume) {
      res.status(404).json({
        success: false,
        message: "Resume not found",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Resume deleted successfully",
    });
  } catch (error) {
    console.error("Delete resume error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to delete resume",
    });
  }
};
