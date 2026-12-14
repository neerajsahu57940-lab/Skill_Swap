import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { BookingRecord, SessionStatus } from "../types/skillswap";
import { getLanguageMeta } from "../i18n/languages";
import { formatDateTime, formatTime, getDayKey } from "../lib/format";

interface CalendarViewProps {
  myBookings: BookingRecord[];
  mentorBookings: BookingRecord[];
  onGoToSessions: () => void;
  onGoToMentorDesk: () => void;
}

interface CalendarSessionItem {
  booking: BookingRecord;
  role: "Learning" | "Teaching";
}

export function CalendarView({
  myBookings,
  mentorBookings,
  onGoToSessions,
  onGoToMentorDesk,
}: CalendarViewProps) {
  const { t, i18n } = useTranslation();
  const loc = i18n.language;
  const localeTag = getLanguageMeta(loc).localeTag;

  const [viewMode, setViewMode] = useState<"month" | "week">("month");
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
  const [selectedItem, setSelectedItem] = useState<CalendarSessionItem | null>(null);
  const [statusFilter, setStatusFilter] = useState<"All" | SessionStatus>("All");

  const combinedItems = useMemo(() => {
    const items: CalendarSessionItem[] = [
      ...myBookings.map((b) => ({ booking: b, role: "Learning" as const })),
      ...mentorBookings.map((b) => ({ booking: b, role: "Teaching" as const })),
    ];
    return items
      .filter((item) => statusFilter === "All" || item.booking.status === statusFilter)
      .sort(
        (a, b) =>
          new Date(a.booking.startTime).getTime() - new Date(b.booking.startTime).getTime()
      );
  }, [myBookings, mentorBookings, statusFilter]);

  const itemsByDay = useMemo(() => {
    const map = new Map<string, CalendarSessionItem[]>();
    for (const item of combinedItems) {
      const key = getDayKey(item.booking.startTime);
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }
    return map;
  }, [combinedItems]);

  const monthDays = useMemo(() => {
    const year = anchorDate.getFullYear();
    const month = anchorDate.getMonth();
    const firstOfMonth = new Date(year, month, 1);
    const startWeekday = firstOfMonth.getDay();
    const gridStart = new Date(year, month, 1 - startWeekday);

    const days: Date[] = [];
    for (let i = 0; i < 42; i++) {
      days.push(new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i));
    }
    return days;
  }, [anchorDate]);

  const weekDays = useMemo(() => {
    const dayOfWeek = anchorDate.getDay();
    const sunday = new Date(
      anchorDate.getFullYear(),
      anchorDate.getMonth(),
      anchorDate.getDate() - dayOfWeek
    );
    const days: Date[] = [];
    for (let i = 0; i < 7; i++) {
      days.push(new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate() + i));
    }
    return days;
  }, [anchorDate]);

  const localizedWeekdays = useMemo(() => {
    // 2024-01-07 was a Sunday
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(2024, 0, 7 + i);
      try {
        return d.toLocaleDateString(localeTag, { weekday: "short" });
      } catch {
        return d.toLocaleDateString("en-IN", { weekday: "short" });
      }
    });
  }, [localeTag]);

  function stepPeriod(dir: -1 | 1) {
    if (viewMode === "month") {
      setAnchorDate(new Date(anchorDate.getFullYear(), anchorDate.getMonth() + dir, 1));
    } else {
      setAnchorDate(
        new Date(anchorDate.getFullYear(), anchorDate.getMonth(), anchorDate.getDate() + dir * 7)
      );
    }
  }

  function statusStyles(status: SessionStatus) {
    if (status === "Booked") {
      return "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-200 border-indigo-200 dark:border-indigo-800";
    }
    if (status === "Completed") {
      return "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800";
    }
    return "bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800 line-through";
  }

  const todayKey = getDayKey(new Date().toISOString());
  let periodTitle = "";
  try {
    periodTitle =
      viewMode === "month"
        ? anchorDate.toLocaleDateString(localeTag, { month: "long", year: "numeric" })
        : `${weekDays[0].toLocaleDateString(localeTag, {
            month: "short",
            day: "numeric",
          })} – ${weekDays[6].toLocaleDateString(localeTag, {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}`;
  } catch {
    periodTitle = anchorDate.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t("calendar.title")}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {t("calendar.subtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Status filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "All" | SessionStatus)}
            aria-label={t("calendar.allStatuses")}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
          >
            <option value="All">{t("calendar.allStatuses")}</option>
            <option value="Booked">{t("calendar.upcomingBooked")}</option>
            <option value="Completed">{t("statuses.Completed")}</option>
            <option value="Cancelled">{t("statuses.Cancelled")}</option>
          </select>

          {/* Monthly / Weekly Toggle */}
          <div className="flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setViewMode("month")}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                viewMode === "month"
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              {t("calendar.monthly")}
            </button>
            <button
              type="button"
              onClick={() => setViewMode("week")}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                viewMode === "week"
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              {t("calendar.weekly")}
            </button>
          </div>
        </div>
      </div>

      {/* Calendar Controls & Legend */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => stepPeriod(-1)}
              aria-label="Previous"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="w-4 h-4 rtl:rotate-180" />
            </button>
            <button
              type="button"
              onClick={() => setAnchorDate(new Date())}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {t("calendar.today")}
            </button>
            <button
              type="button"
              onClick={() => stepPeriod(1)}
              aria-label="Next"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ChevronRight className="w-4 h-4 rtl:rotate-180" />
            </button>
            <h2 className="ms-2 text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
              {periodTitle}
            </h2>
          </div>

          {/* Explicit Accessible Status Legend */}
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-indigo-500" />
              {t("statuses.Booked")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" />
              {t("statuses.Completed")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-rose-500" />
              {t("statuses.Cancelled")}
            </span>
          </div>
        </div>

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-xs font-semibold text-slate-500 dark:text-slate-400">
          {localizedWeekdays.map((d, idx) => (
            <div key={idx} className="py-2.5 px-3 text-center">
              {d}
            </div>
          ))}
        </div>

        {/* Grid */}
        {viewMode === "month" ? (
          <div className="grid grid-cols-7 divide-x divide-y divide-slate-200 dark:divide-slate-800">
            {monthDays.map((day) => {
              const key = getDayKey(day.toISOString());
              const inCurrentMonth = day.getMonth() === anchorDate.getMonth();
              const isToday = key === todayKey;
              const dayItems = itemsByDay.get(key) ?? [];

              return (
                <div
                  key={key}
                  className={`min-h-[108px] p-2 space-y-1.5 ${
                    inCurrentMonth
                      ? "bg-white dark:bg-slate-900"
                      : "bg-slate-50/60 dark:bg-slate-950/40"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-mono tabular-nums px-1.5 py-0.5 rounded ${
                        isToday
                          ? "bg-indigo-600 text-white font-bold"
                          : inCurrentMonth
                            ? "text-slate-700 dark:text-slate-200 font-medium"
                            : "text-slate-400 dark:text-slate-600"
                      }`}
                    >
                      {day.getDate()}
                    </span>
                  </div>

                  <div className="space-y-1">
                    {dayItems.map((item) => (
                      <button
                        key={`${item.role}-${item.booking.id}`}
                        type="button"
                        onClick={() => setSelectedItem(item)}
                        className={`w-full text-start px-1.5 py-1 rounded border text-[11px] leading-tight transition-opacity hover:opacity-85 ${statusStyles(
                          item.booking.status
                        )}`}
                      >
                        <div className="font-semibold truncate">
                          {item.role === "Teaching" ? t("common.teaching") : t("common.learning")} ·{" "}
                          {formatTime(item.booking.startTime, loc)}
                        </div>
                        <div className="truncate">{item.booking.skillTitle}</div>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-7 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800">
            {weekDays.map((day) => {
              const key = getDayKey(day.toISOString());
              const isToday = key === todayKey;
              const dayItems = itemsByDay.get(key) ?? [];
              let weekdayText = "";
              try {
                weekdayText = day.toLocaleDateString(localeTag, { weekday: "short" });
              } catch {
                weekdayText = day.toLocaleDateString("en-IN", { weekday: "short" });
              }

              return (
                <div key={key} className="min-h-[240px] p-3 space-y-2.5 bg-white dark:bg-slate-900">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {weekdayText}
                    </span>
                    <span
                      className={`text-xs font-mono tabular-nums px-2 py-0.5 rounded ${
                        isToday
                          ? "bg-indigo-600 text-white font-bold"
                          : "text-slate-800 dark:text-slate-200 font-semibold"
                      }`}
                    >
                      {day.getDate()}
                    </span>
                  </div>

                  {dayItems.length === 0 ? (
                    <p className="text-xs text-slate-400 dark:text-slate-600 pt-2">
                      {t("calendar.noSessionsDay")}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {dayItems.map((item) => (
                        <button
                          key={`${item.role}-${item.booking.id}`}
                          type="button"
                          onClick={() => setSelectedItem(item)}
                          className={`w-full text-start p-2 rounded-lg border text-xs space-y-1 ${statusStyles(
                            item.booking.status
                          )}`}
                        >
                          <div className="flex items-center justify-between gap-1 font-semibold tabular-nums">
                            <span>
                              {item.role === "Teaching"
                                ? t("common.teaching")
                                : t("common.learning")}
                            </span>
                            <span>
                              {t(`statuses.${item.booking.status}`, {
                                defaultValue: item.booking.status,
                              })}
                            </span>
                          </div>
                          <p className="font-semibold line-clamp-2">{item.booking.skillTitle}</p>
                          <p className="opacity-80 tabular-nums">
                            {formatTime(item.booking.startTime, loc)} –{" "}
                            {formatTime(item.booking.endTime, loc)}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Selected Session Inspector */}
      {selectedItem && (
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400 tabular-nums">
              {selectedItem.role === "Teaching" ? t("common.teaching") : t("common.learning")} ·{" "}
              {t(`statuses.${selectedItem.booking.status}`, {
                defaultValue: selectedItem.booking.status,
              })}{" "}
              · {selectedItem.booking.id}
            </p>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {selectedItem.booking.skillTitle}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
              {formatDateTime(selectedItem.booking.startTime, loc)} ({selectedItem.booking.duration}{" "}
              {t("common.minutes")}) {" · "}
              {selectedItem.role === "Teaching"
                ? `${t("common.learner")}: ${selectedItem.booking.learnerName}`
                : `${t("common.mentor")}: ${selectedItem.booking.mentorName}`}{" "}
              · {t("common.creditsCount", { count: selectedItem.booking.creditCost })}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setSelectedItem(null)}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
            >
              {t("common.dismiss")}
            </button>
            <button
              type="button"
              onClick={selectedItem.role === "Teaching" ? onGoToMentorDesk : onGoToSessions}
              className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              {t("calendar.manageIn", {
                target: selectedItem.role === "Teaching" ? t("nav.mentor") : t("nav.sessions"),
              })}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
