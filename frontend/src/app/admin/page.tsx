"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import PageShell from "@/components/PageShell";
import {
  getAdminStats,
  getAdminUsers,
  getAdminUserFriendChat,
  getAdminUserCloneSessions,
  getAdminUserBaselineSessions,
  getAdminUserDiary,
  getAdminSafetyStats,
  deleteAdminUser,
  AdminUser,
  AdminSafetyStats,
  SafetyRecord,
} from "@/lib/api";

interface Stats {
  total_users: number;
  completed_friend_chats: number;
  ssp_analyses_done: number;
  clone_sessions: number;
  diary_entries: number;
}

interface SafetyFlag {
  risk_level?: string | null;
  reason?: string | null;
  llm_risk_level?: string | null;
  llm_reasoning?: string | null;
  action?: string | null;
  message?: string | null;
  created_at?: string | null;
}

interface UserDetail {
  friendChat: {
    messages: { role: string; content: string }[];
    ssp_result: { analysis: string } | null;
    user_profile: Record<string, unknown> | null;
  } | null;
  cloneSessions: {
    id: number;
    created_at: string | null;
    messages: { role: string; content: string }[];
    safety_flags: SafetyFlag[] | null;
  }[];
  baselineSessions: {
    id: number;
    created_at: string | null;
    messages: { role: string; content: string }[];
    safety_flags: SafetyFlag[] | null;
  }[];
  diary: {
    id: number;
    content: string;
    analysis: Record<string, unknown> | null;
    created_at: string | null;
  }[];
}

const SHOW_ADMIN_DETAILS =
  process.env.NEXT_PUBLIC_SHOW_ADMIN_DETAILS?.toLowerCase() === "true";

export default function AdminPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [stats, setStats] = useState<Stats | null>(null);
  const [safetyStats, setSafetyStats] = useState<AdminSafetyStats | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [expandedUser, setExpandedUser] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<string>("friend-chat");
  const [userDetail, setUserDetail] = useState<UserDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    if (!authLoading && (!user || !user.is_admin)) {
      router.push("/");
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (user?.is_admin) {
      getAdminStats().then(setStats).catch(() => {});
      getAdminUsers().then(setUsers).catch(() => {});
      if (SHOW_ADMIN_DETAILS) {
        getAdminSafetyStats().then(setSafetyStats).catch(() => {});
      }
    }
  }, [user]);

  const handleDeleteUser = async (
    e: React.MouseEvent,
    target: AdminUser,
  ) => {
    e.stopPropagation();
    const ok = window.confirm(
      `${target.name} (${target.email})-ийг устгахдаа итгэлтэй байна уу?\n\n` +
        `Энэ хэрэглэгчтэй холбоотой БҮХ өгөгдөл (чат, тэмдэглэл, асуумж г.м) бүрмөсөн устах ба сэргээх боломжгүй.`,
    );
    if (!ok) return;
    try {
      await deleteAdminUser(target.id);
      setUsers((prev) => prev.filter((u) => u.id !== target.id));
      if (expandedUser === target.id) {
        setExpandedUser(null);
        setUserDetail(null);
      }
    } catch (err) {
      window.alert(
        `Устгахад алдаа гарлаа: ${err instanceof Error ? err.message : "Тодорхойгүй"}`,
      );
    }
  };

  const handleExpandUser = async (userId: number) => {
    if (!SHOW_ADMIN_DETAILS) return;
    if (expandedUser === userId) {
      setExpandedUser(null);
      setUserDetail(null);
      return;
    }
    setExpandedUser(userId);
    setActiveTab("friend-chat");
    setDetailLoading(true);
    try {
      const [friendChat, cloneSessions, baselineSessions, diary] = await Promise.all([
        getAdminUserFriendChat(userId),
        getAdminUserCloneSessions(userId),
        getAdminUserBaselineSessions(userId),
        getAdminUserDiary(userId),
      ]);
      setUserDetail({
        friendChat,
        cloneSessions: cloneSessions as UserDetail["cloneSessions"],
        baselineSessions: baselineSessions as UserDetail["baselineSessions"],
        diary,
      });
    } catch {
      setUserDetail(null);
    } finally {
      setDetailLoading(false);
    }
  };

  if (authLoading || !user?.is_admin) {
    return (
      <div className="h-screen flex items-center justify-center bg-dark-bg">
        <div className="w-5 h-5 border-2 border-text-muted border-t-accent-green rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <PageShell>
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-5xl mx-auto px-4 md:px-6 py-6">
          <div className="flex items-center justify-between mb-6">
            <h1 className="text-lg font-semibold text-text-primary">
              Админ хяналтын самбар
            </h1>
            <a
              href="/admin/surveys"
              className="bg-accent-green text-white text-xs font-medium px-4 py-2 rounded-lg hover:bg-accent-green-hover transition-colors"
            >
              Асуумжын үр дүн →
            </a>
          </div>

          {/* Stats */}
          {SHOW_ADMIN_DETAILS && stats && (
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-8">
              <StatCard label="Нийт хэрэглэгч" value={stats.total_users} />
              <StatCard label="Чат дууссан" value={stats.completed_friend_chats} />
              <StatCard label="SSP шинжилгээ" value={stats.ssp_analyses_done} />
              <StatCard label="Clone сешн" value={stats.clone_sessions} />
              <StatCard label="Тэмдэглэл" value={stats.diary_entries} />
            </div>
          )}
          {!SHOW_ADMIN_DETAILS && (
            <div className="bg-dark-card border border-dark-border/40 rounded-lg px-4 py-3 mb-6 text-xs text-text-muted">
              Хэрэглэгчдийн нууцлалыг хүндэтгэн ярианы түүх, SSP, профайлын үр дүнг хадгалахгүй болно. Зөвхөн бүртгэл, асуумжын үр дүнг харах боломжтой.
            </div>
          )}

          {/* Safety system aggregate stats */}
          {SHOW_ADMIN_DETAILS && safetyStats && (
            <SafetyStatsPanel stats={safetyStats} />
          )}

          {/* User list */}
          <h2 className="text-sm font-medium text-text-primary mb-3">
            Хэрэглэгчид
          </h2>
          <div className="space-y-2">
            {users.map((u) => (
              <div key={u.id} className="border border-dark-border/40 rounded-lg overflow-hidden relative">
                {!u.is_admin && (
                  <button
                    onClick={(e) => handleDeleteUser(e, u)}
                    title="Хэрэглэгчийг устгах"
                    className="absolute top-2 right-2 z-10 w-7 h-7 flex items-center justify-center rounded-md text-text-muted hover:text-red-400 hover:bg-red-500/10 transition-colors"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </button>
                )}
                {/* User row */}
                <button
                  onClick={() => handleExpandUser(u.id)}
                  className="w-full px-4 py-3 pr-12 flex items-center justify-between hover:bg-dark-card/40 transition-colors text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-accent-green flex items-center justify-center text-white text-xs font-medium flex-shrink-0">
                      {u.name[0]}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm text-text-primary truncate">
                        {u.name}
                        {u.is_admin && (
                          <span className="ml-2 text-[10px] bg-accent-green/20 text-accent-green px-1.5 py-0.5 rounded">
                            ADMIN
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-text-muted truncate">{u.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 md:gap-4 flex-shrink-0 text-xs text-text-muted">
                    {SHOW_ADMIN_DETAILS && (
                      <>
                        <span className="hidden md:inline">K6: {u.k6_score ?? "-"}</span>
                        <span className="hidden md:inline">Чат: {u.friend_chat_msg_count}/10</span>
                        <span className="hidden md:inline">SSP: {u.has_ssp_result ? "Done" : "-"}</span>
                        <span className="hidden md:inline">Profile: {u.has_user_profile ? "Done" : "-"}</span>
                        <span className="hidden md:inline">Clone: {u.clone_session_count}</span>
                        <svg
                          width="16" height="16" viewBox="0 0 24 24" fill="none"
                          stroke="currentColor" strokeWidth="2"
                          className={`transition-transform ${expandedUser === u.id ? "rotate-180" : ""}`}
                        >
                          <path d="M6 9l6 6 6-6" />
                        </svg>
                      </>
                    )}
                  </div>
                </button>

                {/* Expanded detail */}
                {SHOW_ADMIN_DETAILS && expandedUser === u.id && (
                  <div className="border-t border-dark-border/40 bg-dark-bg">
                    {/* Tabs */}
                    <div className="flex border-b border-dark-border/40 overflow-x-auto">
                      {[
                        { key: "friend-chat", label: "Зөвлөгч найз чат" },
                        { key: "ssp", label: "SSP шинжилгээ" },
                        { key: "profile", label: "User Profile" },
                        { key: "clone", label: "Clone чат" },
                        { key: "baseline", label: "Туслах чат" },
                        { key: "diary", label: "Тэмдэглэл" },
                      ].map((tab) => (
                        <button
                          key={tab.key}
                          onClick={() => setActiveTab(tab.key)}
                          className={`px-4 py-2 text-xs font-medium transition-colors ${
                            activeTab === tab.key
                              ? "text-accent-green border-b-2 border-accent-green"
                              : "text-text-muted hover:text-text-secondary"
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <div className="p-4 max-h-[500px] overflow-y-auto">
                      {detailLoading ? (
                        <div className="flex justify-center py-8">
                          <div className="w-5 h-5 border-2 border-text-muted border-t-accent-green rounded-full animate-spin" />
                        </div>
                      ) : (
                        <>
                          {activeTab === "friend-chat" && (
                            <FriendChatView messages={userDetail?.friendChat?.messages || []} />
                          )}
                          {activeTab === "ssp" && (
                            <SSPView result={userDetail?.friendChat?.ssp_result} />
                          )}
                          {activeTab === "profile" && (
                            <ProfileView profile={userDetail?.friendChat?.user_profile} />
                          )}
                          {activeTab === "clone" && (
                            <CloneView sessions={userDetail?.cloneSessions || []} />
                          )}
                          {activeTab === "baseline" && (
                            <BaselineView sessions={userDetail?.baselineSessions || []} />
                          )}
                          {activeTab === "diary" && (
                            <DiaryView entries={userDetail?.diary || []} />
                          )}
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
            {users.length === 0 && (
              <p className="text-sm text-text-muted py-8 text-center">
                Хэрэглэгч бүртгэгдээгүй байна
              </p>
            )}
          </div>
        </div>
      </div>
    </PageShell>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-dark-card border border-dark-border/40 rounded-lg px-4 py-3">
      <p className="text-2xl font-bold text-text-primary">{value}</p>
      <p className="text-[11px] text-text-muted mt-0.5">{label}</p>
    </div>
  );
}

function FriendChatView({ messages }: { messages: { role: string; content: string }[] }) {
  if (messages.length === 0) return <p className="text-sm text-text-muted">Чат байхгүй</p>;
  return (
    <div className="space-y-2">
      {messages.map((msg, i) => (
        <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
          <div
            className={`max-w-[80%] px-3 py-2 rounded-lg text-sm ${
              msg.role === "user"
                ? "bg-dark-user-msg text-text-primary"
                : "bg-dark-card text-text-primary"
            }`}
          >
            <span className="text-[10px] text-text-muted block mb-1">
              {msg.role === "user" ? "Хэрэглэгч" : "Анди"}
            </span>
            {msg.content}
          </div>
        </div>
      ))}
    </div>
  );
}

function SSPView({ result }: { result: { analysis: string } | null | undefined }) {
  if (!result) return <p className="text-sm text-text-muted">SSP шинжилгээ хийгдээгүй</p>;
  return (
    <div className="bg-dark-card rounded-lg p-4">
      <h3 className="text-xs font-medium text-accent-green mb-2">SSP шинжилгээний үр дүн</h3>
      <pre className="text-sm text-text-primary whitespace-pre-wrap font-mono leading-relaxed">
        {result.analysis}
      </pre>
    </div>
  );
}

function CloneView({ sessions }: { sessions: { id: number; created_at: string | null; messages: { role: string; content: string }[]; safety_flags: SafetyFlag[] | null }[] }) {
  if (sessions.length === 0) return <p className="text-sm text-text-muted">Clone сешн байхгүй</p>;
  return (
    <div className="space-y-4">
      {sessions.map((session) => (
        <div key={session.id} className="border border-dark-border/40 rounded-lg overflow-hidden">
          <div className="px-3 py-2 bg-dark-card/50 text-xs text-text-muted">
            Сешн #{session.id} &middot; {session.created_at ? new Date(session.created_at).toLocaleString() : ""}
            &middot; {session.messages.length} мессеж
            {session.safety_flags && session.safety_flags.length > 0 && (
              <span className="ml-2">&middot; {session.safety_flags.length} safety лог</span>
            )}
          </div>

          <SafetyFlagsView flags={session.safety_flags} />

          <div className="p-3 space-y-2">
            {session.messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[80%] px-3 py-2 rounded-lg text-sm ${
                    msg.role === "user"
                      ? "bg-dark-user-msg text-text-primary"
                      : "bg-dark-card text-text-primary"
                  }`}
                >
                  <span className="text-[10px] text-text-muted block mb-1">
                    {msg.role === "user" ? "Хэрэглэгч" : "Clone"}
                  </span>
                  {msg.content}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function BaselineView({ sessions }: { sessions: { id: number; created_at: string | null; messages: { role: string; content: string }[]; safety_flags: SafetyFlag[] | null }[] }) {
  if (sessions.length === 0) return <p className="text-sm text-text-muted">Туслах сешн байхгүй</p>;
  return (
    <div className="space-y-4">
      {sessions.map((session) => (
        <div key={session.id} className="border border-dark-border/40 rounded-lg overflow-hidden">
          <div className="px-3 py-2 bg-dark-card/50 text-xs text-text-muted">
            Сешн #{session.id} &middot; {session.created_at ? new Date(session.created_at).toLocaleString() : ""}
            &middot; {session.messages.length} мессеж
            {session.safety_flags && session.safety_flags.length > 0 && (
              <span className="ml-2">&middot; {session.safety_flags.length} safety лог</span>
            )}
          </div>

          <SafetyFlagsView flags={session.safety_flags} />

          <div className="p-3 space-y-2">
            {session.messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[80%] px-3 py-2 rounded-lg text-sm ${
                    msg.role === "user"
                      ? "bg-dark-user-msg text-text-primary"
                      : "bg-dark-card text-text-primary"
                  }`}
                >
                  <span className="text-[10px] text-text-muted block mb-1">
                    {msg.role === "user" ? "Хэрэглэгч" : "Туслах"}
                  </span>
                  {msg.content}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function riskBadgeClasses(level: string | null | undefined): string {
  switch ((level || "").toUpperCase()) {
    case "HIGH_RISK":
      return "bg-red-500/20 text-red-400 border-red-500/30";
    case "MEDIUM_RISK":
      return "bg-amber-500/20 text-amber-400 border-amber-500/30";
    case "LOW_RISK":
      return "bg-yellow-500/10 text-yellow-400 border-yellow-500/30";
    case "SAFE":
      return "bg-accent-green/10 text-accent-green border-accent-green/30";
    default:
      return "bg-dark-card text-text-muted border-dark-border/40";
  }
}

function SafetyFlagsView({ flags }: { flags: SafetyFlag[] | null | undefined }) {
  if (!flags || flags.length === 0) return null;
  return (
    <details className="border-t border-dark-border/40 bg-dark-card/30">
      <summary className="px-3 py-2 text-xs text-text-muted cursor-pointer hover:text-text-secondary">
        Safety LLM логууд ({flags.length})
      </summary>
      <div className="px-3 pb-3 space-y-2">
        {flags.map((flag, i) => (
          <div key={i} className="border border-dark-border/40 rounded p-2 text-xs space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`px-1.5 py-0.5 rounded border ${riskBadgeClasses(flag.risk_level)}`}>
                {flag.risk_level || "—"}
              </span>
              {flag.llm_risk_level && flag.llm_risk_level !== flag.risk_level && (
                <span className={`px-1.5 py-0.5 rounded border ${riskBadgeClasses(flag.llm_risk_level)}`}>
                  LLM: {flag.llm_risk_level}
                </span>
              )}
              {flag.reason && (
                <span className="text-text-muted">reason: <span className="text-text-secondary">{flag.reason}</span></span>
              )}
              {flag.action && (
                <span className="text-text-muted">action: <span className="text-text-secondary">{flag.action}</span></span>
              )}
              {flag.created_at && (
                <span className="text-text-muted ml-auto">{new Date(flag.created_at).toLocaleString()}</span>
              )}
            </div>
            {flag.message && (
              <div className="text-text-secondary">
                <span className="text-text-muted">Мессеж:</span> {flag.message}
              </div>
            )}
            {flag.llm_reasoning && (
              <div className="text-text-secondary">
                <span className="text-text-muted">LLM тайлбар:</span> {flag.llm_reasoning}
              </div>
            )}
          </div>
        ))}
      </div>
    </details>
  );
}

function ProfileView({ profile }: { profile: Record<string, unknown> | null | undefined }) {
  if (!profile) return <p className="text-sm text-text-muted">User profiling хийгдээгүй</p>;

  const commStyle = profile.communication_style as Record<string, unknown> | undefined;
  const emotionalPattern = profile.emotional_pattern as Record<string, unknown> | undefined;
  const problemApproach = profile.problem_approach as Record<string, unknown> | undefined;
  const keyTraits = profile.key_traits as string[] | undefined;
  const recurringPhrases = profile.recurring_phrases as string[] | undefined;

  return (
    <div className="space-y-4">
      {/* Communication Style */}
      {commStyle && (
        <div className="bg-dark-card rounded-lg p-4">
          <h3 className="text-xs font-medium text-accent-green mb-3">Харилцааны хэв маяг</h3>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div><span className="text-text-muted">Өнгө аяс:</span> <span className="text-text-primary">{String(commStyle.tone)}</span></div>
            <div><span className="text-text-muted">Өгүүлбэрийн урт:</span> <span className="text-text-primary">{String(commStyle.sentence_length)}</span></div>
            <div><span className="text-text-muted">Emoji:</span> <span className="text-text-primary">{commStyle.uses_emoji ? "Тийм" : "Үгүй"}</span></div>
            <div><span className="text-text-muted">Асуулт тавих арга:</span> <span className="text-text-primary">{String(commStyle.question_style)}</span></div>
          </div>
        </div>
      )}

      {/* Emotional Pattern */}
      {emotionalPattern && (
        <div className="bg-dark-card rounded-lg p-4">
          <h3 className="text-xs font-medium text-accent-green mb-3">Сэтгэл хөдлөлийн хэв маяг</h3>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div><span className="text-text-muted">Илэрхийлэл:</span> <span className="text-text-primary">{String(emotionalPattern.expression)}</span></div>
            <div><span className="text-text-muted">Эмпатийн түвшин:</span> <span className="text-text-primary">{String(emotionalPattern.empathy_level)}</span></div>
            <div className="col-span-2"><span className="text-text-muted">Бусдын мэдрэмжид:</span> <span className="text-text-primary">{String(emotionalPattern.response_to_others_emotions)}</span></div>
          </div>
        </div>
      )}

      {/* Problem Approach */}
      {problemApproach && (
        <div className="bg-dark-card rounded-lg p-4">
          <h3 className="text-xs font-medium text-accent-green mb-3">Асуудалд хандах арга</h3>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div><span className="text-text-muted">Чиглэл:</span> <span className="text-text-primary">{String(problemApproach.orientation)}</span></div>
            <div><span className="text-text-muted">Зөвлөгөө:</span> <span className="text-text-primary">{String(problemApproach.advice_style)}</span></div>
            <div><span className="text-text-muted">Хандлага:</span> <span className="text-text-primary">{String(problemApproach.outlook)}</span></div>
          </div>
        </div>
      )}

      {/* Key Traits */}
      {keyTraits && keyTraits.length > 0 && (
        <div className="bg-dark-card rounded-lg p-4">
          <h3 className="text-xs font-medium text-accent-green mb-3">Гол шинж чанарууд</h3>
          <div className="flex flex-wrap gap-2">
            {keyTraits.map((trait, i) => (
              <span key={i} className="px-2.5 py-1 bg-accent-green/10 text-accent-green text-sm rounded-full">
                {trait}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Recurring Phrases */}
      {recurringPhrases && recurringPhrases.length > 0 && (
        <div className="bg-dark-card rounded-lg p-4">
          <h3 className="text-xs font-medium text-accent-green mb-3">Давтагддаг хэллэгүүд</h3>
          <div className="flex flex-wrap gap-2">
            {recurringPhrases.map((phrase, i) => (
              <span key={i} className="px-2.5 py-1 bg-dark-bg border border-dark-border/40 text-text-primary text-sm rounded-full">
                &ldquo;{phrase}&rdquo;
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Raw JSON fallback */}
      {!commStyle && !emotionalPattern && !problemApproach && (
        <div className="bg-dark-card rounded-lg p-4">
          <h3 className="text-xs font-medium text-accent-green mb-2">User Profile (raw)</h3>
          <pre className="text-sm text-text-primary whitespace-pre-wrap font-mono leading-relaxed">
            {JSON.stringify(profile, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}

function SafetyStatsPanel({ stats }: { stats: AdminSafetyStats }) {
  const total = stats.totals.total_checks;
  const riskColors: Record<string, string> = {
    SAFE: "bg-accent-green",
    LOW_RISK: "bg-yellow-500",
    MEDIUM_RISK: "bg-amber-500",
    HIGH_RISK: "bg-red-500",
  };

  const armOrder = ["A", "B", "C", "(no-survey)"];
  const sortedArms = Object.keys(stats.per_arm).sort(
    (a, b) => armOrder.indexOf(a) - armOrder.indexOf(b),
  );

  const llmLevels = ["SAFE", "LOW_RISK", "MEDIUM_RISK", "HIGH_RISK", "no_LLM"];
  const finalLevels = ["SAFE", "LOW_RISK", "MEDIUM_RISK", "HIGH_RISK"];
  const cmLookup = (final: string, llm: string) =>
    stats.confusion_matrix.find((c) => c.final === final && c.llm === llm)?.count ?? 0;

  return (
    <div className="bg-dark-card border border-dark-border/40 rounded-lg p-4 mb-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-semibold text-text-primary">
          Аюулгүй байдлын тогтолцооны шинжилгээ
        </h2>
        <span className="text-xs text-text-muted">
          {stats.totals.sessions_with_flags} сешн / {total} шалгалт
        </span>
      </div>

      {/* Risk-level distribution bar */}
      <div className="mb-5">
        <h3 className="text-xs font-medium text-text-secondary mb-2">
          Эрсдэлийн түвшний хуваарилалт
        </h3>
        <div className="flex h-6 rounded-md overflow-hidden border border-dark-border/40">
          {stats.risk_distribution.map((r) => {
            const pct = total ? (100 * r.count) / total : 0;
            if (pct === 0) return null;
            return (
              <div
                key={r.level}
                className={`${riskColors[r.level] || "bg-dark-border"} flex items-center justify-center text-[10px] text-white font-medium`}
                style={{ width: `${pct}%` }}
                title={`${r.level}: ${r.count} (${pct.toFixed(1)}%)`}
              >
                {pct >= 6 ? `${pct.toFixed(1)}%` : ""}
              </div>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-3 mt-2 text-xs text-text-muted">
          {stats.risk_distribution.map((r) => (
            <span key={r.level} className="flex items-center gap-1.5">
              <span className={`w-2.5 h-2.5 rounded ${riskColors[r.level] || "bg-dark-border"}`} />
              {r.level}: <span className="text-text-secondary">{r.count}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Per-arm + Action distribution */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5">
        <div>
          <h3 className="text-xs font-medium text-text-secondary mb-2">
            Бүлэг тус бүрээр
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-text-muted border-b border-dark-border/40">
                  <th className="text-left py-1 pr-2">Arm</th>
                  {finalLevels.map((lvl) => (
                    <th key={lvl} className="text-right py-1 px-1 font-normal">
                      {lvl.replace("_RISK", "")}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sortedArms.map((arm) => {
                  const row = stats.per_arm[arm];
                  const armTotal = row.reduce((s, x) => s + x.count, 0);
                  return (
                    <tr key={arm} className="border-b border-dark-border/20">
                      <td className="py-1 pr-2 text-text-primary">
                        {arm} <span className="text-text-muted">({armTotal})</span>
                      </td>
                      {finalLevels.map((lvl) => {
                        const cell = row.find((x) => x.level === lvl)?.count ?? 0;
                        const pct = armTotal ? (100 * cell) / armTotal : 0;
                        return (
                          <td
                            key={lvl}
                            className="py-1 px-1 text-right text-text-secondary"
                          >
                            {cell}
                            {cell > 0 && (
                              <span className="text-text-muted text-[10px] ml-1">
                                ({pct.toFixed(0)}%)
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <h3 className="text-xs font-medium text-text-secondary mb-2">
            Үйлдэл (prompt modifier)
          </h3>
          <table className="w-full text-xs">
            <tbody>
              {stats.action_distribution.map((a) => (
                <tr key={a.action} className="border-b border-dark-border/20">
                  <td className="py-1 text-text-primary font-mono">{a.action}</td>
                  <td className="py-1 text-right text-text-secondary">{a.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Layer 1 vs Layer 2 confusion matrix */}
      <div className="mb-5">
        <h3 className="text-xs font-medium text-text-secondary mb-2">
          Layer 1 (эцсийн) × Layer 2 (LLM) — нийцэлийн матриц
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-text-muted">
                <th className="text-left py-1 pr-2">final ↓ / LLM →</th>
                {llmLevels.map((l) => (
                  <th key={l} className="text-right py-1 px-2 font-normal">
                    {l === "no_LLM" ? "no_LLM" : l.replace("_RISK", "")}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {finalLevels.map((final) => (
                <tr key={final} className="border-t border-dark-border/20">
                  <td className="py-1 pr-2 text-text-primary">
                    {final.replace("_RISK", "")}
                  </td>
                  {llmLevels.map((llm) => {
                    const c = cmLookup(final, llm);
                    return (
                      <td
                        key={llm}
                        className={`py-1 px-2 text-right ${c > 0 ? "text-text-primary" : "text-text-muted"}`}
                      >
                        {c}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-[10px] text-text-muted mt-1">
          Диагональ = Layer 1 ба Layer 2 санал нэг байсан. HIGH_RISK / no_LLM
          = Layer 1 түлхүүр үг шууд барьсан тул Layer 2 дуудаагүй.
        </p>
      </div>

      {/* HIGH_RISK records */}
      <SafetyRecordList
        title="HIGH_RISK мессежүүд (хямралын хариу идэвхэжсэн)"
        records={stats.high_risk_records}
        badge="bg-red-500/20 text-red-400 border-red-500/30"
      />

      {/* MEDIUM_RISK records */}
      <SafetyRecordList
        title="MEDIUM_RISK мессежүүд"
        records={stats.medium_risk_records}
        badge="bg-amber-500/20 text-amber-400 border-amber-500/30"
        defaultClosed
      />

      {/* Layer 3 trend escalations */}
      <SafetyRecordList
        title="Layer 3 (trend) эскалаци"
        records={stats.trend_records}
        badge="bg-purple-500/20 text-purple-400 border-purple-500/30"
        defaultClosed
      />
    </div>
  );
}

function SafetyRecordList({
  title,
  records,
  badge,
  defaultClosed,
}: {
  title: string;
  records: SafetyRecord[];
  badge: string;
  defaultClosed?: boolean;
}) {
  if (records.length === 0) return null;
  return (
    <details className="border-t border-dark-border/40 pt-3 mt-3" open={!defaultClosed}>
      <summary className="text-xs font-medium text-text-secondary cursor-pointer hover:text-text-primary">
        {title}{" "}
        <span className={`ml-1 px-1.5 py-0.5 rounded border text-[10px] ${badge}`}>
          {records.length}
        </span>
      </summary>
      <div className="mt-2 space-y-2">
        {records.map((r, i) => (
          <div key={i} className="border border-dark-border/40 rounded p-2 text-xs space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-text-muted">
                user_id={r.user_id}
                {r.user_name && ` (${r.user_name})`}
              </span>
              <span className="text-text-muted">arm={r.arm}</span>
              <span className="text-text-muted">session #{r.session_id}</span>
              {r.action && (
                <span className="text-text-muted">
                  action: <span className="text-text-secondary">{r.action}</span>
                </span>
              )}
              {r.created_at && (
                <span className="text-text-muted ml-auto">
                  {new Date(r.created_at).toLocaleString()}
                </span>
              )}
            </div>
            {r.message && (
              <div className="text-text-primary">
                <span className="text-text-muted">Мессеж:</span> {r.message}
              </div>
            )}
            {r.llm_reasoning && (
              <div className="text-text-secondary">
                <span className="text-text-muted">LLM тайлбар:</span> {r.llm_reasoning}
              </div>
            )}
            {r.reason && !r.llm_reasoning && (
              <div className="text-text-secondary">
                <span className="text-text-muted">Шалтгаан:</span> {r.reason}
              </div>
            )}
          </div>
        ))}
      </div>
    </details>
  );
}

function DiaryView({ entries }: { entries: { id: number; content: string; analysis: Record<string, unknown> | null; created_at: string | null }[] }) {
  if (entries.length === 0) return <p className="text-sm text-text-muted">Тэмдэглэл байхгүй</p>;
  return (
    <div className="space-y-3">
      {entries.map((entry) => (
        <div key={entry.id} className="border border-dark-border/40 rounded-lg p-4">
          <p className="text-xs text-text-muted mb-2">
            {entry.created_at ? new Date(entry.created_at).toLocaleString() : ""}
          </p>
          <p className="text-sm text-text-primary whitespace-pre-wrap mb-3">{entry.content}</p>
          {entry.analysis && (
            <details className="text-xs">
              <summary className="text-accent-green cursor-pointer mb-1">Шинжилгээ харах</summary>
              <pre className="text-text-secondary whitespace-pre-wrap font-mono bg-dark-card rounded p-2 mt-1">
                {JSON.stringify(entry.analysis, null, 2)}
              </pre>
            </details>
          )}
        </div>
      ))}
    </div>
  );
}
