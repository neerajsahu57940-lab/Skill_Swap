import { useMemo, useState } from "react";
import { Calendar, Clock, Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { BookingRecord, SessionStatus } from "../types/skillswap";
import { Avatar } from "./Avatar";
import { ConfirmDialog } from "./ConfirmDialog";
import { formatDateTime, hoursUntilStart } from "../lib/format";

interface MySessionsViewProps {
  bookings: BookingRecord[];
  onCancelBooking: (bookingId: string) => Promise<void>;
  onRateBooking: (bookingId: string, rating: number, comment: string) => Promise<void>;
  onExploreMarketplace: () => void;
}

type SessionTab = "Upcoming" | "Completed" | "Cancelled" | "All";

export function MySessionsView({
  bookings,
  onCancelBooking,
  onRateBooking,
  onExploreMarketplace,
}: MySessionsViewProps) {
  const { t, i18n } = useTranslation();
  const loc = i18n.language;

  const [tab, setTab] = useState<SessionTab>("Upcoming");
  const [cancelTarget, setCancelTarget] = useState<BookingRecord | null>(null);
  const [cancelling, setCancelling] = useState(false);

  // Per-session rating state
  const [ratingTarget, setRatingTarget] = useState<BookingRecord | null>(null);
  const [selectedStars, setSelectedStars] = useState<number>(5);
  const [reviewComment, setReviewComment] = useState<string>("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const counts = useMemo(() => {
    const booked = bookings.filter((b) => b.status === "Booked").length;
    const completed = bookings.filter((b) => b.status === "Completed").length;
    const cancelled = bookings.filter((b) => b.status === "Cancelled").length;
    return { booked, completed, cancelled, all: bookings.length };
  }, [bookings]);

  const filtered = useMemo(() => {
    if (tab === "Upcoming") return bookings.filter((b) => b.status === "Booked");
    if (tab === "Completed") return bookings.filter((b) => b.status === "Completed");
    if (tab === "Cancelled") return bookings.filter((b) => b.status === "Cancelled");
    return bookings;
  }, [bookings, tab]);

  function getCancelPolicyPreview(booking: BookingRecord) {
    const hrs = hoursUntilStart(booking.startTime);
    const full = hrs >= 2;
    const refund = full ? booking.creditCost : Math.floor(booking.creditCost * 0.5);
    return {
      hrs,
      full,
      refund,
      percent: full ? 100 : 50,
    };
  }

  async function handleConfirmCancel() {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await onCancelBooking(cancelTarget.id);
      setCancelTarget(null);
    } finally {
      setCancelling(false);
    }
  }

  async function handleSubmitRating(e: React.FormEvent) {
    e.preventDefault();
    if (!ratingTarget) return;
    setSubmittingReview(true);
    try {
      await onRateBooking(ratingTarget.id, selectedStars, reviewComment);
      setRatingTarget(null);
      setReviewComment("");
      setSelectedStars(5);
    } finally {
      setSubmittingReview(false);
    }
  }

  function statusColorClass(status: SessionStatus) {
    if (status === "Booked") return "text-indigo-700 dark:text-indigo-400";
    if (status === "Completed") return "text-emerald-700 dark:text-emerald-400";
    return "text-rose-600 dark:text-rose-400";
  }

  const tabsList = [
    { id: "Upcoming" as const, label: t("sessions.tabUpcoming", { count: counts.booked }), name: t("statuses.Booked") },
    { id: "Completed" as const, label: t("sessions.tabCompleted", { count: counts.completed }), name: t("statuses.Completed") },
    { id: "Cancelled" as const, label: t("sessions.tabCancelled", { count: counts.cancelled }), name: t("statuses.Cancelled") },
    { id: "All" as const, label: t("sessions.tabAll", { count: counts.all }), name: t("common.all") },
  ];

  const activeTabName = tabsList.find((item) => item.id === tab)?.name ?? "";

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t("sessions.title")}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {t("sessions.subtitle")}
          </p>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 self-start">
          {tabsList.map((tabItem) => (
            <button
              key={tabItem.id}
              type="button"
              onClick={() => setTab(tabItem.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                tab === tabItem.id
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100"
              }`}
            >
              {tabItem.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sessions List */}
      {filtered.length === 0 ? (
        <div className="p-12 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center">
          <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {t("sessions.emptyTitle", { tab: activeTabName })}
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {t("sessions.emptySubtitle")}
          </p>
          <button
            type="button"
            onClick={onExploreMarketplace}
            className="mt-4 px-4 py-2 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-colors"
          >
            {t("sessions.browseMarketplace")}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((booking) => {
            const policy = getCancelPolicyPreview(booking);
            return (
              <article
                key={booking.id}
                className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
              >
                <div className="space-y-2.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                      {booking.id}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={`font-semibold ${statusColorClass(booking.status)}`}>
                      {t(`statuses.${booking.status}`, { defaultValue: booking.status })}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {t(`categories.${booking.skillCategory}`, {
                        defaultValue: booking.skillCategory,
                      })}{" "}
                      ·{" "}
                      {t(`levels.${booking.skillLevel}`, { defaultValue: booking.skillLevel })}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {booking.skillTitle}
                  </h3>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
                    <div className="flex items-center gap-2">
                      <Avatar src={booking.mentorAvatar} name={booking.mentorName} size="sm" />
                      <span className="font-medium">{booking.mentorName}</span>
                    </div>
                    <span className="flex items-center gap-1.5 tabular-nums">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      {formatDateTime(booking.startTime, loc)}
                    </span>
                    <span className="flex items-center gap-1.5 tabular-nums">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      {booking.duration} {t("common.minutes")}
                    </span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {t("common.creditsCount", { count: booking.creditCost })}
                    </span>
                  </div>

                  {booking.status === "Cancelled" && (
                    <p className="text-xs text-amber-700 dark:text-amber-400 tabular-nums">
                      {t("sessions.cancelledSummary", { count: booking.refundAmount })}
                    </p>
                  )}

                  {booking.review && (
                    <div className="pt-1 text-xs text-slate-600 dark:text-slate-400">
                      <span className="font-semibold text-amber-600 dark:text-amber-400">
                        {t("sessions.yourRating", { rating: booking.review.rating })}
                      </span>
                      {booking.review.comment ? ` — "${booking.review.comment}"` : ""}
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  {booking.status === "Booked" && (
                    <div className="flex flex-col sm:items-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCancelTarget(booking)}
                        className="px-4 py-2 text-xs font-semibold rounded-lg border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors whitespace-nowrap"
                      >
                        {t("sessions.cancelSession")}
                      </button>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {policy.full
                          ? t("sessions.refundFullPreview", { count: policy.refund })
                          : t("sessions.refundHalfPreview", { count: policy.refund })}
                      </span>
                    </div>
                  )}

                  {booking.status === "Completed" && !booking.review && (
                    <button
                      type="button"
                      onClick={() => {
                        setRatingTarget(booking);
                        setSelectedStars(5);
                        setReviewComment("");
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-colors whitespace-nowrap"
                    >
                      <Star className="w-3.5 h-3.5" />
                      {t("sessions.rateSession")}
                    </button>
                  )}

                  {booking.status === "Completed" && booking.review && (
                    <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
                      {t("statuses.Rated")}
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Cancel Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title={t("sessions.cancelDialogTitle")}
        destructive
        busy={cancelling}
        confirmLabel={t("sessions.cancelDialogConfirm")}
        cancelLabel={t("sessions.keepAsIs")}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
        description={
          cancelTarget ? (
            <div className="space-y-2">
              <p>
                {t("sessions.cancelDialogDesc", {
                  title: cancelTarget.skillTitle,
                  mentor: cancelTarget.mentorName,
                  id: cancelTarget.id,
                })}
              </p>
              {(() => {
                const p = getCancelPolicyPreview(cancelTarget);
                return (
                  <p className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-200 tabular-nums">
                    {p.full
                      ? t("sessions.cancelPolicyFull", { count: p.refund })
                      : t("sessions.cancelPolicyHalf", { count: p.refund })}
                  </p>
                );
              })()}
            </div>
          ) : null
        }
      />

      {/* Rating Modal */}
      {ratingTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rate-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
        >
          <form
            onSubmit={handleSubmitRating}
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl space-y-5"
          >
            <div>
              <h3
                id="rate-modal-title"
                className="text-base font-bold text-slate-900 dark:text-slate-100"
              >
                {t("sessions.rateModalTitle")}
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {t("sessions.rateModalSub", {
                  title: ratingTarget.skillTitle,
                  mentor: ratingTarget.mentorName,
                })}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
                {t("sessions.selectRatingLabel")}
              </label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setSelectedStars(star)}
                    aria-label={`${star}/5`}
                    className={`p-2 rounded-lg border transition-colors ${
                      star <= selectedStars
                        ? "border-amber-400 bg-amber-50 dark:bg-amber-950/40 text-amber-500"
                        : "border-slate-200 dark:border-slate-700 text-slate-300 dark:text-slate-600"
                    }`}
                  >
                    <Star className="w-5 h-5 fill-current" />
                  </button>
                ))}
                <span className="ms-2 text-sm font-mono font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                  {selectedStars}/5
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                {t("sessions.feedbackLabel")}
              </label>
              <textarea
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder={t("sessions.feedbackPlaceholder")}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setRatingTarget(null)}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {t("common.cancel")}
              </button>
              <button
                type="submit"
                disabled={submittingReview}
                className="px-4 py-2 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-60"
              >
                {submittingReview ? t("sessions.submitting") : t("sessions.submitRating")}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
