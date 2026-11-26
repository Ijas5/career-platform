
import { Request, Response } from "express";
import { isValidObjectId, Types } from "mongoose";
import { z } from "zod";

import ChatSession from "../models/chatSession";
import ChatMessage from "../models/chatMessage";
import { generateCareerChatReply } from "../services/chatService";

// Supports common authentication middleware conventions.
function getUserId(req: Request): string | null {
  const authReq = req as Request & {
    userId?: string;
    user?: {
      id?: string;
      _id?: string;
      userId?: string;
    };
  };

  const value =
    authReq.userId ??
    authReq.user?.id ??
    authReq.user?._id ??
    authReq.user?.userId;

  if (!value) return null;

  return value.toString();
}

const messageSchema = z.object({
  content: z.string().trim().min(1).max(12000),
});

const renameSchema = z.object({
  title: z.string().trim().min(1).max(80),
});

// CREATE CHAT SESSION
export async function createChatSession(
  req: Request,
  res: Response
) {
  try {
    const userId = getUserId(req);

    if (!userId || !isValidObjectId(userId)) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const session = await ChatSession.create({
      userId: new Types.ObjectId(userId),
      title: "New Chat",
      lastMessageAt: new Date(),
    });

    return res.status(201).json({
      success: true,
      session,
    });
  } catch (error) {
    console.error("Create chat session error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create chat session",
    });
  }
}

// GET ALL CHAT SESSIONS
export async function getChatSessions(
  req: Request,
  res: Response
) {
  try {
    const userId = getUserId(req);

    if (!userId || !isValidObjectId(userId)) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const sessions = await ChatSession.find({
      userId: new Types.ObjectId(userId),
    }).sort({ lastMessageAt: -1 });

    return res.status(200).json({
      success: true,
      count: sessions.length,
      sessions,
    });
  } catch (error) {
    console.error("Get chat sessions error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load chat sessions",
    });
  }
}

// GET ONE SESSION WITH ITS MESSAGES
export async function getChatSession(
  req: Request,
  res: Response
) {
  try {
    const userId = getUserId(req);
    const { sessionId } = req.params;

    if (!userId || !isValidObjectId(userId)) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    if (!isValidObjectId(sessionId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid session ID",
      });
    }

    const session = await ChatSession.findOne({
      _id: sessionId,
      userId,
    });

    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Chat session not found",
      });
    }

    const messages = await ChatMessage.find({
      sessionId: session._id,
      userId,
    }).sort({ createdAt: 1 });

    return res.status(200).json({
      success: true,
      session,
      messages,
    });
  } catch (error) {
    console.error("Get chat session error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load conversation",
    });
  }
}

// SEND MESSAGE AND GET GEMINI RESPONSE
export async function sendChatMessage(
  req: Request,
  res: Response
) {
  try {
    const userId = getUserId(req);
    const { sessionId } = req.params;

    if (!userId || !isValidObjectId(userId)) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    if (!isValidObjectId(sessionId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid session ID",
      });
    }

    const validation = messageSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid message",
      });
    }

    const content = validation.data.content;

    const session = await ChatSession.findOne({
      _id: sessionId,
      userId,
    });

    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Chat session not found",
      });
    }

    // Load the most recent 20 messages for conversation context.
    const previousMessages = await ChatMessage.find({
      sessionId: session._id,
      userId,
    })
      .sort({ createdAt: -1 })
      .limit(20);

    previousMessages.reverse();

    // Convert stored messages to Gemini chat history.
    const history = previousMessages.map((item) => ({
      role: item.role === "assistant" ? "model" as const : "user" as const,
      content: item.content,
    }));

    // Save the user's message.
    const userMessage = await ChatMessage.create({
      sessionId: session._id,
      userId: new Types.ObjectId(userId),
      role: "user",
      content,
    });

    // Give the conversation an initial title.
    const updateData: {
      lastMessageAt: Date;
      title?: string;
    } = {
      lastMessageAt: new Date(),
    };

    if (session.title === "New Chat") {
      updateData.title =
        content.length > 60
          ? `${content.substring(0, 57)}...`
          : content;
    }

    await ChatSession.updateOne(
      { _id: session._id, userId },
      { $set: updateData }
    );

    try {
      // Generate the assistant response using Gemini.
      const reply = await generateCareerChatReply(
        history,
        content
      );

      const assistantMessage = await ChatMessage.create({
        sessionId: session._id,
        userId: new Types.ObjectId(userId),
        role: "assistant",
        content: reply,
      });

      await ChatSession.updateOne(
        { _id: session._id, userId },
        { $set: { lastMessageAt: new Date() } }
      );

      return res.status(200).json({
        success: true,
        userMessage,
        assistantMessage,
      });
    } catch (aiError) {
      console.error("Career assistant Gemini error:", aiError);

      return res.status(503).json({
        success: false,
        message:
          "AI assistant is temporarily unavailable. Your message was saved. Please try again.",
      });
    }
  } catch (error) {
    console.error("Send chat message error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to send message",
    });
  }
}

// RENAME CHAT SESSION
export async function renameChatSession(
  req: Request,
  res: Response
) {
  try {
    const userId = getUserId(req);
    const { sessionId } = req.params;

    if (!userId || !isValidObjectId(userId)) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    if (!isValidObjectId(sessionId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid session ID",
      });
    }

    const validation = renameSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid chat title",
      });
    }

    const session = await ChatSession.findOneAndUpdate(
      { _id: sessionId, userId },
      { $set: { title: validation.data.title } },
      { new: true, runValidators: true }
    );

    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Chat session not found",
      });
    }

    return res.status(200).json({
      success: true,
      session,
    });
  } catch (error) {
    console.error("Rename chat session error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to rename chat session",
    });
  }
}

// DELETE CHAT SESSION AND ITS MESSAGES
export async function deleteChatSession(
  req: Request,
  res: Response
) {
  try {
    const userId = getUserId(req);
    const { sessionId } = req.params;

    if (!userId || !isValidObjectId(userId)) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    if (!isValidObjectId(sessionId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid session ID",
      });
    }

    const session = await ChatSession.findOneAndDelete({
      _id: sessionId,
      userId,
    });

    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Chat session not found",
      });
    }

    await ChatMessage.deleteMany({
      sessionId: session._id,
      userId,
    });

    return res.status(200).json({
      success: true,
      message: "Chat session deleted successfully",
    });
  } catch (error) {
    console.error("Delete chat session error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete chat session",
    });
  }
}
