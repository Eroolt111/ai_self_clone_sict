"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/auth";
import PageShell from "@/components/PageShell";
import { getAdminSurveys, AdminSurveyRow } from "@/lib/api";

const TWEETS_LABELS: Record<string, string> = {
  ce1: "1. Сэтгэл зүйн эрүүл мэнддээ анхаарахад илүү хялбар болгосон",
  ce2: "2. Сэтгэл зүйн эрүүл мэндээ сайжруулахад сэдэлжүүлж, урамшуулсан",
  ce3: "3. Сэтгэл зүйн сайн сайхан байдлынхаа талаар илүү гүнзгий ойлголттой болсон",
  ae4: "4. Чатботыг ашиглах нь надад тааламжтай байсан",
  ae5: "5. Ахиц дэвшлийг харах нь урамтай байсан",
  ae6: "6. Чатбот миний хувь хүн, онцлогт яг тохирсон мэт санагдсан",
};

const CMOTS_LABELS: Record<string, string> = {
  im1: "1. Өөрийгөө нээн таних үйл явц сонирхолтой",
  im2: "2. Энэ арга барил маш сонирхолтой бөгөөд урамтай",
  im3: "3. Хувь хүний хувьд үнэ цэнтэй зүйл мөн",
  ir4: "4. Хувийн зорилгод хүрэхэд тусална",
  ir5: "5. Хувь хүний хөгжилд чухал ач холбогдолтой",
  ir6: "6. Сэтгэл зүйн эрүүл мэндээ сайжруулахад үр өгөөжтэй",
};

const UTAUT_LABELS: Record<string, string> = {
  pe1: "PE1. Сэтгэл зүйн эрүүл мэндийг сайжруулахад тустай",
  pe2: "PE2. Асуудлаа шийдвэрлэхэд илүү дөхөм болгоно",
  ee3: "EE3. Харилцах үйл явц ойлгомжтой бөгөөд тодорхой",
  ee4: "EE4. Ашиглахад хялбар, төвөггүй",
  bi5: "BI5. Ирээдүйд үргэлжлүүлэн ашиглах төлөвлөгөөтэй",
  at6: "AT6. Ашиглах нь зөв шийдэл гэж үзэж байна",
};

const BELIEV_LABELS: Record<string, string> = {
  b1: "1. Ирээдүйн хувилбар гэдэг нь маш үнэмшилтэй",
  b2: "2. Хариултууд яг л миний өөрийн бодол санаа шиг",
  b3: "3. Ирээдүйд би өөрөө яг ингэж ярьж, сэтгэж чадна",
  b4: "4. Намайг хувь хүн талаас минь маш гүнзгий ойлгож байна",
  b5: "5. Зөвлөгөө нь яг л би өөртөө өгөх байсан зөвлөгөөтэй ижил",
  b6: "6. \"Өөрийнхөө толин тусгалтай\" ярилцаж байгаа мэт",
};

const OPEN_LABELS: Record<string, string> = {
  general: "Ерөнхий сэтгэгдэл, туршлага",
  understood: "Чатбот таныг үнэхээр ойлгож байсан уу?",
  self_recognition: "Танил дотно санагдсан зүйл байсан уу? (B/C)",
  reuse: "Дахин ашиглахыг хүсэж байна уу? Яагаад?",
};

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildLikertTable(
  title: string,
  scale: number,
  labels: Record<string, string>,
  data: Record<string, number> | null
): string {
  const rows = Object.entries(labels)
    .map(
      ([k, label]) => `
      <tr>
        <td>${escapeHtml(label)}</td>
        <td class="num">${data && data[k] != null ? data[k] : "—"}</td>
      </tr>`
    )
    .join("");
  return `
    <h3>${escapeHtml(title)} <span class="scale">(1–${scale})</span></h3>
    <table>
      <thead><tr><th>Асуулт</th><th class="num">Үнэлгээ</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
}

function buildOpenTable(data: Record<string, string> | null): string {
  if (!data) return "";
  const rows = Object.entries(OPEN_LABELS)
    .map(
      ([k, label]) => `
      <tr>
        <td class="q">${escapeHtml(label)}</td>
        <td>${escapeHtml((data[k] || "").trim() || "—")}</td>
      </tr>`
    )
    .join("");
  return `
    <h3>5. Нээлттэй асуултууд</h3>
    <table>
      <thead><tr><th>Асуулт</th><th>Хариулт</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
}

function buildPrintHtml(rows: AdminSurveyRow[]): string {
  const sections = rows
    .map((r) => {
      const arm = r.arm ?? "—";
      const showBeliev = r.arm === "B" || r.arm === "C";
      return `
      <section class="user">
        <h2>${escapeHtml(r.user_name)} <span class="meta">(${escapeHtml(
        r.user_email
      )})</span></h2>
        <p class="meta">Бүлэг: <b>${escapeHtml(arm)}</b> · Илгээсэн: ${escapeHtml(
        r.created_at?.slice(0, 16).replace("T", " ") || "—"
      )}</p>
        ${buildLikertTable("1. TWEETS — Хэрэглэгчийн идэвх оролцоо", 5, TWEETS_LABELS, r.tweets)}
        ${buildLikertTable("2. CMOTS — Сэдэлжилт", 5, CMOTS_LABELS, r.cmots)}
        ${buildLikertTable("3. UTAUT — Технологи хүлээн зөвшөөрөх", 7, UTAUT_LABELS, r.utaut)}
        ${
          showBeliev
            ? buildLikertTable("4. Believability — Үнэмшилтэй байдал", 5, BELIEV_LABELS, r.believability)
            : ""
        }
        ${buildOpenTable(r.open_answers)}
      </section>`;
    })
    .join("");

  return `<!doctype html>
<html lang="mn">
<head>
<meta charset="utf-8" />
<title>Асуумжын үр дүн</title>
<style>
  @page { size: A4; margin: 16mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; color:#111; font-size: 11pt; line-height: 1.4; margin: 0; padding: 16px; }
  h1 { font-size: 18pt; margin: 0 0 4px 0; }
  h2 { font-size: 14pt; margin: 0 0 4px 0; }
  h3 { font-size: 11pt; margin: 14px 0 6px 0; color:#222; }
  .meta { color:#555; font-size: 9.5pt; margin: 2px 0 8px 0; }
  .scale { color:#888; font-weight: normal; font-size: 9pt; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
  th, td { border: 1px solid #d0d0d0; padding: 6px 8px; vertical-align: top; text-align: left; font-size: 10pt; }
  th { background: #f3f3f3; font-weight: 600; }
  td.num, th.num { text-align: center; width: 80px; }
  td.q { width: 38%; color:#333; }
  section.user { page-break-after: always; }
  section.user:last-child { page-break-after: auto; }
  .header { border-bottom: 2px solid #111; padding-bottom: 8px; margin-bottom: 16px; }
  .footer { color:#888; font-size: 9pt; margin-top: 4px; }
  @media print { .noprint { display:none; } body { padding: 0; } }
  .noprint { background:#222; color:#fff; padding:10px 14px; border-radius:8px; display:inline-block; margin-bottom:16px; cursor:pointer; border: none; font-size: 11pt; }
</style>
</head>
<body>
  <button class="noprint" onclick="window.print()">PDF болгож хадгалах</button>
  <div class="header">
    <h1>Асуумжын үр дүн</h1>
    <p class="meta">Нийт оролцогч: <b>${rows.length}</b> · Гаргасан: ${escapeHtml(
    new Date().toLocaleString("mn-MN")
  )}</p>
  </div>
  ${sections || "<p>Сонгосон оролцогч байхгүй.</p>"}
  <script>
    window.addEventListener("load", function() {
      setTimeout(function() { window.print(); }, 400);
    });
  </script>
</body>
</html>`;
}

export default function AdminSurveysPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [surveys, setSurveys] = useState<AdminSurveyRow[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);
  const [filterArm, setFilterArm] = useState<string>("");

  useEffect(() => {
    if (!authLoading && (!user || !user.is_admin)) {
      router.push("/");
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (user?.is_admin) {
      getAdminSurveys()
        .then((data) => {
          setSurveys(data);
          setLoading(false);
        })
        .catch(() => setLoading(false));
    }
  }, [user]);

  const filtered = useMemo(
    () => (filterArm ? surveys.filter((s) => s.arm === filterArm) : surveys),
    [surveys, filterArm]
  );

  const allSelected =
    filtered.length > 0 && filtered.every((s) => selected.has(s.id));

  const toggleAll = () => {
    if (allSelected) {
      const next = new Set(selected);
      filtered.forEach((s) => next.delete(s.id));
      setSelected(next);
    } else {
      const next = new Set(selected);
      filtered.forEach((s) => next.add(s.id));
      setSelected(next);
    }
  };

  const toggleOne = (id: number) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  const handleDownload = () => {
    const rows = surveys.filter((s) => selected.has(s.id));
    if (rows.length === 0) {
      alert("Дор хаяж нэг хэрэглэгчийг сонгоно уу.");
      return;
    }
    const html = buildPrintHtml(rows);
    const w = window.open("", "_blank");
    if (!w) {
      alert("Pop-up блок хийгдсэн байна. Зөвшөөрөл өгнө үү.");
      return;
    }
    w.document.open();
    w.document.write(html);
    w.document.close();
  };

  const handleDownloadCsv = () => {
    const rows = surveys.filter((s) => selected.has(s.id));
    if (rows.length === 0) {
      alert("Дор хаяж нэг хэрэглэгчийг сонгоно уу.");
      return;
    }
    const flatten = (obj: Record<string, number | string> | null) =>
      obj ? Object.entries(obj).map(([k, v]) => `${k}=${v}`).join("|") : "";
    const header = [
      "id",
      "user_name",
      "user_email",
      "arm",
      "created_at",
      "tweets",
      "cmots",
      "utaut",
      "believability",
      "open_answers",
    ];
    const csv = [
      header.join(","),
      ...rows.map((r) =>
        [
          r.id,
          `"${r.user_name.replace(/"/g, '""')}"`,
          `"${r.user_email}"`,
          r.arm ?? "",
          r.created_at ?? "",
          `"${flatten(r.tweets)}"`,
          `"${flatten(r.cmots)}"`,
          `"${flatten(r.utaut)}"`,
          `"${flatten(r.believability)}"`,
          `"${flatten(r.open_answers as Record<string, string> | null).replace(/"/g, '""')}"`,
        ].join(",")
      ),
    ].join("\n");

    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `surveys_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (authLoading || loading || !user) {
    return (
      <div className="h-screen flex items-center justify-center bg-dark-bg">
        <div className="w-5 h-5 border-2 border-text-muted border-t-accent-green rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <PageShell>
      <main className="flex-1 overflow-y-auto p-4 md:p-6">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center justify-between mb-5">
            <div>
              <Link
                href="/admin"
                className="text-xs text-text-muted hover:text-text-secondary"
              >
                ← Админ
              </Link>
              <h1 className="text-xl font-semibold text-text-primary tracking-tight mt-1">
                Асуумжын үр дүн
              </h1>
              <p className="text-xs text-text-muted mt-1">
                Нийт <b className="text-text-secondary">{surveys.length}</b> хариулт
                · Сонгогдсон <b className="text-accent-green">{selected.size}</b>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={filterArm}
                onChange={(e) => setFilterArm(e.target.value)}
                className="bg-dark-card border border-dark-border/60 text-text-primary text-xs rounded-lg px-3 py-2"
              >
                <option value="">Бүх бүлэг</option>
                <option value="A">A — Туслах</option>
                <option value="B">B — Clone</option>
                <option value="C">C — Clone + Тэмдэглэл</option>
              </select>
              <button
                onClick={handleDownloadCsv}
                disabled={selected.size === 0}
                className="bg-dark-card border border-dark-border/60 text-text-primary text-xs px-3 py-2 rounded-lg hover:border-accent-green/60 transition-colors disabled:opacity-50"
              >
                CSV татах
              </button>
              <button
                onClick={handleDownload}
                disabled={selected.size === 0}
                className="bg-accent-green text-white text-xs font-medium px-4 py-2 rounded-lg hover:bg-accent-green-hover transition-colors disabled:opacity-50"
              >
                PDF татах ({selected.size})
              </button>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="bg-dark-card border border-dark-border/60 rounded-xl p-8 text-center text-sm text-text-muted">
              Хариулт олдсонгүй.
            </div>
          ) : (
            <div className="bg-dark-card border border-dark-border/60 rounded-xl overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-dark-bg/50">
                  <tr>
                    <th className="w-10 p-3 text-left">
                      <input
                        type="checkbox"
                        checked={allSelected}
                        onChange={toggleAll}
                        className="accent-accent-green"
                      />
                    </th>
                    <th className="p-3 text-left text-xs font-medium text-text-muted">
                      Хэрэглэгч
                    </th>
                    <th className="p-3 text-left text-xs font-medium text-text-muted">
                      Имэйл
                    </th>
                    <th className="p-3 text-left text-xs font-medium text-text-muted">
                      Бүлэг
                    </th>
                    <th className="p-3 text-left text-xs font-medium text-text-muted">
                      Огноо
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((s) => {
                    const isSel = selected.has(s.id);
                    return (
                      <tr
                        key={s.id}
                        onClick={() => toggleOne(s.id)}
                        className={`border-t border-dark-border/40 cursor-pointer transition-colors ${
                          isSel ? "bg-accent-green/5" : "hover:bg-dark-bg/40"
                        }`}
                      >
                        <td className="p-3">
                          <input
                            type="checkbox"
                            checked={isSel}
                            onChange={() => toggleOne(s.id)}
                            onClick={(e) => e.stopPropagation()}
                            className="accent-accent-green"
                          />
                        </td>
                        <td className="p-3 text-text-primary">{s.user_name}</td>
                        <td className="p-3 text-text-secondary text-xs">
                          {s.user_email}
                        </td>
                        <td className="p-3">
                          <span className="text-xs px-2 py-0.5 rounded bg-dark-bg/60 border border-dark-border/40 text-text-secondary">
                            {s.arm ?? "—"}
                          </span>
                        </td>
                        <td className="p-3 text-text-muted text-xs">
                          {s.created_at?.slice(0, 16).replace("T", " ") ?? "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </PageShell>
  );
}
