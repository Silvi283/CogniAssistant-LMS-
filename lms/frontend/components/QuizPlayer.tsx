"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { CheckCircle2, XCircle } from "lucide-react";

type Question = {
  question: string;
  options: string[];
  correct_index: number;
  topic: string;
};

export default function QuizPlayer({ quizId, questions }: { quizId: string; questions: Question[] }) {
  const [selected, setSelected] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState<{ score: number; total: number; weak_topics_json: any[] } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function choose(qIndex: number, optIndex: number) {
    if (submitted) return;
    setSelected((s) => ({ ...s, [qIndex]: optIndex }));
  }

  async function submit() {
    setSubmitting(true);
    try {
      const answers = questions.map((_, i) => ({ q_index: i, selected_index: selected[i] ?? -1 }));
      const res = await api.post("/quiz/submit", { quiz_id: quizId, answers });
      setResult(res.data);
      setSubmitted(true);
    } finally {
      setSubmitting(false);
    }
  }

  const answeredCount = Object.keys(selected).length;
  const totalQuestions = questions.length;
  const LETTERS = ["A", "B", "C", "D", "E", "F"];

  return (
    <div className="space-y-5">
      {!submitted && (
        <div className="flex items-center justify-between gap-4 bg-white rounded-xl border border-slate-200/90 px-4 py-3 shadow-sm">
          <div className="text-sm font-medium text-slate-700">
            Progress:{" "}
            <span className="text-cyan-700 font-semibold">
              {answeredCount} / {totalQuestions}
            </span>{" "}
            answered
          </div>
          <div className="w-40 sm:w-56 h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-cyan-500 to-emerald-500 transition-all duration-300"
              style={{
                width: `${totalQuestions ? (answeredCount / totalQuestions) * 100 : 0}%`,
              }}
            />
          </div>
        </div>
      )}

      {result && (
        <div className="rounded-2xl p-6 bg-gradient-to-r from-cyan-50 via-white to-emerald-50 border border-emerald-200 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                Quiz Complete
              </p>
              <h2 className="text-2xl font-extrabold text-slate-900 mt-0.5">
                Score: {result.score}%{" "}
                <span className="text-base font-semibold text-slate-500">
                  ({Math.round((result.score / 100) * result.total)}/{result.total} correct)
                </span>
              </h2>
            </div>
            <div
              className={`px-4 py-2 rounded-xl text-sm font-bold ${
                result.score >= 80
                  ? "bg-emerald-100 text-emerald-800"
                  : result.score >= 50
                  ? "bg-amber-100 text-amber-800"
                  : "bg-red-100 text-red-800"
              }`}
            >
              {result.score >= 80
                ? "Great job!"
                : result.score >= 50
                ? "Good progress"
                : "Needs review"}
            </div>
          </div>
          {result.weak_topics_json?.length > 0 && (
            <div className="mt-4 pt-3 border-t border-emerald-200/70 flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <span className="font-semibold text-slate-700">Topics to review:</span>
              {result.weak_topics_json.map((w: any, i: number) => (
                <span
                  key={i}
                  className="bg-white border border-amber-200 text-amber-800 font-medium px-2.5 py-1 rounded-full"
                >
                  {w.topic}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {questions.map((q, qi) => (
        <div key={qi} className="card p-5 sm:p-6 transition-shadow hover:shadow-md">
          <div className="flex items-start justify-between gap-3 mb-4">
            <p className="font-semibold text-slate-900 leading-snug">
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-cyan-50 text-cyan-700 text-xs font-bold mr-2 align-middle">
                {qi + 1}
              </span>
              {q.question}
            </p>
            {q.topic && (
              <span className="text-[11px] font-medium text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full shrink-0 hidden sm:inline-block">
                {q.topic}
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 gap-2.5">
            {q.options.map((opt, oi) => {
              const isSelected = selected[qi] === oi;
              const isCorrect = submitted && oi === q.correct_index;
              const isWrongSelected = submitted && isSelected && oi !== q.correct_index;
              return (
                <button
                  key={oi}
                  onClick={() => choose(qi, oi)}
                  disabled={submitted}
                  className={`w-full text-left px-4 py-3 rounded-xl border text-sm flex items-center justify-between gap-3 transition-all
                    ${
                      !submitted && !isSelected
                        ? "border-slate-200 hover:border-cyan-300 hover:bg-cyan-50/40 text-slate-700"
                        : ""
                    }
                    ${
                      isSelected && !submitted
                        ? "border-cyan-500 bg-cyan-50 text-cyan-950 font-medium shadow-sm ring-1 ring-cyan-500/20"
                        : ""
                    }
                    ${isCorrect ? "border-emerald-500 bg-emerald-50 text-emerald-950 font-medium" : ""}
                    ${isWrongSelected ? "border-red-400 bg-red-50 text-red-900" : ""}
                  `}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center shrink-0
                        ${
                          isCorrect
                            ? "bg-emerald-500 text-white"
                            : isWrongSelected
                            ? "bg-red-500 text-white"
                            : isSelected && !submitted
                            ? "bg-cyan-600 text-white"
                            : "bg-slate-100 text-slate-500"
                        }
                      `}
                    >
                      {LETTERS[oi] ?? oi + 1}
                    </span>
                    <span className="break-words">{opt}</span>
                  </span>
                  {isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                  {isWrongSelected && <XCircle className="w-4 h-4 text-red-600 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      ))}

      {!submitted && (
        <button
          className="btn-primary w-full py-3 text-sm font-semibold rounded-xl shadow-md shadow-cyan-100"
          onClick={submit}
          disabled={submitting || answeredCount === 0}
        >
          {submitting
            ? "Submitting..."
            : answeredCount < totalQuestions
            ? `Submit Quiz (${answeredCount}/${totalQuestions} answered)`
            : "Submit Quiz"}
        </button>
      )}
    </div>
  );
}
