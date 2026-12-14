import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BadgeCheck,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  Loader2,
  Star,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import type {
  AvailabilitySlot,
  BookingRecord,
  ReviewItem,
  SkillOffer,
  UserProfile,
  WalletSummary,
} from "../types/skillswap";
import { MAX_ACTIVE_BOOKINGS, PRIMARY_COLLEGE } from "../config/constants";
import { getLanguageMeta } from "../i18n/languages";
import {
  formatFullDate,
  formatShortDate,
  formatTime,
  getDayKey,
  translateError,
} from "../lib/format";
import { Avatar } from "./Avatar";

interface BookingModalProps {
  offer: SkillOffer | null;
  currentUser: UserProfile;
  wallet: WalletSummary;
  myBookings: BookingRecord[];
  mentorBookings: BookingRecord[];
  reviews: ReviewItem[];
  onClose: () => void;
  onViewMySessions?: () => void;
  onConfirmBooking: (offerId: string, slotId: string) => Promise<BookingRecord>;
}

type SlotStatus = "available" | "booked" | "past";

interface DayColumn {
  dayKey: string;
  shortLabel: string;
  weekday: string;
  dayNum: number;
  slots: Array<{ slot: AvailabilitySlot; status: SlotStatus }>;
  availableCount: number;
}

export function BookingModal({
  offer,
  currentUser,
  wallet,
  myBookings,
  mentorBookings,
  reviews,
  onClose,
  onViewMySessions,
  onConfirmBooking,
}: BookingModalProps) {
  const { t, i18n } = useTranslation();
  const loc = i18n.language;
  const localeTag = getLanguageMeta(loc).localeTag;

  const [selectedDay, setSelectedDay] = useState<string>("");
  const [selectedSlotId, setSelectedSlotId] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingRecord | null>(null);
  const [renderTime, setRenderTime] = useState<number>(() => Date.now());

  useEffect(() => {
    if (offer) {
      setRenderTime(Date.now());
    }
  }, [offer?.id, offer?.slots.length]);

  const dayColumns = useMemo<DayColumn[]>(() => {
    if (!offer) return [];

    const now = renderTime;
    const slotsByDay = new Map<string, Array<{ slot: AvailabilitySlot; status: SlotStatus }>>();

    for (const slot of offer.slots) {
      const startMs = new Date(slot.startTime).getTime();
      const status: SlotStatus = slot.isBooked
        ? "booked"
        : startMs <= now
          ? "past"
          : "available";
      const key = getDayKey(slot.startTime);
      const list = slotsByDay.get(key) ?? [];
      list.push({ slot, status });
      slotsByDay.set(key, list);
    }

    // Build next 7 days strip (Today + next 6 days)
    const columns: DayColumn[] = [];
    const seenKeys = new Set<string>();
    const base = new Date(now);

    for (let i = 0; i < 7; i++) {
      const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
      const key = getDayKey(d.toISOString());
      seenKeys.add(key);
      const daySlots = (slotsByDay.get(key) ?? []).sort(
        (a, b) => new Date(a.slot.startTime).getTime() - new Date(b.slot.startTime).getTime()
      );
      let shortDate = "";
      let weekday = "";
      try {
        shortDate = d.toLocaleDateString(localeTag, { month: "short", day: "numeric" });
        weekday = d.toLocaleDateString(localeTag, { weekday: "short" });
      } catch {
        shortDate = d.toLocaleDateString("en-IN", { month: "short", day: "numeric" });
        weekday = d.toLocaleDateString("en-IN", { weekday: "short" });
      }
      columns.push({
        dayKey: key,
        shortLabel: i === 0 ? t("booking.today") : i === 1 ? t("booking.tomorrow") : shortDate,
        weekday,
        dayNum: d.getDate(),
        slots: daySlots,
        availableCount: daySlots.filter((item) => item.status === "available").length,
      });
    }

    // Include any future slot days beyond 7 days if mentor added custom later dates
    const extraKeys = Array.from(slotsByDay.keys())
      .filter((k) => !seenKeys.has(k))
      .sort();
    for (const key of extraKeys) {
      const daySlots = (slotsByDay.get(key) ?? []).sort(
        (a, b) => new Date(a.slot.startTime).getTime() - new Date(b.slot.startTime).getTime()
      );
      const hasFuture = daySlots.some(
        (item) => new Date(item.slot.startTime).getTime() > now
      );
      if (!hasFuture) continue;
      const d = new Date(daySlots[0].slot.startTime);
      let shortDate = "";
      let weekday = "";
      try {
        shortDate = d.toLocaleDateString(localeTag, { month: "short", day: "numeric" });
        weekday = d.toLocaleDateString(localeTag, { weekday: "short" });
      } catch {
        shortDate = d.toLocaleDateString("en-IN", { month: "short", day: "numeric" });
        weekday = d.toLocaleDateString("en-IN", { weekday: "short" });
      }
      columns.push({
        dayKey: key,
        shortLabel: shortDate,
        weekday,
        dayNum: d.getDate(),
        slots: daySlots,
        availableCount: daySlots.filter((item) => item.status === "available").length,
      });
    }

    return columns;
  }, [offer, renderTime, localeTag, t]);

  // Reset modal selection whenever a different offer is opened
  useEffect(() => {
    setErrorMsg(null);
    setConfirmedBooking(null);
    const firstWithOpen = dayColumns.find((col) => col.availableCount > 0) ?? dayColumns[0];
    if (firstWithOpen) {
      setSelectedDay(firstWithOpen.dayKey);
      const firstOpenSlot = firstWithOpen.slots.find((s) => s.status === "available");
      setSelectedSlotId(firstOpenSlot?.slot.id ?? "");
    } else {
      setSelectedDay("");
      setSelectedSlotId("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offer?.id]);

  // Keep selected slot valid if offer slots update dynamically
  useEffect(() => {
    if (!offer || confirmedBooking) return;
    const currentDayCol = dayColumns.find((c) => c.dayKey === selectedDay);
    const stillOpen = currentDayCol?.slots.find(
      (s) => s.slot.id === selectedSlotId && s.status === "available"
    );
    if (!stillOpen && selectedSlotId) {
      const nextOpen = currentDayCol?.slots.find((s) => s.status === "available");
      setSelectedSlotId(nextOpen?.slot.id ?? "");
    }
  }, [dayColumns, selectedDay, selectedSlotId, offer, confirmedBooking]);

  const activeDayColumn = useMemo(
    () => dayColumns.find((col) => col.dayKey === selectedDay) ?? null,
    [dayColumns, selectedDay]
  );

  const chosenSlotEntry = useMemo(() => {
    if (!activeDayColumn) return null;
    return activeDayColumn.slots.find((s) => s.slot.id === selectedSlotId) ?? null;
  }, [activeDayColumn, selectedSlotId]);

  const chosenSlot =
    chosenSlotEntry && chosenSlotEntry.status === "available" ? chosenSlotEntry.slot : null;

  const overlappingBooking = useMemo(() => {
    if (!chosenSlot) return null;
    const allActive = [
      ...myBookings.filter((b) => b.status === "Booked"),
      ...mentorBookings.filter((b) => b.status === "Booked"),
    ];
    return (
      allActive.find(
        (b) => b.startTime < chosenSlot.endTime && b.endTime > chosenSlot.startTime
      ) ?? null
    );
  }, [chosenSlot, myBookings, mentorBookings]);

  if (!offer) return null;

  const activeBookings = myBookings.filter((b) => b.status === "Booked");
  const isOwnOffer = offer.mentorId === currentUser.id;
  const learnerUnverified = currentUser.verificationStatus !== "verified";
  const mentorUnverified = offer.mentorVerificationStatus !== "verified";
  const collegeMismatch =
    currentUser.collegeId !== PRIMARY_COLLEGE.id || offer.mentorCollegeId !== currentUser.collegeId;
  const juniorMentorBlocked =
    offer.mentorAdmissionYear > (currentUser.verifiedAdmissionYear ?? currentUser.admissionYear);
  const insufficientCredits = wallet.balance < offer.creditCost;
  const atBookingLimit = activeBookings.length >= MAX_ACTIVE_BOOKINGS;
  const totalAvailableSlots = dayColumns.reduce((sum, c) => sum + c.availableCount, 0);
  const remainingBalance = wallet.balance - offer.creditCost;

  const blockingValidationMessage =
    errorMsg ??
    (isOwnOffer
      ? t("errors.SELF_BOOKING")
      : learnerUnverified
        ? t("errors.UNVERIFIED_LEARNER")
        : mentorUnverified
          ? t("errors.UNVERIFIED_MENTOR")
          : collegeMismatch
            ? t("errors.DIFFERENT_COLLEGE_MENTOR")
            : juniorMentorBlocked
              ? t("errors.JUNIOR_MENTOR_FORBIDDEN")
              : insufficientCredits
                ? t("errors.INSUFFICIENT_CREDITS", { cost: offer.creditCost, balance: wallet.balance })
                : atBookingLimit
                  ? t("errors.MAX_ACTIVE_BOOKINGS")
                  : overlappingBooking
                    ? t("errors.OVERLAPPING_SESSION", { title: overlappingBooking.skillTitle })
                    : totalAvailableSlots === 0
                      ? t("errors.ALL_BOOKED")
                      : !chosenSlot
                        ? t("errors.SELECT_SLOT")
                        : null);

  const canConfirm =
    !submitting &&
    !isOwnOffer &&
    !learnerUnverified &&
    !mentorUnverified &&
    !collegeMismatch &&
    !juniorMentorBlocked &&
    !insufficientCredits &&
    !atBookingLimit &&
    !overlappingBooking &&
    Boolean(chosenSlot);

  async function handleConfirm() {
    if (!offer || !chosenSlot) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const created = await onConfirmBooking(offer.id, chosenSlot.id);
      setConfirmedBooking(created);
    } catch (err) {
      setErrorMsg(translateError(err, t));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs overflow-y-auto"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.98, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden my-8"
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
              {t(`categories.${offer.category}`, { defaultValue: offer.category })} ·{" "}
              {t(`levels.${offer.level}`, { defaultValue: offer.level })} · {offer.duration}{" "}
              {t("common.minutes")}
            </p>
            <h2
              id="booking-modal-title"
              className="mt-1 text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100"
            >
              {offer.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {confirmedBooking ? (
          <div className="p-6 space-y-6">
            <div className="flex items-start gap-3.5 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-base font-bold text-emerald-900 dark:text-emerald-200">
                  {t("booking.successTitle")}
                </h3>
                <p className="mt-1 text-sm text-emerald-800 dark:text-emerald-300">
                  {t("booking.successSubtitle")}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-5">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t("booking.uniqueId")}
                </p>
                <p className="mt-0.5 font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {confirmedBooking.id}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t("booking.skillName")}
                </p>
                <p className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
                  {confirmedBooking.skillTitle}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t("booking.mentorName")}
                </p>
                <p className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">
                  {confirmedBooking.mentorName}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t("booking.dateTime")}
                </p>
                <p className="mt-0.5 font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                  {formatShortDate(confirmedBooking.startTime, loc)} ·{" "}
                  {formatTime(confirmedBooking.startTime, loc)} ({confirmedBooking.duration}{" "}
                  {t("common.minutes")})
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t("booking.creditsDeducted")}
                </p>
                <p className="mt-0.5 font-mono font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                  -{t("common.creditsCount", { count: confirmedBooking.creditCost })}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t("booking.updatedBalance")}
                </p>
                <p className="mt-0.5 font-mono font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                  {t("common.creditsCount", { count: wallet.balance })}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3">
              {onViewMySessions && (
                <button
                  type="button"
                  onClick={onViewMySessions}
                  className="px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  {t("booking.viewMySessions")}
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-colors"
              >
                {t("common.done")}
              </button>
            </div>
          </div>
        ) : (
          <div className="p-6 space-y-6 max-h-[82vh] overflow-y-auto">
            {/* Mentor & Session Metadata */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-3.5">
                <Avatar src={offer.mentorAvatar} name={offer.mentorName} size="lg" />
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {offer.mentorName}
                    </p>
                    {offer.mentorIsDemo ? (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                        {t("college.demoProfileBadge")}
                      </span>
                    ) : offer.mentorVerificationStatus === "verified" ? (
                      <span title={t("college.verifiedStudent")}>
                        <BadgeCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      </span>
                    ) : null}
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        offer.seniorityBadge === "SAME BATCH"
                          ? "bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300"
                          : "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300"
                      }`}
                    >
                      {offer.seniorityBadge === "SAME BATCH"
                        ? t("college.sameBatchBadge")
                        : t("college.seniorBadge")}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {offer.mentorCourse} · {offer.mentorDepartment} ·{" "}
                    {t("college.batchLabel", { batch: offer.mentorBatch })}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {offer.mentorCollegeName} ·{" "}
                    {t(`levels.${offer.mentorExperienceLevel}`, {
                      defaultValue: offer.mentorExperienceLevel,
                    })}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-sm tabular-nums">
                <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-semibold">
                  <Star className="w-4 h-4 fill-current" />
                  <span>
                    {offer.avgRating > 0 ? offer.avgRating.toFixed(1) : t("common.newLabel")}
                  </span>
                  <span className="text-xs text-slate-400 dark:text-slate-500 font-normal">
                    ({offer.reviewCount})
                  </span>
                  {offer.hasDemoReviews && offer.reviewCount > 0 && (
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {t("college.demoRatingBadge")}
                    </span>
                  )}
                </div>
                <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                  |
                </span>
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  <span>
                    {offer.duration} {t("common.minutes")}
                  </span>
                </div>
                <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                  |
                </span>
                <div className="flex items-center gap-1.5 font-mono font-bold text-indigo-600 dark:text-indigo-400">
                  <Coins className="w-4 h-4" />
                  <span>{t("common.creditsCount", { count: offer.creditCost })}</span>
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {offer.description}
              </p>
              {offer.mentorBio && (
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {offer.mentorBio}
                </p>
              )}
              {offer.mentorSkills.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {offer.mentorSkills.map((skill) => (
                    <span
                      key={skill}
                      className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Step 1: 7-Day Date Selector */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  {t("booking.selectDateTitle")}
                </label>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {t("booking.availableSlotsCount", { count: totalAvailableSlots })}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
                {dayColumns.map((col) => {
                  const isSelected = col.dayKey === selectedDay;
                  const hasSlots = col.slots.length > 0;
                  const hasOpen = col.availableCount > 0;

                  return (
                    <button
                      key={col.dayKey}
                      type="button"
                      disabled={!hasSlots}
                      onClick={() => {
                        setSelectedDay(col.dayKey);
                        const firstOpen = col.slots.find((s) => s.status === "available");
                        setSelectedSlotId(firstOpen?.slot.id ?? "");
                        setErrorMsg(null);
                      }}
                      className={`p-2.5 rounded-xl border text-start transition-colors ${
                        isSelected
                          ? "border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-200"
                          : hasOpen
                            ? "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:border-indigo-400"
                            : "border-slate-200/70 dark:border-slate-800/60 bg-slate-50 dark:bg-slate-950/50 text-slate-400 dark:text-slate-600 cursor-not-allowed"
                      }`}
                    >
                      <p className="text-[11px] font-medium">{col.weekday}</p>
                      <p className="text-xs font-bold mt-0.5 truncate">{col.shortLabel}</p>
                      <p
                        className={`mt-1 text-[11px] font-mono tabular-nums ${
                          hasOpen
                            ? "text-emerald-700 dark:text-emerald-400 font-semibold"
                            : col.slots.length > 0
                              ? "text-rose-500 dark:text-rose-400"
                              : "text-slate-400 dark:text-slate-600"
                        }`}
                      >
                        {hasOpen
                          ? t("booking.openCount", { count: col.availableCount })
                          : col.slots.length > 0
                            ? t("statuses.Booked")
                            : t("statuses.None")}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Time Slots for Selected Date */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  {t("booking.selectTimeTitle")}
                </label>

                <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-xs bg-indigo-600" />
                    {t("booking.legendSelected")}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-xs bg-emerald-500" />
                    {t("booking.legendAvailable")}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-xs bg-slate-300 dark:bg-slate-600" />
                    {t("booking.legendUnavailable")}
                  </span>
                </div>
              </div>

              {!activeDayColumn || activeDayColumn.slots.length === 0 ? (
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-xs text-slate-500 dark:text-slate-400">
                  {t("booking.noDaySlots")}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                  {activeDayColumn.slots.map(({ slot, status }) => {
                    const isSelected = slot.id === selectedSlotId && status === "available";
                    const disabled = status !== "available";

                    return (
                      <button
                        key={slot.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          setSelectedSlotId(slot.id);
                          setErrorMsg(null);
                        }}
                        className={`px-3.5 py-2.5 rounded-xl border text-start transition-colors flex items-center justify-between gap-2 tabular-nums ${
                          isSelected
                            ? "border-indigo-600 bg-indigo-600 text-white"
                            : status === "available"
                              ? "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:border-indigo-400"
                              : "border-slate-200/70 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-950/70 text-slate-400 dark:text-slate-500 cursor-not-allowed line-through"
                        }`}
                      >
                        <span className="text-xs font-medium">
                          {formatTime(slot.startTime, loc)} – {formatTime(slot.endTime, loc)}
                        </span>
                        <span
                          className={`text-[11px] font-semibold no-underline ${
                            isSelected
                              ? "text-indigo-100"
                              : status === "available"
                                ? "text-emerald-700 dark:text-emerald-400"
                                : status === "booked"
                                  ? "text-rose-500 dark:text-rose-400"
                                  : "text-slate-400 dark:text-slate-500"
                          }`}
                        >
                          {status === "available"
                            ? isSelected
                              ? t("statuses.Chosen")
                              : t("statuses.Available")
                            : status === "booked"
                              ? t("statuses.Booked")
                              : t("statuses.Past")}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Step 3: Booking Summary */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {t("booking.summaryTitle")}
                </h3>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  {t("overview.activeBookings")}: {activeBookings.length} / {MAX_ACTIVE_BOOKINGS}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-1 border-t border-slate-200/80 dark:border-slate-800">
                <div>
                  <p className="text-slate-500 dark:text-slate-400">
                    {t("booking.selectedSkill")}
                  </p>
                  <p className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {offer.title}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">{t("common.mentor")}</p>
                  <p className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {offer.mentorName}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">
                    {t("booking.selectedDate")}
                  </p>
                  <p className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {chosenSlot
                      ? formatFullDate(chosenSlot.startTime, loc)
                      : t("booking.notSelected")}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">
                    {t("booking.selectedTime")}
                  </p>
                  <p className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {chosenSlot
                      ? `${formatTime(chosenSlot.startTime, loc)} (${offer.duration} ${t(
                          "common.minutes"
                        )})`
                      : t("booking.notSelected")}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">{t("booking.duration")}</p>
                  <p className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {offer.duration} {t("common.minutesFull")}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">{t("booking.creditCost")}</p>
                  <p className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {t("common.creditsCount", { count: offer.creditCost })}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">
                    {t("booking.currentBalance")}
                  </p>
                  <p className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {wallet.balance} {t("common.cr")}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">
                    {t("booking.remainingBalance")}
                  </p>
                  <p
                    className={`mt-0.5 font-mono font-bold tabular-nums ${
                      remainingBalance < 0
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-indigo-600 dark:text-indigo-400"
                    }`}
                  >
                    {remainingBalance < 0
                      ? t("booking.insufficientTag", { balance: remainingBalance })
                      : `${remainingBalance} ${t("common.cr")}`}
                  </p>
                </div>
              </div>
            </div>

            {/* Inline Validation Error Notice */}
            {blockingValidationMessage && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs sm:text-sm text-rose-700 dark:text-rose-300"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{blockingValidationMessage}</span>
              </div>
            )}

            {/* Recent Learner Reviews */}
            {reviews.length > 0 && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-3">
                  {t("booking.recentReviews", { count: reviews.length })}
                </h4>
                <div className="space-y-3 max-h-32 overflow-y-auto pe-1">
                  {reviews.map((r) => (
                    <div key={r.id} className="flex items-start gap-2.5 text-xs">
                      <Avatar src={r.learnerAvatar} name={r.learnerName} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              {r.learnerName}
                            </span>
                            {r.isDemo && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                                {t("college.demoReviewBadge")}
                              </span>
                            )}
                          </div>
                          <span className="text-amber-600 dark:text-amber-400 font-medium tabular-nums">
                            {r.rating}/5 ★
                          </span>
                        </div>
                        {r.comment && (
                          <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                            {r.comment}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Footer actions */}
            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                {t("common.cancel")}
              </button>
              <button
                type="button"
                disabled={!canConfirm}
                onClick={handleConfirm}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {submitting
                  ? t("booking.confirming")
                  : t("booking.confirmBooking", { count: offer.creditCost })}
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
