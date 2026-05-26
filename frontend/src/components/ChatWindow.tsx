"use client";

import { useState, useRef, useEffect } from "react";
import ChatMessage from "./ChatMessage";
import TypingIndicator from "./TypingIndicator";

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface ChatWindowProps {
  messages: Message[];
  onSend: (message: string) => void;
  loading: boolean;
  avatarLabel?: string;
  placeholder?: string;
  disabled?: boolean;
  streamingContent?: string;
}

export default function ChatWindow({
  messages,
  onSend,
  loading,
  avatarLabel = "T",
  placeholder = "Мессеж бичих...",
  disabled = false,
  streamingContent,
}: ChatWindowProps) {
  const [input, setInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, streamingContent]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading || disabled) return;
    onSend(input.trim());
    setInput("");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="flex-1 overflow-y-auto">
        {messages.map((msg, i) => (
          <ChatMessage
            key={i}
            role={msg.role}
            content={msg.content}
            avatarLabel={avatarLabel}
          />
        ))}
        {streamingContent && (
          <ChatMessage
            role="assistant"
            content={streamingContent}
            avatarLabel={avatarLabel}
          />
        )}
        {loading && !streamingContent && (
          <div className="py-3 px-4 md:px-8">
            <div className="max-w-3xl mx-auto flex gap-3">
              <div className="w-7 h-7 rounded-sm bg-[#9468e7] flex items-center justify-center text-white text-xs font-medium flex-shrink-0 mt-0.5">
                {avatarLabel}
              </div>
              <div className="py-1">
                <TypingIndicator />
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="bg-dark-bg p-3 md:p-4">
        <form onSubmit={handleSubmit} className="max-w-3xl mx-auto">
          <div className="relative flex items-end bg-dark-input border border-dark-border/60 rounded-xl shadow-[0_0_0_1px_rgba(0,0,0,.1)] focus-within:border-text-muted/40 transition-colors">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              disabled={disabled || loading}
              rows={1}
              className="flex-1 bg-transparent text-text-primary px-4 py-3 text-sm resize-none focus:outline-none placeholder:text-text-muted disabled:opacity-50 max-h-[120px]"
              style={{ minHeight: "44px" }}
            />
            <button
              type="submit"
              disabled={!input.trim() || loading || disabled}
              className="p-2 m-1.5 rounded-lg text-text-muted hover:text-text-primary disabled:opacity-30 disabled:cursor-not-allowed transition-colors enabled:hover:bg-dark-card"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
