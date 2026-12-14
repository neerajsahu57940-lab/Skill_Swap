import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BadgeCheck,
  CalendarPlus,
  CheckCircle2,
  Edit3,
  GraduationCap,
  Plus,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  ACADEMIC_YEARS,
  COLLEGE_COURSES,
  COLLEGE_DEPARTMENTS,
  PRIMARY_COLLEGE,
  SESSION_DURATIONS,
  SKILL_CATEGORIES,
  SKILL_LEVELS,
} from "../config/constants";
import type { BookingRecord, SkillLevel, SkillOffer, UserProfile } from "../types/skillswap";
import { Avatar } from "./Avatar";
import { formatDateTime, formatShortDate, formatTime, translateError } from "../lib/format";

interface MentorDeskViewProps {
  currentUser: UserProfile;
  offers: SkillOffer[];
  mentorBookings: BookingRecord[];
  onCreateOffer: (payload: {
    title: string;
    description: string;
    category: string;
    level: string;
    duration: number;
    creditCost: number;
    targetCohort?: "same_and_juniors" | "include_seniors";
    slots: Array<{ startTime: string }>;
  }) => Promise<void>;
  onUpdateOffer: (
    offerId: string,
    payload: {
      title: string;
      description: string;
      category: string;
      level: string;
      duration: number;
      creditCost: number;
    }
  ) => Promise<void>;
  onAddSlot: (offerId: string, startTime: string) => Promise<void>;
  onRemoveSlot: (slotId: string) => Promise<void>;
  onCompleteBooking: (bookingId: string) => Promise<void>;
  onRegisterMentor?: (payload: {
    collegeName: string;
    universityName: string;
    course: string;
    department: string;
    academicYear: string;
    admissionYear: number;
    graduationYear: number;
    studentId: string;
    collegeEmail: string;
    targetCohort: "same_and_juniors" | "include_seniors";
  }) => Promise<void>;
  onGoToProfile?: () => void;
}

function defaultFutureDatetimeLocal(hoursAhead: number): string {
  const d = new Date(Date.now() + hoursAhead * 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:00`;
}

export function MentorDeskView({
  currentUser,
  offers,
  mentorBookings,
  onCreateOffer,
  onUpdateOffer,
  onAddSlot,
  onRemoveSlot,
  onCompleteBooking,
  onRegisterMentor,
  onGoToProfile,
}: MentorDeskViewProps) {
  const { t, i18n } = useTranslation();
  const loc = i18n.language;

  const myOffers = useMemo(
    () => offers.filter((o) => o.mentorId === currentUser.id),
    [offers, currentUser.id]
  );

  const sortedBookings = useMemo(() => {
    return [...mentorBookings].sort(
      (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
    );
  }, [mentorBookings]);

  const [bookingFilter, setBookingFilter] = useState<"All" | "Pending" | "Completed" | "Cancelled">(
    "All"
  );
  const filteredBookings = useMemo(() => {
    if (bookingFilter === "Pending") return sortedBookings.filter((b) => b.status === "Booked");
    if (bookingFilter === "Completed")
      return sortedBookings.filter((b) => b.status === "Completed");
    if (bookingFilter === "Cancelled")
      return sortedBookings.filter((b) => b.status === "Cancelled");
    return sortedBookings;
  }, [sortedBookings, bookingFilter]);

  // Mentor Registration state
  const [regCourse, setRegCourse] = useState(currentUser.course);
  const [regDept, setRegDept] = useState(currentUser.department);
  const [regAcademicYear, setRegAcademicYear] = useState(currentUser.academicYear);
  const [regStudentId, setRegStudentId] = useState(currentUser.studentId);
  const [regCollegeEmail, setRegCollegeEmail] = useState(currentUser.collegeEmail);
  const [targetCohort, setTargetCohort] = useState<"same_and_juniors" | "include_seniors">(
    "same_and_juniors"
  );
  const [regError, setRegError] = useState<string | null>(null);
  const [registeringMentor, setRegisteringMentor] = useState(false);

  useEffect(() => {
    setRegCourse(currentUser.course);
    setRegDept(currentUser.department);
    setRegAcademicYear(currentUser.academicYear);
    setRegStudentId(currentUser.studentId);
    setRegCollegeEmail(currentUser.collegeEmail);
    setRegError(null);
  }, [currentUser]);

  // Create / Edit Offer Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState<SkillOffer | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<string>(SKILL_CATEGORIES[0]);
  const [level, setLevel] = useState<SkillLevel>("Intermediate");
  const [duration, setDuration] = useState<30 | 60>(60);
  const [creditCost, setCreditCost] = useState<number>(3);
  const [slotInputs, setSlotInputs] = useState<string[]>([defaultFutureDatetimeLocal(24)]);
  const [formError, setFormError] = useState<string | null>(null);
  const [savingOffer, setSavingOffer] = useState(false);

  // Per-offer quick slot add state
  const [slotDraftByOffer, setSlotDraftByOffer] = useState<Record<string, string>>({});
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);

  const isExternalCollege = currentUser.collegeId !== PRIMARY_COLLEGE.id;
  const isVerifiedCampusStudent =
    !isExternalCollege && currentUser.verificationStatus === "verified";

  function openCreateModal() {
    setEditingOffer(null);
    setTitle("");
    setDescription("");
    setCategory(SKILL_CATEGORIES[0]);
    setLevel("Intermediate");
    setDuration(60);
    setCreditCost(3);
    setSlotInputs([defaultFutureDatetimeLocal(24), defaultFutureDatetimeLocal(48)]);
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(offer: SkillOffer) {
    setEditingOffer(offer);
    setTitle(offer.title);
    setDescription(offer.description);
    setCategory(offer.category);
    setLevel(offer.level);
    setDuration(offer.duration);
    setCreditCost(offer.creditCost);
    setFormError(null);
    setModalOpen(true);
  }

  async function handleMentorRegistration(e: React.FormEvent) {
    e.preventDefault();
    if (!onRegisterMentor) return;
    setRegError(null);
    setRegisteringMentor(true);
    try {
      await onRegisterMentor({
        collegeName: currentUser.collegeName,
        universityName: currentUser.universityName,
        course: regCourse,
        department: regDept,
        academicYear: regAcademicYear,
        admissionYear: currentUser.verifiedAdmissionYear ?? currentUser.admissionYear,
        graduationYear: currentUser.verifiedGraduationYear ?? currentUser.graduationYear,
        studentId: regStudentId,
        collegeEmail: regCollegeEmail,
        targetCohort,
      });
    } catch (err) {
      setRegError(translateError(err, t));
    } finally {
      setRegisteringMentor(false);
    }
  }

  async function handleSaveOffer(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (title.trim().length < 4) {
      setFormError(t("mentor.skillTitleLabel"));
      return;
    }
    if (description.trim().length < 15) {
      setFormError(t("mentor.descriptionLabel"));
      return;
    }

    if (!editingOffer) {
      const validFutureSlots = slotInputs
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => new Date(s))
        .filter((d) => !Number.isNaN(d.getTime()) && d.getTime() > Date.now());

      if (validFutureSlots.length === 0) {
        setFormError(t("mentor.initialSlotsLabel"));
        return;
      }

      setSavingOffer(true);
      try {
        await onCreateOffer({
          title,
          description,
          category,
          level,
          duration,
          creditCost,
          targetCohort,
          slots: validFutureSlots.map((d) => ({ startTime: d.toISOString() })),
        });
        setModalOpen(false);
      } catch (err) {
        setFormError(translateError(err, t));
      } finally {
        setSavingOffer(false);
      }
    } else {
      setSavingOffer(true);
      try {
        await onUpdateOffer(editingOffer.id, {
          title,
          description,
          category,
          level,
          duration,
          creditCost,
        });
        setModalOpen(false);
      } catch (err) {
        setFormError(translateError(err, t));
      } finally {
        setSavingOffer(false);
      }
    }
  }

  async function handleQuickAddSlot(offerId: string) {
    const raw = slotDraftByOffer[offerId] || defaultFutureDatetimeLocal(24);
    const dt = new Date(raw);
    if (Number.isNaN(dt.getTime())) return;
    await onAddSlot(offerId, dt.toISOString());
    setSlotDraftByOffer((prev) => ({ ...prev, [offerId]: defaultFutureDatetimeLocal(48) }));
  }

  async function handleComplete(bookingId: string) {
    setBusyBookingId(bookingId);
    try {
      await onCompleteBooking(bookingId);
    } finally {
      setBusyBookingId(null);
    }
  }

  const pendingCount = sortedBookings.filter((b) => b.status === "Booked").length;
  const completedCount = sortedBookings.filter((b) => b.status === "Completed").length;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t("mentor.title")}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {t("mentor.subtitle")}
          </p>
        </div>

        <button
          type="button"
          disabled={!isVerifiedCampusStudent}
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          {t("mentor.newOffer")}
        </button>
      </div>

      {/* College Mentor Eligibility & Registration Panel */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {t("college.mentorRegTitle")}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {t("college.mentorRegSubtitle", { college: PRIMARY_COLLEGE.name })}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {currentUser.isDemo ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                {t("college.demoProfileBadge")}
              </span>
            ) : (
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold ${
                  isVerifiedCampusStudent
                    ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                    : currentUser.verificationStatus === "pending"
                      ? "bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                      : "bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
                }`}
              >
                {isVerifiedCampusStudent ? (
                  <BadgeCheck className="w-3.5 h-3.5" />
                ) : (
                  <ShieldAlert className="w-3.5 h-3.5" />
                )}
                {isVerifiedCampusStudent
                  ? t("college.verifiedStudent")
                  : currentUser.verificationStatus === "pending"
                    ? t("college.pendingVerification")
                    : t("college.unverifiedStudent")}
              </span>
            )}

            {currentUser.isMentorRegistered && isVerifiedCampusStudent && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                {t("college.mentorRegisteredBadge")}
              </span>
            )}
          </div>
        </div>

        {/* Verified Academic Identity Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs">
          <div>
            <p className="text-slate-500 dark:text-slate-400">{t("college.collegeNameLabel")}</p>
            <p className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100 truncate">
              {currentUser.collegeName}
            </p>
          </div>
          <div>
            <p className="text-slate-500 dark:text-slate-400">{t("college.courseLabel")}</p>
            <p className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100 truncate">
              {currentUser.course}
            </p>
          </div>
          <div>
            <p className="text-slate-500 dark:text-slate-400">{t("college.departmentLabel")}</p>
            <p className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100 truncate">
              {currentUser.department}
            </p>
          </div>
          <div>
            <p className="text-slate-500 dark:text-slate-400">{t("college.experienceLevelLabel")}</p>
            <p className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
              {t(`levels.${currentUser.experienceLevel}`, {
                defaultValue: currentUser.experienceLevel,
              })}
            </p>
          </div>
          <div>
            <p className="text-slate-500 dark:text-slate-400">{t("college.batchYearLabel")}</p>
            <p className="mt-0.5 font-mono font-bold text-indigo-700 dark:text-indigo-300 tabular-nums">
              {currentUser.verifiedAdmissionYear ?? currentUser.admissionYear}–
              {currentUser.verifiedGraduationYear ?? currentUser.graduationYear}
            </p>
          </div>
          <div>
            <p className="text-slate-500 dark:text-slate-400">{t("college.studentIdLabel")}</p>
            <p className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {currentUser.studentId}
            </p>
          </div>
        </div>

        {/* Eligibility / Blocking Warnings */}
        {isExternalCollege ? (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-700 dark:text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{t("college.mentorExternalWarning")}</span>
          </div>
        ) : !isVerifiedCampusStudent ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-800 dark:text-amber-300">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{t("college.mentorUnverifiedWarning")}</span>
            </div>
            {onGoToProfile && (
              <button
                type="button"
                onClick={onGoToProfile}
                className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold whitespace-nowrap shrink-0"
              >
                {t("college.goToVerification")}
              </button>
            )}
          </div>
        ) : null}

        {/* Interactive Mentor Registration Form (tests server college & batch seniority rules) */}
        {onRegisterMentor && (
          <form
            onSubmit={handleMentorRegistration}
            className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4"
          >
            {regError && (
              <div
                role="alert"
                className="flex items-start gap-2 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-700 dark:text-rose-300"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{regError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  {t("college.courseLabel")}
                </label>
                <select
                  value={regCourse}
                  onChange={(e) => setRegCourse(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  {COLLEGE_COURSES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  {t("college.departmentLabel")}
                </label>
                <select
                  value={regDept}
                  onChange={(e) => setRegDept(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  {COLLEGE_DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  {t("college.academicYearLabel")}
                </label>
                <select
                  value={regAcademicYear}
                  onChange={(e) => setRegAcademicYear(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  {ACADEMIC_YEARS.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  {t("college.studentIdLabel")}
                </label>
                <input
                  type="text"
                  required
                  value={regStudentId}
                  onChange={(e) => setRegStudentId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  {t("college.targetCohortLabel")}
                </label>
                <select
                  value={targetCohort}
                  onChange={(e) =>
                    setTargetCohort(e.target.value as "same_and_juniors" | "include_seniors")
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="same_and_juniors">{t("college.cohortSameAndJuniors")}</option>
                  <option value="include_seniors">{t("college.cohortIncludeSeniors")}</option>
                </select>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex-1 max-w-sm">
                <input
                  type="email"
                  value={regCollegeEmail}
                  onChange={(e) => setRegCollegeEmail(e.target.value)}
                  placeholder={`student@${PRIMARY_COLLEGE.emailDomain}`}
                  aria-label={t("college.collegeEmailLabel")}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>

              <button
                type="submit"
                disabled={registeringMentor}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {registeringMentor ? t("mentor.saving") : t("college.registerMentorBtn")}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Mentor Bookings Queue */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {t("mentor.teachingTitle")}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {t("mentor.pendingCompleted", { pending: pendingCount, completed: completedCount })}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "All" as const, label: t("common.all") },
                { id: "Pending" as const, label: t("mentor.filterPending") },
                { id: "Completed" as const, label: t("statuses.Completed") },
                { id: "Cancelled" as const, label: t("statuses.Cancelled") },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setBookingFilter(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  bookingFilter === tab.id
                    ? "bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredBookings.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            {t("mentor.noBookings")}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredBookings.map((booking) => {
              const hasStarted = Date.now() >= new Date(booking.startTime).getTime();
              const canComplete = booking.status === "Booked" && hasStarted;

              return (
                <div
                  key={booking.id}
                  className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <Avatar src={booking.learnerAvatar} name={booking.learnerName} size="md" />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                          {booking.id}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-semibold ${
                            booking.status === "Completed"
                              ? "text-emerald-700 dark:text-emerald-400"
                              : booking.status === "Booked"
                                ? "text-indigo-700 dark:text-indigo-400"
                                : "text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          {booking.status === "Booked"
                            ? t("statuses.PendingCompletion")
                            : t(`statuses.${booking.status}`, { defaultValue: booking.status })}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                          +{booking.creditCost} {t("common.cr")}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {booking.skillTitle}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                        {t("common.learner")}:{" "}
                        <span className="font-medium">{booking.learnerName}</span> ·{" "}
                        {formatDateTime(booking.startTime, loc)} ({booking.duration}{" "}
                        {t("common.minutes")})
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {booking.status === "Booked" && (
                      <div className="flex flex-col sm:items-end gap-1">
                        <button
                          type="button"
                          disabled={busyBookingId === booking.id}
                          onClick={() => handleComplete(booking.id)}
                          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                            canComplete
                              ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                              : "border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {busyBookingId === booking.id
                            ? t("mentor.completing")
                            : t("mentor.markComplete")}
                        </button>
                        {!hasStarted && (
                          <span className="text-[11px] text-slate-400 dark:text-slate-500">
                            {t("mentor.availableAfterStart")}
                          </span>
                        )}
                      </div>
                    )}

                    {booking.status === "Completed" && (
                      <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {t("mentor.creditsAwarded", { count: booking.creditCost })}
                      </span>
                    )}

                    {booking.status === "Cancelled" && (
                      <span className="text-xs text-rose-600 dark:text-rose-400">
                        {t("mentor.cancelledByLearner")}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Published Offers & Availability Slots */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
          {t("mentor.yourOffersTitle", { count: myOffers.length })}
        </h2>

        {myOffers.length === 0 ? (
          <div className="p-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center">
            <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t("mentor.noOffersTitle")}
            </p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {t("mentor.noOffersSubtitle")}
            </p>
            <button
              type="button"
              disabled={!isVerifiedCampusStudent}
              onClick={openCreateModal}
              className="mt-4 px-4 py-2 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {t("mentor.createFirstOffer")}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {myOffers.map((offer) => {
              const futureSlots = offer.slots.filter(
                (s) => new Date(s.startTime).getTime() > Date.now()
              );

              return (
                <div
                  key={offer.id}
                  className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {t(`categories.${offer.category}`, { defaultValue: offer.category })} ·{" "}
                        {t(`levels.${offer.level}`, { defaultValue: offer.level })} ·{" "}
                        {offer.duration} {t("common.minutes")} · {offer.creditCost} {t("common.cr")}
                      </p>
                      <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
                        {offer.title}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => openEditModal(offer)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      {t("common.edit")}
                    </button>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {offer.description}
                  </p>

                  {/* Slots list */}
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                      <span>{t("mentor.upcomingSlotsCount", { count: futureSlots.length })}</span>
                      <span className="font-normal text-slate-500 dark:text-slate-400">
                        {t("mentor.openCount", { count: offer.availableSlotCount })}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {futureSlots.map((slot) => (
                        <div
                          key={slot.id}
                          className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs tabular-nums ${
                            slot.isBooked
                              ? "border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-200"
                              : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/50 text-slate-700 dark:text-slate-200"
                          }`}
                        >
                          <span>
                            {formatShortDate(slot.startTime, loc)} ·{" "}
                            {formatTime(slot.startTime, loc)}
                          </span>
                          {slot.isBooked ? (
                            <span className="text-[10px] font-semibold">
                              {t("statuses.Booked")}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onRemoveSlot(slot.id)}
                              aria-label="Remove unbooked slot"
                              className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Add Slot Control */}
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                      <input
                        type="datetime-local"
                        value={slotDraftByOffer[offer.id] ?? defaultFutureDatetimeLocal(24)}
                        onChange={(e) =>
                          setSlotDraftByOffer((prev) => ({ ...prev, [offer.id]: e.target.value }))
                        }
                        aria-label={`${t("mentor.addSlot")} ${offer.title}`}
                        className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={() => handleQuickAddSlot(offer.id)}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 whitespace-nowrap shrink-0"
                      >
                        <CalendarPlus className="w-3.5 h-3.5" />
                        {t("mentor.addSlot")}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Create / Edit Offer Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="offer-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto"
        >
          <form
            onSubmit={handleSaveOffer}
            className="w-full max-w-xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden my-8"
          >
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3
                id="offer-modal-title"
                className="text-base font-bold text-slate-900 dark:text-slate-100"
              >
                {editingOffer ? t("mentor.editOfferTitle") : t("mentor.createOfferTitle")}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label={t("common.close")}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {formError && (
                <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-700 dark:text-rose-300">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  {t("mentor.skillTitleLabel")}
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Distributed Caching & Redis Patterns"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  {t("mentor.descriptionLabel")}
                </label>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe what learners will practice and walk away with..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    {t("mentor.categoryLabel")}
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    {SKILL_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {t(`categories.${c}`, { defaultValue: c })}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    {t("mentor.levelLabel")}
                  </label>
                  <select
                    value={level}
                    onChange={(e) => setLevel(e.target.value as SkillLevel)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    {SKILL_LEVELS.map((l) => (
                      <option key={l} value={l}>
                        {t(`levels.${l}`, { defaultValue: l })}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    {t("mentor.durationLabel")}
                  </label>
                  <select
                    value={duration}
                    onChange={(e) => setDuration(Number(e.target.value) as 30 | 60)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    {SESSION_DURATIONS.map((d) => (
                      <option key={d} value={d}>
                        {d} {t("common.minutesFull")}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    {t("mentor.creditCostLabel")}
                  </label>
                  <select
                    value={creditCost}
                    onChange={(e) => setCreditCost(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    {[1, 2, 3, 4, 5].map((c) => (
                      <option key={c} value={c}>
                        {t("common.creditsCount", { count: c })}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {!editingOffer && (
                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {t("mentor.initialSlotsLabel")}
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setSlotInputs((prev) => [
                          ...prev,
                          defaultFutureDatetimeLocal(24 * (prev.length + 1)),
                        ])
                      }
                      className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      {t("mentor.addAnotherSlot")}
                    </button>
                  </div>
                  <div className="space-y-2">
                    {slotInputs.map((val, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="datetime-local"
                          value={val}
                          onChange={(e) =>
                            setSlotInputs((prev) =>
                              prev.map((item, i) => (i === idx ? e.target.value : item))
                            )
                          }
                          className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                        />
                        {slotInputs.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setSlotInputs((prev) => prev.filter((_, i) => i !== idx))
                            }
                            aria-label="Remove slot input"
                            className="p-2 rounded-lg text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              >
                {t("common.cancel")}
              </button>
              <button
                type="submit"
                disabled={savingOffer}
                className="px-5 py-2 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-60"
              >
                {savingOffer
                  ? t("mentor.saving")
                  : editingOffer
                    ? t("mentor.saveChanges")
                    : t("mentor.publishOffer")}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
