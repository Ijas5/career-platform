
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiRequest } from "../../lib/api";

interface ChatSession {
  _id: string;
  title: string;
  lastMessageAt: string;
}

interface ChatMessage {
  _id: string;
  sessionId: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

interface SessionsResponse {
  success: boolean;
  sessions: ChatSession[];
}

interface SessionResponse {
  success: boolean;
  session: ChatSession;
  messages: ChatMessage[];
}

interface CreateSessionResponse {
  success: boolean;
  session: ChatSession;
}

interface SendMessageResponse {
  success: boolean;
  userMessage: ChatMessage;
  assistantMessage: ChatMessage;
}

const suggestions = [
  {
    icon: "💼",
    title: "Interview preparation",
    description: "Practice technical and HR interview questions.",
    prompt: "Help me prepare for a technical interview.",
  },
  {
    icon: "📄",
    title: "Improve my resume",
    description: "Get suggestions to make your resume stronger.",
    prompt: "How can I improve my resume?",
  },
  {
    icon: "🚀",
    title: "Career development",
    description: "Discover skills and plan your career growth.",
    prompt: "Help me plan my career growth.",
  },
  {
    icon: "💻",
    title: "Technical skills",
    description: "Find the skills needed for your target role.",
    prompt: "Suggest important skills for a Full Stack Developer.",
  },
];

export default function ChatPage() {
  const router = useRouter();

  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSession, setActiveSession] = useState<ChatSession | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");

  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, sending]);

  const loadSessions = useCallback(async () => {
    const result = await apiRequest<SessionsResponse>("/chat");
    setSessions(result.sessions);
    return result.sessions;
  }, []);

  const openSession = async (sessionId: string) => {
    try {
      setError("");

      const result = await apiRequest<SessionResponse>(
        `/chat/${sessionId}`
      );

      setActiveSession(result.session);
      setMessages(result.messages);
      setSidebarOpen(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to open conversation"
      );
    }
  };

  useEffect(() => {
    let mounted = true;

    async function initialize() {
      const token = localStorage.getItem("token");

      if (!token) {
        router.push("/login");
        return;
      }

      try {
        const result = await apiRequest<SessionsResponse>("/chat");

        if (!mounted) return;

        setSessions(result.sessions);

        if (result.sessions.length > 0) {
          const conversation = await apiRequest<SessionResponse>(
            `/chat/${result.sessions[0]._id}`
          );

          if (!mounted) return;

          setActiveSession(conversation.session);
          setMessages(conversation.messages);
        }
      } catch (err) {
        if (!mounted) return;

        const message =
          err instanceof Error ? err.message : "Unable to load chats";

        setError(message);

        if (message.toLowerCase().includes("token")) {
          localStorage.removeItem("token");
          router.push("/login");
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    initialize();

    return () => {
      mounted = false;
    };
  }, [router]);

  const createChat = async () => {
    try {
      setCreating(true);
      setError("");

      const result = await apiRequest<CreateSessionResponse>("/chat", {
        method: "POST",
      });

      setSessions((previous) => [result.session, ...previous]);
      setActiveSession(result.session);
      setMessages([]);
      setInput("");
      setSidebarOpen(false);

      inputRef.current?.focus();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to create chat"
      );
    } finally {
      setCreating(false);
    }
  };

  const sendMessage = async () => {
    const content = input.trim();

    if (!content || !activeSession || sending) return;

    try {
      setSending(true);
      setError("");
      setInput("");

      const result = await apiRequest<SendMessageResponse>(
        `/chat/${activeSession._id}/messages`,
        {
          method: "POST",
          body: JSON.stringify({ content }),
        }
      );

      setMessages((previous) => [
        ...previous,
        result.userMessage,
        result.assistantMessage,
      ]);

      const updatedSessions = await loadSessions();

      const updatedActiveSession = updatedSessions.find(
        (session) => session._id === activeSession._id
      );

      if (updatedActiveSession) {
        setActiveSession(updatedActiveSession);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to send message"
      );

      try {
        const refreshed = await apiRequest<SessionResponse>(
          `/chat/${activeSession._id}`
        );

        setMessages(refreshed.messages);
        setActiveSession(refreshed.session);
      } catch {
        // Preserve the original error.
      }
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const renameChat = async (session: ChatSession) => {
    const newTitle = window.prompt(
      "Enter a new conversation name:",
      session.title
    );

    if (!newTitle || !newTitle.trim()) return;

    try {
      const result = await apiRequest<{
        success: boolean;
        session: ChatSession;
      }>(`/chat/${session._id}`, {
        method: "PATCH",
        body: JSON.stringify({ title: newTitle.trim() }),
      });

      setSessions((previous) =>
        previous.map((item) =>
          item._id === session._id ? result.session : item
        )
      );

      if (activeSession?._id === session._id) {
        setActiveSession(result.session);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to rename conversation"
      );
    }
  };

  const deleteChat = async (sessionId: string) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this conversation?"
    );

    if (!confirmed) return;

    try {
      await apiRequest<{ success: boolean }>(`/chat/${sessionId}`, {
        method: "DELETE",
      });

      const remaining = sessions.filter(
        (session) => session._id !== sessionId
      );

      setSessions(remaining);

      if (activeSession?._id === sessionId) {
        setActiveSession(null);
        setMessages([]);

        if (remaining.length > 0) {
          await openSession(remaining[0]._id);
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete conversation"
      );
    }
  };

  const handleKeyDown = (
    event: React.KeyboardEvent<HTMLTextAreaElement>
  ) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f7fc]">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" />
          <p className="text-sm font-medium text-slate-600">
            Loading your AI assistant...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#f5f7fc] text-slate-800">
      {/* Header */}
      <header className="z-20 flex h-[72px] shrink-0 items-center justify-between border-b border-slate-200/80 bg-white px-4 shadow-sm md:px-7">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 md:hidden"
            aria-label="Toggle conversations"
          >
            ☰
          </button>

          <Link href="/dashboard" className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-xl text-white shadow-lg shadow-blue-200">
              ✦
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900 md:text-lg">
                AI Career Assistant
              </h1>
              <p className="hidden text-xs text-slate-500 sm:block">
                Your personal career companion
              </p>
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1.5 sm:flex">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span className="text-xs font-semibold text-emerald-700">
              AI Assistant
            </span>
          </div>

          <Link
            href="/dashboard"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 md:px-4"
          >
            <span className="hidden sm:inline">Back to </span>Dashboard
          </Link>
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1">
        {/* Mobile sidebar backdrop */}
        {sidebarOpen && (
          <button
            aria-label="Close conversations sidebar"
            onClick={() => setSidebarOpen(false)}
            className="absolute inset-0 z-20 bg-slate-900/30 md:hidden"
          />
        )}

        {/* Sidebar */}
        <aside
          className={`absolute inset-y-0 left-0 z-30 flex w-[285px] flex-col border-r border-slate-200 bg-white transition-transform duration-200 md:relative md:z-0 md:w-[290px] md:translate-x-0 ${
            sidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
          }`}
        >
          <div className="border-b border-slate-100 p-5">
            <button
              onClick={createChat}
              disabled={creating}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-3.5 text-sm font-semibold text-white shadow-md shadow-blue-100 transition hover:-translate-y-0.5 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span className="text-lg leading-none">＋</span>
              {creating ? "Creating conversation..." : "New conversation"}
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            <div className="mb-4 flex items-center justify-between px-1">
              <p className="text-[11px] font-bold uppercase tracking-[0.13em] text-slate-400">
                Recent conversations
              </p>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">
                {sessions.length}
              </span>
            </div>

            {sessions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center">
                <div className="mb-2 text-2xl">💬</div>
                <p className="text-sm font-semibold text-slate-700">
                  No conversations yet
                </p>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  Start a new conversation to get career guidance.
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                {sessions.map((session) => {
                  const isActive = activeSession?._id === session._id;

                  return (
                    <div
                      key={session._id}
                      className={`group flex items-center gap-1 rounded-xl border p-2 transition ${
                        isActive
                          ? "border-blue-100 bg-blue-50"
                          : "border-transparent hover:border-slate-100 hover:bg-slate-50"
                      }`}
                    >
                      <button
                        onClick={() => openSession(session._id)}
                        title={session.title}
                        className="flex min-w-0 flex-1 items-center gap-2.5 px-1 py-1.5 text-left"
                      >
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm ${
                            isActive
                              ? "bg-white text-blue-600 shadow-sm"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          ◷
                        </span>
                        <span
                          className={`truncate text-sm font-medium ${
                            isActive ? "text-blue-800" : "text-slate-600"
                          }`}
                        >
                          {session.title}
                        </span>
                      </button>

                      <button
                        onClick={() => renameChat(session)}
                        title="Rename conversation"
                        aria-label="Rename conversation"
                        className="rounded-lg px-2 py-1.5 text-slate-400 opacity-100 transition hover:bg-white hover:text-blue-600 md:opacity-0 md:group-hover:opacity-100"
                      >
                        ✎
                      </button>

                      <button
                        onClick={() => deleteChat(session._id)}
                        title="Delete conversation"
                        aria-label="Delete conversation"
                        className="rounded-lg px-2 py-1.5 text-slate-400 opacity-100 transition hover:bg-red-50 hover:text-red-600 md:opacity-0 md:group-hover:opacity-100"
                      >
                        ×
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="border-t border-slate-100 p-4">
            <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                ✦
              </div>
              <div>
                <p className="text-xs font-bold text-slate-700">
                  CareerPath AI
                </p>
                <p className="text-[11px] text-slate-500">
                  Your career, moving forward.
                </p>
              </div>
            </div>
          </div>
        </aside>

        {/* Main content */}
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="flex-1 overflow-y-auto px-4 py-6 md:px-8 md:py-8">
            <div className="mx-auto max-w-4xl">
              {error && (
                <div className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                  <span className="text-lg">!</span>
                  <p className="flex-1">{error}</p>
                  <button
                    onClick={() => setError("")}
                    className="font-bold text-red-500 hover:text-red-700"
                    aria-label="Dismiss error"
                  >
                    ×
                  </button>
                </div>
              )}

              {!activeSession ? (
                <div className="flex min-h-[65vh] flex-col items-center justify-center py-10 text-center">
                  <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-[28px] bg-gradient-to-br from-blue-600 to-indigo-600 text-4xl text-white shadow-xl shadow-blue-200">
                    ✦
                  </div>

                  <span className="mb-3 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-blue-700">
                    CareerPath AI
                  </span>

                  <h2 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">
                    Your career journey starts here.
                  </h2>

                  <p className="mt-4 max-w-lg text-sm leading-7 text-slate-500 md:text-base">
                    Get personalized guidance for your resume, interviews,
                    technical skills, job applications, and career growth.
                  </p>

                  <button
                    onClick={createChat}
                    disabled={creating}
                    className="mt-7 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-200 transition hover:bg-blue-700 disabled:opacity-60"
                  >
                    {creating ? "Creating..." : "Start a conversation →"}
                  </button>
                </div>
              ) : messages.length === 0 ? (
                <div className="py-8 md:py-14">
                  <div className="mb-10 text-center">
                    <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-100 to-indigo-100 text-3xl">
                      ✨
                    </div>

                    <h2 className="text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
                      How can I help you today?
                    </h2>

                    <p className="mt-3 text-sm text-slate-500">
                      Choose a topic or type your own career question below.
                    </p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    {suggestions.map((suggestion) => (
                      <button
                        key={suggestion.title}
                        onClick={() => {
                          setInput(suggestion.prompt);
                          inputRef.current?.focus();
                        }}
                        className="group rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-1 hover:border-blue-200 hover:shadow-lg hover:shadow-blue-50"
                      >
                        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-xl transition group-hover:bg-blue-100">
                          {suggestion.icon}
                        </div>
                        <h3 className="text-sm font-bold text-slate-800">
                          {suggestion.title}
                        </h3>
                        <p className="mt-1.5 text-xs leading-5 text-slate-500">
                          {suggestion.description}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-7 pb-5">
                  <div className="mb-7 border-b border-slate-200 pb-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                      Conversation
                    </p>
                    <h2 className="mt-1 truncate text-lg font-bold text-slate-900">
                      {activeSession.title}
                    </h2>
                  </div>

                  {messages.map((message) => (
                    <div
                      key={message._id}
                      className={`flex gap-3 ${
                        message.role === "user"
                          ? "justify-end"
                          : "justify-start"
                      }`}
                    >
                      {message.role === "assistant" && (
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm">
                          ✦
                        </div>
                      )}

                      <div
                        className={`max-w-[88%] rounded-2xl px-4 py-3.5 text-sm leading-7 shadow-sm md:max-w-[78%] ${
                          message.role === "user"
                            ? "rounded-br-md bg-blue-600 text-white"
                            : "rounded-bl-md border border-slate-200 bg-white text-slate-700"
                        }`}
                      >
                        <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider opacity-60">
                          {message.role === "user" ? "You" : "CareerPath AI"}
                        </div>
                        <div className="whitespace-pre-wrap break-words">
                          {message.content}
                        </div>
                      </div>

                      {message.role === "user" && (
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-sm font-bold text-slate-600">
                          You
                        </div>
                      )}
                    </div>
                  ))}

                  {sending && (
                    <div className="flex items-start gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white">
                        ✦
                      </div>
                      <div className="rounded-2xl rounded-bl-md border border-slate-200 bg-white px-5 py-4 shadow-sm">
                        <div className="flex items-center gap-2">
                          <span className="h-2 w-2 animate-bounce rounded-full bg-blue-500" />
                          <span className="h-2 w-2 animate-bounce rounded-full bg-blue-500 [animation-delay:150ms]" />
                          <span className="h-2 w-2 animate-bounce rounded-full bg-blue-500 [animation-delay:300ms]" />
                          <span className="ml-2 text-xs font-medium text-slate-500">
                            Thinking...
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>
          </div>

          {/* Message composer */}
          <div className="shrink-0 border-t border-slate-200 bg-white px-4 py-4 md:px-8 md:py-5">
            <div className="mx-auto max-w-4xl">
              <div className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm transition focus-within:border-blue-300 focus-within:ring-4 focus-within:ring-blue-50">
                <div className="flex items-end gap-2">
                  <textarea
                    ref={inputRef}
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={
                      activeSession
                        ? "Ask anything about your career..."
                        : "Start a new conversation to ask a question..."
                    }
                    rows={2}
                    maxLength={12000}
                    disabled={!activeSession || sending}
                    className="max-h-36 min-h-[52px] flex-1 resize-y bg-transparent px-3 py-3 text-sm leading-6 text-slate-700 outline-none placeholder:text-slate-400 disabled:cursor-not-allowed disabled:opacity-50"
                  />

                  <button
                    onClick={sendMessage}
                    disabled={!activeSession || !input.trim() || sending}
                    className="mb-1 flex h-11 shrink-0 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                  >
                    <span>Send</span>
                    <span>↑</span>
                  </button>
                </div>
              </div>

              <div className="mt-2 flex items-center justify-between px-1">
                <p className="text-[11px] text-slate-400">
                  Enter to send · Shift + Enter for a new line
                </p>
                <p className="hidden text-[11px] text-slate-400 sm:block">
                  AI responses may need verification.
                </p>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
