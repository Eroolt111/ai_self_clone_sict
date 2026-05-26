const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("token");
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ detail: "Алдаа гарлаа" }));
    throw new Error(error.detail || "Алдаа гарлаа");
  }

  return res.json();
}

// Auth
export async function register(data: {
  name: string;
  email: string;
  password: string;
  k6_responses: number[];
}) {
  return request<{ access_token: string; user: User }>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function login(email: string, password: string) {
  return request<{ access_token: string; user: User }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export async function getMe() {
  return request<User>("/api/auth/me");
}

// Friend Chat
export async function sendFriendMessage(message: string) {
  return request<{ reply: string; user_message_count: number; is_complete: boolean }>(
    "/api/friend-chat/message",
    { method: "POST", body: JSON.stringify({ message }) }
  );
}

export async function getFriendChatStatus() {
  return request<{
    user_message_count: number;
    is_complete: boolean;
    has_ssp_result: boolean;
  }>("/api/friend-chat/status");
}

export async function completeFriendChat() {
  return request<{ message: string; ssp_result: unknown }>("/api/friend-chat/complete", {
    method: "POST",
  });
}

export async function resetFriendChat() {
  return request<{ message: string; opening_message: string }>("/api/friend-chat/reset", {
    method: "POST",
  });
}

// Diary
export async function submitDiaryEntry(content: string) {
  return request<DiaryEntry>("/api/diary/entry", {
    method: "POST",
    body: JSON.stringify({ content }),
  });
}

export async function getDiaryEntries() {
  return request<DiaryEntry[]>("/api/diary/entries");
}

export async function deleteDiaryEntry(id: number) {
  return request<{ message: string }>(`/api/diary/entry/${id}`, {
    method: "DELETE",
  });
}

// Clone Chat
export async function startCloneSession() {
  return request<{ session_id: number; opening_message: string }>(
    "/api/clone-chat/start",
    { method: "POST" }
  );
}

export function streamCloneMessage(
  sessionId: number,
  message: string,
  onChunk: (text: string) => void,
  onDone: () => void
) {
  const token = getToken();
  fetch(`${API_URL}/api/clone-chat/message/stream`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ session_id: sessionId, message }),
  }).then(async (res) => {
    const reader = res.body?.getReader();
    if (!reader) return;
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        if (line.startsWith("data: ")) {
          try {
            const data = JSON.parse(line.slice(6));
            if (data.done) {
              onDone();
              return;
            }
            if (data.content) {
              onChunk(data.content);
            }
          } catch {
            // skip malformed lines
          }
        }
      }
    }
    onDone();
  });
}

export async function getCloneSessions() {
  return request<{ id: number; has_diary_data: boolean; created_at: string }[]>(
    "/api/clone-chat/sessions"
  );
}

export async function getCloneSessionMessages(sessionId: number) {
  return request<{ id: number; role: string; content: string; created_at: string }[]>(
    `/api/clone-chat/session/${sessionId}`
  );
}

// Baseline Chat (Туслах)
export async function startBaselineSession() {
  return request<{ session_id: number; opening_message: string }>(
    "/api/baseline-chat/start",
    { method: "POST" }
  );
}

export function streamBaselineMessage(
  sessionId: number,
  message: string,
  onChunk: (text: string) => void,
  onDone: () => void
) {
  const token = getToken();
  fetch(`${API_URL}/api/baseline-chat/message/stream`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ session_id: sessionId, message }),
  }).then(async (res) => {
    const reader = res.body?.getReader();
    if (!reader) return;
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        if (line.startsWith("data: ")) {
          try {
            const data = JSON.parse(line.slice(6));
            if (data.done) {
              onDone();
              return;
            }
            if (data.content) {
              onChunk(data.content);
            }
          } catch {}
        }
      }
    }
    onDone();
  });
}

// Survey
export interface SurveyPayload {
  arm?: string | null;
  tweets?: Record<string, number> | null;
  cmots?: Record<string, number> | null;
  utaut?: Record<string, number> | null;
  believability?: Record<string, number> | null;
  open_answers?: Record<string, string> | null;
}

export interface AdminSurveyRow {
  id: number;
  user_id: number;
  user_name: string;
  user_email: string;
  arm: string | null;
  tweets: Record<string, number> | null;
  cmots: Record<string, number> | null;
  utaut: Record<string, number> | null;
  believability: Record<string, number> | null;
  open_answers: Record<string, string> | null;
  created_at: string | null;
}

export async function getAdminSurveys() {
  return request<AdminSurveyRow[]>("/api/admin/surveys");
}

export async function submitSurvey(payload: SurveyPayload) {
  return request<{ id: number; created_at: string }>("/api/survey/submit", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// Admin
export async function getAdminStats() {
  return request<{
    total_users: number;
    completed_friend_chats: number;
    ssp_analyses_done: number;
    clone_sessions: number;
    diary_entries: number;
  }>("/api/admin/stats");
}

export async function getAdminUsers() {
  return request<AdminUser[]>("/api/admin/users");
}

export async function deleteAdminUser(userId: number) {
  return request<{ message: string; user_id: number }>(
    `/api/admin/users/${userId}`,
    { method: "DELETE" }
  );
}

export async function getAdminUserFriendChat(userId: number) {
  return request<{
    messages: { role: string; content: string }[];
    user_message_count: number;
    is_complete: boolean;
    ssp_result: { analysis: string } | null;
    user_profile: Record<string, unknown> | null;
    created_at: string | null;
  }>(`/api/admin/users/${userId}/friend-chat`);
}

export async function getAdminUserCloneSessions(userId: number) {
  return request<{
    id: number;
    has_diary_data: boolean;
    safety_flags: unknown[];
    created_at: string | null;
    messages: { role: string; content: string; created_at: string | null }[];
  }[]>(`/api/admin/users/${userId}/clone-sessions`);
}

export async function getAdminUserBaselineSessions(userId: number) {
  return request<{
    id: number;
    safety_flags: unknown[];
    created_at: string | null;
    messages: { role: string; content: string; created_at: string | null }[];
  }[]>(`/api/admin/users/${userId}/baseline-sessions`);
}

export async function getAdminUserDiary(userId: number) {
  return request<{
    id: number;
    content: string;
    analysis: Record<string, unknown> | null;
    created_at: string | null;
  }[]>(`/api/admin/users/${userId}/diary`);
}

export interface SafetyRecord {
  session_id: number;
  user_id: number;
  user_name: string | null;
  arm: string | null;
  risk_level: string | null;
  reason: string | null;
  llm_risk_level: string | null;
  llm_reasoning: string | null;
  action: string | null;
  message: string | null;
  created_at: string | null;
}

export interface AdminSafetyStats {
  totals: { sessions_with_flags: number; total_checks: number };
  risk_distribution: { level: string; count: number }[];
  action_distribution: { action: string; count: number }[];
  confusion_matrix: { final: string; llm: string; count: number }[];
  per_arm: Record<string, { level: string; count: number }[]>;
  high_risk_records: SafetyRecord[];
  medium_risk_records: SafetyRecord[];
  trend_records: SafetyRecord[];
}

export async function getAdminSafetyStats() {
  return request<AdminSafetyStats>("/api/admin/safety-stats");
}

// Types
export interface User {
  id: number;
  name: string;
  email: string;
  k6_score: number | null;
  is_eligible: boolean;
  is_admin?: boolean;
}

export interface AdminUser {
  id: number;
  name: string;
  email: string;
  k6_score: number | null;
  is_eligible: boolean;
  is_admin: boolean;
  created_at: string | null;
  friend_chat_complete: boolean;
  friend_chat_msg_count: number;
  has_ssp_result: boolean;
  has_user_profile: boolean;
  clone_session_count: number;
  diary_entry_count: number;
}

export interface DiaryEntry {
  id: number;
  content: string;
  analysis: Record<string, unknown> | null;
  created_at: string;
}
