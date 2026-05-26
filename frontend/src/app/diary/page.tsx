"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import PageShell from "@/components/PageShell";
import DiaryEditor from "@/components/DiaryEditor";
import { submitDiaryEntry, getDiaryEntries, deleteDiaryEntry, DiaryEntry } from "@/lib/api";

export default function DiaryPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [entries, setEntries] = useState<DiaryEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingEntries, setLoadingEntries] = useState(true);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/register");
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (user) {
      getDiaryEntries()
        .then(setEntries)
        .catch(() => {})
        .finally(() => setLoadingEntries(false));
    }
  }, [user]);

  const handleSubmit = async (content: string) => {
    setLoading(true);
    try {
      const entry = await submitDiaryEntry(content);
      setEntries((prev) => [entry, ...prev]);
    } catch {
      alert("Тэмдэглэл хадгалахад алдаа гарлаа.");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await deleteDiaryEntry(id);
      setEntries((prev) => prev.filter((e) => e.id !== id));
    } catch {
      alert("Устгахад алдаа гарлаа.");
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
      <main className="flex-1 overflow-y-auto">
        <div className="max-w-2xl mx-auto p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-lg font-semibold text-text-primary tracking-tight">
                Тэмдэглэл
              </h2>
              <p className="text-xs text-text-muted mt-1">
                Бодол, мэдрэмжээ бичээрэй. Clone чатыг илүү нарийвчалсан болгоно.
              </p>
            </div>
            <button
              onClick={() => router.push("/clone-chat")}
              className="text-xs text-accent-green hover:text-accent-green-hover transition-colors"
            >
              Алгасах &rarr;
            </button>
          </div>

          <DiaryEditor onSubmit={handleSubmit} loading={loading} />

          <div className="mt-8 space-y-3">
            {loadingEntries ? (
              <div className="flex justify-center py-8">
                <div className="w-5 h-5 border-2 border-text-muted border-t-accent-green rounded-full animate-spin" />
              </div>
            ) : entries.length === 0 ? (
              <p className="text-text-muted text-sm text-center py-8">
                Тэмдэглэл байхгүй байна.
              </p>
            ) : (
              entries.map((entry) => (
                <div
                  key={entry.id}
                  className="bg-dark-card rounded-lg p-4 border border-dark-border/30"
                >
                  <div className="flex justify-between items-start mb-2">
                    <p className="text-[11px] text-text-muted">
                      {new Date(entry.created_at).toLocaleDateString("mn-MN", {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                    <button
                      onClick={() => handleDelete(entry.id)}
                      className="text-[11px] text-text-muted hover:text-red-400 transition-colors"
                    >
                      Устгах
                    </button>
                  </div>
                  <p className="text-sm text-text-primary whitespace-pre-wrap leading-relaxed">
                    {entry.content}
                  </p>
                  {entry.analysis && (
                    <div className="mt-3 pt-3 border-t border-dark-border/30">
                      <p className="text-[11px] text-text-muted mb-1.5">
                        Шинжилгээ:
                      </p>
                      {(entry.analysis as { primary_emotions?: string[] })
                        .primary_emotions && (
                        <div className="flex flex-wrap gap-1">
                          {(
                            entry.analysis as { primary_emotions: string[] }
                          ).primary_emotions.map((emotion, i) => (
                            <span
                              key={i}
                              className="text-[11px] bg-dark-sidebar px-2 py-0.5 rounded text-text-secondary"
                            >
                              {emotion}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          {entries.length > 0 && (
            <div className="mt-6 text-center">
              <button
                onClick={() => router.push("/clone-chat")}
                className="bg-accent-green text-white px-6 py-2.5 rounded-lg text-sm font-medium hover:bg-accent-green-hover transition-colors"
              >
                Clone чат руу үргэлжлүүлэх
              </button>
            </div>
          )}
        </div>
      </main>
    </PageShell>
  );
}
