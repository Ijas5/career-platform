
import { Schema, model, models } from "mongoose";

const availabilitySchema = new Schema(
  {
    dayOfWeek: {
      type: Number,
      required: true,
      min: 0,
      max: 6,
    },
    startTime: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):[0-5]\d$/,
    },
    endTime: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):[0-5]\d$/,
    },
  },
  { _id: false }
);

const consultantSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      unique: true,
    },
    designation: {
      type: String,
      required: true,
      trim: true,
    },
    expertise: {
      type: [String],
      default: [],
    },
    bio: {
      type: String,
      default: "",
    },
    sessionPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: "INR",
      uppercase: true,
    },
    durationMinutes: {
      type: Number,
      default: 30,
      min: 15,
    },
    timezone: {
      type: String,
      default: "Asia/Kolkata",
    },
    availability: {
      type: [availabilitySchema],
      default: [],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

consultantSchema.index({ isActive: 1, name: 1 });

const Consultant =
  models.Consultant || model("Consultant", consultantSchema);

export default Consultant;
