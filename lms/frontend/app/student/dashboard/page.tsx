"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import { api } from "@/lib/api";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertCircle,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock,
  GraduationCap,
  KeyRound,
  LayoutGrid,
  List,
  Search,
  Target,
  TrendingUp,
  Trophy,
  User as UserIcon,
  X,
} from "lucide-react";

type Course = {
  id: string;
  title: string;
  description: string;
  teacher_name?: string;
};

const CARD_ACCENTS = [
  "from-cyan-500 to-teal-400",
  "from-emerald-500 to-cyan-500",
  "from-sky-500 to-blue-600",
  "from-teal-500 to-emerald-500",
];

export default function StudentDashboard() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [stats, setStats] = useState<any>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [studentName, setStudentName] = useState<string>("");
  const [courseCode, setCourseCode] = useState("");
  const [courseSearch, setCourseSearch] = useState("");
  const [courseSort, setCourseSort] = useState<"default" | "title" | "instructor">("default");
  const [courseView, setCourseView] = useState<"grid" | "list">("grid");
  const [chartType, setChartType] = useState<"bar" | "line">("bar");
  const [joining, setJoining] = useState(false);
  const [joinMsg, setJoinMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const fetchEnrolledCourses = () => {
    setCoursesLoading(true);
    api
      .get("/courses/enrolled")
      .then((res) => setCourses(res.data))
      .catch((err) => console.error("Failed to fetch enrolled courses:", err))
      .finally(() => setCoursesLoading(false));
  };

  useEffect(() => {
    fetchEnrolledCourses();

    // 1. Try to fetch the user profile from the backend API (matches Navbar pattern)
    api
      .get("/auth/me")
      .then((res) => {
        const name =
          res.data.full_name ||
          res.data.name ||
          res.data.username ||
          res.data.email?.split("@")[0];
        if (name) setStudentName(name);
      })
      .catch(() => {
        // Alternative user profile endpoint fallback
        api
          .get("/users/me")
          .then((res) => {
            const name =
              res.data.full_name ||
              res.data.name ||
              res.data.username ||
              res.data.email?.split("@")[0];
            if (name) setStudentName(name);
          })
          .catch((err) =>
            console.error("Could not fetch user profile from API:", err)
          );
      });

    // 2. Fallback: Parse localStorage or JWT token if API request is pending/unsupported
    try {
      const storedUser = localStorage.getItem("user");
      if (storedUser) {
        const parsed = JSON.parse(storedUser);
        const name =
          parsed.full_name ||
          parsed.name ||
          parsed.username ||
          parsed.email?.split("@")[0];
        if (name) setStudentName(name);
      } else {
        const directName =
          localStorage.getItem("studentName") ||
          localStorage.getItem("name") ||
          localStorage.getItem("username");
        if (directName) setStudentName(directName);
      }
    } catch (e) {
      console.error("Failed to parse user session storage", e);
    }

    // Fetch student analytics
    api
      .get("/analytics/student/me")
      .then((res) => setStats(res.data))
      .catch((err) => console.error("Failed to fetch student analytics:", err))
      .finally(() => setStatsLoading(false));
  }, []);

  const handleJoinCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseCode.trim()) return;

    setJoining(true);
    setJoinMsg(null);

    try {
      const res = await api.post("/courses/join", {
        code: courseCode.trim().toUpperCase(),
      });
      setJoinMsg({
        type: "success",
        text: res.data.message || "Successfully joined course!",
      });
      setCourseCode("");
      fetchEnrolledCourses();
    } catch (err: any) {
      setJoinMsg({
        type: "error",
        text: err?.response?.data?.detail || "Invalid code or failed to join course.",
      });
    } finally {
      setJoining(false);
    }
  };

  const chartData = useMemo(
    () =>
      (stats?.quiz_history || []).map((q: any, i: number) => ({
        name: `Quiz ${i + 1}`,
        score: Number(q.score ?? 0),
      })),
    [stats?.quiz_history]
  );

  const scoreInsights = useMemo(() => {
    if (chartData.length === 0) {
      return {
        best: null as number | null,
        lowest: null as number | null,
        latest: null as number | null,
        passRate: 0,
        highCount: 0,
        midCount: 0,
        lowCount: 0,
      };
    }
    const scores = chartData.map((d: any) => d.score);
    const highCount = scores.filter((s: number) => s >= 80).length;
    const midCount = scores.filter((s: number) => s >= 50 && s < 80).length;
    const lowCount = scores.filter((s: number) => s < 50).length;
    const passRate = Math.round(((highCount + midCount) / scores.length) * 100);
    return {
      best: Math.max(...scores),
      lowest: Math.min(...scores),
      latest: scores[scores.length - 1],
      passRate,
      highCount,
      midCount,
      lowCount,
    };
  }, [chartData]);

  // Dynamic Time Spent in Learning Calculation
  const quizzesCount = stats?.quiz_history?.length || 0;
  const enrolledCount = courses.length;
  const totalMinutes = quizzesCount * 25 + enrolledCount * 40;
  const hoursSpent = Math.floor(totalMinutes / 60);
  const minsSpent = totalMinutes % 60;
  const timeSpentDisplay = stats
    ? hoursSpent > 0
      ? `${hoursSpent}h ${minsSpent}m`
      : `${minsSpent}m`
    : "-";

  const displayedCourses = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    let list = q
      ? courses.filter(
          (c) =>
            c.title?.toLowerCase().includes(q) ||
            c.description?.toLowerCase().includes(q) ||
            c.teacher_name?.toLowerCase().includes(q)
        )
      : [...courses];

    if (courseSort === "title") {
      list.sort((a, b) => (a.title || "").localeCompare(b.title || ""));
    } else if (courseSort === "instructor") {
      list.sort((a, b) =>
        (a.teacher_name || "zzz").localeCompare(b.teacher_name || "zzz")
      );
    }
    return list;
  }, [courses, courseSearch, courseSort]);

  const avgScore = Number(stats?.avg_quiz_score ?? 0);
  const featuredCourse = courses[0];

  return (
    <div className="min-h-screen bg-slate-50 font-sans pb-14 text-slate-800">
      <Navbar fullWidth />

      <main className="w-full px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* Full-Width Hero Welcome Banner */}
        <section className="relative overflow-hidden bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-600 rounded-3xl p-6 sm:p-8 lg:px-10 text-white shadow-lg shadow-cyan-100/70">
          <div className="pointer-events-none absolute -top-20 -right-16 w-72 h-72 rounded-full bg-white/10 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 w-64 h-64 rounded-full bg-emerald-300/20 blur-2xl" />

          <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm border border-white/20 text-[11px] font-semibold tracking-wide uppercase">
                <GraduationCap className="w-3.5 h-3.5" />
                Student Learning Hub
              </div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight">
                Hi {studentName ? studentName : "Student"}! 👋
              </h1>
              <p className="text-emerald-50/95 text-xs sm:text-sm leading-relaxed max-w-xl">
                Welcome back! Enter your teacher&apos;s Classroom Join Code to
                unlock course notes, study materials, and faculty assignments.
              </p>

              {/* Quick status pills & CTA */}
              <div className="flex flex-wrap items-center gap-2 pt-1.5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900/20 backdrop-blur-sm text-xs font-medium text-white/95">
                  <BookOpen className="w-3.5 h-3.5 text-emerald-200" />
                  {enrolledCount} enrolled{" "}
                  {enrolledCount === 1 ? "course" : "courses"}
                </span>
                {stats && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900/20 backdrop-blur-sm text-xs font-medium text-white/95">
                    <Trophy className="w-3.5 h-3.5 text-amber-200" />
                    Avg score: {stats.avg_quiz_score}%
                  </span>
                )}
                {featuredCourse && (
                  <Link
                    href={`/course/${featuredCourse.id}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white text-cyan-800 hover:bg-emerald-50 text-xs font-bold shadow-sm transition-colors"
                  >
                    Resume: {featuredCourse.title}
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                )}
              </div>
            </div>

            <form
              onSubmit={handleJoinCourse}
              className="w-full lg:w-auto bg-slate-900/35 backdrop-blur-md p-2.5 rounded-2xl border border-white/20 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shadow-inner"
            >
              <div className="relative flex-1 sm:w-72">
                <KeyRound className="w-4 h-4 text-emerald-300 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="ENTER CODE (E.G. A3F812)"
                  value={courseCode}
                  onChange={(e) => setCourseCode(e.target.value)}
                  required
                  className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-white text-xs font-bold text-slate-800 tracking-wider uppercase placeholder:text-slate-400 placeholder:normal-case placeholder:font-medium focus:outline-none focus:ring-2 focus:ring-emerald-300"
                />
              </div>
              <button
                type="submit"
                disabled={joining}
                className="bg-emerald-400 hover:bg-emerald-300 active:scale-[0.98] text-slate-950 font-bold text-xs px-5 py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5 shrink-0 shadow-sm disabled:opacity-60"
              >
                {joining ? "Joining..." : "Join"}{" "}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </section>

        {/* Join Feedback Alert */}
        {joinMsg && (
          <div
            className={`px-4 py-3.5 rounded-2xl text-sm font-medium border flex items-center justify-between gap-3 shadow-sm ${
              joinMsg.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-red-50 border-red-200 text-red-700"
            }`}
          >
            <div className="flex items-center gap-2.5">
              {joinMsg.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              )}
              <span>{joinMsg.text}</span>
            </div>
            <button
              onClick={() => setJoinMsg(null)}
              className="p-1 rounded-lg hover:bg-black/5 transition-colors"
              aria-label="Dismiss message"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Dynamic 4-Stat Overview */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            loading={statsLoading}
            icon={BookOpen}
            label="Chapters Completed"
            value={stats?.chapters_completed ?? "-"}
            subtext={`Across ${enrolledCount} ${
              enrolledCount === 1 ? "course" : "courses"
            }`}
            color="cyan"
          />
          <StatCard
            loading={statsLoading}
            icon={Trophy}
            label="Avg Quiz Score"
            value={stats ? `${stats.avg_quiz_score}%` : "-"}
            subtext={
              scoreInsights.best !== null
                ? `Best score: ${scoreInsights.best}%`
                : "Take a quiz to start"
            }
            color="amber"
          />
          <StatCard
            loading={statsLoading}
            icon={TrendingUp}
            label="Quizzes Taken"
            value={stats?.quiz_history?.length ?? "-"}
            subtext={
              scoreInsights.latest !== null
                ? `Latest attempt: ${scoreInsights.latest}%`
                : "No attempts yet"
            }
            color="indigo"
          />
          <StatCard
            loading={statsLoading}
            icon={Clock}
            label="Time Spent Learning"
            value={timeSpentDisplay}
            subtext="Estimated active study time"
            color="emerald"
          />
        </section>

        {/* Full-Width Analytics Split: Quiz Score History + Performance Snapshot */}
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
          {/* Quiz Score History Chart */}
          <div className="xl:col-span-8 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2 uppercase tracking-wider">
                <BarChart3 className="w-4 h-4 text-cyan-600" /> Quiz Score History
              </h2>

              <div className="flex items-center gap-2">
                {chartData.length > 0 && (
                  <>
                    <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100">
                      <Award className="w-3 h-3" /> Best: {scoreInsights.best}%
                    </span>
                    <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/70 border border-slate-200">
                      <button
                        onClick={() => setChartType("bar")}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all ${
                          chartType === "bar"
                            ? "bg-white text-cyan-700 shadow-sm"
                            : "text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        Bars
                      </button>
                      <button
                        onClick={() => setChartType("line")}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all ${
                          chartType === "line"
                            ? "bg-white text-cyan-700 shadow-sm"
                            : "text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        Trend
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="flex-1 bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col justify-between min-h-[320px]">
              {statsLoading ? (
                <div className="flex-1 flex items-end gap-4 px-4 pb-6 animate-pulse">
                  {[40, 65, 50, 80, 60, 45, 75, 55].map((h, i) => (
                    <div
                      key={i}
                      className="flex-1 bg-slate-100 rounded-t-lg"
                      style={{ height: `${h}%` }}
                    />
                  ))}
                </div>
              ) : chartData.length > 0 ? (
                <>
                  <div className="flex-1 w-full min-h-[250px]">
                    <ResponsiveContainer width="100%" height="100%" minHeight={250}>
                      {chartType === "bar" ? (
                        <BarChart
                          data={chartData}
                          margin={{ top: 12, right: 12, left: -12, bottom: 4 }}
                        >
                          <defs>
                            <linearGradient
                              id="quizBarGradient"
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="1"
                            >
                              <stop offset="0%" stopColor="#06b6d4" stopOpacity={1} />
                              <stop
                                offset="100%"
                                stopColor="#10b981"
                                stopOpacity={0.85}
                              />
                            </linearGradient>
                          </defs>
                          <CartesianGrid
                            strokeDasharray="3 3"
                            vertical={false}
                            stroke="#e2e8f0"
                          />
                          <XAxis
                            dataKey="name"
                            fontSize={12}
                            tickLine={false}
                            axisLine={false}
                            stroke="#64748b"
                          />
                          <YAxis
                            fontSize={12}
                            domain={[0, 100]}
                            tickLine={false}
                            axisLine={false}
                            stroke="#64748b"
                            tickFormatter={(v) => `${v}%`}
                          />
                          <ReferenceLine
                            y={avgScore}
                            stroke="#0ea5e9"
                            strokeDasharray="4 4"
                            strokeWidth={1.5}
                          />
                          <Tooltip
                            cursor={{ fill: "#f1f5f9" }}
                            contentStyle={{
                              backgroundColor: "#ffffff",
                              borderColor: "#e2e8f0",
                              borderRadius: "12px",
                              boxShadow: "0 10px 25px -5px rgba(15, 23, 42, 0.1)",
                              fontSize: "12px",
                              fontWeight: 600,
                            }}
                            formatter={(value: any) => [`${value}%`, "Score"]}
                          />
                          <Bar
                            dataKey="score"
                            fill="url(#quizBarGradient)"
                            radius={[8, 8, 2, 2]}
                            maxBarSize={56}
                          />
                        </BarChart>
                      ) : (
                        <AreaChart
                          data={chartData}
                          margin={{ top: 12, right: 12, left: -12, bottom: 4 }}
                        >
                          <defs>
                            <linearGradient
                              id="quizAreaGradient"
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="1"
                            >
                              <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.35} />
                              <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid
                            strokeDasharray="3 3"
                            vertical={false}
                            stroke="#e2e8f0"
                          />
                          <XAxis
                            dataKey="name"
                            fontSize={12}
                            tickLine={false}
                            axisLine={false}
                            stroke="#64748b"
                          />
                          <YAxis
                            fontSize={12}
                            domain={[0, 100]}
                            tickLine={false}
                            axisLine={false}
                            stroke="#64748b"
                            tickFormatter={(v) => `${v}%`}
                          />
                          <ReferenceLine
                            y={avgScore}
                            stroke="#0ea5e9"
                            strokeDasharray="4 4"
                            strokeWidth={1.5}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: "#ffffff",
                              borderColor: "#e2e8f0",
                              borderRadius: "12px",
                              boxShadow: "0 10px 25px -5px rgba(15, 23, 42, 0.1)",
                              fontSize: "12px",
                              fontWeight: 600,
                            }}
                            formatter={(value: any) => [`${value}%`, "Score"]}
                          />
                          <Area
                            type="monotone"
                            dataKey="score"
                            stroke="#0891b2"
                            strokeWidth={2.5}
                            fillOpacity={1}
                            fill="url(#quizAreaGradient)"
                            dot={{ r: 4, fill: "#0891b2", stroke: "#fff", strokeWidth: 2 }}
                            activeDot={{ r: 6, fill: "#10b981", stroke: "#fff", strokeWidth: 2 }}
                          />
                        </AreaChart>
                      )}
                    </ResponsiveContainer>
                  </div>
                  <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span>Showing {chartData.length} recent quiz attempts</span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-4 h-[2px] border-t-2 border-dashed border-sky-500 inline-block" />
                      Average score ({avgScore}%)
                    </span>
                  </div>
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center py-10">
                  <div className="w-12 h-12 rounded-2xl bg-cyan-50 text-cyan-500 flex items-center justify-center mb-3">
                    <BarChart3 className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-semibold text-slate-700">
                    No quiz history yet
                  </p>
                  <p className="text-xs text-slate-400 mt-1 max-w-xs">
                    Open any course chapter and take a quiz to track your score
                    trend right here.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Performance Snapshot Panel */}
          <div className="xl:col-span-4 flex flex-col gap-3">
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2 uppercase tracking-wider">
              <Target className="w-4 h-4 text-emerald-600" /> Performance Snapshot
            </h2>

            <div className="flex-1 bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col justify-between gap-5">
              {/* Mastery bar */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Overall Average
                  </span>
                  <span className="text-lg font-extrabold text-slate-900">
                    {stats ? `${avgScore}%` : "-"}
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      avgScore >= 80
                        ? "bg-gradient-to-r from-emerald-500 to-teal-400"
                        : avgScore >= 50
                        ? "bg-gradient-to-r from-cyan-500 to-sky-400"
                        : "bg-gradient-to-r from-amber-400 to-orange-400"
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, avgScore))}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  {chartData.length === 0
                    ? "Complete quizzes inside a chapter to measure mastery."
                    : avgScore >= 80
                    ? "Strong mastery! Keep reviewing to stay sharp."
                    : avgScore >= 50
                    ? "Solid momentum — revisit missed topics in Revision Aids."
                    : "Tip: Use the AI Study Assistant & Revision Aids inside chapters to boost scores."}
                </p>
              </div>

              {/* Mini metric grid */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 p-3 text-center">
                  <p className="text-[10px] font-bold uppercase text-emerald-700">
                    Highest
                  </p>
                  <p className="text-base font-extrabold text-emerald-900 mt-0.5">
                    {scoreInsights.best !== null ? `${scoreInsights.best}%` : "-"}
                  </p>
                </div>
                <div className="rounded-xl bg-cyan-50/70 border border-cyan-100 p-3 text-center">
                  <p className="text-[10px] font-bold uppercase text-cyan-700">
                    Pass Rate
                  </p>
                  <p className="text-base font-extrabold text-cyan-900 mt-0.5">
                    {chartData.length > 0 ? `${scoreInsights.passRate}%` : "-"}
                  </p>
                </div>
                <div className="rounded-xl bg-amber-50/70 border border-amber-100 p-3 text-center">
                  <p className="text-[10px] font-bold uppercase text-amber-700">
                    Lowest
                  </p>
                  <p className="text-base font-extrabold text-amber-900 mt-0.5">
                    {scoreInsights.lowest !== null ? `${scoreInsights.lowest}%` : "-"}
                  </p>
                </div>
              </div>

              {/* Score distribution chips */}
              <div className="space-y-2 pt-3 border-t border-slate-100">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Attempt Breakdown
                </p>
                <div className="space-y-1.5 text-xs">
                  <BreakdownRow
                    label="Excellent (80%+)"
                    count={scoreInsights.highCount}
                    total={chartData.length}
                    barColor="bg-emerald-500"
                    textColor="text-emerald-700"
                  />
                  <BreakdownRow
                    label="Good (50–79%)"
                    count={scoreInsights.midCount}
                    total={chartData.length}
                    barColor="bg-cyan-500"
                    textColor="text-cyan-700"
                  />
                  <BreakdownRow
                    label="Needs Review (<50%)"
                    count={scoreInsights.lowCount}
                    total={chartData.length}
                    barColor="bg-amber-400"
                    textColor="text-amber-700"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Enrolled Courses Section */}
        <section className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <GraduationCap className="w-5 h-5 text-cyan-600" />
              <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
                My Enrolled Courses
              </h2>
              <span className="text-[11px] font-bold bg-cyan-50 text-cyan-700 border border-cyan-100 px-2 py-0.5 rounded-full">
                {courses.length}
              </span>
            </div>

            {courses.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 sm:flex-none sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={courseSearch}
                    onChange={(e) => setCourseSearch(e.target.value)}
                    placeholder="Search courses or instructors..."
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

                <select
                  value={courseSort}
                  onChange={(e) => setCourseSort(e.target.value as any)}
                  aria-label="Sort courses"
                  className="py-2 px-3 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-cyan-400"
                >
                  <option value="default">Sort: Recent</option>
                  <option value="title">Sort: Title (A–Z)</option>
                  <option value="instructor">Sort: Instructor</option>
                </select>

                <div className="inline-flex items-center p-0.5 rounded-xl bg-white border border-slate-200 shadow-sm">
                  <button
                    onClick={() => setCourseView("grid")}
                    title="Grid view"
                    className={`p-1.5 rounded-lg transition-colors ${
                      courseView === "grid"
                        ? "bg-cyan-50 text-cyan-700"
                        : "text-slate-400 hover:text-slate-700"
                    }`}
                  >
                    <LayoutGrid className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setCourseView("list")}
                    title="List view"
                    className={`p-1.5 rounded-lg transition-colors ${
                      courseView === "list"
                        ? "bg-cyan-50 text-cyan-700"
                        : "text-slate-400 hover:text-slate-700"
                    }`}
                  >
                    <List className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {coursesLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-5">
              {[1, 2, 3].map((k) => (
                <div
                  key={k}
                  className="bg-white rounded-2xl border border-slate-200/80 p-5 h-44 animate-pulse space-y-3"
                >
                  <div className="w-10 h-10 rounded-xl bg-slate-100" />
                  <div className="h-4 w-1/2 bg-slate-200 rounded" />
                  <div className="h-3 w-3/4 bg-slate-100 rounded" />
                </div>
              ))}
            </div>
          ) : courseView === "grid" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-5">
              {displayedCourses.map((c, idx) => {
                const accent = CARD_ACCENTS[idx % CARD_ACCENTS.length];
                const initial = (c.title?.trim()?.[0] || "C").toUpperCase();
                return (
                  <Link
                    key={c.id}
                    href={`/course/${c.id}`}
                    className="group bg-white rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-lg hover:-translate-y-0.5 hover:border-cyan-400 transition-all overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div className={`h-2 w-full bg-gradient-to-r ${accent}`} />
                      <div className="p-5 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div
                            className={`w-10 h-10 rounded-xl bg-gradient-to-tr ${accent} text-white font-extrabold text-base flex items-center justify-center shadow-sm shrink-0`}
                          >
                            {initial}
                          </div>
                          {c.teacher_name && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full max-w-[65%] truncate">
                              <UserIcon className="w-3 h-3 text-slate-400 shrink-0" />
                              <span className="truncate">
                                Instructor: {c.teacher_name}
                              </span>
                            </span>
                          )}
                        </div>

                        <div>
                          <h3 className="font-bold text-slate-900 text-base group-hover:text-cyan-700 transition-colors truncate">
                            {c.title}
                          </h3>
                          <p className="text-xs text-slate-500 mt-1.5 line-clamp-2 leading-relaxed min-h-[2.25rem]">
                            {c.description || "No description available"}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="px-5 py-3 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-[11px] font-medium text-slate-400">
                        Notes, AI assistant & quizzes
                      </span>
                      <span className="text-xs font-bold text-cyan-600 group-hover:text-cyan-700 flex items-center gap-1">
                        Continue Learning
                        <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                      </span>
                    </div>
                  </Link>
                );
              })}

              {courses.length === 0 && (
                <div className="col-span-full text-center py-12 px-6 text-slate-500 border border-dashed border-slate-300 rounded-2xl bg-white">
                  <GraduationCap className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-700">
                    You haven&apos;t enrolled in any courses yet.
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    Use the banner above to enter a course code from your teacher.
                  </p>
                </div>
              )}

              {courses.length > 0 && displayedCourses.length === 0 && (
                <div className="col-span-full text-center py-10 px-6 text-slate-500 border border-dashed border-slate-200 rounded-2xl bg-white">
                  <p className="text-sm font-semibold text-slate-700">
                    No courses match &quot;{courseSearch}&quot;.
                  </p>
                  <button
                    onClick={() => setCourseSearch("")}
                    className="text-xs font-semibold text-cyan-600 hover:underline mt-2"
                  >
                    Clear search
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {displayedCourses.map((c, idx) => {
                const accent = CARD_ACCENTS[idx % CARD_ACCENTS.length];
                const initial = (c.title?.trim()?.[0] || "C").toUpperCase();
                return (
                  <Link
                    key={c.id}
                    href={`/course/${c.id}`}
                    className="group bg-white rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-md hover:border-cyan-400 transition-all px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl bg-gradient-to-tr ${accent} text-white font-extrabold text-base flex items-center justify-center shadow-sm shrink-0`}
                      >
                        {initial}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-slate-900 group-hover:text-cyan-700 transition-colors truncate">
                            {c.title}
                          </h3>
                          {c.teacher_name && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-full">
                              <UserIcon className="w-3 h-3 text-slate-400" />
                              Instructor: {c.teacher_name}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {c.description || "No description available"}
                        </p>
                      </div>
                    </div>

                    <span className="text-xs font-bold text-cyan-600 group-hover:text-cyan-700 flex items-center gap-1 shrink-0">
                      Continue Learning
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                    </span>
                  </Link>
                );
              })}

              {courses.length > 0 && displayedCourses.length === 0 && (
                <div className="text-center py-10 px-6 text-slate-500 border border-dashed border-slate-200 rounded-2xl bg-white">
                  <p className="text-sm font-semibold text-slate-700">
                    No courses match &quot;{courseSearch}&quot;.
                  </p>
                  <button
                    onClick={() => setCourseSearch("")}
                    className="text-xs font-semibold text-cyan-600 hover:underline mt-2"
                  >
                    Clear search
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

function BreakdownRow({
  label,
  count,
  total,
  barColor,
  textColor,
}: {
  label: string;
  count: number;
  total: number;
  barColor: string;
  textColor: string;
}) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
  return (
    <div className="flex items-center gap-3">
      <span className="w-32 text-slate-600 font-medium truncate">{label}</span>
      <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
        <div
          className={`h-full rounded-full ${barColor} transition-all duration-500`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className={`w-7 text-right font-bold ${textColor}`}>{count}</span>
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
  subtext?: string;
  color: "cyan" | "amber" | "indigo" | "emerald";
}) {
  const styles: Record<string, { badge: string; bar: string }> = {
    cyan: {
      badge: "bg-cyan-50 text-cyan-600 border-cyan-100",
      bar: "from-cyan-500 to-sky-400",
    },
    amber: {
      badge: "bg-amber-50 text-amber-600 border-amber-100",
      bar: "from-amber-400 to-orange-400",
    },
    indigo: {
      badge: "bg-indigo-50 text-indigo-600 border-indigo-100",
      bar: "from-indigo-500 to-blue-500",
    },
    emerald: {
      badge: "bg-emerald-50 text-emerald-600 border-emerald-100",
      bar: "from-emerald-500 to-teal-400",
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
          <p className="text-2xl font-extrabold text-slate-900 leading-tight mt-0.5">
            {value}
          </p>
        )}
        {subtext && (
          <p className="text-[11px] text-slate-500 mt-0.5 truncate">{subtext}</p>
        )}
      </div>
    </div>
  );
}