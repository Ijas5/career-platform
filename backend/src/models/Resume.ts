
import mongoose, { Document, Schema, Types } from "mongoose";

export interface IResume extends Document {
  userId: Types.ObjectId;
  title: string;
  template: "modern" | "classic";

  personalInfo: {
    fullName: string;
    email: string;
    phone: string;
    location: string;
    linkedin: string;
    portfolio: string;
  };

  summary: string;

  education: {
    institution: string;
    degree: string;
    fieldOfStudy: string;
    startDate: string;
    endDate: string;
    description: string;
  }[];

  experience: {
    company: string;
    position: string;
    location: string;
    startDate: string;
    endDate: string;
    description: string;
  }[];

  skills: string[];

  projects: {
    name: string;
    description: string;
    technologies: string[];
    projectUrl: string;
  }[];

  certifications: {
    name: string;
    issuer: string;
    date: string;
  }[];

  achievements: string[];

  editorContent?: Record<string, unknown>;

  createdAt: Date;
  updatedAt: Date;
}

const resumeSchema = new Schema<IResume>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },

    template: {
      type: String,
      enum: ["modern", "classic"],
      default: "modern",
    },

    personalInfo: {
      fullName: { type: String, default: "" },
      email: { type: String, default: "" },
      phone: { type: String, default: "" },
      location: { type: String, default: "" },
      linkedin: { type: String, default: "" },
      portfolio: { type: String, default: "" },
    },

    summary: {
      type: String,
      default: "",
    },

    education: [
      {
        institution: { type: String, default: "" },
        degree: { type: String, default: "" },
        fieldOfStudy: { type: String, default: "" },
        startDate: { type: String, default: "" },
        endDate: { type: String, default: "" },
        description: { type: String, default: "" },
      },
    ],

    experience: [
      {
        company: { type: String, default: "" },
        position: { type: String, default: "" },
        location: { type: String, default: "" },
        startDate: { type: String, default: "" },
        endDate: { type: String, default: "" },
        description: { type: String, default: "" },
      },
    ],

    skills: {
      type: [String],
      default: [],
    },

    projects: [
      {
        name: { type: String, default: "" },
        description: { type: String, default: "" },
        technologies: { type: [String], default: [] },
        projectUrl: { type: String, default: "" },
      },
    ],

    certifications: [
      {
        name: { type: String, default: "" },
        issuer: { type: String, default: "" },
        date: { type: String, default: "" },
      },
    ],

    achievements: {
      type: [String],
      default: [],
    },

    editorContent: {
      type: Schema.Types.Mixed,
      default: undefined,
    },
  },
  {
    timestamps: true,
    minimize: false,
  }
);

resumeSchema.index({ userId: 1, createdAt: -1 });

const Resume =
  mongoose.models.Resume ||
  mongoose.model<IResume>("Resume", resumeSchema);

export default Resume;
