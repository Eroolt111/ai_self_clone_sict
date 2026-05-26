"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import PageShell from "@/components/PageShell";
import ChatWindow from "@/components/ChatWindow";
import { useTypewriter } from "@/hooks/useTypewriter";
import {
  sendFriendMessage,
  getFriendChatStatus,
  completeFriendChat,
  resetFriendChat,
} from "@/lib/api";

interface Message {
  role: "user" | "assistant";
  content: string;
}

export default function FriendChatPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: "Сайн уу! Чамд ярих зүйл байна... Завтай байна уу?",
    },
  ]);
  const [loading, setLoading] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [userMsgCount, setUserMsgCount] = useState(0);
  const [completing, setCompleting] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [hasSspResult, setHasSspResult] = useState(false);
  const [typingTarget, setTypingTarget] = useState("");
  const { displayed: typingDisplayed, done: typingDone } = useTypewriter(typingTarget);

  useEffect(() => {
    if (typingTarget && typingDone) {
      setMessages((prev) => [...prev, { role: "assistant", content: typingTarget }]);
      setTypingTarget("");
    }
  }, [typingDone, typingTarget]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/register");
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (user) {
      getFriendChatStatus()
        .then((status) => {
          setIsComplete(status.is_complete);
          setUserMsgCount(status.user_message_count);
          setHasSspResult(status.has_ssp_result);
        })
        .catch(() => {});
    }
  }, [user]);

  const handleSend = async (message: string) => {
    setMessages((prev) => [...prev, { role: "user", content: message }]);
    setLoading(true);
    try {
      const result = await sendFriendMessage(message);
      setUserMsgCount(result.user_message_count);
      setIsComplete(result.is_complete);
      setTypingTarget(result.reply);
    } catch {
      setTypingTarget("Уучлаарай, алдаа гарлаа. Дахин оролдоно уу.");
    } finally {
      setLoading(false);
    }
  };

  const handleComplete = async () => {
    setCompleting(true);
    try {
      await completeFriendChat();
      router.push("/diary");
    } catch {
      alert("SSP шинжилгээ хийхэд алдаа гарлаа. Дахин оролдоно уу.");
    } finally {
      setCompleting(false);
    }
  };

  const handleReset = async () => {
    if (!confirm("Өмнөх яриа устгагдаж, шинээр эхлэх болно. Итгэлтэй байна уу?")) return;
    setResetting(true);
    try {
      const result = await resetFriendChat();
      setMessages([{ role: "assistant", content: result.opening_message }]);
      setUserMsgCount(0);
      setIsComplete(false);
      setHasSspResult(false);
    } catch {
      alert("Алдаа гарлаа. Дахин оролдоно уу.");
    } finally {
      setResetting(false);
    }
  };

  if (authLoading || !user) {
    return (
      <div className="h-screen flex items-center justify-center bg-dark-bg">
        <div className="w-5 h-5 border-2 border-text-muted border-t-accent-green rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <PageShell>
      <div className="flex-1 flex flex-col min-h-0">
        <div className="px-4 md:px-6 py-3 flex items-center justify-between bg-dark-bg flex-shrink-0 border-b border-dark-border/40">
          <div className="min-w-0">
            <h2 className="text-sm font-medium text-text-primary">Зөвлөгч найз</h2>
            <p className="text-xs text-text-muted truncate">
              Түшигтэй ярилцаж байна &middot; {userMsgCount}/10 мессеж
            </p>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {hasSspResult && (
              <button
                onClick={handleReset}
                disabled={resetting || loading}
                className="border border-dark-border/60 text-text-secondary px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-dark-card hover:text-text-primary transition-colors disabled:opacity-50"
              >
                {resetting ? "Устгаж байна..." : "Ахин эхлэх"}
              </button>
            )}
            {isComplete && (
              <button
                onClick={handleComplete}
                disabled={completing}
                className="bg-accent-green text-white px-4 py-1.5 rounded-lg text-xs font-medium hover:bg-accent-green-hover transition-colors disabled:opacity-50"
              >
                {completing ? "Шинжилж байна..." : "Үргэлжлүүлэх"}
              </button>
            )}
          </div>
        </div>
        <ChatWindow
          messages={messages}
          onSend={handleSend}
          loading={loading || !!typingTarget}
          avatarLabel="Т"
          placeholder="Түшигт мессеж бичих..."
          streamingContent={typingTarget ? typingDisplayed : undefined}
        />
      </div>
    </PageShell>
  );
}
