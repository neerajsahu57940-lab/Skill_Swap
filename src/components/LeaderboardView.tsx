import { Award, BadgeCheck, Star, Trophy } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { LeaderboardEntry } from "../types/skillswap";
import { formatNumber } from "../lib/format";
import { Avatar } from "./Avatar";

interface LeaderboardViewProps {
  entries: LeaderboardEntry[];
  currentUserId: string;
}

export function LeaderboardView({ entries, currentUserId }: LeaderboardViewProps) {
  const { t, i18n } = useTranslation();
  const loc = i18n.language;
  const topThree = entries.slice(0, 3);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          {t("leaderboard.title")}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {t("leaderboard.subtitle")}
        </p>
        {entries.some((e) => e.isDemoStats) && (
          <p className="mt-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 text-xs text-slate-600 dark:text-slate-400">
            {t("college.demoNoticeBanner")}
          </p>
        )}
      </div>

      {/* Top 3 Highlight Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {topThree.map((entry, idx) => {
          const isCurrent = entry.mentorId === currentUserId;
          return (
            <div
              key={entry.mentorId}
              className={`p-5 rounded-xl border bg-white dark:bg-slate-900 space-y-4 ${
                idx === 0
                  ? "border-amber-300 dark:border-amber-700/70"
                  : "border-slate-200 dark:border-slate-800"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 font-mono tabular-nums">
                  {idx === 0 ? (
                    <Trophy className="w-4 h-4 text-amber-500" />
                  ) : (
                    <Award className="w-4 h-4 text-indigo-500" />
                  )}
                  {t("leaderboard.rankLabel", { rank: idx + 1 })}
                </span>
                <div className="flex items-center gap-1.5">
                  {entry.seniorityBadge && (
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        entry.seniorityBadge === "SAME BATCH"
                          ? "bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300"
                          : "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300"
                      }`}
                    >
                      {entry.seniorityBadge === "SAME BATCH"
                        ? t("college.sameBatchBadge")
                        : t("college.seniorBadge")}
                    </span>
                  )}
                  {isCurrent && (
                    <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                      {t("common.you")}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Avatar src={entry.mentorAvatar} name={entry.mentorName} size="lg" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                      {entry.mentorName}
                    </h2>
                    {entry.mentorIsDemo ? (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                        {t("college.demoProfileBadge")}
                      </span>
                    ) : entry.mentorVerificationStatus === "verified" ? (
                      <BadgeCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    ) : null}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {entry.mentorCourse} · {entry.mentorDepartment} ·{" "}
                    {t("college.batchLabel", { batch: entry.mentorBatch })}
                  </p>
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
                    {entry.mentorCollegeName} ·{" "}
                    {t(`levels.${entry.mentorExperienceLevel}`, {
                      defaultValue: entry.mentorExperienceLevel,
                    })}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs tabular-nums">
                <div>
                  <p className="text-slate-500 dark:text-slate-400">
                    {t("leaderboard.sessionsCol")}
                  </p>
                  <p className="mt-0.5 font-mono font-bold text-slate-900 dark:text-slate-100">
                    {formatNumber(entry.completedSessions, loc)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">
                    {t("leaderboard.ratingCol")}
                  </p>
                  <p className="mt-0.5 font-mono font-bold text-amber-600 dark:text-amber-400">
                    {entry.avgRating > 0 ? `${entry.avgRating.toFixed(1)}★` : "—"}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">
                    {t("leaderboard.earnedCol")}
                  </p>
                  <p className="mt-0.5 font-mono font-bold text-emerald-700 dark:text-emerald-400">
                    +{formatNumber(entry.totalCreditsEarned, loc)} {t("common.cr")}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Full Rankings Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            {t("leaderboard.allMentorsTitle")}
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/40">
                <th className="py-3 px-4 font-semibold whitespace-nowrap">#</th>
                <th className="py-3 px-4 font-semibold">{t("leaderboard.mentorCol")}</th>
                <th className="py-3 px-4 font-semibold text-end whitespace-nowrap">
                  {t("leaderboard.sessionsCol")}
                </th>
                <th className="py-3 px-4 font-semibold text-end whitespace-nowrap">
                  {t("leaderboard.ratingCol")}
                </th>
                <th className="py-3 px-4 font-semibold text-end whitespace-nowrap">
                  {t("leaderboard.earnedCol")}
                </th>
                <th className="py-3 px-4 font-semibold text-end whitespace-nowrap">
                  {t("leaderboard.offersCol")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {entries.map((entry, idx) => {
                const isCurrent = entry.mentorId === currentUserId;
                return (
                  <tr
                    key={entry.mentorId}
                    className={
                      isCurrent
                        ? "bg-indigo-50/50 dark:bg-indigo-950/20"
                        : "hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    }
                  >
                    <td className="py-3.5 px-4 font-mono text-xs font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                      #{idx + 1}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <Avatar src={entry.mentorAvatar} name={entry.mentorName} size="md" />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {entry.mentorName}
                              {isCurrent ? ` (${t("common.active")})` : ""}
                            </p>
                            {entry.mentorIsDemo ? (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                                {t("college.demoProfileBadge")}
                              </span>
                            ) : entry.mentorVerificationStatus === "verified" ? (
                              <BadgeCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            ) : null}
                            {entry.seniorityBadge && (
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                                  entry.seniorityBadge === "SAME BATCH"
                                    ? "bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300"
                                    : "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300"
                                }`}
                              >
                                {entry.seniorityBadge === "SAME BATCH"
                                  ? t("college.sameBatchBadge")
                                  : t("college.seniorBadge")}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {entry.mentorCollegeName} · {entry.mentorCourse} ·{" "}
                            {entry.mentorDepartment} ·{" "}
                            {t("college.batchLabel", { batch: entry.mentorBatch })}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-end font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {formatNumber(entry.completedSessions, loc)}
                    </td>
                    <td className="py-3.5 px-4 text-end tabular-nums">
                      <span className="inline-flex items-center justify-end gap-1 font-mono font-semibold text-amber-600 dark:text-amber-400">
                        <Star className="w-3.5 h-3.5 fill-current" />
                        {entry.avgRating > 0 ? entry.avgRating.toFixed(1) : "—"}
                        <span className="text-xs font-normal text-slate-400 dark:text-slate-500">
                          ({entry.reviewCount})
                        </span>
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-end font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      +{formatNumber(entry.totalCreditsEarned, loc)} {t("common.cr")}
                    </td>
                    <td className="py-3.5 px-4 text-end font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                      {formatNumber(entry.activeOfferCount, loc)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
