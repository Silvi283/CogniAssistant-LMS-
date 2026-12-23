"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Navbar from "@/components/Navbar";
import { api } from "@/lib/api";
import {
  AlertCircle,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  GraduationCap,
  KeyRound,
  Mail,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  X,
} from "lucide-react";

type AdminOverview = {
  total_users: number;
  total_students: number;
  enrolled_students_count: number;
  approved_teachers: number;
  pending_teachers: number;
  total_admins: number;
  total_courses: number;
  total_chapters: number;
  total_enrollments: number;
  total_student_enrollments: number;
  total_quizzes: number;
  total_quiz_attempts: number;
  platform_avg_quiz_score: number;
  llm_provider?: string;
};

type ClassroomStudent = {
  id: string;
  name: string;
  email: string;
  enrolled_at: string | null;
};

type TeacherClassroom = {
  id: string;
  title: string;
  description: string;
  code: string;
  chapters_count: number;
  students_count: number;
  created_at: string | null;
  students: ClassroomStudent[];
};

type TeacherDetail = {
  id: string;
  name: string;
  email: string;
  is_approved: boolean;
  created_at: string | null;
  classrooms_count: number;
  total_students_enrollments: number;
  unique_students_count: number;
  classrooms: TeacherClassroom[];
};

type StudentClassroom = {
  id: string;
  title: string;
  description: string;
  code: string;
  teacher_id: string | null;
  teacher_name: string;
  teacher_email: string;
  chapters_count: number;
  enrolled_at: string | null;
};

type StudentDetail = {
  id: string;
  name: string;
  email: string;
  created_at: string | null;
  classrooms_count: number;
  classrooms: StudentClassroom[];
};

type PendingTeacher = {
  id: string;
  name: string;
  email: string;
  role: string;
  created_at: string | null;
};

type ActiveTab = "teachers" | "students" | "pending";

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function getInitial(name: string | undefined, fallback = "U"): string {
  return (name?.trim()?.[0] || fallback).toUpperCase();
}

export default function AdminDashboard() {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [teachers, setTeachers] = useState<TeacherDetail[]>([]);
  const [students, setStudents] = useState<StudentDetail[]>([]);
  const [pendingTeachers, setPendingTeachers] = useState<PendingTeacher[]>([]);

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string>("");
  const [message, setMessage] = useState<string>("");

  const [activeTab, setActiveTab] = useState<ActiveTab>("teachers");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Teacher tab controls
  const [teacherSearch, setTeacherSearch] = useState("");
  const [teacherFilter, setTeacherFilter] = useState<
    "all" | "approved" | "pending" | "with_classrooms"
  >("all");
  const [teacherSort, setTeacherSort] = useState<
    "classrooms" | "students" | "name" | "newest"
  >("classrooms");
  const [expandedTeachers, setExpandedTeachers] = useState<Record<string, boolean>>({});
  const [expandedClassrooms, setExpandedClassrooms] = useState<Record<string, boolean>>({});

  // Student tab controls
  const [studentSearch, setStudentSearch] = useState("");
  const [studentFilter, setStudentFilter] = useState<"all" | "enrolled" | "unenrolled">("all");
  const [studentSort, setStudentSort] = useState<"classrooms" | "name" | "newest">(
    "classrooms"
  );
  const [expandedStudents, setExpandedStudents] = useState<Record<string, boolean>>({});
  const didInitExpandRef = useRef(false);

  const fetchDashboardData = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError("");

      const [overviewRes, teachersRes, studentsRes, pendingRes] = await Promise.all([
        api.get("/admin/overview"),
        api.get("/admin/teachers"),
        api.get("/admin/students"),
        api.get("/admin/pending-teachers"),
      ]);

      const teacherList: TeacherDetail[] = teachersRes.data || [];
      const studentList: StudentDetail[] = studentsRes.data || [];

      setOverview(overviewRes.data || null);
      setTeachers(teacherList);
      setStudents(studentList);
      setPendingTeachers(pendingRes.data || []);

      if (!didInitExpandRef.current) {
        const firstTeacherWithClass = teacherList.find((t) => t.classrooms_count > 0);
        if (firstTeacherWithClass) {
          setExpandedTeachers({ [firstTeacherWithClass.id]: true });
        }
        const firstStudentWithClass = studentList.find((s) => s.classrooms_count > 0);
        if (firstStudentWithClass) {
          setExpandedStudents({ [firstStudentWithClass.id]: true });
        }
        didInitExpandRef.current = true;
      }
    } catch (err: any) {
      const status = err?.response?.status;
      const detail = err?.response?.data?.detail;
      if (typeof detail === "string" && detail.trim()) {
        setError(detail);
      } else if (status === 404) {
        setError(
          "Admin API endpoint not found (404). Please restart the backend server with the latest code."
        );
      } else if (status === 500 || status === 502 || status === 503 || status === 504) {
        setError(
          `Backend API is unavailable (HTTP ${status}). Please make sure the FastAPI server is running on port 8000.`
        );
      } else if (!err?.response) {
        setError(
          "Cannot reach the backend server on port 8000. Please start the FastAPI backend and click Refresh Data."
        );
      } else {
        setError(`Failed to load admin dashboard data (HTTP ${status}).`);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData(false);
  }, [fetchDashboardData]);

  const handleApprove = async (id: string, name?: string) => {
    try {
      setBusyId(id);
      setMessage("");
      setError("");
      await api.post(`/admin/approve-teacher/${id}`);
      setMessage(`Approved teacher account${name ? ` for ${name}` : ""}.`);
      await fetchDashboardData(true);
    } catch (err: any) {
      setError(err?.response?.data?.detail || "Failed to approve teacher.");
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (id: string, name?: string) => {
    try {
      setBusyId(id);
      setMessage("");
      setError("");
      await api.delete(`/admin/reject-teacher/${id}`);
      setMessage(`Rejected teacher request${name ? ` for ${name}` : ""}.`);
      await fetchDashboardData(true);
    } catch (err: any) {
      setError(err?.response?.data?.detail || "Failed to reject teacher.");
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleApproval = async (teacher: TeacherDetail) => {
    const nextApproved = !teacher.is_approved;
    try {
      setBusyId(teacher.id);
      setMessage("");
      setError("");
      await api.patch(`/admin/users/${teacher.id}/approval`, {
        is_approved: nextApproved,
      });
      setMessage(
        `${teacher.name} (${teacher.email}) ${nextApproved ? "approved" : "suspended"}.`
      );
      await fetchDashboardData(true);
    } catch (err: any) {
      setError(err?.response?.data?.detail || "Failed to update teacher status.");
    } finally {
      setBusyId(null);
    }
  };

  const copyCode = (code: string, key: string) => {
    if (!code || typeof navigator === "undefined" || !navigator.clipboard) return;
    navigator.clipboard.writeText(code);
    setCopiedCode(key);
    setTimeout(() => setCopiedCode((prev) => (prev === key ? null : prev)), 1800);
  };

  const toggleTeacherRow = (id: string) => {
    setExpandedTeachers((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleClassroomRoster = (key: string) => {
    setExpandedClassrooms((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleStudentRow = (id: string) => {
    setExpandedStudents((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Filtered & sorted teachers
  const filteredTeachers = useMemo(() => {
    const q = teacherSearch.trim().toLowerCase();
    const list = teachers.filter((t) => {
      if (teacherFilter === "approved" && !t.is_approved) return false;
      if (teacherFilter === "pending" && t.is_approved) return false;
      if (teacherFilter === "with_classrooms" && t.classrooms_count === 0) return false;

      if (!q) return true;
      const matchesTeacher =
        t.name?.toLowerCase().includes(q) || t.email?.toLowerCase().includes(q);
      const matchesClassroom = t.classrooms.some(
        (c) =>
          c.title?.toLowerCase().includes(q) ||
          c.code?.toLowerCase().includes(q) ||
          c.students.some(
            (s) => s.name?.toLowerCase().includes(q) || s.email?.toLowerCase().includes(q)
          )
      );
      return matchesTeacher || matchesClassroom;
    });

    return [...list].sort((a, b) => {
      if (teacherSort === "classrooms") {
        return (
          b.classrooms_count - a.classrooms_count ||
          b.total_students_enrollments - a.total_students_enrollments
        );
      }
      if (teacherSort === "students") {
        return (
          b.total_students_enrollments - a.total_students_enrollments ||
          b.classrooms_count - a.classrooms_count
        );
      }
      if (teacherSort === "newest") {
        return (b.created_at || "").localeCompare(a.created_at || "");
      }
      return (a.name || "").localeCompare(b.name || "");
    });
  }, [teachers, teacherSearch, teacherFilter, teacherSort]);

  // Filtered & sorted students
  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    const list = students.filter((s) => {
      if (studentFilter === "enrolled" && s.classrooms_count === 0) return false;
      if (studentFilter === "unenrolled" && s.classrooms_count > 0) return false;

      if (!q) return true;
      const matchesStudent =
        s.name?.toLowerCase().includes(q) || s.email?.toLowerCase().includes(q);
      const matchesClassroom = s.classrooms.some(
        (c) =>
          c.title?.toLowerCase().includes(q) ||
          c.code?.toLowerCase().includes(q) ||
          c.teacher_name?.toLowerCase().includes(q)
      );
      return matchesStudent || matchesClassroom;
    });

    return [...list].sort((a, b) => {
      if (studentSort === "classrooms") {
        return b.classrooms_count - a.classrooms_count || (a.name || "").localeCompare(b.name || "");
      }
      if (studentSort === "newest") {
        return (b.created_at || "").localeCompare(a.created_at || "");
      }
      return (a.name || "").localeCompare(b.name || "");
    });
  }, [students, studentSearch, studentFilter, studentSort]);

  const allFilteredTeachersExpanded =
    filteredTeachers.length > 0 && filteredTeachers.every((t) => expandedTeachers[t.id]);
  const allFilteredStudentsExpanded =
    filteredStudents.length > 0 && filteredStudents.every((s) => expandedStudents[s.id]);

  const toggleAllTeachers = () => {
    if (allFilteredTeachersExpanded) {
      setExpandedTeachers({});
    } else {
      const next: Record<string, boolean> = {};
      filteredTeachers.forEach((t) => {
        next[t.id] = true;
      });
      setExpandedTeachers(next);
    }
  };

  const toggleAllStudents = () => {
    if (allFilteredStudentsExpanded) {
      setExpandedStudents({});
    } else {
      const next: Record<string, boolean> = {};
      filteredStudents.forEach((s) => {
        next[s.id] = true;
      });
      setExpandedStudents(next);
    }
  };

  const totalTeachersCount = teachers.length;
  const approvedTeachersCount =
    overview?.approved_teachers ?? teachers.filter((t) => t.is_approved).length;
  const pendingTeachersCount = overview?.pending_teachers ?? pendingTeachers.length;
  const totalStudentsCount = overview?.total_students ?? students.length;
  const enrolledStudentsCount =
    overview?.enrolled_students_count ??
    students.filter((s) => s.classrooms_count > 0).length;
  const totalClassroomsCount =
    overview?.total_courses ?? teachers.reduce((sum, t) => sum + t.classrooms_count, 0);
  const totalChaptersCount = overview?.total_chapters ?? 0;
  const totalStudentEnrollments =
    overview?.total_student_enrollments ??
    students.reduce((sum, s) => sum + s.classrooms_count, 0);
  const avgStudentsPerClassroom =
    totalClassroomsCount > 0
      ? (totalStudentEnrollments / totalClassroomsCount).toFixed(1)
      : "0.0";

  return (
    <div className="min-h-screen bg-slate-50 font-sans pb-14 text-slate-800">
      <Navbar fullWidth />

      <main className="w-full px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* Hero Banner */}
        <section className="relative overflow-hidden bg-gradient-to-r from-slate-900 via-indigo-900 to-cyan-800 rounded-3xl p-6 sm:p-8 lg:px-10 text-white shadow-lg shadow-slate-300/60">
          <div className="pointer-events-none absolute -top-20 -right-16 w-72 h-72 rounded-full bg-cyan-400/15 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 w-64 h-64 rounded-full bg-indigo-400/20 blur-2xl" />

          <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 text-[11px] font-semibold tracking-wide uppercase">
                <ShieldCheck className="w-3.5 h-3.5 text-cyan-300" />
                System Administration
              </div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight">
                Admin Dashboard
              </h1>
              <p className="text-slate-200/95 text-xs sm:text-sm leading-relaxed max-w-xl">
                Monitor teachers, the classrooms they created, student headcounts per
                classroom, the different classrooms joined by each student, and pending
                faculty approvals.
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-1.5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-sm text-xs font-medium text-white/95">
                  <UserCheck className="w-3.5 h-3.5 text-cyan-300" />
                  {totalTeachersCount} {totalTeachersCount === 1 ? "teacher" : "teachers"}
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-sm text-xs font-medium text-white/95">
                  <GraduationCap className="w-3.5 h-3.5 text-emerald-300" />
                  {totalStudentsCount} {totalStudentsCount === 1 ? "student" : "students"}
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-sm text-xs font-medium text-white/95">
                  <BookOpen className="w-3.5 h-3.5 text-sky-300" />
                  {totalClassroomsCount}{" "}
                  {totalClassroomsCount === 1 ? "classroom" : "classrooms"}
                </span>
                {pendingTeachersCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("pending")}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold transition-colors shadow-sm"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    {pendingTeachersCount} pending approval
                    {pendingTeachersCount === 1 ? "" : "s"}
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => fetchDashboardData(true)}
                disabled={refreshing || loading}
                className="bg-white/15 hover:bg-white/25 backdrop-blur-sm border border-white/25 text-white font-semibold text-xs sm:text-sm px-4 py-2.5 rounded-2xl transition flex items-center gap-2 disabled:opacity-60"
              >
                <RefreshCw
                  className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`}
                />
                {refreshing ? "Refreshing..." : "Refresh Data"}
              </button>
            </div>
          </div>
        </section>

        {/* Feedback Banners */}
        {message && (
          <div className="px-4 py-3.5 rounded-2xl text-sm font-medium border bg-emerald-50 border-emerald-200 text-emerald-800 flex items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{message}</span>
            </div>
            <button
              type="button"
              onClick={() => setMessage("")}
              className="p-1 rounded-lg hover:bg-black/5 transition-colors"
              aria-label="Dismiss message"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {error && (
          <div className="px-4 py-3.5 rounded-2xl text-sm font-medium border bg-red-50 border-red-200 text-red-700 flex items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => setError("")}
              className="p-1 rounded-lg hover:bg-black/5 transition-colors"
              aria-label="Dismiss error"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Pending Teacher Approvals Callout (when on other tabs) */}
        {!loading && pendingTeachers.length > 0 && activeTab !== "pending" && (
          <div className="px-5 py-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-3 text-amber-900">
              <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold">
                  {pendingTeachers.length} teacher account{" "}
                  {pendingTeachers.length === 1 ? "request is" : "requests are"} waiting
                  for approval
                </p>
                <p className="text-xs text-amber-700">
                  Review and approve or reject new faculty accounts before they can create
                  classrooms.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab("pending")}
              className="bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs px-4 py-2 rounded-xl transition shrink-0 shadow-sm"
            >
              Review Requests ({pendingTeachers.length})
            </button>
          </div>
        )}

        {/* 4 KPI Summary Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            loading={loading}
            icon={UserCheck}
            label="Total Teachers"
            value={totalTeachersCount}
            subtext={`${approvedTeachersCount} approved · ${pendingTeachersCount} pending`}
            color="indigo"
          />
          <StatCard
            loading={loading}
            icon={GraduationCap}
            label="Total Students"
            value={totalStudentsCount}
            subtext={`${enrolledStudentsCount} joined at least 1 classroom`}
            color="emerald"
          />
          <StatCard
            loading={loading}
            icon={BookOpen}
            label="Classrooms Created"
            value={totalClassroomsCount}
            subtext={`${totalChaptersCount} total chapters uploaded`}
            color="cyan"
          />
          <StatCard
            loading={loading}
            icon={Users}
            label="Student Enrollments"
            value={totalStudentEnrollments}
            subtext={`Avg ${avgStudentsPerClassroom} students / classroom`}
            color="amber"
          />
        </section>

        {/* Primary Section Tabs */}
        <section className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="px-4 sm:px-6 pt-4 border-b border-slate-200/80 bg-slate-50/60 flex flex-wrap items-center gap-2">
            <TabButton
              active={activeTab === "teachers"}
              onClick={() => setActiveTab("teachers")}
              icon={UserCheck}
              label="Teachers & Classrooms"
              count={teachers.length}
            />
            <TabButton
              active={activeTab === "students"}
              onClick={() => setActiveTab("students")}
              icon={GraduationCap}
              label="Students & Joined Classrooms"
              count={students.length}
            />
            <TabButton
              active={activeTab === "pending"}
              onClick={() => setActiveTab("pending")}
              icon={Clock}
              label="Pending Approvals"
              count={pendingTeachers.length}
              highlight={pendingTeachers.length > 0}
            />
          </div>

          {/* ======================== TAB: TEACHERS & CLASSROOMS ======================== */}
          {activeTab === "teachers" && (
            <div>
              {/* Controls Bar */}
              <div className="px-4 sm:px-6 py-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { key: "all", label: "All Teachers" },
                    { key: "approved", label: "Approved" },
                    { key: "pending", label: "Pending" },
                    { key: "with_classrooms", label: "With Classrooms" },
                  ].map((pill) => (
                    <button
                      key={pill.key}
                      type="button"
                      onClick={() => setTeacherFilter(pill.key as any)}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition-all border ${
                        teacherFilter === pill.key
                          ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                          : "bg-white text-slate-600 border-slate-200 hover:border-indigo-300"
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 sm:flex-none sm:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={teacherSearch}
                      onChange={(e) => setTeacherSearch(e.target.value)}
                      placeholder="Search teacher, classroom, code..."
                      className="w-full pl-8 pr-7 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 focus:bg-white transition"
                    />
                    {teacherSearch && (
                      <button
                        type="button"
                        onClick={() => setTeacherSearch("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        aria-label="Clear teacher search"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <select
                    value={teacherSort}
                    onChange={(e) => setTeacherSort(e.target.value as any)}
                    aria-label="Sort teachers"
                    className="py-2 px-3 text-xs font-semibold text-slate-600 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  >
                    <option value="classrooms">Sort: Most Classrooms</option>
                    <option value="students">Sort: Most Students</option>
                    <option value="name">Sort: Name (A–Z)</option>
                    <option value="newest">Sort: Newest</option>
                  </select>

                  {filteredTeachers.length > 0 && (
                    <button
                      type="button"
                      onClick={toggleAllTeachers}
                      className="py-2 px-3 text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 rounded-xl transition"
                    >
                      {allFilteredTeachersExpanded ? "Collapse All" : "Expand All"}
                    </button>
                  )}
                </div>
              </div>

              {loading ? (
                <TableSkeleton rows={4} />
              ) : filteredTeachers.length === 0 ? (
                <EmptyState
                  icon={UserCheck}
                  title="No matching teachers found"
                  subtitle={
                    teachers.length === 0
                      ? "No teacher accounts are registered yet."
                      : "Try clearing your search or changing the status filter."
                  }
                />
              ) : (
                <div className="divide-y divide-slate-100">
                  {filteredTeachers.map((teacher) => {
                    const isExpanded = !!expandedTeachers[teacher.id];
                    const isBusy = busyId === teacher.id;

                    return (
                      <div key={teacher.id} className="bg-white">
                        {/* Teacher Summary Row */}
                        <div className="px-4 sm:px-6 py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors">
                          <button
                            type="button"
                            onClick={() => toggleTeacherRow(teacher.id)}
                            aria-expanded={isExpanded}
                            className="flex items-center gap-3.5 text-left min-w-0 flex-1 group"
                          >
                            <span className="w-7 h-7 rounded-lg bg-slate-100 group-hover:bg-indigo-100 text-slate-500 group-hover:text-indigo-700 flex items-center justify-center shrink-0 transition-colors">
                              {isExpanded ? (
                                <ChevronDown className="w-4 h-4" />
                              ) : (
                                <ChevronRight className="w-4 h-4" />
                              )}
                            </span>
                            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-indigo-600 to-cyan-500 text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-sm">
                              {getInitial(teacher.name, "T")}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-slate-900 text-sm truncate">
                                  {teacher.name}
                                </span>
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                                    teacher.is_approved
                                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                      : "bg-amber-50 text-amber-700 border-amber-200"
                                  }`}
                                >
                                  {teacher.is_approved ? "Approved" : "Pending"}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-0.5 text-xs text-slate-500">
                                <span className="inline-flex items-center gap-1 truncate">
                                  <Mail className="w-3 h-3 text-slate-400" />
                                  {teacher.email}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <Calendar className="w-3 h-3 text-slate-400" />
                                  Joined {formatDate(teacher.created_at)}
                                </span>
                              </div>
                            </div>
                          </button>

                          {/* Teacher Metrics & Quick Actions */}
                          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pl-10 xl:pl-0 shrink-0">
                            <div className="px-3.5 py-2 rounded-xl bg-cyan-50 border border-cyan-100 text-center min-w-[110px]">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-700">
                                Classrooms
                              </p>
                              <p className="text-base font-extrabold text-cyan-950">
                                {teacher.classrooms_count}
                              </p>
                            </div>

                            <div className="px-3.5 py-2 rounded-xl bg-indigo-50 border border-indigo-100 text-center min-w-[120px]">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                                Students Enrolled
                              </p>
                              <p className="text-base font-extrabold text-indigo-950">
                                {teacher.total_students_enrollments}
                                {teacher.unique_students_count !==
                                  teacher.total_students_enrollments && (
                                  <span className="text-[10px] font-semibold text-indigo-600 ml-1">
                                    ({teacher.unique_students_count} unique)
                                  </span>
                                )}
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleToggleApproval(teacher)}
                              disabled={isBusy}
                              className={`px-3 py-2 rounded-xl text-xs font-bold border transition disabled:opacity-50 ${
                                teacher.is_approved
                                  ? "bg-white text-slate-600 border-slate-200 hover:bg-amber-50 hover:text-amber-700 hover:border-amber-200"
                                  : "bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700 shadow-sm"
                              }`}
                            >
                              {isBusy
                                ? "Updating..."
                                : teacher.is_approved
                                ? "Suspend"
                                : "Approve"}
                            </button>
                          </div>
                        </div>

                        {/* Expanded Teacher Classrooms List */}
                        {isExpanded && (
                          <div className="px-4 sm:px-6 pb-5 pt-2 bg-slate-50/70 border-t border-slate-100">
                            <div className="flex items-center justify-between mb-3">
                              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                Classrooms Created by {teacher.name} (
                                {teacher.classrooms_count})
                              </h3>
                            </div>

                            {teacher.classrooms.length === 0 ? (
                              <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-5 text-center text-xs text-slate-500">
                                {teacher.name} hasn&apos;t created any classrooms yet.
                              </div>
                            ) : (
                              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                                {teacher.classrooms.map((cls) => {
                                  const rosterKey = `${teacher.id}:${cls.id}`;
                                  const rosterOpen = !!expandedClassrooms[rosterKey];
                                  const isCopied = copiedCode === rosterKey;

                                  return (
                                    <div
                                      key={cls.id}
                                      className="rounded-2xl bg-white border border-slate-200/90 shadow-sm overflow-hidden flex flex-col"
                                    >
                                      <div className="h-1 w-full bg-gradient-to-r from-indigo-500 via-cyan-500 to-teal-400" />
                                      <div className="p-4 space-y-3 flex-1">
                                        <div className="flex items-start justify-between gap-3">
                                          <div className="min-w-0">
                                            <h4 className="font-bold text-slate-900 text-sm truncate">
                                              {cls.title}
                                            </h4>
                                            {cls.description ? (
                                              <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                                                {cls.description}
                                              </p>
                                            ) : (
                                              <p className="text-xs text-slate-400 mt-0.5 italic">
                                                No description provided
                                              </p>
                                            )}
                                          </div>

                                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold shrink-0">
                                            <Users className="w-3.5 h-3.5" />
                                            {cls.students_count}{" "}
                                            {cls.students_count === 1
                                              ? "student"
                                              : "students"}
                                          </span>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                                          <button
                                            type="button"
                                            onClick={() => copyCode(cls.code, rosterKey)}
                                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-cyan-50 text-slate-800 hover:text-cyan-800 border border-slate-200 font-mono font-bold transition-colors"
                                            title="Copy join code"
                                          >
                                            <KeyRound className="w-3 h-3 text-cyan-600" />
                                            {cls.code}
                                            {isCopied ? (
                                              <Check className="w-3 h-3 text-emerald-600" />
                                            ) : (
                                              <Copy className="w-3 h-3 text-slate-400" />
                                            )}
                                          </button>

                                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200/80 font-medium">
                                            <BookOpen className="w-3 h-3 text-slate-400" />
                                            {cls.chapters_count}{" "}
                                            {cls.chapters_count === 1
                                              ? "chapter"
                                              : "chapters"}
                                          </span>

                                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200/80 font-medium text-slate-500">
                                            <Calendar className="w-3 h-3 text-slate-400" />
                                            {formatDate(cls.created_at)}
                                          </span>
                                        </div>
                                      </div>

                                      {/* Enrolled Students Toggle & Roster */}
                                      <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-2.5">
                                        {cls.students.length === 0 ? (
                                          <p className="text-[11px] text-slate-400 font-medium">
                                            No students enrolled in this classroom yet.
                                          </p>
                                        ) : (
                                          <>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                toggleClassroomRoster(rosterKey)
                                              }
                                              aria-expanded={rosterOpen}
                                              className="w-full flex items-center justify-between text-xs font-semibold text-indigo-700 hover:text-indigo-900 transition-colors"
                                            >
                                              <span>
                                                {rosterOpen
                                                  ? "Hide enrolled students"
                                                  : `View ${cls.students.length} enrolled ${
                                                      cls.students.length === 1
                                                        ? "student"
                                                        : "students"
                                                    }`}
                                              </span>
                                              {rosterOpen ? (
                                                <ChevronDown className="w-3.5 h-3.5" />
                                              ) : (
                                                <ChevronRight className="w-3.5 h-3.5" />
                                              )}
                                            </button>

                                            {rosterOpen && (
                                              <ul className="mt-2.5 space-y-1.5 max-h-52 overflow-y-auto custom-scrollbar pr-1">
                                                {cls.students.map((st) => (
                                                  <li
                                                    key={st.id}
                                                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200/80 text-xs"
                                                  >
                                                    <div className="flex items-center gap-2 min-w-0">
                                                      <span className="w-6 h-6 rounded-full bg-gradient-to-tr from-emerald-500 to-teal-400 text-white font-bold text-[10px] flex items-center justify-center shrink-0">
                                                        {getInitial(st.name, "S")}
                                                      </span>
                                                      <div className="min-w-0">
                                                        <p className="font-semibold text-slate-800 truncate">
                                                          {st.name}
                                                        </p>
                                                        <p className="text-[10px] text-slate-400 truncate">
                                                          {st.email}
                                                        </p>
                                                      </div>
                                                    </div>
                                                    <span className="text-[10px] text-slate-400 shrink-0">
                                                      {formatDate(st.enrolled_at)}
                                                    </span>
                                                  </li>
                                                ))}
                                              </ul>
                                            )}
                                          </>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ======================== TAB: STUDENTS & JOINED CLASSROOMS ======================== */}
          {activeTab === "students" && (
            <div>
              {/* Controls Bar */}
              <div className="px-4 sm:px-6 py-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { key: "all", label: "All Students" },
                    { key: "enrolled", label: "Enrolled" },
                    { key: "unenrolled", label: "Not Enrolled Yet" },
                  ].map((pill) => (
                    <button
                      key={pill.key}
                      type="button"
                      onClick={() => setStudentFilter(pill.key as any)}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition-all border ${
                        studentFilter === pill.key
                          ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                          : "bg-white text-slate-600 border-slate-200 hover:border-emerald-300"
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 sm:flex-none sm:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      placeholder="Search student, classroom, teacher..."
                      className="w-full pl-8 pr-7 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-400 focus:bg-white transition"
                    />
                    {studentSearch && (
                      <button
                        type="button"
                        onClick={() => setStudentSearch("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        aria-label="Clear student search"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <select
                    value={studentSort}
                    onChange={(e) => setStudentSort(e.target.value as any)}
                    aria-label="Sort students"
                    className="py-2 px-3 text-xs font-semibold text-slate-600 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  >
                    <option value="classrooms">Sort: Most Classrooms</option>
                    <option value="name">Sort: Name (A–Z)</option>
                    <option value="newest">Sort: Newest</option>
                  </select>

                  {filteredStudents.length > 0 && (
                    <button
                      type="button"
                      onClick={toggleAllStudents}
                      className="py-2 px-3 text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 rounded-xl transition"
                    >
                      {allFilteredStudentsExpanded ? "Collapse All" : "Expand All"}
                    </button>
                  )}
                </div>
              </div>

              {loading ? (
                <TableSkeleton rows={4} />
              ) : filteredStudents.length === 0 ? (
                <EmptyState
                  icon={GraduationCap}
                  title="No matching students found"
                  subtitle={
                    students.length === 0
                      ? "No student accounts are registered yet."
                      : "Try clearing your search or changing the enrollment filter."
                  }
                />
              ) : (
                <div className="divide-y divide-slate-100">
                  {filteredStudents.map((student) => {
                    const isExpanded = !!expandedStudents[student.id];
                    const previewLimit = 3;
                    const visibleChips = student.classrooms.slice(0, previewLimit);
                    const extraCount = student.classrooms.length - visibleChips.length;

                    return (
                      <div key={student.id} className="bg-white">
                        {/* Student Summary Row */}
                        <div className="px-4 sm:px-6 py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors">
                          <button
                            type="button"
                            onClick={() => toggleStudentRow(student.id)}
                            aria-expanded={isExpanded}
                            className="flex items-center gap-3.5 text-left min-w-0 flex-1 group"
                          >
                            <span className="w-7 h-7 rounded-lg bg-slate-100 group-hover:bg-emerald-100 text-slate-500 group-hover:text-emerald-700 flex items-center justify-center shrink-0 transition-colors">
                              {isExpanded ? (
                                <ChevronDown className="w-4 h-4" />
                              ) : (
                                <ChevronRight className="w-4 h-4" />
                              )}
                            </span>
                            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-emerald-500 to-teal-400 text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-sm">
                              {getInitial(student.name, "S")}
                            </div>
                            <div className="min-w-0 flex-1">
                              <span className="font-bold text-slate-900 text-sm block truncate">
                                {student.name}
                              </span>
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-0.5 text-xs text-slate-500">
                                <span className="inline-flex items-center gap-1 truncate">
                                  <Mail className="w-3 h-3 text-slate-400" />
                                  {student.email}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <Calendar className="w-3 h-3 text-slate-400" />
                                  Joined {formatDate(student.created_at)}
                                </span>
                              </div>
                            </div>
                          </button>

                          {/* Joined Classroom Preview Chips + Count */}
                          <div className="flex flex-wrap items-center gap-2 pl-10 xl:pl-0 xl:justify-end xl:max-w-[52%]">
                            {student.classrooms.length === 0 ? (
                              <span className="text-xs italic text-slate-400 px-2.5 py-1 rounded-full bg-slate-50 border border-slate-200/80">
                                No classrooms joined
                              </span>
                            ) : (
                              <>
                                {visibleChips.map((cls) => (
                                  <span
                                    key={cls.id}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cyan-50 text-cyan-800 border border-cyan-200/80 text-xs font-semibold max-w-[200px]"
                                    title={`${cls.title} (${cls.code}) — Teacher: ${cls.teacher_name}`}
                                  >
                                    <BookOpen className="w-3 h-3 text-cyan-600 shrink-0" />
                                    <span className="truncate">{cls.title}</span>
                                  </span>
                                ))}
                                {extraCount > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => toggleStudentRow(student.id)}
                                    className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
                                  >
                                    +{extraCount} more
                                  </button>
                                )}
                              </>
                            )}

                            <span
                              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border min-w-[96px] text-center ${
                                student.classrooms_count > 0
                                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                  : "bg-slate-100 text-slate-500 border-slate-200"
                              }`}
                            >
                              {student.classrooms_count}{" "}
                              {student.classrooms_count === 1 ? "Classroom" : "Classrooms"}
                            </span>
                          </div>
                        </div>

                        {/* Expanded Student Joined Classrooms Table */}
                        {isExpanded && (
                          <div className="px-4 sm:px-6 pb-5 pt-2 bg-slate-50/70 border-t border-slate-100">
                            <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-3">
                              Different Classrooms Joined by {student.name} (
                              {student.classrooms_count})
                            </h3>

                            {student.classrooms.length === 0 ? (
                              <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-5 text-center text-xs text-slate-500">
                                {student.name} hasn&apos;t joined any classroom yet.
                              </div>
                            ) : (
                              <div className="overflow-x-auto custom-scrollbar rounded-2xl border border-slate-200/90 bg-white shadow-sm">
                                <table className="w-full text-left text-xs text-slate-600">
                                  <thead className="bg-slate-50/90 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200/80">
                                    <tr>
                                      <th className="px-4 py-2.5">Classroom</th>
                                      <th className="px-4 py-2.5">Join Code</th>
                                      <th className="px-4 py-2.5">Teacher / Instructor</th>
                                      <th className="px-4 py-2.5">Chapters</th>
                                      <th className="px-4 py-2.5 text-right">
                                        Enrolled On
                                      </th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {student.classrooms.map((cls) => {
                                      const copyKey = `st:${student.id}:${cls.id}`;
                                      const isCopied = copiedCode === copyKey;
                                      return (
                                        <tr
                                          key={cls.id}
                                          className="hover:bg-cyan-50/30 transition-colors"
                                        >
                                          <td className="px-4 py-3">
                                            <p className="font-bold text-slate-900">
                                              {cls.title}
                                            </p>
                                            {cls.description && (
                                              <p className="text-[11px] text-slate-400 truncate max-w-xs">
                                                {cls.description}
                                              </p>
                                            )}
                                          </td>
                                          <td className="px-4 py-3">
                                            <button
                                              type="button"
                                              onClick={() => copyCode(cls.code, copyKey)}
                                              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-100 hover:bg-cyan-50 border border-slate-200 font-mono font-bold text-[11px] text-slate-800 transition-colors"
                                              title="Copy join code"
                                            >
                                              {cls.code}
                                              {isCopied ? (
                                                <Check className="w-3 h-3 text-emerald-600" />
                                              ) : (
                                                <Copy className="w-3 h-3 text-slate-400" />
                                              )}
                                            </button>
                                          </td>
                                          <td className="px-4 py-3">
                                            <p className="font-semibold text-slate-800">
                                              {cls.teacher_name}
                                            </p>
                                            {cls.teacher_email && (
                                              <p className="text-[11px] text-slate-400">
                                                {cls.teacher_email}
                                              </p>
                                            )}
                                          </td>
                                          <td className="px-4 py-3 font-semibold text-slate-700">
                                            {cls.chapters_count}
                                          </td>
                                          <td className="px-4 py-3 text-right text-slate-500 whitespace-nowrap">
                                            {formatDate(cls.enrolled_at)}
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ======================== TAB: PENDING APPROVALS ======================== */}
          {activeTab === "pending" && (
            <div className="p-4 sm:p-6">
              {loading ? (
                <TableSkeleton rows={3} />
              ) : pendingTeachers.length === 0 ? (
                <EmptyState
                  icon={CheckCircle2}
                  title="All caught up!"
                  subtitle="There are no pending teacher registration requests right now."
                />
              ) : (
                <div className="space-y-3">
                  {pendingTeachers.map((teacher) => {
                    const isBusy = busyId === teacher.id;
                    return (
                      <div
                        key={teacher.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 border border-slate-200 rounded-2xl bg-white shadow-sm hover:border-amber-200 transition"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-amber-500 to-orange-400 text-white font-bold text-sm flex items-center justify-center shrink-0">
                            {getInitial(teacher.name, "T")}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-bold text-slate-900 text-sm truncate">
                                {teacher.name || "Teacher Account"}
                              </p>
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-50 text-amber-700 border border-amber-200">
                                Pending
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500 mt-0.5">
                              <span className="inline-flex items-center gap-1 truncate">
                                <Mail className="w-3 h-3 text-slate-400" />
                                {teacher.email}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="w-3 h-3 text-slate-400" />
                                Requested {formatDate(teacher.created_at)}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleApprove(teacher.id, teacher.name)}
                            disabled={isBusy}
                            className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-bold transition shadow-sm disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReject(teacher.id, teacher.name)}
                            disabled={isBusy}
                            className="inline-flex items-center gap-1.5 bg-white hover:bg-red-50 text-red-600 border border-red-200 px-4 py-2 rounded-xl text-xs font-bold transition disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  subtext,
  color,
  loading,
}: {
  icon: any;
  label: string;
  value: string | number;
  subtext?: string;
  color: "cyan" | "amber" | "indigo" | "emerald";
  loading?: boolean;
}) {
  const styles = {
    cyan: {
      icon: "bg-cyan-50 text-cyan-600 border-cyan-100",
      bar: "from-cyan-500 to-teal-400",
    },
    amber: {
      icon: "bg-amber-50 text-amber-600 border-amber-100",
      bar: "from-amber-400 to-orange-400",
    },
    indigo: {
      icon: "bg-indigo-50 text-indigo-600 border-indigo-100",
      bar: "from-indigo-500 to-sky-400",
    },
    emerald: {
      icon: "bg-emerald-50 text-emerald-600 border-emerald-100",
      bar: "from-emerald-500 to-teal-400",
    },
  }[color];

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden flex flex-col justify-between">
      <div className={`h-1 w-full bg-gradient-to-r ${styles.bar}`} />
      <div className="p-5 flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {label}
          </p>
          {loading ? (
            <div className="h-8 w-16 bg-slate-100 rounded-lg animate-pulse" />
          ) : (
            <p className="text-3xl font-extrabold text-slate-900 tracking-tight">
              {value}
            </p>
          )}
          {subtext && (
            <p className="text-xs text-slate-500 truncate">{subtext}</p>
          )}
        </div>
        <div
          className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${styles.icon}`}
        >
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  icon: Icon,
  label,
  count,
  highlight = false,
}: {
  active: boolean;
  onClick: () => void;
  icon: any;
  label: string;
  count: number;
  highlight?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-bold border-b-2 transition-all -mb-px rounded-t-xl ${
        active
          ? "border-indigo-600 text-indigo-700 bg-white"
          : "border-transparent text-slate-500 hover:text-slate-800 hover:bg-white/60"
      }`}
    >
      <Icon className="w-4 h-4" />
      <span>{label}</span>
      <span
        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
          highlight
            ? "bg-amber-100 text-amber-800"
            : active
            ? "bg-indigo-100 text-indigo-700"
            : "bg-slate-200/80 text-slate-600"
        }`}
      >
        {count}
      </span>
    </button>
  );
}

function TableSkeleton({ rows }: { rows: number }) {
  return (
    <div className="p-6 space-y-3">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-16 rounded-2xl bg-slate-100 animate-pulse border border-slate-200/60"
        />
      ))}
    </div>
  );
}

function EmptyState({
  icon: Icon,
  title,
  subtitle,
}: {
  icon: any;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="py-12 px-6 text-center space-y-2">
      <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
        <Icon className="w-6 h-6" />
      </div>
      <h3 className="text-sm font-bold text-slate-800">{title}</h3>
      <p className="text-xs text-slate-500 max-w-sm mx-auto">{subtitle}</p>
    </div>
  );
}