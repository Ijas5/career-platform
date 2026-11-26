
import { Schema, model, models, Types } from "mongoose";

export interface IChatSession {
  userId: Types.ObjectId;
  title: string;
  lastMessageAt: Date;
}

const chatSessionSchema = new Schema<IChatSession>(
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
      maxlength: 80,
      default: "New Chat",
    },
    lastMessageAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

chatSessionSchema.index({ userId: 1, updatedAt: -1 });

const ChatSession =
  models.ChatSession ||
  model<IChatSession>("ChatSession", chatSessionSchema);

export default ChatSession;
