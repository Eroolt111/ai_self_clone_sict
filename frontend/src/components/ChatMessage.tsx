"use client";

interface ChatMessageProps {
  role: "user" | "assistant";
  content: string;
  avatarLabel?: string;
}

export default function ChatMessage({
  role,
  content,
  avatarLabel = "Т",
}: ChatMessageProps) {
  const isUser = role === "user";

  return (
    <div className="py-3 px-4 md:px-8 animate-fade-in">
      <div className={`max-w-3xl mx-auto flex gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
        <div
          className={`w-7 h-7 rounded-sm flex items-center justify-center text-white text-xs font-medium flex-shrink-0 mt-0.5 ${
            isUser ? "bg-accent-green" : "bg-[#9468e7]"
          }`}
        >
          {isUser ? "Та" : avatarLabel}
        </div>
        <div
          className={`text-sm leading-relaxed text-text-primary whitespace-pre-wrap max-w-[85%] ${
            isUser
              ? "px-4 py-2.5 rounded-2xl rounded-tr-sm bg-dark-user-msg"
              : "py-1"
          }`}
        >
          {content}
        </div>
      </div>
    </div>
  );
}
