"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import PageShell from "@/components/PageShell";
import { submitSurvey } from "@/lib/api";

type Likert5 = 1 | 2 | 3 | 4 | 5;
type Likert7 = 1 | 2 | 3 | 4 | 5 | 6 | 7;

const TWEETS_QUESTIONS: { key: string; text: string; group: string }[] = [
  { key: "ce1", group: "Танин мэдэхүйн оролцоо", text: "Энэхүү чатбот нь сэтгэл зүйн эрүүл мэнддээ анхаарахад илүү хялбар болгосон." },
  { key: "ce2", group: "Танин мэдэхүйн оролцоо", text: "Энэхүү чатбот намайг сэтгэл зүйн эрүүл мэнддээ илүү анхаарахад түлхэц болсон." },
  { key: "ce3", group: "Танин мэдэхүйн оролцоо", text: "Энэхүү чатбот надад сэтгэл зүйн эрүүл байдлын минь талаар илүү гүнзгий ойлголттой болоход тусалсан." },
  { key: "ae4", group: "Сэтгэл хөдлөлийн оролцоо", text: "Энэхүү чатботыг ашиглах нь надад тааламжтай байсан." },
  { key: "ae5", group: "Сэтгэл хөдлөлийн оролцоо", text: "Чатботоор дамжуулан өөрийн сайжирч байгааг харах нь урамтай байсан." },
  { key: "ae6", group: "Сэтгэл хөдлөлийн оролцоо", text: "Энэхүү чатбот миний хувь хүн, онцлогт яг тохирсон мэт санагдсан." },
];

const CMOTS_QUESTIONS: { key: string; text: string; group: string }[] = [
  { key: "im1", group: "Дотоод сэдэл", text: "...учир нь өөрийгөө нээн таних үйл явц надад сонирхолтой санагддаг." },
  { key: "im2", group: "Дотоод сэдэл", text: "...учир нь энэ арга барил нь сонирхолтой." },
  { key: "im3", group: "Дотоод сэдэл", text: "...учир нь энэ нь миний хувьд үнэ цэнтэй зүйл мөн." },
  { key: "ir4", group: "Ухамсарласан ач холбогдол", text: "...учир нь энэ нь миний хувийн зорилгод хүрэхэд тусална гэдэгт итгэлтэй байна." },
  { key: "ir5", group: "Ухамсарласан ач холбогдол", text: "...учир нь энэ нь миний хувь хүний хөгжилд чухал ач холбогдолтой." },
  { key: "ir6", group: "Ухамсарласан ач холбогдол", text: "...учир нь сэтгэл зүйн эрүүл мэндээ сайжруулахад бодит үр өгөөжтэй гэж үзэж байна." },
];

const UTAUT_QUESTIONS: { key: string; text: string; group: string }[] = [
  { key: "pe1", group: "Гүйцэтгэлийн хүлээлт", text: "Энэхүү чатбот нь сэтгэл зүйн эрүүл мэндийг сайжруулахад тустай гэж бодож байна." },
  { key: "pe2", group: "Гүйцэтгэлийн хүлээлт", text: "Энэхүү чатботыг ашиглах нь сэтгэл зүйн асуудлаа шийдвэрлэхэд илүү дөхөм болгоно." },
  { key: "ee3", group: "Хүчин чармайлтын хүлээлт", text: "Чатботтой харилцах үйл явц ойлгомжтой бөгөөд тодорхой байсан." },
  { key: "ee4", group: "Хүчин чармайлтын хүлээлт", text: "Чатботыг ашиглахад хялбар, төвөггүй байсан." },
  { key: "bi5", group: "Зан үйлийн зорилго", text: "Хэрэв боломжтой бол ирээдүйд энэхүү чатботыг үргэлжлүүлэн ашиглах төлөвлөгөөтэй байна." },
  { key: "at6", group: "Хандлага", text: "Сэтгэл зүйн эрүүл мэнддээ анхаарахад энэхүү чатботыг ашиглах нь зөв шийдэл гэж үзэж байна." },
];

const BELIEVABILITY_QUESTIONS: { key: string; text: string }[] = [
  { key: "b1", text: "Энэхүү чатбот миний ирээдүйн хувилбар гэдэг нь үнэмшилтэй санагдсан." },
  { key: "b2", text: "Чатботын өгч буй хариултууд яг л миний өөрийн бодол санаа шиг мэдрэгдсэн." },
  { key: "b3", text: "Ирээдүйд би өөрөө яг ингэж ярьж, сэтгэж чадна гэж төсөөлөгдсөн." },
  { key: "b4", text: "Энэхүү чатбот намайг хувь хүн талаас минь ойлгож байна гэсэн мэдрэмж төрсөн." },
  { key: "b5", text: "Чатботын өгсөн зөвлөгөө нь яг л би өөрөө өөртөө өгөх байсан зөвлөгөөтэй ижил санагдсан." },
  { key: "b6", text: "Харилцан ярианы үеэр \"өөрийнхөө толин тусгалтай\" ярилцаж байгаа мэт мэдрэгдсэн." },
];

const OPEN_QUESTIONS: { key: string; text: string; cloneOnly?: boolean }[] = [
  { key: "general", text: "Энэхүү чатботтой харилцсан ерөнхий сэтгэгдэл, туршлагаасаа хуваалцана уу." },
  { key: "understood", text: "Чатбот таныг үнэхээр ойлгож байна гэх мэдрэмж төрсөн үү? Хэрэв тийм бол харилцан ярианы ямар хэсэгт тэгж мэдрэгдсэн бэ?" },
  { key: "self_recognition", text: "Чатботын хариултууд дунд танд өөрийн тань мэт, эсвэл маш танил дотно санагдсан зүйл байсан уу? Дэлгэрэнгүй тайлбарлана уу.", cloneOnly: true },
  { key: "reuse", text: "Та энэхүү чатботыг цаашид дахин ашиглахыг хүсэж байна уу? Яагаад?" },
];

interface LikertRowProps {
  questionKey: string;
  text: string;
  index: number;
  scale: number;
  value: number | undefined;
  onChange: (v: number) => void;
}

function LikertRow({ questionKey, text, index, scale, value, onChange }: LikertRowProps) {
  return (
    <div className="py-5 border-b border-dark-border/30 last:border-b-0">
      <div className="flex gap-3 mb-3">
        <span className="flex-shrink-0 w-7 h-7 rounded-full bg-dark-bg border border-dark-border/60 flex items-center justify-center text-[11px] font-medium text-text-muted">
          {index}
        </span>
        <p className="text-sm text-text-primary leading-relaxed pt-0.5">{text}</p>
      </div>
      <div className="pl-10">
        <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-text-muted mb-2">
          <span>Огт санал нийлэхгүй</span>
          <span>Бүрэн санал нийлнэ</span>
        </div>
        <div className="flex items-center gap-1.5">
          {Array.from({ length: scale }, (_, i) => i + 1).map((v) => {
            const selected = value === v;
            return (
              <label
                key={v}
                className={`group relative flex-1 cursor-pointer transition-all`}
              >
                <input
                  type="radio"
                  name={questionKey}
                  value={v}
                  checked={selected}
                  onChange={() => onChange(v)}
                  className="sr-only"
                />
                <div
                  className={`h-10 rounded-lg flex items-center justify-center text-xs font-semibold transition-all border ${
                    selected
                      ? "bg-accent-green text-white border-accent-green shadow-[0_0_0_3px_rgba(16,163,127,0.18)]"
                      : "bg-dark-bg/40 text-text-secondary border-dark-border/60 hover:border-accent-green/50 hover:text-text-primary"
                  }`}
                >
                  {v}
                </div>
              </label>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface SectionHeaderProps {
  index: number;
  title: string;
  subtitle?: string;
  scaleHint: string;
  badge?: string;
  badgeTone?: "green" | "amber";
  italic?: string;
}

function SectionHeader({ index, title, subtitle, scaleHint, badge, badgeTone, italic }: SectionHeaderProps) {
  return (
    <div className="mb-5">
      <div className="flex items-center gap-3 mb-1.5">
        <div className="w-9 h-9 rounded-xl bg-accent-green/10 border border-accent-green/30 flex items-center justify-center text-accent-green text-sm font-semibold">
          {index}
        </div>
        <h2 className="text-base font-semibold text-text-primary tracking-tight">
          {title}
        </h2>
        {badge && (
          <span
            className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
              badgeTone === "amber"
                ? "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                : "bg-accent-green/15 text-accent-green border border-accent-green/30"
            }`}
          >
            {badge}
          </span>
        )}
      </div>
      {subtitle && (
        <p className="text-xs text-text-muted ml-12 mb-1">{subtitle}</p>
      )}
      {italic && (
        <p className="text-xs text-text-secondary italic ml-12 mb-1 leading-relaxed">
          {italic}
        </p>
      )}
      <p className="text-[11px] text-text-muted ml-12 font-mono">{scaleHint}</p>
    </div>
  );
}

interface QuestionGroupProps {
  label: string;
  children: React.ReactNode;
}

function QuestionGroup({ label, children }: QuestionGroupProps) {
  return (
    <div className="mb-2">
      <div className="flex items-center gap-2 mb-1 mt-3">
        <div className="h-px flex-1 bg-gradient-to-r from-accent-green/40 to-transparent" />
        <span className="text-[10px] font-semibold uppercase tracking-[0.15em] text-accent-green">
          {label}
        </span>
        <div className="h-px flex-1 bg-gradient-to-l from-accent-green/40 to-transparent" />
      </div>
      {children}
    </div>
  );
}

function groupBy<T extends { group: string }>(arr: T[]) {
  return arr.reduce<Record<string, T[]>>((acc, q) => {
    (acc[q.group] ??= []).push(q);
    return acc;
  }, {});
}

export default function SurveyPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [arm, setArm] = useState<string>("");
  const [tweets, setTweets] = useState<Record<string, Likert5>>({});
  const [cmots, setCmots] = useState<Record<string, Likert5>>({});
  const [utaut, setUtaut] = useState<Record<string, Likert7>>({});
  const [believability, setBelievability] = useState<Record<string, Likert5>>({});
  const [openAnswers, setOpenAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/register");
    }
  }, [user, authLoading, router]);

  const showBelievability = arm === "B" || arm === "C";

  const progress = useMemo(() => {
    const totalRequired =
      TWEETS_QUESTIONS.length +
      CMOTS_QUESTIONS.length +
      UTAUT_QUESTIONS.length +
      (showBelievability ? BELIEVABILITY_QUESTIONS.length : 0) +
      1; // arm
    let filled = 0;
    if (arm) filled++;
    filled += Object.keys(tweets).length;
    filled += Object.keys(cmots).length;
    filled += Object.keys(utaut).length;
    if (showBelievability) filled += Object.keys(believability).length;
    return Math.min(100, Math.round((filled / totalRequired) * 100));
  }, [arm, tweets, cmots, utaut, believability, showBelievability]);

  if (authLoading || !user) {
    return (
      <div className="h-screen flex items-center justify-center bg-dark-bg">
        <div className="w-5 h-5 border-2 border-text-muted border-t-accent-green rounded-full animate-spin" />
      </div>
    );
  }

  const handleSubmit = async () => {
    setSubmitting(true);
    setError("");
    try {
      await submitSurvey({
        arm: arm || null,
        tweets,
        cmots,
        utaut,
        believability: showBelievability ? believability : null,
        open_answers: openAnswers,
      });
      setSubmitted(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Илгээхэд алдаа гарлаа.");
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <PageShell>
        <main className="flex-1 overflow-y-auto p-6">
          <div className="max-w-xl mx-auto mt-16 text-center">
            <div className="relative inline-block mb-6">
              <div className="absolute inset-0 bg-accent-green/30 blur-2xl rounded-full" />
              <div className="relative w-16 h-16 bg-accent-green rounded-2xl flex items-center justify-center mx-auto">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
            </div>
            <h2 className="text-2xl font-semibold text-text-primary mb-2 tracking-tight">
              Баярлалаа!
            </h2>
            <p className="text-sm text-text-secondary leading-relaxed mb-6">
              Таны хариулт амжилттай хадгалагдлаа.<br />
              Судалгаанд оролцсонд гүн талархал илэрхийлье.
            </p>
            <button
              onClick={() => router.push("/")}
              className="bg-dark-card border border-dark-border/60 text-text-primary text-sm px-5 py-2.5 rounded-lg hover:border-accent-green/60 transition-colors"
            >
              Нүүр хуудас руу буцах
            </button>
          </div>
        </main>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <main className="flex-1 overflow-y-auto">
        {/* Progress bar */}
        <div className="sticky top-0 z-10 bg-dark-bg/95 backdrop-blur-sm border-b border-dark-border/40">
          <div className="max-w-3xl mx-auto px-4 md:px-6 py-3">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] uppercase tracking-wider text-text-muted">
                Бөглөсөн ахиц
              </span>
              <span className="text-xs font-medium text-text-primary">{progress}%</span>
            </div>
            <div className="h-1.5 bg-dark-card rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-accent-green to-emerald-400 transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>

        <div className="max-w-3xl mx-auto px-4 md:px-6 py-8 pb-32">
          {/* Hero */}
          <div className="mb-8">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent-green/10 border border-accent-green/30 text-accent-green text-[11px] font-medium mb-3">
              <span className="w-1.5 h-1.5 rounded-full bg-accent-green animate-pulse" />
              Туршилтын дараах асуумж
            </div>
            <h1 className="text-2xl md:text-3xl font-semibold text-text-primary tracking-tight mb-3">
              Таны санал бидний хувьд маш чухал
            </h1>
            <p className="text-sm text-text-secondary leading-relaxed max-w-2xl">
              Энэхүү судалгааны үр дүнг зөвхөн эрдэм шинжилгээний зорилгоор ашиглах
              бөгөөд таны хувийн мэдээллийг бүрэн нууцална. Энд зөв эсвэл буруу
              хариулт гэж байхгүй тул өөрийн бодит мэдрэмж, туршлагад үндэслэн
              чөлөөтэй хариулна уу.
            </p>
          </div>

          {/* Arm selector */}
          <section className="bg-gradient-to-br from-dark-card to-dark-card/50 border border-dark-border/60 rounded-2xl p-6 mb-6">
            <h2 className="text-sm font-medium text-text-primary mb-1">
              Та аль бүлэгт хамаарагдаж байсан бэ?
            </h2>
            <p className="text-xs text-text-muted mb-4">
              Туршилтын үеэр аль чатботыг ашигласнаа сонгоно уу.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[
                { v: "A", l: "Туслах", d: "Baseline" },
                { v: "B", l: "Clone", d: "Ирээдүйн өөр" },
                { v: "C", l: "Clone + Тэмдэглэл", d: "Дэлгэрэнгүй" },
              ].map(({ v, l, d }) => {
                const selected = arm === v;
                return (
                  <label
                    key={v}
                    className={`relative cursor-pointer rounded-xl p-3 transition-all border-2 ${
                      selected
                        ? "bg-accent-green/10 border-accent-green"
                        : "bg-dark-bg/40 border-dark-border/60 hover:border-accent-green/40"
                    }`}
                  >
                    <input
                      type="radio"
                      name="arm"
                      value={v}
                      checked={selected}
                      onChange={() => setArm(v)}
                      className="sr-only"
                    />
                    <div className="flex items-center gap-2 mb-0.5">
                      <span
                        className={`text-xs font-bold ${
                          selected ? "text-accent-green" : "text-text-muted"
                        }`}
                      >
                        Бүлэг {v}
                      </span>
                      {selected && (
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#10a37f" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      )}
                    </div>
                    <p className="text-sm font-medium text-text-primary">{l}</p>
                    <p className="text-[11px] text-text-muted mt-0.5">{d}</p>
                  </label>
                );
              })}
            </div>
          </section>

          {/* Section 1 — TWEETS */}
          <section className="bg-dark-card border border-dark-border/60 rounded-2xl p-6 mb-6">
            <SectionHeader
              index={1}
              title="Хэрэглэгчийн идэвх оролцоо"
              subtitle="TWEETS — User Engagement Scale"
              scaleHint="1 = Огт санал нийлэхгүй  →  5 = Бүрэн санал нийлнэ"
            />
            {Object.entries(groupBy(TWEETS_QUESTIONS)).map(([group, qs]) => (
              <QuestionGroup key={group} label={group}>
                {qs.map((q, i) => (
                  <LikertRow
                    key={q.key}
                    questionKey={`tw_${q.key}`}
                    index={TWEETS_QUESTIONS.indexOf(q) + 1}
                    text={q.text}
                    scale={5}
                    value={tweets[q.key]}
                    onChange={(v) =>
                      setTweets((s) => ({ ...s, [q.key]: v as Likert5 }))
                    }
                  />
                ))}
              </QuestionGroup>
            ))}
          </section>

          {/* Section 2 — CMOTS */}
          <section className="bg-dark-card border border-dark-border/60 rounded-2xl p-6 mb-6">
            <SectionHeader
              index={2}
              title="Сэдэлжилт"
              subtitle="CMOTS — Motivation Scale"
              italic="“Хэрэв энэхүү хиймэл оюун ухаант чатботыг цаашид ашиглах боломжтой бол би дараах шалтгааны улмаас ашиглах хүсэлтэй байна. Үүнд...”"
              scaleHint="1 = Огт санал нийлэхгүй  →  5 = Бүрэн санал нийлнэ"
            />
            {Object.entries(groupBy(CMOTS_QUESTIONS)).map(([group, qs]) => (
              <QuestionGroup key={group} label={group}>
                {qs.map((q) => (
                  <LikertRow
                    key={q.key}
                    questionKey={`cm_${q.key}`}
                    index={CMOTS_QUESTIONS.indexOf(q) + 1}
                    text={q.text}
                    scale={5}
                    value={cmots[q.key]}
                    onChange={(v) =>
                      setCmots((s) => ({ ...s, [q.key]: v as Likert5 }))
                    }
                  />
                ))}
              </QuestionGroup>
            ))}
          </section>

          {/* Section 3 — UTAUT */}
          <section className="bg-dark-card border border-dark-border/60 rounded-2xl p-6 mb-6">
            <SectionHeader
              index={3}
              title="Технологийг хүлээн зөвшөөрөх хандлага"
              subtitle="UTAUT"
              scaleHint="1 = Огт санал нийлэхгүй  →  7 = Бүрэн санал нийлнэ"
            />
            {Object.entries(groupBy(UTAUT_QUESTIONS)).map(([group, qs]) => (
              <QuestionGroup key={group} label={group}>
                {qs.map((q) => (
                  <LikertRow
                    key={q.key}
                    questionKey={`ut_${q.key}`}
                    index={UTAUT_QUESTIONS.indexOf(q) + 1}
                    text={q.text}
                    scale={7}
                    value={utaut[q.key]}
                    onChange={(v) =>
                      setUtaut((s) => ({ ...s, [q.key]: v as Likert7 }))
                    }
                  />
                ))}
              </QuestionGroup>
            ))}
          </section>

          {/* Section 4 — Believability */}
          {showBelievability && (
            <section className="bg-gradient-to-br from-dark-card to-accent-green/[0.03] border border-accent-green/20 rounded-2xl p-6 mb-6">
              <SectionHeader
                index={4}
                title="Үнэмшилтэй байдал"
                subtitle="Believability"
                badge="Зөвхөн B / C бүлэг"
                badgeTone="amber"
                scaleHint="1 = Огт санал нийлэхгүй  →  5 = Бүрэн санал нийлнэ"
              />
              {BELIEVABILITY_QUESTIONS.map((q, i) => (
                <LikertRow
                  key={q.key}
                  questionKey={`bv_${q.key}`}
                  index={i + 1}
                  text={q.text}
                  scale={5}
                  value={believability[q.key]}
                  onChange={(v) =>
                    setBelievability((s) => ({ ...s, [q.key]: v as Likert5 }))
                  }
                />
              ))}
            </section>
          )}

          {/* Section 5 — Open answers */}
          <section className="bg-dark-card border border-dark-border/60 rounded-2xl p-6 mb-6">
            <SectionHeader
              index={5}
              title="Нээлттэй асуултууд"
              subtitle="Чөлөөт хариулт"
              scaleHint="Дэлгэрэнгүй бичих боломжтой"
            />
            <div className="space-y-5">
              {OPEN_QUESTIONS.filter(
                (q) => !q.cloneOnly || showBelievability
              ).map((q, i) => (
                <div key={q.key}>
                  <div className="flex gap-3 mb-2">
                    <span className="flex-shrink-0 w-7 h-7 rounded-full bg-dark-bg border border-dark-border/60 flex items-center justify-center text-[11px] font-medium text-text-muted">
                      {i + 1}
                    </span>
                    <label className="text-sm text-text-primary leading-relaxed pt-0.5">
                      {q.text}
                    </label>
                  </div>
                  <div className="pl-10">
                    <textarea
                      value={openAnswers[q.key] || ""}
                      onChange={(e) =>
                        setOpenAnswers((s) => ({ ...s, [q.key]: e.target.value }))
                      }
                      rows={4}
                      className="w-full bg-dark-bg/60 border border-dark-border/60 rounded-xl p-3.5 text-sm text-text-primary placeholder:text-text-muted/60 focus:outline-none focus:border-accent-green/60 focus:ring-2 focus:ring-accent-green/15 resize-none transition-all"
                      placeholder="Хариултаа энд бичнэ үү..."
                    />
                    <div className="text-right text-[10px] text-text-muted mt-1">
                      {(openAnswers[q.key] || "").length} тэмдэгт
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {error && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 mb-4 flex items-start gap-3">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0 mt-0.5">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <p className="text-sm text-red-400">{error}</p>
            </div>
          )}
        </div>

        {/* Sticky submit bar */}
        <div className="fixed bottom-0 left-0 right-0 lg:left-[260px] bg-gradient-to-t from-dark-bg via-dark-bg to-dark-bg/80 backdrop-blur-sm border-t border-dark-border/40 py-3 px-4 md:px-6 z-20">
          <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
            <div className="text-xs text-text-muted hidden sm:block">
              Ахиц: <span className="text-text-primary font-medium">{progress}%</span>
            </div>
            <button
              onClick={handleSubmit}
              disabled={submitting || progress < 100}
              className="flex-1 sm:flex-none bg-accent-green text-white py-3 px-8 rounded-xl text-sm font-medium hover:bg-accent-green-hover transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-[0_0_20px_rgba(16,163,127,0.25)] disabled:shadow-none"
            >
              {submitting
                ? "Илгээж байна..."
                : progress < 100
                ? `Бүх асуултыг бөглөнө үү (${progress}%)`
                : "Хариултаа илгээх →"}
            </button>
          </div>
        </div>
      </main>
    </PageShell>
  );
}
