"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import PageShell from "@/components/PageShell";
import ChatWindow from "@/components/ChatWindow";
import { useTypewriter } from "@/hooks/useTypewriter";
import { startBaselineSession, streamBaselineMessage } from "@/lib/api";

interface Message {
  role: "user" | "assistant";
  content: string;
}

export default function BaselineChatPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");
  const [streamTarget, setStreamTarget] = useState("");
  const streamRef = useRef("");
  const streamDoneRef = useRef(false);
  const { displayed: typedContent, done: typedDone } = useTypewriter(streamTarget);

  useEffect(() => {
    if (streamTarget && streamDoneRef.current && typedDone) {
      setMessages((prev) => [...prev, { role: "assistant", content: streamTarget }]);
      setStreamTarget("");
      streamRef.current = "";
      streamDoneRef.current = false;
      setLoading(false);
    }
  }, [typedDone, streamTarget]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/register");
    }
  }, [user, authLoading, router]);

  const handleStart = useCallback(async () => {
    setStarting(true);
    setError("");
    try {
      const result = await startBaselineSession();
      setSessionId(result.session_id);
      setMessages([{ role: "assistant", content: result.opening_message }]);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Алдаа гарлаа.");
    } finally {
      setStarting(false);
    }
  }, []);

  const handleSend = async (message: string) => {
    if (!sessionId) return;
    setMessages((prev) => [...prev, { role: "user", content: message }]);
    setLoading(true);
    setStreamTarget("");
    streamRef.current = "";
    streamDoneRef.current = false;

    streamBaselineMessage(
      sessionId,
      message,
      (chunk) => {
        streamRef.current += chunk;
        setStreamTarget(streamRef.current);
      },
      () => {
        streamDoneRef.current = true;
      }
    );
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
        <div className="px-4 md:px-6 py-3 bg-dark-bg">
          <h2 className="text-sm font-medium text-text-primary">Туслах</h2>
          <p className="text-xs text-text-muted">Сэтгэл зүйн дэмжлэгийн ерөнхий туслах</p>
        </div>

        {!sessionId ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center max-w-sm px-4">
              <div className="w-14 h-14 bg-accent-green/15 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#10a37f" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-text-primary mb-1.5 tracking-tight">
                Туслах
              </h3>
              <p className="text-sm text-text-secondary mb-6 leading-relaxed">
                Сэтгэл зүйн дэмжлэг үзүүлэх ерөнхий туслах. Юу ч ярилцаж болно.
              </p>
              {error && (
                <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 mb-4">
                  <p className="text-xs text-red-400">{error}</p>
                </div>
              )}
              <button
                onClick={handleStart}
                disabled={starting}
                className="bg-accent-green text-white px-6 py-2.5 rounded-lg text-sm font-medium hover:bg-accent-green-hover transition-colors disabled:opacity-50"
              >
                {starting ? "Бэлтгэж байна..." : "Яриа эхлүүлэх"}
              </button>
            </div>
          </div>
        ) : (
          <ChatWindow
            messages={messages}
            onSend={handleSend}
            loading={loading}
            avatarLabel="Т"
            placeholder="Мессеж бичих..."
            streamingContent={streamTarget ? typedContent : undefined}
          />
        )}
      </div>
    </PageShell>
  );
}
