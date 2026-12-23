"use client";

import { useState, useRef, useEffect } from "react";
import { api } from "@/lib/api";
import {
  Send,
  Bot,
  User as UserIcon,
  AlertCircle,
  Sparkles,
  CheckCircle2,
  RotateCcw,
  PanelRightClose,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type Message = {
  role: "user" | "assistant";
  content: string;
  grounded?: boolean;
  sources?: string[];
};

const QUICK_PROMPTS = [
  "Summarize this chapter",
  "List key takeaways",
  "Explain the main concepts",
  "Give me likely exam questions",
];

const INITIAL_MESSAGE: Message = {
  role: "assistant",
  content:
    "Hi! Ask me anything about this chapter — I'll answer strictly from its notes.",
};

export default function ChatSidebar({
  chapterId,
  onCollapse,
  className = "",
}: {
  chapterId: string;
  onCollapse?: () => void;
  className?: string;
}) {
  const [messages, setMessages] = useState<Message[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function send(customQuestion?: string) {
    const question = (customQuestion ?? input).trim();
    if (!question || loading) return;
    if (!customQuestion) setInput("");
    setMessages((m) => [...m, { role: "user", content: question }]);
    setLoading(true);
    try {
      const res = await api.post("/chat/", { chapter_id: chapterId, question });
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          content: res.data.answer,
          grounded: res.data.grounded,
          sources: res.data.sources,
        },
      ]);
    } catch (err: any) {
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          content:
            err?.response?.data?.detail ||
            "Something went wrong. Please try again.",
          grounded: false,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function clearChat() {
    if (loading) return;
    setMessages([INITIAL_MESSAGE]);
  }

  const showQuickPrompts = messages.length === 1 && !loading;

  return (
    <div
      className={`bg-white flex flex-col h-full min-h-[480px] ${className}`}
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-200/80 bg-gradient-to-r from-cyan-50/70 via-white to-emerald-50/50 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="relative w-9 h-9 rounded-xl bg-gradient-to-tr from-cyan-500 to-emerald-400 flex items-center justify-center shadow-sm shadow-cyan-100 shrink-0">
            <Bot className="w-5 h-5 text-white" />
            <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-white" />
          </div>
          <div className="min-w-0">
            <div className="font-semibold text-sm text-slate-900 truncate">
              AI Study Assistant
            </div>
            <div className="text-[11px] text-slate-500 flex items-center gap-1 truncate">
              <Sparkles className="w-3 h-3 text-cyan-500 shrink-0" />
              Grounded in chapter notes
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {messages.length > 1 && (
            <button
              onClick={clearChat}
              title="Reset conversation"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
          {onCollapse && (
            <button
              onClick={onCollapse}
              title="Collapse AI Study Assistant"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <PanelRightClose className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto custom-scrollbar px-4 py-4 space-y-4 bg-slate-50/40">
        {messages.map((m, i) => (
          <div
            key={i}
            className={`flex gap-2.5 ${
              m.role === "user" ? "justify-end" : "justify-start"
            }`}
          >
            {m.role === "assistant" && (
              <div className="w-7 h-7 rounded-lg bg-cyan-50 border border-cyan-100 flex items-center justify-center shrink-0 mt-0.5">
                <Bot className="w-4 h-4 text-cyan-600" />
              </div>
            )}

            <div
              className={`rounded-2xl px-3.5 py-2.5 text-sm max-w-[85%] shadow-sm ${
                m.role === "user"
                  ? "bg-gradient-to-r from-cyan-600 to-blue-600 text-white rounded-tr-sm"
                  : "bg-white border border-slate-200/80 text-slate-800 rounded-tl-sm"
              }`}
            >
              <div
                className={`text-sm leading-relaxed space-y-1.5 [&_ul]:list-disc [&_ul]:pl-4 [&_ol]:list-decimal [&_ol]:pl-4 [&_li]:my-0.5 [&_strong]:font-semibold [&_code]:px-1 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-xs [&_code]:font-mono ${
                  m.role === "user"
                    ? "text-white [&_code]:bg-white/20"
                    : "text-slate-800 [&_code]:bg-slate-100 [&_code]:text-cyan-800"
                }`}
              >
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {m.content}
                </ReactMarkdown>
              </div>

              {m.role === "assistant" && m.grounded === true && (
                <div className="flex items-center gap-1 text-[11px] font-medium text-emerald-600 mt-2 pt-1.5 border-t border-slate-100">
                  <CheckCircle2 className="w-3 h-3 shrink-0" /> Grounded in notes
                </div>
              )}

              {m.role === "assistant" && m.grounded === false && (
                <div className="flex items-center gap-1 text-[11px] font-medium text-amber-600 mt-2 pt-1.5 border-t border-amber-100">
                  <AlertCircle className="w-3 h-3 shrink-0" /> Not found in
                  chapter notes
                </div>
              )}

              {m.sources && m.sources.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {m.sources.map((src, idx) => (
                    <span
                      key={idx}
                      className="text-[10px] font-medium bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full"
                    >
                      {src}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {m.role === "user" && (
              <div className="w-7 h-7 rounded-lg bg-slate-200/80 flex items-center justify-center shrink-0 mt-0.5">
                <UserIcon className="w-4 h-4 text-slate-600" />
              </div>
            )}
          </div>
        ))}

        {showQuickPrompts && (
          <div className="pt-2 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-1">
              Try asking
            </p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => send(prompt)}
                  className="text-left text-xs font-medium text-cyan-800 bg-white hover:bg-cyan-50 border border-cyan-200/80 hover:border-cyan-300 px-3 py-1.5 rounded-full shadow-sm transition-all"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {loading && (
          <div className="flex gap-2.5 items-start">
            <div className="w-7 h-7 rounded-lg bg-cyan-50 border border-cyan-100 flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4 text-cyan-600" />
            </div>
            <div className="bg-white border border-slate-200/80 rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 animate-bounce [animation-delay:-0.3s]" />
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 animate-bounce [animation-delay:-0.15s]" />
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-bounce" />
              <span className="text-xs text-slate-400 ml-1">Thinking...</span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input composer */}
      <div className="p-3 border-t border-slate-200/80 bg-white shrink-0">
        <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-2 py-1.5 focus-within:ring-2 focus-within:ring-cyan-500/40 focus-within:border-cyan-400 focus-within:bg-white transition-all">
          <input
            className="flex-1 bg-transparent px-2 py-1 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
            placeholder="Ask about this chapter..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && send()}
          />
          <button
            className="bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 text-white p-2 rounded-lg shadow-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
            onClick={() => send()}
            disabled={loading || !input.trim()}
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
        <p className="text-[10px] text-slate-400 text-center mt-1.5">
          Press Enter to send · Answers use only this chapter&apos;s notes
        </p>
      </div>
    </div>
  );
}
