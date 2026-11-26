
import { Schema, model, models, Types } from "mongoose";

export type ChatMessageRole = "user" | "assistant";

export interface IChatMessage {
  sessionId: Types.ObjectId;
  userId: Types.ObjectId;
  role: ChatMessageRole;
  content: string;
}

const chatMessageSchema = new Schema<IChatMessage>(
  {
    sessionId: {
      type: Schema.Types.ObjectId,
      ref: "ChatSession",
      required: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    role: {
      type: String,
      enum: ["user", "assistant"],
      required: true,
    },
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 12000,
    },
  },
  {
    timestamps: true,
  }
);

chatMessageSchema.index({ sessionId: 1, createdAt: 1 });

const ChatMessage =
  models.ChatMessage ||
  model<IChatMessage>("ChatMessage", chatMessageSchema);

export default ChatMessage;
