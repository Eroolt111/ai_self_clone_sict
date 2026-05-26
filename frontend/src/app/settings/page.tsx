"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import PageShell from "@/components/PageShell";

export default function SettingsPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/register");
    }
  }, [user, authLoading, router]);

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
        <div className="max-w-lg mx-auto p-6">
          <h2 className="text-lg font-semibold text-text-primary mb-6 tracking-tight">
            Тохиргоо
          </h2>

          <div className="space-y-3">
            <div className="bg-dark-card rounded-lg p-4 border border-dark-border/30">
              <p className="text-[11px] text-text-muted mb-1">Нэр</p>
              <p className="text-sm text-text-primary">{user.name}</p>
            </div>

            <div className="bg-dark-card rounded-lg p-4 border border-dark-border/30">
              <p className="text-[11px] text-text-muted mb-1">Имэйл</p>
              <p className="text-sm text-text-primary">{user.email}</p>
            </div>

            <div className="bg-dark-card rounded-lg p-4 border border-dark-border/30">
              <p className="text-[11px] text-text-muted mb-1">K6 оноо</p>
              <p className="text-sm text-text-primary">
                {user.k6_score !== null ? `${user.k6_score} / 24` : "Тодорхойгүй"}
              </p>
            </div>

            <div className="bg-dark-card rounded-lg p-4 border border-dark-border/30">
              <p className="text-[11px] text-text-muted mb-1">Төлөв</p>
              <p
                className={`text-sm ${
                  user.is_eligible ? "text-accent-green" : "text-red-400"
                }`}
              >
                {user.is_eligible ? "Идэвхтэй" : "Хязгаарлагдсан"}
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              logout();
              router.push("/");
            }}
            className="w-full mt-8 bg-dark-card text-red-400 border border-dark-border/30 py-2.5 rounded-lg text-sm font-medium hover:bg-red-500/10 transition-colors"
          >
            Гарах
          </button>
        </div>
      </main>
    </PageShell>
  );
}
