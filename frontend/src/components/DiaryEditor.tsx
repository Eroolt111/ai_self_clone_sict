"use client";

import { useState } from "react";

interface DiaryEditorProps {
  onSubmit: (content: string) => void;
  loading: boolean;
}

export default function DiaryEditor({ onSubmit, loading }: DiaryEditorProps) {
  const [content, setContent] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || loading) return;
    onSubmit(content.trim());
    setContent("");
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="Өнөөдрийн бодол, мэдрэмжээ бичээрэй..."
        rows={6}
        disabled={loading}
        className="w-full bg-dark-input text-text-primary border border-dark-border/60 rounded-lg px-4 py-3 text-sm resize-none focus:outline-none focus:border-text-muted/40 placeholder:text-text-muted disabled:opacity-50 transition-colors"
      />
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={!content.trim() || loading}
          className="bg-accent-green text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-accent-green-hover transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {loading ? "Хадгалж байна..." : "Хадгалах"}
        </button>
      </div>
    </form>
  );
}
