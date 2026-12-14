import { ArrowRight, BookOpen, Calendar, Coins, GraduationCap, Sparkles, Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import { INITIAL_MEMBER_CREDITS, MAX_ACTIVE_BOOKINGS, ROLL_NUMBER } from "../config/constants";
import type {
  BookingRecord,
  RecommendationItem,
  SkillOffer,
  UserProfile,
  WalletSummary,
} from "../types/skillswap";
import { Avatar } from "./Avatar";
import { formatDateTime, formatNumber } from "../lib/format";

export type AppSection =
  | "overview"
  | "marketplace"
  | "sessions"
  | "wallet"
  | "calendar"
  | "mentor"
  | "leaderboard"
  | "profile";

interface OverviewViewProps {
  currentUser: UserProfile;
  wallet: WalletSummary;
  myBookings: BookingRecord[];
  mentorBookings: BookingRecord[];
  recommendations: RecommendationItem[];
  onNavigate: (section: AppSection) => void;
  onSelectOffer: (offer: SkillOffer) => void;
}

export function OverviewView({
  currentUser,
  wallet,
  myBookings,
  mentorBookings,
  recommendations,
  onNavigate,
  onSelectOffer,
}: OverviewViewProps) {
  const { t, i18n } = useTranslation();
  const loc = i18n.language;

  const activeLearnerSessions = myBookings.filter((b) => b.status === "Booked");
  const upcomingTeaching = mentorBookings.filter((b) => b.status === "Booked");
  const completedCount =
    myBookings.filter((b) => b.status === "Completed").length +
    mentorBookings.filter((b) => b.status === "Completed").length;

  const upcomingCombined = [
    ...activeLearnerSessions.map((b) => ({ ...b, role: "Learning" as const })),
    ...upcomingTeaching.map((b) => ({ ...b, role: "Teaching" as const })),
  ].sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());

  const ledgerDelta = wallet.balance - wallet.initialCredits;

  return (
    <div className="space-y-8">
      {/* Hero Workspace Banner */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              {t("overview.kicker")}
            </p>
            <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
              {t("overview.heroTitle", { name: currentUser.name })}
            </h1>
            <p className="mt-2.5 text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              {t("overview.heroSubtitle")}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate("marketplace")}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-colors whitespace-nowrap shrink-0"
            >
              {t("overview.exploreCta")}
              <ArrowRight className="w-4 h-4 rtl:rotate-180" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate("mentor")}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              {t("overview.mentorDeskCta")}
            </button>
          </div>
        </div>

        {/* 4-column KPI strip */}
        <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t("overview.availableBalance")}
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums font-mono">
              {formatNumber(wallet.balance, loc)} {t("common.cr")}
            </p>
            <button
              type="button"
              onClick={() => onNavigate("wallet")}
              className="mt-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              {t("overview.viewLedger")}
            </button>
          </div>

          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t("overview.activeBookings")}
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums font-mono">
              {formatNumber(activeLearnerSessions.length, loc)} /{" "}
              {formatNumber(MAX_ACTIVE_BOOKINGS, loc)}
            </p>
            <button
              type="button"
              onClick={() => onNavigate("sessions")}
              className="mt-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              {t("overview.manageSessions")}
            </button>
          </div>

          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t("overview.creditsEarned")}
            </p>
            <p className="mt-1 text-2xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums font-mono">
              +{formatNumber(wallet.totalEarned, loc)} {t("common.cr")}
            </p>
            <button
              type="button"
              onClick={() => onNavigate("leaderboard")}
              className="mt-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              {t("overview.mentorRankings")}
            </button>
          </div>

          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t("overview.completedSessions")}
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums font-mono">
              {formatNumber(completedCount, loc)}
            </p>
            <button
              type="button"
              onClick={() => onNavigate("calendar")}
              className="mt-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              {t("overview.openCalendar")}
            </button>
          </div>
        </div>
      </section>

      {/* Personalized Recommendations */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              {t("overview.recommendationsTitle")}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t("overview.recommendationsSubtitle")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("marketplace")}
            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap shrink-0"
          >
            {t("overview.browseAllOffers")}
          </button>
        </div>

        {recommendations.length === 0 ? (
          <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-500 dark:text-slate-400">
            {t("overview.noRecommendations")}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {recommendations.map((rec) => (
              <div
                key={rec.offer.id}
                className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between gap-4"
              >
                <div>
                  <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                    {rec.reason}
                  </p>
                  <h3 className="mt-1.5 text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
                    {rec.offer.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {t(`categories.${rec.offer.category}`, { defaultValue: rec.offer.category })} ·{" "}
                    {t(`levels.${rec.offer.level}`, { defaultValue: rec.offer.level })} ·{" "}
                    {rec.offer.duration} {t("common.minutes")}
                  </p>
                </div>

                <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Avatar src={rec.offer.mentorAvatar} name={rec.offer.mentorName} size="sm" />
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate">
                        {rec.offer.mentorName}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400 tabular-nums shrink-0">
                      <Star className="w-3.5 h-3.5 fill-current" />
                      <span>
                        {rec.offer.avgRating > 0
                          ? rec.offer.avgRating.toFixed(1)
                          : t("common.newLabel")}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectOffer(rec.offer)}
                    className="w-full py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors"
                  >
                    {t("overview.bookForCredits", { count: rec.offer.creditCost })}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Two-Column Split: Upcoming Schedule & Assessment Info */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-slate-500" />
              {t("overview.upcomingSchedule")}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("calendar")}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              {t("overview.fullCalendar")}
            </button>
          </div>

          {upcomingCombined.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              {t("overview.noUpcoming")}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {upcomingCombined.slice(0, 5).map((item) => (
                <div
                  key={`${item.role}-${item.id}`}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0">
                      {item.role === "Teaching" ? (
                        <GraduationCap className="w-4 h-4" />
                      ) : (
                        <BookOpen className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {item.skillTitle}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {item.role === "Teaching" ? t("common.teaching") : t("common.learning")} ·{" "}
                        {item.role === "Teaching"
                          ? `${t("common.learner")}: ${item.learnerName}`
                          : `${t("common.mentor")}: ${item.mentorName}`}{" "}
                        · {formatDateTime(item.startTime, loc)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {item.id}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate(item.role === "Teaching" ? "mentor" : "sessions")
                      }
                      className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                    >
                      {t("common.view")}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Student Information & Quick Rules Summary */}
        <aside className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between gap-5">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {t("overview.studentInfo")}
            </h2>
            <div className="mt-3 p-4 rounded-xl bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-blue-500/10 border border-indigo-500/25">
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                {t("overview.registeredParticipant")}
              </p>
              <p className="mt-1 font-mono text-base font-bold text-indigo-700 dark:text-indigo-300 tabular-nums">
                ROLL NO: {ROLL_NUMBER}
              </p>
            </div>

            <div className="mt-5 space-y-2.5 text-xs text-slate-600 dark:text-slate-400">
              <div className="flex items-center justify-between">
                <span>{t("overview.startingBalanceRule")}</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                  {t("common.creditsCount", { count: INITIAL_MEMBER_CREDITS })}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>{t("overview.maxActiveRule")}</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                  {t("overview.sessionsCount", { count: MAX_ACTIVE_BOOKINGS })}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>{t("overview.cancelFullRule")}</span>
                <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                  {t("overview.fullRefundLabel")}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>{t("overview.cancelHalfRule")}</span>
                <span className="font-mono font-semibold text-amber-700 dark:text-amber-400">
                  {t("overview.halfRefundLabel")}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <Coins className="w-3.5 h-3.5 text-indigo-500" />
              {t("overview.ledgerVerified")}
            </span>
            <span className="font-mono tabular-nums">
              {wallet.initialCredits} + ({ledgerDelta >= 0 ? `+${ledgerDelta}` : ledgerDelta}) ={" "}
              {wallet.balance}
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}
