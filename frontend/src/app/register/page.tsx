"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { register, login } from "@/lib/api";
import K6Survey from "@/components/K6Survey";

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="h-screen flex items-center justify-center bg-dark-bg">
          <div className="w-5 h-5 border-2 border-text-muted border-t-accent-green rounded-full animate-spin" />
        </div>
      }
    >
      <RegisterContent />
    </Suspense>
  );
}

function RegisterContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setAuth } = useAuth();

  const isLogin = searchParams.get("mode") === "login";
  const [mode, setMode] = useState<"login" | "register">(
    isLogin ? "login" : "register"
  );
  const [step, setStep] = useState<"form" | "k6" | "ineligible">("form");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    setLoading(true);
    setError("");
    try {
      const result = await login(email, password);
      setAuth(result.access_token, result.user);
      router.push("/");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Алдаа гарлаа");
    } finally {
      setLoading(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "login") {
      handleLogin();
    } else {
      setStep("k6");
    }
  };

  const handleK6Complete = async (responses: number[]) => {
    setLoading(true);
    setError("");
    try {
      const result = await register({ name, email, password, k6_responses: responses });
      if (!result.user.is_eligible) {
        setStep("ineligible");
        return;
      }
      setAuth(result.access_token, result.user);
      router.push("/friend-chat");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Алдаа гарлаа");
    } finally {
      setLoading(false);
    }
  };

  if (step === "ineligible") {
    return (
      <div className="h-screen flex items-center justify-center bg-dark-bg">
        <div className="max-w-md w-full px-6 text-center">
          <div className="w-14 h-14 bg-red-500/15 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <span className="text-red-400 text-xl">!</span>
          </div>
          <h2 className="text-lg font-semibold text-text-primary mb-2 tracking-tight">
            Мэргэжлийн тусламж авахыг зөвлөж байна
          </h2>
          <p className="text-sm text-text-secondary mb-6 leading-relaxed">
            Таны K6 үнэлгээний дүнгээс харахад одоогоор мэргэжлийн сэтгэл
            зүйчийн тусламж авах нь илүү тохиромжтой байна.
          </p>
          <div className="bg-dark-card rounded-lg p-4 text-left text-sm text-text-secondary space-y-1.5 border border-dark-border/30">
            <p>Яаралтай тусламж: 103</p>
            <p>Сэтгэцийн эрүүл мэндийн шугам: 1800-2000</p>
          </div>
        </div>
      </div>
    );
  }

  if (step === "k6") {
    return (
      <div className="min-h-screen overflow-y-auto py-10 bg-dark-bg">
        <div className="max-w-lg w-full mx-auto px-6">
          {error && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 mb-4">
              <p className="text-xs text-red-400">{error}</p>
            </div>
          )}
          <K6Survey onComplete={handleK6Complete} />
          {loading && (
            <div className="flex justify-center mt-4">
              <div className="w-5 h-5 border-2 border-text-muted border-t-accent-green rounded-full animate-spin" />
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex items-center justify-center bg-dark-bg">
      <div className="max-w-sm w-full px-6">
        <div className="w-14 h-14 bg-[#9468e7]/15 rounded-2xl flex items-center justify-center mx-auto mb-5">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#9468e7" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="8" width="18" height="12" rx="2" />
            <circle cx="8.5" cy="13.5" r="1.5" fill="#9468e7" stroke="none" />
            <circle cx="15.5" cy="13.5" r="1.5" fill="#9468e7" stroke="none" />
            <path d="M9 17h6" />
            <path d="M12 8V5" />
            <circle cx="12" cy="4" r="1" fill="#9468e7" stroke="none" />
          </svg>
        </div>
        <h2 className="text-xl font-semibold text-text-primary mb-6 text-center tracking-tight">
          {mode === "login" ? "Нэвтрэх" : "Бүртгүүлэх"}
        </h2>

        {error && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 mb-4">
            <p className="text-xs text-red-400">{error}</p>
          </div>
        )}

        <form onSubmit={handleFormSubmit} className="space-y-3">
          {mode === "register" && (
            <input
              type="text"
              placeholder="Нэр"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full bg-dark-input text-text-primary border border-dark-border/60 rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-text-muted/40 placeholder:text-text-muted transition-colors"
            />
          )}
          <input
            type="email"
            placeholder="Имэйл"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full bg-dark-input text-text-primary border border-dark-border/60 rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-text-muted/40 placeholder:text-text-muted transition-colors"
          />
          <input
            type="password"
            placeholder="Нууц үг"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="w-full bg-dark-input text-text-primary border border-dark-border/60 rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-text-muted/40 placeholder:text-text-muted transition-colors"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-accent-green text-white py-2.5 rounded-lg text-sm font-medium hover:bg-accent-green-hover transition-colors disabled:opacity-50"
          >
            {loading
              ? "Ачаалж байна..."
              : mode === "login"
              ? "Нэвтрэх"
              : "Үргэлжлүүлэх"}
          </button>
        </form>

        <p className="text-center text-xs text-text-muted mt-4">
          {mode === "login" ? (
            <>
              Бүртгэлгүй юу?{" "}
              <button
                onClick={() => setMode("register")}
                className="text-accent-green hover:underline"
              >
                Бүртгүүлэх
              </button>
            </>
          ) : (
            <>
              Бүртгэлтэй юу?{" "}
              <button
                onClick={() => setMode("login")}
                className="text-accent-green hover:underline"
              >
                Нэвтрэх
              </button>
            </>
          )}
        </p>
      </div>
    </div>
  );
}
