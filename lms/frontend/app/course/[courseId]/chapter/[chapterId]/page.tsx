"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import ChapterContent, {
  HeadingItem,
  slugifyHeading,
} from "@/components/ChapterContent";
import ChatSidebar from "@/components/ChatSidebar";
import MermaidRenderer from "@/components/MermaidRenderer";
import QuizPlayer from "@/components/QuizPlayer";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { api } from "@/lib/api";
import {
  ArrowLeft,
  BookOpen,
  Bot,
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  Lightbulb,
  ListTree,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightOpen,
  RefreshCw,
  Search,
  Sparkles,
  Table2,
  X,
  AlertCircle,
} from "lucide-react";

type Chapter = {
  id: string;
  course_id: string;
  title: string;
  html_content: string;
  sections_json: { heading: string; level: number }[];
};

type Revision = {
  comparison_table_markdown: string;
  mnemonics: string[];
  mermaid_mindmap: string;
};

type QuizQuestion = {
  question: string;
  options: string[];
  correct_index: number;
  topic: string;
};

type QuizItem = {
  id: string;
  title: string;
  questions_json: QuizQuestion[];
  created_at?: string;
};

type TabKey = "content" | "revision" | "quiz";

export default function ChapterPage() {
  const params = useParams<{ courseId: string; chapterId: string }>();
  const [chapter, setChapter] = useState<Chapter | null>(null);
  const [chapterError, setChapterError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabKey>("content");

  // Layout panels
  const [tocOpen, setTocOpen] = useState(true);
  const [chatOpen, setChatOpen] = useState(true);
  const [mobileTocOpen, setMobileTocOpen] = useState(false);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);

  // TOC & reading progress
  const [renderedHeadings, setRenderedHeadings] = useState<HeadingItem[]>([]);
  const [activeHeadingId, setActiveHeadingId] = useState<string>("");
  const [tocFilter, setTocFilter] = useState("");
  const [readProgress, setReadProgress] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [completing, setCompleting] = useState(false);
  const contentScrollRef = useRef<HTMLDivElement>(null);

  // Revision aids state
  const [revision, setRevision] = useState<Revision | null>(null);
  const [revisionLoading, setRevisionLoading] = useState(false);
  const [revisionError, setRevisionError] = useState<string | null>(null);

  // Quiz state
  const [quizzes, setQuizzes] = useState<QuizItem[]>([]);
  const [quizzesLoading, setQuizzesLoading] = useState(false);
  const [quizzesLoaded, setQuizzesLoaded] = useState(false);
  const [activeQuiz, setActiveQuiz] = useState<QuizItem | null>(null);
  const [numQuestions, setNumQuestions] = useState(5);
  const [quizGenerating, setQuizGenerating] = useState(false);
  const [quizError, setQuizError] = useState<string | null>(null);

  const loadChapter = useCallback(() => {
    if (!params.chapterId) return;
    setChapterError(null);
    api
      .get(`/chapters/${params.chapterId}`)
      .then((res) => {
        setChapter(res.data);
        // mark as viewed / partial progress
        api
          .post(`/chapters/${params.chapterId}/progress?completion_pct=50`)
          .catch(() => {});
      })
      .catch((err: any) => {
        const detail =
          err?.response?.data?.detail ||
          err?.message ||
          "Could not load chapter. Make sure the backend server is running on port 8000.";
        setChapterError(detail);
      });
  }, [params.chapterId]);

  useEffect(() => {
    loadChapter();
  }, [loadChapter]);

  // Estimate reading time from HTML content
  const { wordCount, readingMinutes } = useMemo(() => {
    if (!chapter?.html_content) return { wordCount: 0, readingMinutes: 1 };
    const plain = chapter.html_content
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const words = plain ? plain.split(" ").length : 0;
    return {
      wordCount: words,
      readingMinutes: Math.max(1, Math.round(words / 200)),
    };
  }, [chapter?.html_content]);

  // Build TOC items preferring actual rendered heading IDs (handles duplicate headings cleanly)
  const tocItems = useMemo<HeadingItem[]>(() => {
    if (renderedHeadings.length > 0) return renderedHeadings;
    if (!chapter?.sections_json) return [];
    const usedIds = new Map<string, number>();
    return chapter.sections_json.map((s, idx) => {
      const baseSlug = slugifyHeading(s.heading) || `section-${idx + 1}`;
      const count = usedIds.get(baseSlug) || 0;
      usedIds.set(baseSlug, count + 1);
      const uniqueId = count === 0 ? baseSlug : `${baseSlug}-${count + 1}`;
      return {
        id: uniqueId,
        text: s.heading || "Untitled Section",
        level: s.level || 2,
      };
    });
  }, [renderedHeadings, chapter?.sections_json]);

  const minHeadingLevel = useMemo(() => {
    if (tocItems.length === 0) return 1;
    return Math.min(...tocItems.map((h) => h.level));
  }, [tocItems]);

  const filteredTocItems = useMemo(() => {
    const q = tocFilter.trim().toLowerCase();
    if (!q) return tocItems;
    return tocItems.filter((item) => item.text.toLowerCase().includes(q));
  }, [tocItems, tocFilter]);

  const handleHeadingsChange = useCallback((items: HeadingItem[]) => {
    setRenderedHeadings(items);
    if (items.length > 0) {
      setActiveHeadingId((prev) => prev || items[0].id);
    }
  }, []);

  // Track scroll progress and active section inside center pane
  useEffect(() => {
    const scrollEl = contentScrollRef.current;
    if (!scrollEl || tab !== "content") return;

    const handleScroll = () => {
      const maxScroll = scrollEl.scrollHeight - scrollEl.clientHeight;
      if (maxScroll <= 0) {
        setReadProgress(100);
      } else {
        setReadProgress(
          Math.min(100, Math.max(0, Math.round((scrollEl.scrollTop / maxScroll) * 100)))
        );
      }

      const containerTop = scrollEl.getBoundingClientRect().top;
      let currentId = tocItems[0]?.id || "";
      for (const item of tocItems) {
        const el = document.getElementById(item.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top - containerTop <= 120) {
          currentId = item.id;
        } else {
          break;
        }
      }
      if (currentId) setActiveHeadingId(currentId);
    };

    handleScroll();
    scrollEl.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleScroll, { passive: true });
    return () => {
      scrollEl.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleScroll);
    };
  }, [tab, tocItems, chapter?.id]);

  const scrollToSection = (id: string) => {
    setActiveHeadingId(id);
    setMobileTocOpen(false);
    if (tab !== "content") {
      setTab("content");
      setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 80);
      return;
    }
    document.getElementById(id)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  async function loadRevisionAids(force = false) {
    setTab("revision");
    if (!force && (revision || revisionLoading)) {
      return;
    }

    setRevisionLoading(true);
    setRevisionError(null);
    try {
      const res = await api.post("/quiz/revision-aids", {
        chapter_id: params.chapterId,
      });
      setRevision(res.data);
    } catch (err: any) {
      const detail =
        err?.response?.data?.detail ||
        err?.message ||
        "Failed to generate revision aids. Please try again.";
      setRevisionError(detail);
    } finally {
      setRevisionLoading(false);
    }
  }

  async function openQuizTab() {
    setTab("quiz");
    if (quizzesLoaded || quizzesLoading) return;
    setQuizzesLoading(true);
    try {
      const res = await api.get(`/quiz/chapter/${params.chapterId}`);
      setQuizzes(Array.isArray(res.data) ? res.data : []);
      setQuizzesLoaded(true);
    } catch {
      // Keep UI usable even if listing fails
      setQuizzesLoaded(true);
    } finally {
      setQuizzesLoading(false);
    }
  }

  async function generateInlineQuiz() {
    setQuizGenerating(true);
    setQuizError(null);
    try {
      const res = await api.post("/quiz/generate", {
        chapter_id: params.chapterId,
        num_questions: numQuestions,
      });
      const created: QuizItem = res.data;
      setQuizzes((prev) => [created, ...prev.filter((q) => q.id !== created.id)]);
      setActiveQuiz(created);
    } catch (err: any) {
      setQuizError(
        err?.response?.data?.detail ||
          "Quiz generation failed. Please try again."
      );
    } finally {
      setQuizGenerating(false);
    }
  }

  async function markComplete() {
    if (completing || completed) return;
    setCompleting(true);
    try {
      await api.post(`/chapters/${params.chapterId}/progress?completion_pct=100`);
      setCompleted(true);
      setReadProgress(100);
    } catch {
      // silently fail if offline
    } finally {
      setCompleting(false);
    }
  }

  if (chapterError && !chapter) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar fullWidth />
        <div className="w-full px-6 py-24 flex flex-col items-center justify-center">
          <div className="card max-w-md w-full p-6 border-red-200 bg-red-50/70 text-center space-y-4">
            <AlertCircle className="w-8 h-8 text-red-600 mx-auto" />
            <div>
              <h2 className="font-bold text-slate-900">Unable to load chapter</h2>
              <p className="text-sm text-red-700 mt-1">{chapterError}</p>
            </div>
            <button
              onClick={loadChapter}
              className="btn-primary text-sm inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-4 h-4" /> Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!chapter) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar fullWidth />
        <div className="w-full px-6 py-24 flex flex-col items-center justify-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500 to-emerald-400 flex items-center justify-center animate-pulse shadow-md shadow-cyan-100">
            <BookOpen className="w-5 h-5 text-white" />
          </div>
          <p className="text-sm font-medium text-slate-500">
            Loading chapter workspace...
          </p>
        </div>
      </div>
    );
  }

  const tocContent = (
    <div className="flex flex-col h-full bg-white">
      {/* Top back link & header */}
      <div className="px-4 pt-3.5 pb-3 border-b border-slate-200/80 shrink-0 space-y-3">
        <Link
          href={`/course/${params.courseId}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-cyan-700 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to course
        </Link>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <ListTree className="w-4 h-4 text-cyan-600 shrink-0" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 truncate">
              On this page
            </h3>
            <span className="text-[10px] font-semibold bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded-full">
              {tocItems.length}
            </span>
          </div>
          <button
            onClick={() => {
              setTocOpen(false);
              setMobileTocOpen(false);
            }}
            title="Collapse On this page"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <PanelLeftClose className="w-4 h-4 hidden lg:block" />
            <X className="w-4 h-4 lg:hidden" />
          </button>
        </div>

        {tocItems.length > 6 && (
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={tocFilter}
              onChange={(e) => setTocFilter(e.target.value)}
              placeholder="Filter sections..."
              className="w-full pl-8 pr-7 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-cyan-400 focus:bg-white transition-all"
            />
            {tocFilter && (
              <button
                onClick={() => setTocFilter("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label="Clear filter"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Scrollable section links */}
      <nav className="flex-1 overflow-y-auto custom-scrollbar px-2 py-2.5">
        {filteredTocItems.length === 0 ? (
          <p className="text-xs text-slate-400 px-3 py-4 text-center">
            {tocFilter ? "No matching sections." : "No headings detected."}
          </p>
        ) : (
          <ul className="space-y-0.5 text-[13px]">
            {filteredTocItems.map((item) => {
              const isActive = tab === "content" && activeHeadingId === item.id;
              const indent = Math.max(0, Math.min(3, item.level - minHeadingLevel)) * 12;
              return (
                <li key={item.id}>
                  <button
                    onClick={() => scrollToSection(item.id)}
                    title={item.text}
                    style={{ paddingLeft: 10 + indent }}
                    className={`w-full text-left pr-2.5 py-1.5 rounded-lg border-l-2 transition-all truncate ${
                      isActive
                        ? "border-cyan-500 bg-cyan-50/80 text-cyan-900 font-semibold"
                        : "border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                    }`}
                  >
                    {item.text}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </nav>

      {/* Reading progress footer */}
      <div className="px-4 py-3 border-t border-slate-200/80 bg-slate-50/60 shrink-0">
        <div className="flex items-center justify-between text-[11px] mb-1.5">
          <span className="font-semibold text-slate-600">
            {completed ? "Completed" : "Reading progress"}
          </span>
          <span className="font-bold text-cyan-700">{readProgress}%</span>
        </div>
        <div className="w-full h-1.5 bg-slate-200/80 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-cyan-500 to-emerald-500 transition-all duration-300"
            style={{ width: `${readProgress}%` }}
          />
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col bg-slate-50">
      <Navbar fullWidth />

      {/* Full 100% horizontal 3-pane workspace */}
      <div className="flex-1 w-full flex min-h-0 relative">
        {/* LEFT PANE: On this page (desktop) */}
        {tocOpen && (
          <aside className="hidden lg:flex flex-col w-[260px] xl:w-[290px] shrink-0 border-r border-slate-200/80 h-full">
            {tocContent}
          </aside>
        )}

        {/* Mobile TOC drawer */}
        {mobileTocOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-900/30 backdrop-blur-[1px]"
              onClick={() => setMobileTocOpen(false)}
            />
            <aside className="relative w-[300px] max-w-[85vw] h-full shadow-2xl z-10">
              {tocContent}
            </aside>
          </div>
        )}

        {/* CENTER PANE: Chapter Content / Revision Aids / Quiz */}
        <main className="flex-1 min-w-0 flex flex-col h-full">
          {/* Engaging Workspace Header + Tabs */}
          <div className="relative bg-white border-b border-slate-200/80 px-4 sm:px-6 pt-3.5 pb-3 shrink-0 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                {/* Re-open TOC button (desktop when collapsed) */}
                {!tocOpen && (
                  <button
                    onClick={() => setTocOpen(true)}
                    title="Show On this page"
                    className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:text-cyan-700 hover:border-cyan-300 hover:bg-cyan-50/50 transition-all shrink-0 mt-0.5"
                  >
                    <PanelLeftOpen className="w-4 h-4" />
                    <span className="hidden xl:inline">On this page</span>
                  </button>
                )}

                {/* Mobile TOC button */}
                <button
                  onClick={() => setMobileTocOpen(true)}
                  title="On this page"
                  className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 shrink-0 mt-0.5"
                >
                  <ListTree className="w-4 h-4 text-cyan-600" />
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan-50 text-cyan-700 font-semibold border border-cyan-100">
                      <BookOpen className="w-3 h-3" /> Chapter
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <Clock className="w-3 h-3" /> ~{readingMinutes} min read
                    </span>
                    {wordCount > 0 && (
                      <span className="hidden sm:inline text-slate-400">
                        · {wordCount.toLocaleString()} words
                      </span>
                    )}
                    {completed && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold border border-emerald-100">
                        <CheckCircle2 className="w-3 h-3" /> Completed
                      </span>
                    )}
                  </div>
                  <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 truncate">
                    {chapter.title}
                  </h1>
                </div>
              </div>

              {/* Right sidebar toggle controls */}
              <div className="flex items-center gap-2 shrink-0">
                {!chatOpen && (
                  <button
                    onClick={() => setChatOpen(true)}
                    title="Show AI Study Assistant"
                    className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-cyan-200 bg-cyan-50/70 text-xs font-semibold text-cyan-800 hover:bg-cyan-100/70 transition-all"
                  >
                    <Bot className="w-4 h-4 text-cyan-600" />
                    <span>AI Assistant</span>
                    <PanelRightOpen className="w-3.5 h-3.5" />
                  </button>
                )}

                <button
                  onClick={() => setMobileChatOpen(true)}
                  className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-emerald-500 text-xs font-semibold text-white shadow-sm"
                >
                  <Bot className="w-4 h-4" />
                  <span>AI Assistant</span>
                </button>
              </div>
            </div>

            {/* Segmented tabs: Chapter Content | Revision Aids | Quiz */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="Chapter workspace views"
                className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100/90 border border-slate-200/70"
              >
                <button
                  role="tab"
                  aria-selected={tab === "content"}
                  onClick={() => setTab("content")}
                  className={`px-3.5 py-1.5 rounded-lg text-sm font-semibold flex items-center gap-1.5 transition-all ${
                    tab === "content"
                      ? "bg-white text-cyan-700 shadow-sm ring-1 ring-slate-200/80"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <BookOpen className="w-4 h-4" />
                  <span>Chapter Content</span>
                </button>

                <button
                  role="tab"
                  aria-selected={tab === "revision"}
                  onClick={() => loadRevisionAids(false)}
                  className={`px-3.5 py-1.5 rounded-lg text-sm font-semibold flex items-center gap-1.5 transition-all ${
                    tab === "revision"
                      ? "bg-white text-cyan-700 shadow-sm ring-1 ring-slate-200/80"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Sparkles
                    className={`w-4 h-4 ${
                      revisionLoading ? "animate-spin" : ""
                    }`}
                  />
                  <span>Revision Aids</span>
                  {revision && (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  )}
                </button>

                <button
                  role="tab"
                  aria-selected={tab === "quiz"}
                  onClick={openQuizTab}
                  className={`px-3.5 py-1.5 rounded-lg text-sm font-semibold flex items-center gap-1.5 transition-all ${
                    tab === "quiz"
                      ? "bg-white text-cyan-700 shadow-sm ring-1 ring-slate-200/80"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <ClipboardList className="w-4 h-4" />
                  <span>Quiz</span>
                  {quizzes.length > 0 && (
                    <span className="text-[10px] font-bold bg-cyan-100 text-cyan-700 px-1.5 py-0.5 rounded-full leading-none">
                      {quizzes.length}
                    </span>
                  )}
                </button>
              </div>

              {tab === "revision" && revision && !revisionLoading && (
                <button
                  onClick={() => loadRevisionAids(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-cyan-700 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-cyan-300 transition-all"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Regenerate
                </button>
              )}
            </div>

            {/* Ultra-thin scroll progress bar pinned to bottom of header */}
            <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-transparent">
              <div
                className="h-full bg-gradient-to-r from-cyan-500 via-sky-500 to-emerald-400 transition-all duration-150"
                style={{ width: `${tab === "content" ? readProgress : 0}%` }}
              />
            </div>
          </div>

          {/* Scrollable Body */}
          <div
            ref={contentScrollRef}
            className="flex-1 overflow-y-auto custom-scrollbar px-4 sm:px-6 py-5"
          >
            {/* CHAPTER CONTENT TAB */}
            {tab === "content" && (
              <div className="w-full space-y-5 pb-8">
                <article className="card overflow-hidden">
                  <div className="h-1 w-full bg-gradient-to-r from-cyan-500 via-blue-500 to-emerald-400" />
                  <div className="p-5 sm:p-8 lg:px-10">
                    <ChapterContent
                      html={chapter.html_content}
                      onHeadingsChange={handleHeadingsChange}
                    />
                  </div>
                </article>

                {/* Interactive completion & next step banner */}
                <div
                  className={`rounded-2xl border p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 transition-all ${
                    completed
                      ? "bg-gradient-to-r from-emerald-50 via-white to-cyan-50 border-emerald-200"
                      : "bg-white border-slate-200/90 shadow-sm"
                  }`}
                >
                  <div>
                    <h3 className="font-bold text-slate-900 flex items-center gap-2">
                      {completed ? (
                        <>
                          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                          Chapter marked complete!
                        </>
                      ) : (
                        "Finished reading this chapter?"
                      )}
                    </h3>
                    <p className="text-sm text-slate-500 mt-0.5">
                      {completed
                        ? "Test your retention with Revision Aids or take a quick Quiz."
                        : "Track your progress, then reinforce what you learned."}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      onClick={() => loadRevisionAids(false)}
                      className="btn-secondary text-sm inline-flex items-center gap-1.5"
                    >
                      <Sparkles className="w-4 h-4 text-cyan-600" />
                      Revision Aids
                    </button>
                    <button
                      onClick={openQuizTab}
                      className="btn-secondary text-sm inline-flex items-center gap-1.5"
                    >
                      <ClipboardList className="w-4 h-4 text-emerald-600" />
                      Take Quiz
                    </button>
                    <button
                      onClick={markComplete}
                      disabled={completing || completed}
                      className={`text-sm font-semibold px-4 py-2 rounded-lg inline-flex items-center gap-1.5 transition-all ${
                        completed
                          ? "bg-emerald-600 text-white cursor-default"
                          : "btn-primary"
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {completed
                        ? "Completed"
                        : completing
                        ? "Saving..."
                        : "Mark complete"}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* REVISION AIDS TAB */}
            {tab === "revision" && (
              <div className="w-full space-y-6 pb-8">
                {revisionLoading && (
                  <div className="space-y-5">
                    <div className="card p-5 flex items-center gap-3 border-cyan-200 bg-cyan-50/40">
                      <Sparkles className="w-5 h-5 text-cyan-600 animate-spin shrink-0" />
                      <div>
                        <p className="text-sm font-semibold text-cyan-900">
                          Generating smart revision aids from this chapter...
                        </p>
                        <p className="text-xs text-cyan-700/80">
                          Building comparison tables, memory mnemonics, and a visual mind map.
                        </p>
                      </div>
                    </div>
                    {[1, 2, 3].map((k) => (
                      <div key={k} className="card p-6 space-y-3 animate-pulse">
                        <div className="h-4 w-40 bg-slate-200 rounded" />
                        <div className="h-3 w-full bg-slate-100 rounded" />
                        <div className="h-3 w-5/6 bg-slate-100 rounded" />
                        <div className="h-24 w-full bg-slate-100 rounded-xl mt-2" />
                      </div>
                    ))}
                  </div>
                )}

                {revisionError && !revisionLoading && (
                  <div className="card p-6 border border-red-200 bg-red-50/80 text-red-800 space-y-3">
                    <div className="flex items-start gap-2.5">
                      <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                      <div>
                        <h3 className="font-semibold text-sm">
                          Could not generate revision aids
                        </h3>
                        <p className="text-sm text-red-700 mt-0.5">
                          {revisionError}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => loadRevisionAids(true)}
                      className="btn-secondary text-sm inline-flex items-center gap-1.5"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Retry
                    </button>
                  </div>
                )}

                {revision && !revisionLoading && (
                  <>
                    {revision.comparison_table_markdown && (
                      <section className="card overflow-hidden">
                        <div className="px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-cyan-50/60 to-white flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-cyan-100 text-cyan-700 flex items-center justify-center">
                            <Table2 className="w-4 h-4" />
                          </div>
                          <div>
                            <h3 className="font-bold text-slate-900">
                              Comparison Table
                            </h3>
                            <p className="text-xs text-slate-500">
                              Side-by-side breakdown of key concepts
                            </p>
                          </div>
                        </div>
                        <div className="p-6 overflow-x-auto custom-scrollbar revision-table">
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>
                            {revision.comparison_table_markdown}
                          </ReactMarkdown>
                        </div>
                      </section>
                    )}

                    {revision.mnemonics?.length > 0 && (
                      <section className="card overflow-hidden">
                        <div className="px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-emerald-50/60 to-white flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                            <Lightbulb className="w-4 h-4" />
                          </div>
                          <div>
                            <h3 className="font-bold text-slate-900">
                              Memory Mnemonics
                            </h3>
                            <p className="text-xs text-slate-500">
                              Quick memory hooks to lock in the chapter
                            </p>
                          </div>
                        </div>
                        <div className="p-6 grid grid-cols-1 xl:grid-cols-2 gap-3.5">
                          {revision.mnemonics.map((m, i) => (
                            <div
                              key={i}
                              className="flex items-start gap-3 p-4 rounded-xl bg-gradient-to-br from-slate-50 to-emerald-50/30 border border-slate-200/80 hover:border-emerald-300 transition-colors"
                            >
                              <span className="w-7 h-7 rounded-lg bg-gradient-to-tr from-cyan-500 to-emerald-500 text-white text-xs font-bold flex items-center justify-center shrink-0 shadow-sm">
                                {i + 1}
                              </span>
                              <p className="text-sm text-slate-700 leading-relaxed">
                                {m}
                              </p>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}

                    {revision.mermaid_mindmap && (
                      <section className="card overflow-hidden">
                        <div className="px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-blue-50/60 to-white flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
                            <Network className="w-4 h-4" />
                          </div>
                          <div>
                            <h3 className="font-bold text-slate-900">
                              Visual Mind Map
                            </h3>
                            <p className="text-xs text-slate-500">
                              Big-picture map of chapter topics
                            </p>
                          </div>
                        </div>
                        <div className="p-6 mindmap-canvas min-h-[260px] overflow-x-auto custom-scrollbar">
                          <MermaidRenderer
                            chart={revision.mermaid_mindmap}
                            id={chapter.id}
                          />
                        </div>
                      </section>
                    )}
                  </>
                )}
              </div>
            )}

            {/* QUIZ TAB (Inline Quiz Builder & Player) */}
            {tab === "quiz" && (
              <div className="w-full space-y-6 pb-8">
                {activeQuiz ? (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-xl border border-slate-200/90 px-4 py-3 shadow-sm">
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          onClick={() => setActiveQuiz(null)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-cyan-700 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-cyan-50 transition-colors shrink-0"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          All quizzes
                        </button>
                        <h2 className="font-bold text-slate-900 truncate">
                          {activeQuiz.title}
                        </h2>
                      </div>
                      <Link
                        href={`/quiz/${activeQuiz.id}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-cyan-700"
                      >
                        Full page <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>

                    <QuizPlayer
                      quizId={activeQuiz.id}
                      questions={activeQuiz.questions_json}
                    />
                  </div>
                ) : (
                  <>
                    {/* Quiz generator hero card */}
                    <section className="rounded-2xl border border-cyan-200/80 bg-gradient-to-br from-cyan-50/80 via-white to-emerald-50/70 p-6 sm:p-8 shadow-sm">
                      <div className="flex flex-wrap items-start justify-between gap-6">
                        <div className="max-w-xl">
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-cyan-200 text-cyan-700 text-xs font-semibold mb-3 shadow-sm">
                            <Sparkles className="w-3.5 h-3.5" /> AI Quiz Builder
                          </div>
                          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                            Test your understanding of {chapter.title}
                          </h2>
                          <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                            Generate a multiple-choice quiz strictly from this chapter&apos;s notes and take it right here while keeping the AI Study Assistant by your side.
                          </p>
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-sm w-full sm:w-auto sm:min-w-[280px] space-y-4">
                          <div>
                            <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 block mb-2">
                              Number of questions
                            </label>
                            <div className="grid grid-cols-4 gap-1.5 mb-2.5">
                              {[5, 8, 10, 12].map((preset) => (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() => setNumQuestions(preset)}
                                  className={`py-1.5 rounded-lg text-xs font-bold border transition-all ${
                                    numQuestions === preset
                                      ? "bg-cyan-600 text-white border-cyan-600 shadow-sm"
                                      : "bg-slate-50 text-slate-600 border-slate-200 hover:border-cyan-300"
                                  }`}
                                >
                                  {preset}
                                </button>
                              ))}
                            </div>
                            <input
                              type="number"
                              min={3}
                              max={15}
                              value={numQuestions}
                              onChange={(e) =>
                                setNumQuestions(
                                  Math.min(15, Math.max(3, Number(e.target.value) || 3))
                                )
                              }
                              className="input text-center font-semibold"
                            />
                          </div>

                          {quizError && (
                            <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                              {quizError}
                            </p>
                          )}

                          <button
                            onClick={generateInlineQuiz}
                            disabled={quizGenerating}
                            className="btn-primary w-full py-2.5 text-sm font-semibold inline-flex items-center justify-center gap-2 rounded-xl"
                          >
                            <Sparkles
                              className={`w-4 h-4 ${
                                quizGenerating ? "animate-spin" : ""
                              }`}
                            />
                            {quizGenerating
                              ? "Generating Quiz..."
                              : "Generate Quiz"}
                          </button>
                        </div>
                      </div>
                    </section>

                    {/* Existing quizzes list */}
                    <section className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
                          Chapter Quizzes
                        </h3>
                        <Link
                          href={`/quiz/generate?chapterId=${chapter.id}`}
                          className="text-xs font-medium text-cyan-700 hover:underline inline-flex items-center gap-1"
                        >
                          Standalone builder{" "}
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      </div>

                      {quizzesLoading ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                          {[1, 2].map((k) => (
                            <div
                              key={k}
                              className="card p-5 h-24 animate-pulse bg-white"
                            />
                          ))}
                        </div>
                      ) : quizzes.length === 0 ? (
                        <div className="card p-8 text-center">
                          <ClipboardList className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                          <p className="text-sm font-medium text-slate-600">
                            No quizzes generated for this chapter yet.
                          </p>
                          <p className="text-xs text-slate-400 mt-1">
                            Click &quot;Generate Quiz&quot; above to create your first practice quiz.
                          </p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                          {quizzes.map((q) => (
                            <div
                              key={q.id}
                              onClick={() => setActiveQuiz(q)}
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) =>
                                (e.key === "Enter" || e.key === " ") &&
                                setActiveQuiz(q)
                              }
                              className="card p-5 text-left hover:border-cyan-400 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between gap-4 group"
                            >
                              <div>
                                <div className="flex items-center justify-between gap-2 mb-2">
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-cyan-50 text-cyan-700 px-2 py-0.5 rounded-full">
                                    <ClipboardList className="w-3 h-3" />
                                    {q.questions_json?.length || 0} questions
                                  </span>
                                  <Link
                                    href={`/quiz/${q.id}`}
                                    onClick={(e) => e.stopPropagation()}
                                    className="text-slate-400 hover:text-cyan-600"
                                    title="Open full page"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                  </Link>
                                </div>
                                <h4 className="font-bold text-slate-900 group-hover:text-cyan-700 transition-colors">
                                  {q.title}
                                </h4>
                              </div>
                              <div className="text-xs font-semibold text-cyan-600 flex items-center gap-1">
                                Start quiz &rarr;
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  </>
                )}
              </div>
            )}
          </div>
        </main>

        {/* RIGHT PANE: AI Study Assistant (desktop) */}
        {chatOpen && (
          <aside className="hidden lg:flex flex-col w-[340px] xl:w-[390px] shrink-0 border-l border-slate-200/80 h-full">
            <ChatSidebar
              chapterId={chapter.id}
              onCollapse={() => setChatOpen(false)}
            />
          </aside>
        )}

        {/* Mobile AI Study Assistant drawer */}
        {mobileChatOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
            <div
              className="fixed inset-0 bg-slate-900/30 backdrop-blur-[1px]"
              onClick={() => setMobileChatOpen(false)}
            />
            <aside className="relative w-[360px] max-w-[92vw] h-full shadow-2xl z-10">
              <ChatSidebar
                chapterId={chapter.id}
                onCollapse={() => setMobileChatOpen(false)}
              />
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}