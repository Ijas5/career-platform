
interface ChatHistoryItem {
  role: "user" | "model";
  content: string;
}

export async function generateCareerChatReply(
  history: ChatHistoryItem[],
  message: string
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error("Gemini API key is not configured");
  }

  // Dynamically import the ES module.
  const { GoogleGenAI, ThinkingLevel } = await import("@google/genai");

  const model =
    process.env.GEMINI_CHAT_MODEL || "gemini-3.5-flash-lite";

  const ai = new GoogleGenAI({ apiKey });

  const chat = ai.chats.create({
    model,
    history: history.map((item) => ({
      role: item.role,
      parts: [{ text: item.content }],
    })),
    config: {
      maxOutputTokens: 1000,

      systemInstruction:
        "You are a helpful AI career assistant. Help users with career planning, " +
        "job searching, interview preparation, resume improvement, and professional " +
        "development. Give practical, clear, and honest advice. Never invent " +
        "qualifications or work experience for the user.",

      thinkingConfig: {
        thinkingLevel: ThinkingLevel.MINIMAL,
      },

      httpOptions: {
        timeout: 60000,
        retryOptions: {
          attempts: 2,
          initialDelay: 1,
          maxDelay: 3,
          expBase: 2,
          jitter: 1,
          httpStatusCodes: [408, 429, 500, 502, 503, 504],
        },
      },
    },
  });

  const response = await chat.sendMessage({ message });
  const reply = response.text?.trim();

  if (!reply) {
    throw new Error("Gemini returned an empty response");
  }

  return reply;
}
