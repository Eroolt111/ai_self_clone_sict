"use client";

import { useState } from "react";

const K6_QUESTIONS = [
  "сандарч, түгшсэн мэдрэмж төрсөн үү?",
  "ямар ч итгэл найдваргүй болсон мэт мэдрэмж төрсөн үү?",
  "тайван бус, нэг газраа тогтож ядсан мэдрэмж төрсөн үү?",
  "юу ч таныг баярлуулж чадахааргүйгээр маш их гуниглаж, гутарсан мэдрэмж төрсөн үү?",
  "аливаа зүйлийг хийхэд маш их хүч шаардагдаж (төвөгтэй) байгаа мэт мэдрэмж төрсөн үү?",
  "өөрийгөө үнэ цэнгүй (хэнд ч хэрэггүй) мэт мэдэрсэн үү?",
];

const LIKERT_OPTIONS = [
  { value: 0, label: "Огт үгүй" },
  { value: 1, label: "Бага зэрэг" },
  { value: 2, label: "Заримдаа" },
  { value: 3, label: "Ихэнх үед" },
  { value: 4, label: "Байнга" },
];

interface K6SurveyProps {
  onComplete: (responses: number[]) => void;
}

export default function K6Survey({ onComplete }: K6SurveyProps) {
  const [responses, setResponses] = useState<(number | null)[]>(
    new Array(6).fill(null)
  );

  const handleSelect = (questionIdx: number, value: number) => {
    const updated = [...responses];
    updated[questionIdx] = value;
    setResponses(updated);
  };

  const allAnswered = responses.every((r) => r !== null);

  const handleSubmit = () => {
    if (allAnswered) {
      onComplete(responses as number[]);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-base font-semibold text-text-primary mb-1 tracking-tight">
          K6 Сэтгэл зүйн үнэлгээ
        </h3>
        <p className="text-xs text-text-secondary">
          Өнгөрсөн 30 хоногийн хугацаанд танд дараах мэдрэмжүүд хэр олон удаа төрсөн бэ?
        </p>
      </div>

      {K6_QUESTIONS.map((question, qIdx) => (
        <div key={qIdx} className="bg-dark-card rounded-lg p-4 border border-dark-border/30">
          <p className="text-sm text-text-primary mb-3">
            {qIdx + 1}. {question}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {LIKERT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => handleSelect(qIdx, opt.value)}
                className={`px-3 py-1.5 rounded-md text-xs transition-colors ${
                  responses[qIdx] === opt.value
                    ? "bg-accent-green text-white"
                    : "bg-dark-sidebar text-text-secondary hover:bg-dark-border/40"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      ))}

      <button
        onClick={handleSubmit}
        disabled={!allAnswered}
        className="w-full bg-accent-green text-white py-2.5 rounded-lg text-sm font-medium hover:bg-accent-green-hover transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
      >
        Үргэлжлүүлэх
      </button>
    </div>
  );
}
