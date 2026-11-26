
import mongoose, { Document, Schema } from "mongoose";

export interface IUser extends Document {
  name: string;
  email: string;
  password: string;
  role: "user" | "admin";

  // Profile fields
  headline: string;
  location: string;
  skills: string[];
  targetRole: string;
  experience: string;
  education: string;

  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      required: true,
      select: false,
    },

    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },

    // Profile fields
    headline: {
      type: String,
      default: "",
      maxlength: 120,
    },

    location: {
      type: String,
      default: "",
      maxlength: 100,
    },

    skills: {
      type: [String],
      default: [],
    },

    targetRole: {
      type: String,
      default: "",
      maxlength: 100,
    },

    experience: {
      type: String,
      default: "",
      maxlength: 2000,
    },

    education: {
      type: String,
      default: "",
      maxlength: 2000,
    },
  },
  {
    timestamps: true,
  }
);

const User = mongoose.model<IUser>("User", userSchema);

export default User;
