"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getCurrentUser, clearSession, User } from "@/lib/api";
import {
  ChevronDown,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  User as UserIcon,
  X,
} from "lucide-react";

export default function Navbar({ fullWidth = false }: { fullWidth?: boolean } = {}) {
  const [user, setUser] = useState<User | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    setUser(getCurrentUser());
  }, [pathname]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  function logout() {
    setMenuOpen(false);
    setMobileOpen(false);
    clearSession();
    router.push("/login");
  }

  const isTeacher = user?.role === "teacher";
  const isAdmin = user?.role === "admin";
  const dashboardHref = isAdmin
    ? "/admin"
    : isTeacher
    ? "/teacher/dashboard"
    : "/student/dashboard";
  const dashboardLabel = isAdmin
    ? "Admin Dashboard"
    : isTeacher
    ? "Teacher Dashboard"
    : "My Dashboard";
  const userInitial = (user?.name?.trim()?.[0] || "U").toUpperCase();

  const isActive = (href: string) =>
    pathname === href || (href !== "/" && pathname?.startsWith(href));

  const navLinkClass = (href: string) =>
    `inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold transition-all ${
      isActive(href)
        ? "bg-gradient-to-r from-cyan-50 to-emerald-50 text-cyan-800 border border-cyan-200/80 shadow-sm"
        : "text-slate-600 border border-transparent hover:text-cyan-700 hover:bg-slate-100/80"
    }`;

  return (
    <nav className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-slate-200/80 shadow-[0_1px_12px_rgba(15,23,42,0.04)]">
      {/* Subtle brand accent bar */}
      <div className="h-[2.5px] w-full bg-gradient-to-r from-cyan-500 via-teal-400 to-emerald-500" />

      <div
        className={`${
          fullWidth ? "w-full px-4 sm:px-6 lg:px-8" : "max-w-6xl mx-auto px-6"
        } h-16 flex items-center justify-between gap-4`}
      >
        {/* Left: Brand + Primary Nav Links */}
        <div className="flex items-center gap-6 min-w-0">
          <Link href="/" className="flex items-center gap-3 group shrink-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500 via-teal-500 to-emerald-400 flex items-center justify-center shadow-md shadow-cyan-200/70 group-hover:scale-105 transition-transform">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-xl tracking-tight text-slate-900">
                  Cogni<span className="text-cyan-600">Assistant</span>
                </span>
                {user && (
                  <span
                    className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                      isAdmin
                        ? "bg-slate-900 text-white border-slate-800"
                        : isTeacher
                        ? "bg-indigo-50 text-indigo-700 border-indigo-200/80"
                        : "bg-emerald-50 text-emerald-700 border-emerald-200/80"
                    }`}
                  >
                    {isAdmin ? (
                      <ShieldCheck className="w-2.5 h-2.5" />
                    ) : (
                      <GraduationCap className="w-2.5 h-2.5" />
                    )}
                    {isAdmin ? "Admin" : isTeacher ? "Faculty" : "Student"}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-semibold text-slate-400 tracking-wider uppercase -mt-0.5">
                AI Learning Assistant
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Pills */}
          {user && (
            <div className="hidden md:flex items-center gap-1.5 pl-4 border-l border-slate-200/80">
              <Link href={dashboardHref} className={navLinkClass(dashboardHref)}>
                <LayoutDashboard className="w-4 h-4 text-cyan-600" />
                <span>{dashboardLabel}</span>
              </Link>

              {isTeacher && (
                <Link href="/upload" className={navLinkClass("/upload")}>
                  <UploadCloud className="w-4 h-4 text-emerald-600" />
                  <span>Upload Notes</span>
                </Link>
              )}
            </div>
          )}
        </div>

        {/* Right: User Profile & Actions */}
        <div className="flex items-center gap-2.5 shrink-0">
          {user ? (
            <>
              {/* Desktop Profile Dropdown */}
              <div className="relative hidden md:block" ref={dropdownRef}>
                <button
                  onClick={() => setMenuOpen((o) => !o)}
                  aria-expanded={menuOpen}
                  className={`flex items-center gap-2.5 pl-1.5 pr-3 py-1 rounded-full border transition-all ${
                    menuOpen
                      ? "bg-cyan-50/70 border-cyan-300 shadow-sm"
                      : "bg-slate-50/80 border-slate-200/90 hover:border-cyan-300 hover:bg-white"
                  }`}
                >
                  <div className="relative w-8 h-8 rounded-full bg-gradient-to-tr from-cyan-600 to-emerald-500 text-white font-bold text-xs flex items-center justify-center shadow-sm">
                    {userInitial}
                    <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-white" />
                  </div>
                  <div className="text-left leading-tight">
                    <div className="text-xs font-bold text-slate-800 max-w-[140px] truncate">
                      {user.name}
                    </div>
                    <div className="text-[10px] font-medium text-slate-400 capitalize">
                      {user.role}
                    </div>
                  </div>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                      menuOpen ? "rotate-180 text-cyan-600" : ""
                    }`}
                  />
                </button>

                {menuOpen && (
                  <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-white border border-slate-200/90 shadow-xl shadow-slate-200/60 overflow-hidden z-50">
                    <div className="px-4 py-3.5 bg-gradient-to-r from-cyan-50/70 to-emerald-50/50 border-b border-slate-100">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-cyan-600 to-emerald-500 text-white font-bold text-sm flex items-center justify-center shrink-0">
                          {userInitial}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">
                            {user.name}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {user.email}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="p-1.5 space-y-0.5">
                      <Link
                        href={dashboardHref}
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-cyan-50 hover:text-cyan-800 transition-colors"
                      >
                        <LayoutDashboard className="w-4 h-4 text-cyan-600" />
                        {dashboardLabel}
                      </Link>
                      {isTeacher && (
                        <Link
                          href="/upload"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 transition-colors"
                        >
                          <UploadCloud className="w-4 h-4 text-emerald-600" />
                          Upload Notes
                        </Link>
                      )}
                      <button
                        onClick={logout}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors"
                      >
                        <LogOut className="w-4 h-4" />
                        Sign out
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Quick Logout Pill (desktop) */}
              <button
                onClick={logout}
                className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-white border border-slate-200/90 hover:border-red-200 hover:bg-red-50 hover:text-red-600 transition-all shadow-sm"
                title="Logout"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Logout</span>
              </button>

              {/* Mobile Hamburger */}
              <button
                onClick={() => setMobileOpen((o) => !o)}
                aria-label="Toggle navigation menu"
                className="md:hidden p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
              >
                {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </>
          ) : (
            <div className="flex items-center gap-3 text-sm font-medium">
              <Link
                href="/login"
                className="px-4 py-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
              >
                Login
              </Link>
              <Link
                href="/register"
                className="text-white font-semibold bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-600 hover:to-emerald-600 px-5 py-2 rounded-xl shadow-md shadow-cyan-100 transition-all"
              >
                Get Started
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Dropdown Panel */}
      {user && mobileOpen && (
        <div className="md:hidden border-t border-slate-200/80 bg-white px-4 py-3 space-y-2 shadow-lg">
          <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
            <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-cyan-600 to-emerald-500 text-white font-bold text-sm flex items-center justify-center shrink-0">
              {userInitial}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 truncate">{user.name}</p>
              <p className="text-xs text-slate-500 flex items-center gap-1 capitalize truncate">
                <UserIcon className="w-3 h-3" /> {user.role}
                {user.email ? ` · ${user.email}` : ""}
              </p>
            </div>
          </div>

          <Link
            href={dashboardHref}
            onClick={() => setMobileOpen(false)}
            className={`w-full ${navLinkClass(dashboardHref)}`}
          >
            <LayoutDashboard className="w-4 h-4 text-cyan-600" />
            <span>{dashboardLabel}</span>
          </Link>

          {isTeacher && (
            <Link
              href="/upload"
              onClick={() => setMobileOpen(false)}
              className={`w-full ${navLinkClass("/upload")}`}
            >
              <UploadCloud className="w-4 h-4 text-emerald-600" />
              <span>Upload Notes</span>
            </Link>
          )}

          <button
            onClick={logout}
            className="w-full inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold text-red-600 bg-red-50/80 hover:bg-red-100 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      )}
    </nav>
  );
}