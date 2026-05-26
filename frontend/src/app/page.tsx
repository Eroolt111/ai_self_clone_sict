"use client";

import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import PageShell from "@/components/PageShell";

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-dark-bg">
        <div className="w-5 h-5 border-2 border-text-muted border-t-accent-green rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="h-screen flex items-center justify-center bg-dark-bg">
        <div className="max-w-md w-full px-6 text-center">
          <div className="w-12 h-12 bg-accent-green rounded-lg flex items-center justify-center mx-auto mb-5">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
            </svg>
          </div>
          <h1 className="text-2xl font-semibold text-text-primary mb-2 tracking-tight">
            AI self-clone системд тавтай морилно уу!
          </h1>
          <p className="text-sm text-text-secondary mb-8 leading-relaxed">
            AI-д суурилсан сэтгэцийн эрүүл мэндийн дэмжлэгийн систем.
            Өөрийнхөө ирээдүйн хувилбартай ярилцаарай.
          </p>
          <div className="space-y-2.5">
            <button
              onClick={() => router.push("/register")}
              className="w-full bg-accent-green text-white py-2.5 rounded-lg text-sm font-medium hover:bg-accent-green-hover transition-colors"
            >
              Бүртгүүлэх
            </button>
            <button
              onClick={() => router.push("/register?mode=login")}
              className="w-full bg-dark-card text-text-primary py-2.5 rounded-lg text-sm font-medium hover:bg-dark-border/40 transition-colors border border-dark-border/60"
            >
              Нэвтрэх
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <PageShell>
      <main className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-lg text-center">
          <h2 className="text-xl font-semibold text-text-primary mb-2 tracking-tight">
            Тавтай морил, <span style={{ color: "#22d3ee" }}>{user.name}</span>!
          </h2>
          <p className="text-sm text-text-secondary mb-8 leading-relaxed">
            Эхлэхийн тулд &ldquo;Зөвлөгч Найз&rdquo; хэсэг рүү орж найзтайгаа
            ярилцаарай. Дор хаяж 10 мессеж илгээсний дараа clone чат
            ашиглах боломжтой болно.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => router.push("/friend-chat")}
              className="bg-dark-card border border-dark-border/40 rounded-xl p-4 hover:border-accent-green/60 transition-all text-left group"
            >
              <div className="w-8 h-8 rounded-lg bg-accent-green/10 flex items-center justify-center mb-3 group-hover:bg-accent-green/20 transition-colors">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#10a37f" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17 8h2a2 2 0 012 2v6a2 2 0 01-2 2h-2v4l-4-4H9a1.994 1.994 0 01-1.414-.586m0 0L11 14h4a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2v4l.586-.586z" />
                </svg>
              </div>
              <p className="text-sm font-medium text-text-primary">
                Зөвлөгч Найз
              </p>
              <p className="text-xs text-text-muted mt-1">
                Найзтайгаа ярилцах
              </p>
            </button>
            <button
              onClick={() => router.push("/clone-chat")}
              className="bg-dark-card border border-dark-border/40 rounded-xl p-4 hover:border-accent-green/60 transition-all text-left group"
            >
              <div className="w-8 h-8 rounded-lg bg-accent-green/10 flex items-center justify-center mb-3 group-hover:bg-accent-green/20 transition-colors">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#10a37f" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                </svg>
              </div>
              <p className="text-sm font-medium text-text-primary">Clone чат</p>
              <p className="text-xs text-text-muted mt-1">
                Ирээдүйн өөртэйгөө ярих
              </p>
            </button>
          </div>
        </div>
      </main>
    </PageShell>
  );
}
