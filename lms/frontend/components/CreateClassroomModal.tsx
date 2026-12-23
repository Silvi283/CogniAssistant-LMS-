"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  GraduationCap,
  KeyRound,
  Loader2,
  Plus,
  Sparkles,
  X,
} from "lucide-react";

export type CreatedCourse = {
  id: string;
  title: string;
  description: string;
  code?: string;
  department?: string;
  teacher_name?: string;
};

export default function CreateClassroomModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (course: CreatedCourse) => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedCourse | null>(null);
  const [copied, setCopied] = useState(false);

  // Reset modal state whenever opened fresh
  useEffect(() => {
    if (open) {
      setTitle("");
      setDescription("");
      setError(null);
      setCreated(null);
      setCopied(false);
    }
  }, [open]);

  // Close on Escape key
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, submitting, onClose]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (cleanTitle.length < 2) {
      setError("Please enter a classroom title (at least 2 characters).");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await api.post("/courses", {
        title: cleanTitle,
        description: description.trim(),
      });
      const newCourse: CreatedCourse = res.data;
      setCreated(newCourse);
      onCreated(newCourse);
    } catch (err: any) {
      setError(
        err?.response?.data?.detail ||
          "Could not create classroom. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleCopyCode() {
    if (!created?.code) return;
    navigator.clipboard.writeText(created.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const previewTitle = title.trim() || "Untitled Classroom";
  const previewDesc =
    description.trim() || "Students will see your course overview here.";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-classroom-title"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-slate-200/80 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top gradient bar */}
        <div className="h-1.5 w-full bg-gradient-to-r from-indigo-500 via-cyan-500 to-emerald-500" />

        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between gap-4 bg-gradient-to-r from-indigo-50/50 via-white to-emerald-50/40">
          <div className="flex items-center gap-3">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shadow-sm text-white shrink-0 ${
                created
                  ? "bg-gradient-to-tr from-emerald-500 to-teal-400"
                  : "bg-gradient-to-tr from-indigo-600 to-cyan-500"
              }`}
            >
              {created ? (
                <CheckCircle2 className="w-6 h-6" />
              ) : (
                <GraduationCap className="w-6 h-6" />
              )}
            </div>
            <div>
              <h2
                id="create-classroom-title"
                className="text-lg font-extrabold text-slate-900 tracking-tight"
              >
                {created ? "Classroom Created!" : "Create New Classroom"}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {created
                  ? "Share the join code below so students can enroll right away."
                  : "Set up your classroom and automatically generate a student join code."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        {created ? (
          <div className="p-6 space-y-5">
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 space-y-1">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-100/80 px-2 py-0.5 rounded-full">
                <Sparkles className="w-3 h-3" /> Ready for students
              </span>
              <h3 className="text-lg font-bold text-slate-900 pt-1">
                {created.title}
              </h3>
              {created.description && (
                <p className="text-xs text-slate-600 leading-relaxed">
                  {created.description}
                </p>
              )}
            </div>

            {created.code && (
              <div className="rounded-2xl border-2 border-emerald-200 bg-gradient-to-r from-emerald-50 via-teal-50/60 to-cyan-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5" /> Student Join Code
                  </p>
                  <p className="text-3xl font-extrabold tracking-[0.22em] text-emerald-950 font-mono mt-1">
                    {created.code}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleCopyCode}
                  className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all shadow-sm inline-flex items-center justify-center gap-1.5 shrink-0 ${
                    copied
                      ? "bg-emerald-700 text-white"
                      : "bg-emerald-500 hover:bg-emerald-600 text-white"
                  }`}
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4" /> Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" /> Copy Join Code
                    </>
                  )}
                </button>
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <Link
                href={`/course/${created.id}`}
                className="btn-secondary text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5"
              >
                <ExternalLink className="w-4 h-4" /> Open Classroom
              </Link>
              <button
                type="button"
                onClick={onClose}
                className="bg-gradient-to-r from-cyan-600 to-emerald-600 hover:from-cyan-700 hover:to-emerald-700 text-white text-xs sm:text-sm font-bold px-6 py-2.5 rounded-xl shadow-sm transition-all"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            {error && (
              <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            {/* Title input */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="classroom-title"
                  className="text-xs font-bold text-slate-700 uppercase tracking-wider"
                >
                  Classroom Title <span className="text-red-500">*</span>
                </label>
                <span className="text-[11px] text-slate-400">
                  {title.length}/80
                </span>
              </div>
              <input
                id="classroom-title"
                type="text"
                autoFocus
                maxLength={80}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Data Structures & Algorithms"
                required
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/35 focus:border-cyan-500 transition-all"
              />
            </div>

            {/* Description textarea */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="classroom-desc"
                  className="text-xs font-bold text-slate-700 uppercase tracking-wider"
                >
                  Description{" "}
                  <span className="text-slate-400 font-medium normal-case">
                    (Optional)
                  </span>
                </label>
                <span className="text-[11px] text-slate-400">
                  {description.length}/300
                </span>
              </div>
              <textarea
                id="classroom-desc"
                rows={3}
                maxLength={300}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Briefly describe what students will learn in this classroom..."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/35 focus:border-cyan-500 transition-all resize-none"
              />
            </div>

            {/* Live Card Preview */}
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Live Preview
              </p>
              <div className="rounded-2xl border border-slate-200/80 overflow-hidden bg-slate-50/50">
                <div className="h-1.5 w-full bg-gradient-to-r from-indigo-500 to-cyan-500" />
                <div className="p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider bg-white border border-slate-200 text-slate-500 px-2 py-0.5 rounded-full">
                      General
                    </span>
                    <h4 className="font-bold text-slate-900 text-sm mt-1.5 truncate">
                      {previewTitle}
                    </h4>
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {previewDesc}
                    </p>
                  </div>
                  <div className="bg-emerald-50 border border-emerald-200/70 px-3 py-2 rounded-xl text-center shrink-0">
                    <p className="text-[9px] font-bold uppercase text-emerald-700">
                      Join Code
                    </p>
                    <p className="text-xs font-extrabold text-emerald-900 font-mono tracking-widest">
                      AUTO
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="btn-secondary text-xs sm:text-sm font-semibold rounded-xl px-5 py-2.5"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !title.trim()}
                className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-xs sm:text-sm font-bold px-6 py-2.5 rounded-xl shadow-md shadow-emerald-100 transition-all inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Creating...
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" /> Create Classroom
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
