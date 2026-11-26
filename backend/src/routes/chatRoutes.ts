
import { Router } from "express";
import { protect } from "../middleware/authMiddleware";

import {
  createChatSession,
  getChatSessions,
  getChatSession,
  sendChatMessage,
  renameChatSession,
  deleteChatSession,
} from "../controllers/chatController";

const router = Router();

// All chat endpoints require authentication.
router.use(protect);

// Create a new conversation.
router.post("/", createChatSession);

// List the logged-in user's conversations.
router.get("/", getChatSessions);

// Open a conversation and retrieve its messages.
router.get("/:sessionId", getChatSession);

// Send a message and receive an AI response.
router.post("/:sessionId/messages", sendChatMessage);

// Rename a conversation.
router.patch("/:sessionId", renameChatSession);

// Delete a conversation.
router.delete("/:sessionId", deleteChatSession);

export default router;
