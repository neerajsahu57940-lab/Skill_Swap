import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  Compass,
  GraduationCap,
  LayoutDashboard,
  Menu,
  Moon,
  RotateCcw,
  Search,
  Sun,
  Trophy,
  UserCircle,
  UserPlus,
  Wallet,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  COLLEGE_COURSES,
  COLLEGE_DEPARTMENTS,
  PRIMARY_COLLEGE,
  ROLL_NUMBER,
} from "./config/constants";
import { api } from "./lib/api";
import { formatNumber, formatRelativeTime, translateError } from "./lib/format";
import type { BootstrapPayload, SkillOffer } from "./types/skillswap";
import { Avatar } from "./components/Avatar";
import { BookingModal } from "./components/BookingModal";
import { CalendarView } from "./components/CalendarView";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { LanguageSelector } from "./components/LanguageSelector";
import { LeaderboardView } from "./components/LeaderboardView";
import { MarketplaceView } from "./components/MarketplaceView";
import { MentorDeskView } from "./components/MentorDeskView";
import { MySessionsView } from "./components/MySessionsView";
import { OverviewView, type AppSection } from "./components/OverviewView";
import { ProfileView } from "./components/ProfileView";
import { WalletView } from "./components/WalletView";

interface ToastMessage {
  id: number;
  kind: "success" | "error";
  text: string;
}

const NAV_ITEMS: Array<{
  id: AppSection;
  labelKey: string;
  icon: typeof LayoutDashboard;
  keywords: string;
}> = [
  { id: "overview", labelKey: "nav.overview", icon: LayoutDashboard, keywords: "home dashboard landing" },
  {
    id: "marketplace",
    labelKey: "nav.marketplace",
    icon: Compass,
    keywords: "skills offers browse search book",
  },
  { id: "sessions", labelKey: "nav.sessions", icon: BookOpen, keywords: "bookings cancel rate" },
  { id: "wallet", labelKey: "nav.wallet", icon: Wallet, keywords: "balance ledger transactions csv" },
  { id: "calendar", labelKey: "nav.calendar", icon: CalendarDays, keywords: "schedule week month" },
  { id: "mentor", labelKey: "nav.mentor", icon: GraduationCap, keywords: "teach create slots" },
  { id: "leaderboard", labelKey: "nav.leaderboard", icon: Trophy, keywords: "ranks top mentors" },
  { id: "profile", labelKey: "nav.profile", icon: UserCircle, keywords: "skills bio settings" },
];

export default function App() {
  const { t, i18n } = useTranslation();

  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);
  const [activeUserId, setActiveUserId] = useState<string>(() => {
    return localStorage.getItem("skillswap_active_user") || "usr_aarav";
  });
  const [section, setSection] = useState<AppSection>(() => {
    const saved = localStorage.getItem("skillswap_section") as AppSection | null;
    return saved && NAV_ITEMS.some((i) => i.id === saved) ? saved : "overview";
  });

  // Theme state (persisted in localStorage)
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem("skillswap_theme");
    if (saved === "dark") return true;
    if (saved === "light") return false;
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
  });

  // UI Overlays & Popovers
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [bookingOffer, setBookingOffer] = useState<SkillOffer | null>(null);
  const [newMemberModalOpen, setNewMemberModalOpen] = useState(false);
  const [newMemberName, setNewMemberName] = useState("");
  const [newMemberEmail, setNewMemberEmail] = useState("");
  const [newMemberTitle, setNewMemberTitle] = useState("");
  const [newMemberCollege, setNewMemberCollege] = useState<string>(PRIMARY_COLLEGE.name);
  const [newMemberCourse, setNewMemberCourse] = useState<string>(COLLEGE_COURSES[0]);
  const [newMemberDept, setNewMemberDept] = useState<string>(COLLEGE_DEPARTMENTS[0]);
  const [newMemberAdmissionYear, setNewMemberAdmissionYear] = useState<number>(2026);
  const [newMemberStudentId, setNewMemberStudentId] = useState("");
  const [creatingMember, setCreatingMember] = useState(false);

  // Searchable navigation
  const [navSearch, setNavSearch] = useState("");
  const [navSearchFocused, setNavSearchFocused] = useState(false);
  const [marketplaceQuery, setMarketplaceQuery] = useState("");

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastCounter = useRef(1);

  const switcherRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const navSearchRef = useRef<HTMLDivElement>(null);

  const pushToast = useCallback((kind: "success" | "error", text: string) => {
    const id = toastCounter.current++;
    setToasts((prev) => [...prev, { id, kind, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add("dark");
      localStorage.setItem("skillswap_theme", "dark");
    } else {
      root.classList.remove("dark");
      localStorage.setItem("skillswap_theme", "light");
    }
  }, [darkMode]);

  useEffect(() => {
    localStorage.setItem("skillswap_section", section);
  }, [section]);

  const loadBootstrap = useCallback(
    async (userIdToLoad?: string) => {
      try {
        setBootstrapError(null);
        const targetId = userIdToLoad ?? activeUserId;
        const payload = await api.bootstrap(targetId);
        setData(payload);
        setActiveUserId(payload.currentUser.id);
        localStorage.setItem("skillswap_active_user", payload.currentUser.id);
      } catch (err) {
        const msg = translateError(err, t);
        setBootstrapError(msg);
        pushToast("error", msg);
      } finally {
        setLoading(false);
      }
    },
    [activeUserId, pushToast, t]
  );

  useEffect(() => {
    loadBootstrap(activeUserId);
  }, [activeUserId, loadBootstrap]);

  // Close popovers on outside click
  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      const target = e.target as Node;
      if (switcherRef.current && !switcherRef.current.contains(target)) {
        setSwitcherOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (navSearchRef.current && !navSearchRef.current.contains(target)) {
        setNavSearchFocused(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  function handleNavigate(next: AppSection) {
    setSection(next);
    setMobileMenuOpen(false);
    setNavSearchFocused(false);
  }

  async function handleSwitchMember(userId: string) {
    setSwitcherOpen(false);
    setMobileMenuOpen(false);
    setActiveUserId(userId);
    const chosen = data?.members.find((m) => m.id === userId);
    if (chosen) {
      pushToast("success", t("toasts.switchedMember", { name: chosen.name }));
    }
  }

  async function handleResetDemo() {
    setResetting(true);
    try {
      const fresh = await api.resetDemo();
      setData(fresh);
      setActiveUserId(fresh.currentUser.id);
      localStorage.setItem("skillswap_active_user", fresh.currentUser.id);
      setResetDialogOpen(false);
      setSwitcherOpen(false);
      setMobileMenuOpen(false);
      pushToast("success", t("toasts.demoReset"));
    } catch (err) {
      pushToast("error", translateError(err, t));
    } finally {
      setResetting(false);
    }
  }

  async function handleCreateMember(e: React.FormEvent) {
    e.preventDefault();
    setCreatingMember(true);
    try {
      const admission = Number(newMemberAdmissionYear) || 2026;
      const res = await api.createMember({
        name: newMemberName,
        email: newMemberEmail,
        title: newMemberTitle,
        location: "PWIOI Bengaluru Campus",
        bio: "New SkillSwap student starting with 10 credits.",
        collegeName: newMemberCollege,
        course: newMemberCourse,
        department: newMemberDept,
        admissionYear: admission,
        graduationYear: admission + 4,
        studentId: newMemberStudentId.trim() || undefined,
        collegeEmail: newMemberEmail,
      });
      setNewMemberModalOpen(false);
      setNewMemberName("");
      setNewMemberEmail("");
      setNewMemberTitle("");
      setNewMemberStudentId("");
      setActiveUserId(res.member.id);
      await loadBootstrap(res.member.id);
      pushToast("success", t("toasts.memberCreated", { name: res.member.name }));
    } catch (err) {
      pushToast("error", translateError(err, t));
    } finally {
      setCreatingMember(false);
    }
  }

  const quickNavMatches = useMemo(() => {
    const q = navSearch.trim().toLowerCase();
    if (!q) return { pages: NAV_ITEMS, offers: [] as SkillOffer[] };
    const pages = NAV_ITEMS.filter((item) =>
      `${t(item.labelKey)} ${item.keywords}`.toLowerCase().includes(q)
    );
    const offers = (data?.offers ?? [])
      .filter((o) => `${o.title} ${o.mentorName} ${o.category}`.toLowerCase().includes(q))
      .slice(0, 5);
    return { pages, offers };
  }, [navSearch, data?.offers, t]);

  const unreadCount = useMemo(
    () => (data?.notifications ?? []).filter((n) => !n.isRead).length,
    [data?.notifications]
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-md space-y-4">
          <div className="h-8 w-44 rounded-lg bg-slate-200 dark:bg-slate-800 animate-pulse" />
          <div className="h-32 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
          <div className="h-20 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-900 p-6 text-center space-y-4 shadow-lg">
          <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Unable to connect to SkillSwap workspace
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {bootstrapError || "The workspace data request did not complete."}
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                loadBootstrap(activeUserId);
              }}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={handleResetDemo}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
            >
              {t("nav.resetDemo")}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const {
    members,
    currentUser,
    wallet,
    transactions,
    offers,
    myBookings,
    mentorBookings,
    notifications,
    leaderboard,
    recommendations,
    reviewsByOffer,
    verificationRequests,
  } = data;

  const loc = i18n.language;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 h-16 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm">
        <div className="h-full max-w-[1440px] mx-auto px-4 sm:px-6 flex items-center justify-between gap-3">
          {/* Left: Mobile Drawer Trigger + Brand + Searchable Navigation */}
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={t("nav.openMenu")}
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => handleNavigate("overview")}
              className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 flex items-center gap-2"
            >
              <span className="w-7 h-7 rounded-lg bg-indigo-600 text-white text-xs font-bold flex items-center justify-center">
                S
              </span>
              <span>{t("nav.brand")}</span>
            </button>

            {/* Searchable Navigation */}
            <div ref={navSearchRef} className="hidden md:block relative w-56 xl:w-72">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={navSearch}
                onFocus={() => setNavSearchFocused(true)}
                onChange={(e) => {
                  setNavSearch(e.target.value);
                  setNavSearchFocused(true);
                }}
                placeholder={t("nav.searchPlaceholder")}
                aria-label={t("nav.searchPlaceholder")}
                className="w-full ps-8 pe-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />

              {navSearchFocused && (
                <div className="absolute start-0 end-0 mt-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl py-2 z-40 max-h-80 overflow-y-auto">
                  {quickNavMatches.pages.length > 0 && (
                    <div>
                      <p className="px-3 py-1 text-[11px] font-semibold text-slate-400">
                        {t("nav.modules")}
                      </p>
                      {quickNavMatches.pages.map((item) => {
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              handleNavigate(item.id);
                              setNavSearch("");
                            }}
                            className="w-full px-3 py-2 text-start text-xs flex items-center gap-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <Icon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="font-medium truncate">{t(item.labelKey)}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {quickNavMatches.offers.length > 0 && (
                    <div className="mt-1 pt-1 border-t border-slate-100 dark:border-slate-800">
                      <p className="px-3 py-1 text-[11px] font-semibold text-slate-400">
                        {t("nav.skillOffers")}
                      </p>
                      {quickNavMatches.offers.map((o) => (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() => {
                            setMarketplaceQuery(o.title);
                            handleNavigate("marketplace");
                            setNavSearch("");
                            if (!o.isFullyBooked && o.mentorId !== currentUser.id) {
                              setBookingOffer(o);
                            }
                          }}
                          className="w-full px-3 py-2 text-start text-xs hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <p className="font-medium text-slate-800 dark:text-slate-200 truncate">
                            {o.title}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {o.mentorName} · {o.creditCost} {t("common.cr")}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}

                  {quickNavMatches.pages.length === 0 && quickNavMatches.offers.length === 0 && (
                    <p className="px-3 py-2 text-xs text-slate-500 dark:text-slate-400">
                      {t("nav.noMatches")}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right: Language Selector + Roll Number Badge + Wallet Chip + Theme + Notifications + Member Switcher */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <LanguageSelector
              onLanguageChange={(lang) =>
                pushToast("success", t("toasts.languageChanged", { language: lang.nativeName }))
              }
            />

            {/* Official Roll Number Badge (Desktop & Compact Mobile) */}
            <div
              aria-label={`Official Roll Number ${ROLL_NUMBER}`}
              className="hidden sm:inline-flex items-center px-2.5 sm:px-3 py-1.5 rounded-lg bg-gradient-to-r from-indigo-500/15 via-purple-500/15 to-blue-500/15 border border-indigo-500/30 dark:border-indigo-400/30 shadow-2xs select-none"
            >
              <span className="font-mono text-[11px] sm:text-xs font-bold tracking-tight text-indigo-800 dark:text-indigo-200 whitespace-nowrap tabular-nums">
                ROLL NO: {ROLL_NUMBER}
              </span>
            </div>

            {/* Quick Wallet Balance */}
            <button
              type="button"
              onClick={() => handleNavigate("wallet")}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-xs font-mono font-semibold text-slate-800 dark:text-slate-100 hover:border-indigo-400 transition-colors whitespace-nowrap shrink-0 tabular-nums"
            >
              <span>
                {formatNumber(wallet.balance, loc)} {t("common.cr")}
              </span>
            </button>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              aria-label={darkMode ? t("nav.toggleLight") : t("nav.toggleDark")}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notification Center */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label={t("nav.notifications")}
                className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -end-1 min-w-[18px] h-[18px] px-1 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute end-0 mt-2 w-80 sm:w-96 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl z-40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {t("notifications.title", { count: unreadCount })}
                    </h3>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await api.markAllNotificationsRead(currentUser.id);
                            await loadBootstrap(currentUser.id);
                          } catch (err) {
                            pushToast("error", translateError(err, t));
                          }
                        }}
                        className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        {t("notifications.markAllRead")}
                      </button>
                    )}
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {notifications.length === 0 ? (
                      <p className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                        {t("notifications.empty")}
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={async () => {
                            if (!n.isRead) {
                              try {
                                await api.markNotificationRead(n.id);
                                await loadBootstrap(currentUser.id);
                              } catch (err) {
                                pushToast("error", translateError(err, t));
                              }
                            }
                          }}
                          className={`w-full text-start px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors ${
                            !n.isRead ? "bg-indigo-50/40 dark:bg-indigo-950/20" : ""
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                              {n.title}
                            </span>
                            <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                              {formatRelativeTime(n.createdAt, loc)}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-snug">
                            {n.message}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Demo Member Switcher */}
            <div ref={switcherRef} className="relative">
              <button
                type="button"
                onClick={() => setSwitcherOpen((prev) => !prev)}
                className="flex items-center gap-2 ps-1.5 pe-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <Avatar src={currentUser.avatar} name={currentUser.name} size="sm" />
                <span className="hidden md:inline text-xs font-semibold text-slate-800 dark:text-slate-200 max-w-[110px] truncate">
                  {currentUser.name}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {switcherOpen && (
                <div className="absolute end-0 mt-2 w-72 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl z-40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                    <p className="text-[11px] font-semibold text-slate-400">
                      {t("switcher.title")}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                      {t("switcher.subtitle")}
                    </p>
                  </div>

                  <div className="max-h-64 overflow-y-auto py-1">
                    {members.map((m) => {
                      const active = m.id === currentUser.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => handleSwitchMember(m.id)}
                          className={`w-full px-4 py-2.5 text-start flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/70 ${
                            active ? "bg-indigo-50/60 dark:bg-indigo-950/30" : ""
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Avatar src={m.avatar} name={m.name} size="sm" />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {m.name}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {m.batch} · {m.collegeName}
                              </p>
                            </div>
                          </div>
                          {active && <Check className="w-4 h-4 text-indigo-600 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>

                  <div className="p-2 border-t border-slate-200 dark:border-slate-800 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSwitcherOpen(false);
                        setNewMemberModalOpen(true);
                      }}
                      className="w-full px-3 py-2 text-xs font-medium rounded-lg flex items-center gap-2 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      {t("switcher.newMember")}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSwitcherOpen(false);
                        setResetDialogOpen(true);
                      }}
                      className="w-full px-3 py-2 text-xs font-medium rounded-lg flex items-center gap-2 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {t("nav.resetDemo")}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Workspace Layout: Desktop Sidebar + Main Viewport */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto flex">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex flex-col justify-between w-60 shrink-0 border-e border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <nav aria-label="Primary Sidebar" className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold"
                      : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{t(item.labelKey)}</span>
                </button>
              );
            })}
          </nav>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {t("nav.activeMember")}
              </p>
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                {currentUser.name}
              </p>
              <p className="mt-0.5 font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400 tabular-nums">
                {t("nav.creditsAvailable", { count: wallet.balance })}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setResetDialogOpen(true)}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t("nav.resetDemo")}
            </button>
          </div>
        </aside>

        {/* Main Content Viewport */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 flex flex-col justify-between gap-10">
          <ErrorBoundary>
            <div>
              {section === "overview" && (
                <OverviewView
                  currentUser={currentUser}
                  wallet={wallet}
                  myBookings={myBookings}
                  mentorBookings={mentorBookings}
                  recommendations={recommendations}
                  onNavigate={handleNavigate}
                  onSelectOffer={(o) => setBookingOffer(o)}
                />
              )}

              {section === "marketplace" && (
                <MarketplaceView
                  offers={offers}
                  recommendations={recommendations}
                  currentUser={currentUser}
                  initialSearch={marketplaceQuery}
                  onSelectOffer={(o) => setBookingOffer(o)}
                  onGoToProfile={() => handleNavigate("profile")}
                />
              )}

              {section === "sessions" && (
                <MySessionsView
                  bookings={myBookings}
                  onExploreMarketplace={() => handleNavigate("marketplace")}
                  onCancelBooking={async (bookingId) => {
                    try {
                      const res = await api.cancelBooking(bookingId, currentUser.id);
                      await loadBootstrap(currentUser.id);
                      pushToast(
                        "success",
                        t("toasts.cancelledSession", {
                          percent: res.refundPercent,
                          refund: res.refundAmount,
                        })
                      );
                    } catch (err) {
                      pushToast("error", translateError(err, t));
                    }
                  }}
                  onRateBooking={async (bookingId, rating, comment) => {
                    try {
                      await api.rateBooking(bookingId, {
                        learnerId: currentUser.id,
                        rating,
                        comment,
                      });
                      await loadBootstrap(currentUser.id);
                      pushToast("success", t("toasts.ratedSession", { rating }));
                    } catch (err) {
                      pushToast("error", translateError(err, t));
                    }
                  }}
                />
              )}

              {section === "wallet" && (
                <WalletView
                  currentUser={currentUser}
                  wallet={wallet}
                  transactions={transactions}
                  onExportCsv={() => pushToast("success", t("toasts.exportedCsv"))}
                />
              )}

              {section === "calendar" && (
                <CalendarView
                  myBookings={myBookings}
                  mentorBookings={mentorBookings}
                  onGoToSessions={() => handleNavigate("sessions")}
                  onGoToMentorDesk={() => handleNavigate("mentor")}
                />
              )}

              {section === "mentor" && (
                <MentorDeskView
                  currentUser={currentUser}
                  offers={offers}
                  mentorBookings={mentorBookings}
                  onGoToProfile={() => handleNavigate("profile")}
                  onRegisterMentor={async (payload) => {
                    await api.registerMentor(currentUser.id, payload);
                    await loadBootstrap(currentUser.id);
                    pushToast("success", t("college.mentorRegisteredBadge"));
                  }}
                  onCreateOffer={async (payload) => {
                    await api.createOffer({ ...payload, mentorId: currentUser.id });
                    await loadBootstrap(currentUser.id);
                    pushToast("success", t("toasts.offerCreated", { title: payload.title }));
                  }}
                  onUpdateOffer={async (offerId, payload) => {
                    await api.updateOffer(offerId, { ...payload, mentorId: currentUser.id });
                    await loadBootstrap(currentUser.id);
                    pushToast("success", t("toasts.offerUpdated", { title: payload.title }));
                  }}
                  onAddSlot={async (offerId, startTime) => {
                    try {
                      await api.addSlot(offerId, currentUser.id, startTime);
                      await loadBootstrap(currentUser.id);
                      pushToast("success", t("toasts.slotAdded"));
                    } catch (err) {
                      pushToast("error", translateError(err, t));
                    }
                  }}
                  onRemoveSlot={async (slotId) => {
                    try {
                      await api.removeSlot(slotId, currentUser.id);
                      await loadBootstrap(currentUser.id);
                      pushToast("success", t("toasts.slotRemoved"));
                    } catch (err) {
                      pushToast("error", translateError(err, t));
                    }
                  }}
                  onCompleteBooking={async (bookingId) => {
                    try {
                      const res = await api.completeBooking(bookingId, currentUser.id);
                      await loadBootstrap(currentUser.id);
                      pushToast(
                        "success",
                        t("toasts.sessionCompleted", { credits: res.booking.creditCost })
                      );
                    } catch (err) {
                      pushToast("error", translateError(err, t));
                    }
                  }}
                />
              )}

              {section === "leaderboard" && (
                <LeaderboardView entries={leaderboard} currentUserId={currentUser.id} />
              )}

              {section === "profile" && (
                <ProfileView
                  profile={currentUser}
                  verificationRequests={verificationRequests}
                  onSaveProfile={async (payload) => {
                    try {
                      await api.updateProfile(currentUser.id, payload);
                      await loadBootstrap(currentUser.id);
                      pushToast("success", t("toasts.profileSaved"));
                    } catch (err) {
                      pushToast("error", translateError(err, t));
                    }
                  }}
                  onRequestEmailCode={async (collegeEmail) => {
                    return api.requestCollegeEmailCode(currentUser.id, collegeEmail);
                  }}
                  onConfirmEmailCode={async (code) => {
                    await api.confirmCollegeEmailCode(currentUser.id, code);
                    await loadBootstrap(currentUser.id);
                    pushToast("success", t("college.verifiedStudent"));
                  }}
                  onSubmitAdminVerification={async (payload) => {
                    await api.submitAdminVerification(currentUser.id, payload);
                    await loadBootstrap(currentUser.id);
                    pushToast("success", t("college.pendingVerification"));
                  }}
                  onReviewVerificationRequest={async (requestId, action) => {
                    try {
                      await api.reviewVerificationRequest(requestId, action);
                      await loadBootstrap(currentUser.id);
                      pushToast(
                        "success",
                        action === "approve"
                          ? t("college.verifiedStudent")
                          : t("college.rejectBtn")
                      );
                    } catch (err) {
                      pushToast("error", translateError(err, t));
                    }
                  }}
                />
              )}
            </div>
          </ErrorBoundary>

          {/* Persistent Footer displaying Roll Number */}
          <footer className="pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span>{t("nav.footerTagline")}</span>
            <span className="font-mono font-semibold text-indigo-700 dark:text-indigo-300 tabular-nums">
              ROLL NO: {ROLL_NUMBER}
            </span>
          </footer>
        </main>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-900 h-full border-e border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between z-10 overflow-y-auto">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                  {t("nav.brand")}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label={t("nav.closeMenu")}
                  className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Roll Number inside Mobile Navigation Menu */}
              <div className="px-3 py-2 rounded-lg bg-gradient-to-r from-indigo-500/15 via-purple-500/15 to-blue-500/15 border border-indigo-500/30">
                <p className="font-mono text-xs font-bold text-indigo-800 dark:text-indigo-200 tabular-nums">
                  ROLL NO: {ROLL_NUMBER}
                </p>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {t("nav.selectLanguage")}
                </span>
                <LanguageSelector
                  compact
                  align="end"
                  onLanguageChange={(lang) =>
                    pushToast("success", t("toasts.languageChanged", { language: lang.nativeName }))
                  }
                />
              </div>

              <nav className="space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigate(item.id)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                        active
                          ? "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold"
                          : "text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{t(item.labelKey)}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs px-1">
                <span className="text-slate-500 dark:text-slate-400">
                  {t("wallet.currentBalance")}
                </span>
                <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                  {formatNumber(wallet.balance, loc)} {t("common.cr")}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setResetDialogOpen(true)}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t("nav.resetDemo")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Booking Modal */}
      <BookingModal
        offer={
          bookingOffer
            ? (offers.find((o) => o.id === bookingOffer.id) ?? bookingOffer)
            : null
        }
        currentUser={currentUser}
        wallet={wallet}
        myBookings={myBookings}
        mentorBookings={mentorBookings}
        reviews={bookingOffer ? (reviewsByOffer[bookingOffer.id] ?? []) : []}
        onClose={() => setBookingOffer(null)}
        onViewMySessions={() => {
          setBookingOffer(null);
          handleNavigate("sessions");
        }}
        onConfirmBooking={async (offerId, slotId) => {
          const res = await api.createBooking({
            offerId,
            slotId,
            learnerId: currentUser.id,
          });
          await loadBootstrap(currentUser.id);
          pushToast("success", t("toasts.bookedSession", { id: res.booking.id }));
          return res.booking;
        }}
      />

      {/* Reset Demo Confirmation */}
      <ConfirmDialog
        open={resetDialogOpen}
        title={t("switcher.resetTitle")}
        destructive
        busy={resetting}
        confirmLabel={t("switcher.resetConfirm")}
        onClose={() => setResetDialogOpen(false)}
        onConfirm={handleResetDemo}
        description={t("switcher.resetDesc")}
      />

      {/* Create New Member Modal */}
      {newMemberModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
        >
          <form
            onSubmit={handleCreateMember}
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {t("switcher.newMemberTitle")}
              </h3>
              <button
                type="button"
                onClick={() => setNewMemberModalOpen(false)}
                aria-label={t("common.close")}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t("switcher.newMemberDesc")}
            </p>
            <div>
              <label className="block text-xs font-semibold mb-1">{t("switcher.fullName")}</label>
              <input
                type="text"
                required
                value={newMemberName}
                onChange={(e) => setNewMemberName(e.target.value)}
                placeholder="e.g., Jordan Lee"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{t("switcher.email")}</label>
              <input
                type="email"
                required
                value={newMemberEmail}
                onChange={(e) => setNewMemberEmail(e.target.value)}
                placeholder={`student@${PRIMARY_COLLEGE.emailDomain}`}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {t("college.collegeNameLabel")}
                </label>
                <input
                  type="text"
                  value={newMemberCollege}
                  onChange={(e) => setNewMemberCollege(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {t("college.admissionYearLabel")}
                </label>
                <select
                  value={newMemberAdmissionYear}
                  onChange={(e) => setNewMemberAdmissionYear(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                >
                  {[2024, 2025, 2026, 2027].map((yr) => (
                    <option key={yr} value={yr}>
                      {yr} Batch
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {t("college.courseLabel")}
                </label>
                <select
                  value={newMemberCourse}
                  onChange={(e) => setNewMemberCourse(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {COLLEGE_COURSES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {t("college.departmentLabel")}
                </label>
                <select
                  value={newMemberDept}
                  onChange={(e) => setNewMemberDept(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {COLLEGE_DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">{t("switcher.roleTitle")}</label>
                <input
                  type="text"
                  value={newMemberTitle}
                  onChange={(e) => setNewMemberTitle(e.target.value)}
                  placeholder="Student Mentor"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {t("college.studentIdLabel")}
                </label>
                <input
                  type="text"
                  value={newMemberStudentId}
                  onChange={(e) => setNewMemberStudentId(e.target.value)}
                  placeholder="PWIOI26CS108"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setNewMemberModalOpen(false)}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
              >
                {t("common.cancel")}
              </button>
              <button
                type="submit"
                disabled={creatingMember}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                {creatingMember ? t("switcher.creating") : t("switcher.createMemberBtn")}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Toast Stack */}
      <div className="fixed bottom-4 end-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto px-4 py-3 rounded-xl border shadow-lg text-xs font-medium flex items-center justify-between gap-3 ${
              toast.kind === "success"
                ? "bg-white dark:bg-slate-900 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200"
                : "bg-white dark:bg-slate-900 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200"
            }`}
          >
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((item) => item.id !== toast.id))}
              aria-label={t("common.dismiss")}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
