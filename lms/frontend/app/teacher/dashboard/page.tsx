"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import CreateClassroomModal, { CreatedCourse } from "@/components/CreateClassroomModal";
import { api } from "@/lib/api";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  GraduationCap,
  KeyRound,
  Plus,
  Search,
  Trophy,
  Upload,
  Users,
  X,
} from "lucide-react";

type Course = {
  id: string;
  title: string;
  code?: string;
  department?: string;
  enrolled_count?: number;
};

type StudentProgressRow = {
  student_id?: string;
  student_name: string;
  chapters_completed: number;
  total_chapters: number;
  avg_quiz_score: number;
};

const COURSE_ACCENTS = [
  "from-indigo-500 to-cyan-500",
  "from-cyan-500 to-emerald-500",
  "from-teal-500 to-sky-500",
  "from-blue-600 to-indigo-500",
];

export default function TeacherDashboard() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [selectedCourse, setSelectedCourse] = useState("");
  const [analytics, setAnalytics] = useState<any>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [teacherName, setTeacherName] = useState<string>("");
  const [createOpen, setCreateOpen] = useState(false);

  // Filters & controls
  const [courseSearch, setCourseSearch] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "risk" | "track" | "excel">("all");
  const [studentSort, setStudentSort] = useState<"name" | "score" | "progress">("name");

  const handleClassroomCreated = (newCourse: CreatedCourse) => {
    setCourses((prev) => [newCourse, ...prev.filter((c) => c.id !== newCourse.id)]);
    setSelectedCourse(newCourse.id);
  };

  // 1. Fetch Dynamic Teacher Profile Name
  useEffect(() => {
    api
      .get("/auth/me")
      .then((res) => {
        const name =
          res.data.full_name ||
          res.data.name ||
          res.data.username ||
          res.data.email?.split("@")[0];
        if (name) setTeacherName(name);
      })
      .catch(() => {
        api
          .get("/users/me")
          .then((res) => {
            const name =
              res.data.full_name ||
              res.data.name ||
              res.data.username ||
              res.data.email?.split("@")[0];
            if (name) setTeacherName(name);
          })
          .catch(() => {
            try {
              const storedUser = localStorage.getItem("user");
              if (storedUser) {
                const parsed = JSON.parse(storedUser);
                setTeacherName(
                  parsed.full_name ||
                    parsed.name ||
                    parsed.username ||
                    parsed.email?.split("@")[0] ||
                    ""
                );
              } else {
                const directName =
                  localStorage.getItem("teacherName") ||
                  localStorage.getItem("name") ||
                  localStorage.getItem("username");
                if (directName) setTeacherName(directName);
              }
            } catch (e) {
              console.error("Session parse error", e);
            }
          });
      });
  }, []);

  // 2. Fetch Teacher Courses
  useEffect(() => {
    setCoursesLoading(true);
    api
      .get("/courses/teacher")
      .then((res) => {
        setCourses(res.data);
        if (res.data.length) setSelectedCourse(res.data[0].id);
      })
      .catch((err) => console.error("Failed to fetch teacher courses:", err))
      .finally(() => setCoursesLoading(false));
  }, []);

  // 3. Fetch Selected Course Analytics
  useEffect(() => {
    if (!selectedCourse) return;
    setAnalyticsLoading(true);
    api
      .get(`/analytics/teacher/course/${selectedCourse}`)
      .then((res) => setAnalytics(res.data))
      .catch((err) => console.error("Failed to fetch course analytics:", err))
      .finally(() => setAnalyticsLoading(false));
  }, [selectedCourse]);

  const activeCourseObj = courses.find((c) => c.id === selectedCourse);

  const copyCodeToClipboard = (code: string, id: string) => {
    if (!code) return;
    navigator.clipboard.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
  };

  const studentRows: StudentProgressRow[] = useMemo(
    () => analytics?.student_progress || [],
    [analytics?.student_progress]
  );

  // Derive real class metrics from backend response
  const classQuizAvg = useMemo(() => {
    if (studentRows.length === 0) return null;
    const total = studentRows.reduce(
      (sum, s) => sum + Number(s.avg_quiz_score ?? 0),
      0
    );
    return Math.round((total / studentRows.length) * 10) / 10;
  }, [studentRows]);

  const atRiskCount = useMemo(() => {
    return studentRows.filter((s) => {
      const completionPct = s.total_chapters
        ? (s.chapters_completed / s.total_chapters) * 100
        : 0;
      return Number(s.avg_quiz_score ?? 0) < 50 || completionPct < 25;
    }).length;
  }, [studentRows]);

  const weakTopicData = useMemo(
    () =>
      (analytics?.class_weak_topics || []).map((w: any) => ({
        name: w.topic,
        misses: w.miss_count,
      })),
    [analytics?.class_weak_topics]
  );

  const filteredCourses = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    if (!q) return courses;
    return courses.filter(
      (c) =>
        c.title?.toLowerCase().includes(q) ||
        c.department?.toLowerCase().includes(q) ||
        c.code?.toLowerCase().includes(q)
    );
  }, [courses, courseSearch]);

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    let list = studentRows.filter((s) => {
      if (q && !s.student_name?.toLowerCase().includes(q)) return false;
      const pct = s.total_chapters
        ? (s.chapters_completed / s.total_chapters) * 100
        : 0;
      const score = Number(s.avg_quiz_score ?? 0);
      if (statusFilter === "risk") return score < 50 || pct < 25;
      if (statusFilter === "excel") return score >= 80;
      if (statusFilter === "track") return score >= 50 && score < 80 && pct >= 25;
      return true;
    });

    list = [...list].sort((a, b) => {
      if (studentSort === "score") return b.avg_quiz_score - a.avg_quiz_score;
      if (studentSort === "progress") {
        const pa = a.total_chapters ? a.chapters_completed / a.total_chapters : 0;
        const pb = b.total_chapters ? b.chapters_completed / b.total_chapters : 0;
        return pb - pa;
      }
      return (a.student_name || "").localeCompare(b.student_name || "");
    });
    return list;
  }, [studentRows, studentSearch, statusFilter, studentSort]);

  return (
    <div className="min-h-screen bg-slate-50 font-sans pb-14 text-slate-800">
      <Navbar fullWidth />

      <main className="w-full px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* Full-Width Faculty Hero Banner */}
        <section className="relative overflow-hidden bg-gradient-to-r from-indigo-600 via-cyan-600 to-teal-500 rounded-3xl p-6 sm:p-8 lg:px-10 text-white shadow-lg shadow-cyan-100/70">
          <div className="pointer-events-none absolute -top-20 -right-16 w-72 h-72 rounded-full bg-white/10 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 w-64 h-64 rounded-full bg-indigo-300/20 blur-2xl" />

          <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm border border-white/20 text-[11px] font-semibold tracking-wide uppercase">
                <GraduationCap className="w-3.5 h-3.5" />
                Faculty Analytics Hub
              </div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight">
                Welcome Back, {teacherName ? teacherName : "Teacher"}!
              </h1>
              <p className="text-cyan-50/95 text-xs sm:text-sm leading-relaxed max-w-xl">
                Track student reading progress, quiz performance, topic mastery,
                and share classroom join codes across all your courses.
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-1.5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900/20 backdrop-blur-sm text-xs font-medium text-white/95">
                  <BookOpen className="w-3.5 h-3.5 text-cyan-200" />
                  {courses.length}{" "}
                  {courses.length === 1 ? "classroom" : "classrooms"}
                </span>
                {activeCourseObj && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900/20 backdrop-blur-sm text-xs font-medium text-white/95">
                    Active: <strong className="font-bold">{activeCourseObj.title}</strong>
                  </span>
                )}
                {activeCourseObj?.code && (
                  <button
                    onClick={() =>
                      copyCodeToClipboard(activeCourseObj.code!, "hero")
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 hover:bg-white/30 backdrop-blur-sm text-xs font-bold text-white transition-colors"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-emerald-200" />
                    Code: {activeCourseObj.code}
                    {copiedId === "hero" ? (
                      <Check className="w-3.5 h-3.5 text-emerald-200" />
                    ) : (
                      <Copy className="w-3 h-3 opacity-80" />
                    )}
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {activeCourseObj && (
                <Link
                  href={`/course/${activeCourseObj.id}`}
                  className="bg-white/15 hover:bg-white/25 backdrop-blur-sm border border-white/25 text-white font-semibold text-xs sm:text-sm px-4 py-3 rounded-2xl transition flex items-center gap-2"
                >
                  <ExternalLink className="w-4 h-4" /> Open Course
                </Link>
              )}
              <Link
                href="/upload"
                className="bg-white text-cyan-800 hover:bg-cyan-50 font-bold text-xs sm:text-sm px-5 py-3 rounded-2xl transition shadow-md flex items-center gap-2"
              >
                <Upload className="w-4 h-4" /> Upload Document
              </Link>
            </div>
          </div>
        </section>

        {/* 4 Overview Metric Cards (Real Computed Analytics) */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            loading={analyticsLoading && !!selectedCourse}
            icon={Users}
            label="Active Students"
            value={analytics?.total_students ?? "-"}
            subtext={
              activeCourseObj
                ? `In ${activeCourseObj.title}`
                : "Select a classroom"
            }
            color="indigo"
          />
          <StatCard
            loading={analyticsLoading && !!selectedCourse}
            icon={Trophy}
            label="Class Quiz Average"
            value={classQuizAvg !== null ? `${classQuizAvg}%` : "-"}
            subtext="Mean score across active students"
            color="amber"
          />
          <StatCard
            loading={analyticsLoading && !!selectedCourse}
            icon={BookOpen}
            label="Avg Chapter Completion"
            value={
              analytics?.avg_completion_pct !== undefined
                ? `${analytics.avg_completion_pct}%`
                : "-"
            }
            subtext="Reading progress in active course"
            color="emerald"
          />
          <StatCard
            loading={analyticsLoading && !!selectedCourse}
            icon={AlertTriangle}
            label="At-Risk Students"
            value={analytics ? atRiskCount : "-"}
            subtext="Quiz <50% or progress <25%"
            color="rose"
          />
        </section>

        {/* Classrooms Grid & Join Codes Section */}
        <section className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Users className="w-5 h-5 text-cyan-600" />
              <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
                My Classrooms & Join Codes
              </h2>
              <span className="text-[11px] font-bold bg-cyan-50 text-cyan-700 border border-cyan-100 px-2 py-0.5 rounded-full">
                {courses.length}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {courses.length > 0 && (
                <div className="relative flex-1 sm:flex-none sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={courseSearch}
                    onChange={(e) => setCourseSearch(e.target.value)}
                    placeholder="Filter classrooms or code..."
                    className="w-full pl-9 pr-8 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-cyan-400 transition-all shadow-sm"
                  />
                  {courseSearch && (
                    <button
                      onClick={() => setCourseSearch("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      aria-label="Clear search"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white font-semibold text-xs px-4 py-2 rounded-xl transition shadow-sm flex items-center gap-1.5 shrink-0"
              >
                <Plus className="w-4 h-4" /> Create Classroom
              </button>
            </div>
          </div>

          {coursesLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">
              {[1, 2, 3].map((k) => (
                <div
                  key={k}
                  className="bg-white rounded-2xl border border-slate-200/80 p-5 h-36 animate-pulse space-y-3"
                >
                  <div className="h-4 w-20 bg-slate-100 rounded" />
                  <div className="h-5 w-2/3 bg-slate-200 rounded" />
                  <div className="h-10 w-full bg-slate-100 rounded-xl" />
                </div>
              ))}
            </div>
          ) : courses.length === 0 ? (
            <div className="bg-white p-10 text-center border border-dashed border-slate-300 rounded-3xl space-y-3">
              <GraduationCap className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="text-base font-bold text-slate-800">
                No classrooms created yet
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Create your first classroom to generate a unique 6-character join
                code to share with students.
              </p>
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-xs font-bold px-5 py-2.5 rounded-xl inline-flex items-center gap-2 shadow-sm transition-all"
              >
                <Plus className="w-4 h-4" /> Create Classroom
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">
              {filteredCourses.map((c, idx) => {
                const isSelected = selectedCourse === c.id;
                const accent = COURSE_ACCENTS[idx % COURSE_ACCENTS.length];
                const isCopied = copiedId === c.id;
                return (
                  <div
                    key={c.id}
                    onClick={() => setSelectedCourse(c.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) =>
                      (e.key === "Enter" || e.key === " ") &&
                      setSelectedCourse(c.id)
                    }
                    className={`bg-white rounded-2xl border overflow-hidden transition-all cursor-pointer flex flex-col justify-between shadow-sm hover:shadow-md ${
                      isSelected
                        ? "border-cyan-500 ring-2 ring-cyan-500/20"
                        : "border-slate-200/80 hover:border-slate-300"
                    }`}
                  >
                    <div>
                      <div className={`h-1.5 w-full bg-gradient-to-r ${accent}`} />
                      <div className="p-5 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-600 px-2.5 py-0.5 rounded-full">
                            {c.department || "General"}
                          </span>
                          {isSelected ? (
                            <span className="text-[10px] font-bold uppercase tracking-wider bg-cyan-50 text-cyan-700 border border-cyan-200 px-2 py-0.5 rounded-full">
                              Active
                            </span>
                          ) : (
                            <Link
                              href={`/course/${c.id}`}
                              onClick={(e) => e.stopPropagation()}
                              className="text-slate-400 hover:text-cyan-600 transition-colors"
                              title="Open course"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </Link>
                          )}
                        </div>

                        <h3 className="font-bold text-slate-900 text-base truncate">
                          {c.title}
                        </h3>

                        {c.code && (
                          <div className="bg-emerald-50/70 border border-emerald-200/70 p-3 rounded-xl flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">
                                Join Code
                              </p>
                              <p className="text-sm font-extrabold text-emerald-900 tracking-widest font-mono">
                                {c.code}
                              </p>
                            </div>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                copyCodeToClipboard(c.code!, c.id);
                              }}
                              className={`font-semibold text-xs px-3 py-1.5 rounded-lg transition-all flex items-center gap-1 shrink-0 ${
                                isCopied
                                  ? "bg-emerald-700 text-white"
                                  : "bg-emerald-500 hover:bg-emerald-600 text-white"
                              }`}
                            >
                              {isCopied ? (
                                <>
                                  <Check className="w-3.5 h-3.5" /> Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" /> Copy
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="px-5 py-2.5 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span className="text-slate-400 font-medium">
                        {isSelected ? "Viewing analytics" : "Click to inspect"}
                      </span>
                      <Link
                        href={`/course/${c.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="font-bold text-cyan-600 hover:text-cyan-700 inline-flex items-center gap-1"
                      >
                        Open <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                );
              })}

              {filteredCourses.length === 0 && (
                <div className="col-span-full text-center py-8 bg-white border border-dashed border-slate-200 rounded-2xl text-sm text-slate-500">
                  No classrooms match &quot;{courseSearch}&quot;.
                </div>
              )}
            </div>
          )}
        </section>

        {/* Active Course Analytics Split */}
        {courses.length > 0 && analytics && (
          <section className="space-y-4 pt-4 border-t border-slate-200/80">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-700">
                  Active Classroom Analytics
                </span>
                <h2 className="text-xl font-extrabold text-slate-900">
                  {activeCourseObj?.title}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="text-xs font-semibold text-slate-500">
                  Classroom:
                </label>
                <select
                  className="bg-white border border-slate-200 text-slate-700 text-xs rounded-xl px-3 py-2 font-semibold shadow-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-cyan-400"
                  value={selectedCourse}
                  onChange={(e) => setSelectedCourse(e.target.value)}
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
              {/* Weak Topics Chart */}
              <div className="xl:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden flex flex-col">
                <div className="px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-amber-50/60 to-white flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
                      <AlertTriangle className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm text-slate-900">
                        Class-wide Weak Topics
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Most missed topics across quizzes
                      </p>
                    </div>
                  </div>
                  {weakTopicData.length > 0 && (
                    <span className="text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full">
                      Top {weakTopicData.length}
                    </span>
                  )}
                </div>

                <div className="p-5 flex-1 flex flex-col justify-center min-h-[280px]">
                  {weakTopicData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={260}>
                      <BarChart
                        data={weakTopicData}
                        layout="vertical"
                        margin={{ left: 8, right: 16, top: 4, bottom: 4 }}
                      >
                        <defs>
                          <linearGradient
                            id="weakTopicGradient"
                            x1="0"
                            y1="0"
                            x2="1"
                            y2="0"
                          >
                            <stop offset="0%" stopColor="#f59e0b" />
                            <stop offset="100%" stopColor="#f43f5e" />
                          </linearGradient>
                        </defs>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="#e2e8f0"
                          horizontal={false}
                        />
                        <XAxis
                          type="number"
                          fontSize={11}
                          stroke="#64748b"
                          allowDecimals={false}
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis
                          type="category"
                          dataKey="name"
                          fontSize={11}
                          stroke="#475569"
                          width={130}
                          tickLine={false}
                          axisLine={false}
                        />
                        <Tooltip
                          cursor={{ fill: "#f8fafc" }}
                          contentStyle={{
                            backgroundColor: "#ffffff",
                            borderColor: "#e2e8f0",
                            borderRadius: "12px",
                            boxShadow: "0 10px 25px -5px rgba(15, 23, 42, 0.1)",
                            fontSize: "12px",
                            fontWeight: 600,
                          }}
                          formatter={(value: any) => [`${value} misses`, "Count"]}
                        />
                        <Bar
                          dataKey="misses"
                          fill="url(#weakTopicGradient)"
                          radius={[0, 8, 8, 0]}
                          maxBarSize={24}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="text-center py-10">
                      <Check className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
                      <p className="text-sm font-semibold text-slate-700">
                        No weak topics flagged yet
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        Once students submit quizzes, missed topics will appear here.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Student Progress Breakdown Table */}
              <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden flex flex-col">
                <div className="px-6 py-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-sm text-slate-900">
                      Student Progress Breakdown
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {filteredStudents.length} of {studentRows.length} students
                      shown
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 sm:flex-none sm:w-44">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={studentSearch}
                        onChange={(e) => setStudentSearch(e.target.value)}
                        placeholder="Search student..."
                        className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-cyan-400 focus:bg-white"
                      />
                    </div>

                    <select
                      value={studentSort}
                      onChange={(e) => setStudentSort(e.target.value as any)}
                      aria-label="Sort students"
                      className="py-1.5 px-2.5 text-xs font-semibold text-slate-600 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
                    >
                      <option value="name">Sort: Name</option>
                      <option value="score">Sort: Quiz Score</option>
                      <option value="progress">Sort: Completion</option>
                    </select>
                  </div>
                </div>

                {/* Status Filter Pills */}
                <div className="px-6 py-2.5 bg-slate-50/70 border-b border-slate-100 flex flex-wrap items-center gap-1.5">
                  {[
                    { key: "all", label: "All Students" },
                    { key: "excel", label: "Excelling (80%+)" },
                    { key: "track", label: "On Track" },
                    { key: "risk", label: "At Risk" },
                  ].map((pill) => (
                    <button
                      key={pill.key}
                      onClick={() => setStatusFilter(pill.key as any)}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all border ${
                        statusFilter === pill.key
                          ? "bg-cyan-600 text-white border-cyan-600 shadow-sm"
                          : "bg-white text-slate-600 border-slate-200 hover:border-cyan-300"
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>

                <div className="overflow-x-auto custom-scrollbar flex-1">
                  <table className="w-full text-left text-xs text-slate-600">
                    <thead className="bg-slate-50/80 text-slate-400 uppercase font-bold border-b border-slate-100">
                      <tr>
                        <th className="px-6 py-3">Student</th>
                        <th className="px-6 py-3">Chapters Completed</th>
                        <th className="px-6 py-3">Avg Quiz Score</th>
                        <th className="px-6 py-3 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredStudents.map((s) => {
                        const pct = s.total_chapters
                          ? Math.round(
                              (s.chapters_completed / s.total_chapters) * 100
                            )
                          : 0;
                        const score = Number(s.avg_quiz_score ?? 0);
                        const isRisk = score < 50 || pct < 25;
                        const isExcel = score >= 80;
                        const initial = (s.student_name?.trim()?.[0] || "S").toUpperCase();

                        return (
                          <tr
                            key={s.student_id || s.student_name}
                            className="hover:bg-cyan-50/30 transition-colors"
                          >
                            <td className="px-6 py-3.5">
                              <div className="flex items-center gap-2.5">
                                <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-cyan-500 to-emerald-400 text-white font-bold text-[11px] flex items-center justify-center shrink-0">
                                  {initial}
                                </div>
                                <span className="font-bold text-slate-800">
                                  {s.student_name}
                                </span>
                              </div>
                            </td>
                            <td className="px-6 py-3.5 min-w-[170px]">
                              <div className="flex items-center gap-2.5">
                                <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-gradient-to-r from-cyan-500 to-emerald-500 rounded-full"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                                <span className="font-semibold text-slate-700 whitespace-nowrap">
                                  {s.chapters_completed}/{s.total_chapters}
                                </span>
                              </div>
                            </td>
                            <td className="px-6 py-3.5">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-bold ${
                                  score >= 80
                                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                    : score >= 50
                                    ? "bg-cyan-50 text-cyan-700 border border-cyan-200"
                                    : "bg-rose-50 text-rose-700 border border-rose-200"
                                }`}
                              >
                                {score}%
                              </span>
                            </td>
                            <td className="px-6 py-3.5 text-right">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                  isExcel
                                    ? "bg-emerald-100 text-emerald-800"
                                    : isRisk
                                    ? "bg-rose-100 text-rose-800"
                                    : "bg-sky-100 text-sky-800"
                                }`}
                              >
                                {isExcel
                                  ? "Excelling"
                                  : isRisk
                                  ? "At Risk"
                                  : "On Track"}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                      {filteredStudents.length === 0 && (
                        <tr>
                          <td
                            className="px-6 py-8 text-center text-slate-400"
                            colSpan={4}
                          >
                            {studentRows.length === 0
                              ? "No enrolled students or activity for this course yet."
                              : "No students match the selected filter."}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      <CreateClassroomModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={handleClassroomCreated}
      />
    </div>
  );
}

function StatCard({
  loading,
  icon: Icon,
  label,
  value,
  subtext,
  color,
}: {
  loading?: boolean;
  icon: any;
  label: string;
  value: any;
  subtext: string;
  color: "indigo" | "amber" | "emerald" | "rose";
}) {
  const styles: Record<string, { badge: string; bar: string; text: string }> = {
    indigo: {
      badge: "bg-indigo-50 text-indigo-600 border-indigo-100",
      bar: "from-indigo-500 to-blue-500",
      text: "text-slate-900",
    },
    amber: {
      badge: "bg-amber-50 text-amber-600 border-amber-100",
      bar: "from-amber-400 to-orange-400",
      text: "text-slate-900",
    },
    emerald: {
      badge: "bg-emerald-50 text-emerald-600 border-emerald-100",
      bar: "from-emerald-500 to-teal-400",
      text: "text-slate-900",
    },
    rose: {
      badge: "bg-rose-50 text-rose-600 border-rose-100",
      bar: "from-rose-500 to-amber-400",
      text: "text-rose-600",
    },
  };

  const s = styles[color];

  return (
    <div className="relative overflow-hidden bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all flex items-center gap-4">
      <div
        className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${s.bar}`}
      />
      <div
        className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${s.badge}`}
      >
        <Icon className="w-5 h-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider truncate">
          {label}
        </p>
        {loading ? (
          <div className="h-7 w-16 bg-slate-200/80 rounded animate-pulse mt-1" />
        ) : (
          <p className={`text-2xl font-extrabold leading-tight mt-0.5 ${s.text}`}>
            {value}
          </p>
        )}
        <p className="text-[11px] text-slate-500 mt-0.5 truncate">{subtext}</p>
      </div>
    </div>
  );
}