import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpDown,
  BadgeCheck,
  Building2,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  Star,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  COLLEGE_COURSES,
  COLLEGE_DEPARTMENTS,
  PRIMARY_COLLEGE,
  SKILL_CATEGORIES,
  SKILL_LEVELS,
} from "../config/constants";
import type { RecommendationItem, SkillOffer, UserProfile } from "../types/skillswap";
import { Avatar } from "./Avatar";
import { formatShortDate, formatTime } from "../lib/format";

interface MarketplaceViewProps {
  offers: SkillOffer[];
  recommendations: RecommendationItem[];
  currentUser: UserProfile;
  initialSearch?: string;
  onSelectOffer: (offer: SkillOffer) => void;
  onGoToProfile?: () => void;
}

type SortOption = "rating_desc" | "cost_asc" | "cost_desc" | "slots_desc";
type SeniorityFilter = "All" | "SAME BATCH" | "SENIOR";

export function MarketplaceView({
  offers,
  recommendations,
  currentUser,
  initialSearch = "",
  onSelectOffer,
  onGoToProfile,
}: MarketplaceViewProps) {
  const { t, i18n } = useTranslation();
  const loc = i18n.language;

  const [search, setSearch] = useState(initialSearch);
  const [category, setCategory] = useState<string>("All");
  const [level, setLevel] = useState<string>("All");
  const [seniority, setSeniority] = useState<SeniorityFilter>("All");
  const [department, setDepartment] = useState<string>("All");
  const [course, setCourse] = useState<string>("All");
  const [sortBy, setSortBy] = useState<SortOption>("rating_desc");

  useEffect(() => {
    if (initialSearch) {
      setSearch(initialSearch);
    }
  }, [initialSearch]);

  const isExternalCollege = currentUser.collegeId !== PRIMARY_COLLEGE.id;
  const isUnverified = currentUser.verificationStatus !== "verified";

  // Client-side defense-in-depth eligibility guard matching server rules
  const eligibleOffers = useMemo(() => {
    if (isExternalCollege || isUnverified || !currentUser.verifiedAdmissionYear) {
      return [];
    }
    return offers.filter(
      (o) =>
        o.mentorVerificationStatus === "verified" &&
        o.mentorCollegeId === PRIMARY_COLLEGE.id &&
        o.mentorCollegeId === currentUser.collegeId &&
        o.mentorAdmissionYear <= (currentUser.verifiedAdmissionYear ?? currentUser.admissionYear)
    );
  }, [offers, isExternalCollege, isUnverified, currentUser]);

  const departmentOptions = useMemo(() => {
    const set = new Set<string>(COLLEGE_DEPARTMENTS);
    for (const o of eligibleOffers) {
      if (o.mentorDepartment) set.add(o.mentorDepartment);
    }
    return Array.from(set);
  }, [eligibleOffers]);

  const courseOptions = useMemo(() => {
    const set = new Set<string>(COLLEGE_COURSES);
    for (const o of eligibleOffers) {
      if (o.mentorCourse) set.add(o.mentorCourse);
    }
    return Array.from(set);
  }, [eligibleOffers]);

  const hasActiveFilters =
    search.trim() !== "" ||
    category !== "All" ||
    level !== "All" ||
    seniority !== "All" ||
    department !== "All" ||
    course !== "All" ||
    sortBy !== "rating_desc";

  const filteredOffers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = eligibleOffers.filter((offer) => {
      if (category !== "All" && offer.category !== category) return false;
      if (level !== "All" && offer.level !== level) return false;
      if (seniority !== "All" && offer.seniorityBadge !== seniority) return false;
      if (department !== "All" && offer.mentorDepartment !== department) return false;
      if (course !== "All" && offer.mentorCourse !== course) return false;
      if (q) {
        const hay =
          `${offer.title} ${offer.mentorName} ${offer.mentorBio} ${offer.mentorSkills.join(" ")} ${offer.category} ${offer.mentorDepartment} ${offer.mentorCourse} ${offer.mentorBatch} ${offer.mentorExperienceLevel} ${offer.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === "cost_asc") return a.creditCost - b.creditCost || b.avgRating - a.avgRating;
      if (sortBy === "cost_desc") return b.creditCost - a.creditCost || b.avgRating - a.avgRating;
      if (sortBy === "slots_desc") return b.availableSlotCount - a.availableSlotCount;
      return b.avgRating - a.avgRating || b.reviewCount - a.reviewCount;
    });

    return sorted;
  }, [eligibleOffers, search, category, level, seniority, department, course, sortBy]);

  function clearAllFilters() {
    setSearch("");
    setCategory("All");
    setLevel("All");
    setSeniority("All");
    setDepartment("All");
    setCourse("All");
    setSortBy("rating_desc");
  }

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t("marketplace.title")}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {t("marketplace.subtitle", { count: eligibleOffers.length })}
          </p>
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          {t("marketplace.showingCount", {
            filtered: filteredOffers.length,
            total: eligibleOffers.length,
          })}
        </div>
      </div>

      {/* Campus Eligibility Notice Banner */}
      {isExternalCollege ? (
        <div className="p-5 rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50/70 dark:bg-rose-950/30 flex items-start gap-3.5">
          <ShieldAlert className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-bold text-rose-900 dark:text-rose-200">
              {t("college.externalBlockedTitle")}
            </h2>
            <p className="mt-1 text-xs text-rose-800 dark:text-rose-300 leading-relaxed">
              {t("college.externalBlockedSubtitle", {
                college: currentUser.collegeName,
                primary: PRIMARY_COLLEGE.name,
              })}
            </p>
          </div>
        </div>
      ) : isUnverified ? (
        <div className="p-5 rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-bold text-amber-900 dark:text-amber-200">
                {t("college.unverifiedNoticeTitle")}
              </h2>
              <p className="mt-1 text-xs text-amber-800 dark:text-amber-300">
                {t("college.unverifiedNoticeSubtitle", { college: PRIMARY_COLLEGE.name })}
              </p>
            </div>
          </div>
          {onGoToProfile && (
            <button
              type="button"
              onClick={onGoToProfile}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white whitespace-nowrap shrink-0"
            >
              {t("college.goToVerification")}
            </button>
          )}
        </div>
      ) : (
        <div className="px-4 py-3 rounded-xl border border-indigo-200/80 dark:border-indigo-900/60 bg-indigo-50/50 dark:bg-indigo-950/20 space-y-1.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-indigo-900 dark:text-indigo-200 font-medium">
              <Building2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span>{t("college.campusOnlyNotice", { college: PRIMARY_COLLEGE.name })}</span>
            </div>
            <span className="font-mono font-semibold text-indigo-700 dark:text-indigo-300 tabular-nums">
              {currentUser.course} · {currentUser.department} ·{" "}
              {t("college.batchLabel", { batch: currentUser.batch })}
            </span>
          </div>
          {eligibleOffers.some((o) => o.mentorIsDemo || o.hasDemoReviews) && (
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              {t("college.demoNoticeBanner")}
            </p>
          )}
        </div>
      )}

      {/* Personalized Recommendations Strip */}
      {recommendations.length > 0 && !hasActiveFilters && eligibleOffers.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              {t("marketplace.recommendedFor", { name: currentUser.name.split(" ")[0] })}
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {t("marketplace.basedOnHistory")}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {recommendations.map((rec) => (
              <button
                key={rec.offer.id}
                type="button"
                onClick={() => onSelectOffer(rec.offer)}
                className="text-start p-4 rounded-xl border border-indigo-200/80 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/20 hover:border-indigo-400 dark:hover:border-indigo-700 transition-colors flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-indigo-700 dark:text-indigo-300 truncate">
                      {rec.reason}
                    </p>
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                        rec.offer.seniorityBadge === "SAME BATCH"
                          ? "bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-200"
                          : "bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200"
                      }`}
                    >
                      {rec.offer.seniorityBadge === "SAME BATCH"
                        ? t("college.sameBatchBadge")
                        : t("college.seniorBadge")}
                    </span>
                  </div>
                  <h3 className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100 line-clamp-2">
                    {rec.offer.title}
                  </h3>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                  <span className="truncate">
                    {rec.offer.mentorName} ({rec.offer.mentorBatch})
                  </span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 shrink-0">
                    {rec.offer.creditCost} {t("common.cr")}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Search, Filter & Sort Toolbar */}
      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Search */}
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("marketplace.searchPlaceholder")}
              aria-label={t("marketplace.searchPlaceholder")}
              className="w-full ps-9 pe-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Category */}
          <div className="md:col-span-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label={t("marketplace.allCategories")}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="All">{t("marketplace.allCategories")}</option>
              {SKILL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {t(`categories.${cat}`, { defaultValue: cat })}
                </option>
              ))}
            </select>
          </div>

          {/* Department */}
          <div className="md:col-span-2">
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              aria-label={t("college.allDepartments")}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="All">{t("college.allDepartments")}</option>
              {departmentOptions.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          {/* Course */}
          <div className="md:col-span-2">
            <select
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              aria-label={t("college.allCourses")}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="All">{t("college.allCourses")}</option>
              {courseOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Level */}
          <div className="md:col-span-2">
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              aria-label={t("marketplace.allLevels")}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="All">{t("marketplace.allLevels")}</option>
              {SKILL_LEVELS.map((lv) => (
                <option key={lv} value={lv}>
                  {t(`levels.${lv}`, { defaultValue: lv })}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Batch Seniority filter + Category buttons + Sort + Clear All */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            {/* Same Batch / Seniors Filter */}
            <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-950">
              {(
                [
                  { id: "All" as const, label: t("college.seniorityAll") },
                  { id: "SAME BATCH" as const, label: t("college.senioritySameBatch") },
                  { id: "SENIOR" as const, label: t("college.senioritySeniors") },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSeniority(item.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    seniority === item.id
                      ? "bg-indigo-600 text-white"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {["All", ...SKILL_CATEGORIES].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    category === cat
                      ? "bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                  }`}
                >
                  {cat === "All"
                    ? t("common.all")
                    : t(`categories.${cat}`, { defaultValue: cat })}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="relative">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label={t("marketplace.sortHighestRated")}
                className="ps-8 pe-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="rating_desc">{t("marketplace.sortHighestRated")}</option>
                <option value="cost_asc">{t("marketplace.sortCostAsc")}</option>
                <option value="cost_desc">{t("marketplace.sortCostDesc")}</option>
                <option value="slots_desc">{t("marketplace.sortSlotsDesc")}</option>
              </select>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t("marketplace.clearAll")}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Offer Grid */}
      {filteredOffers.length === 0 ? (
        <div className="p-12 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center">
          <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {isExternalCollege
              ? t("college.externalBlockedTitle")
              : isUnverified
                ? t("college.unverifiedNoticeTitle")
                : t("marketplace.noOffersTitle")}
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {isExternalCollege
              ? t("college.externalBlockedSubtitle", {
                  college: currentUser.collegeName,
                  primary: PRIMARY_COLLEGE.name,
                })
              : isUnverified
                ? t("college.unverifiedNoticeSubtitle", { college: PRIMARY_COLLEGE.name })
                : t("marketplace.noOffersSubtitle")}
          </p>
          {!isExternalCollege && !isUnverified && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="mt-4 px-4 py-2 text-sm font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-colors"
            >
              {t("marketplace.resetFilters")}
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredOffers.map((offer) => {
            const isOwnOffer = offer.mentorId === currentUser.id;
            const nextOpenSlot = offer.slots.find(
              (s) => !s.isBooked && new Date(s.startTime).getTime() > Date.now()
            );
            const isSameBatch = offer.seniorityBadge === "SAME BATCH";

            return (
              <article
                key={offer.id}
                className="flex flex-col justify-between p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <div>
                  {/* Quiet metadata kicker + Seniority Badge */}
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-500 dark:text-slate-400 truncate">
                      {t(`categories.${offer.category}`, { defaultValue: offer.category })} ·{" "}
                      {t(`levels.${offer.level}`, { defaultValue: offer.level })} · {offer.duration}{" "}
                      {t("common.minutes")}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wide shrink-0 ${
                        isSameBatch
                          ? "bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300"
                          : "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300"
                      }`}
                    >
                      {isSameBatch ? t("college.sameBatchBadge") : t("college.seniorBadge")}
                    </span>
                  </div>

                  {/* Primary Title + Credit Cost */}
                  <div className="mt-2.5 flex items-start justify-between gap-3">
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 leading-snug">
                      {offer.title}
                    </h3>
                    <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums shrink-0 pt-0.5">
                      {t("common.creditsCount", { count: offer.creditCost })}
                    </span>
                  </div>

                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                    {offer.description}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
                  {/* Mentor College Profile, Experience, Skills & Rating */}
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <Avatar src={offer.mentorAvatar} name={offer.mentorName} size="md" />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {offer.mentorName}
                            </p>
                            {offer.mentorIsDemo ? (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shrink-0">
                                {t("college.demoProfileBadge")}
                              </span>
                            ) : offer.mentorVerificationStatus === "verified" ? (
                              <span title={t("college.verifiedStudent")} className="shrink-0">
                                <BadgeCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                              </span>
                            ) : null}
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 truncate tabular-nums">
                            {offer.mentorCourse} · {offer.mentorDepartment} ·{" "}
                            {t("college.batchLabel", { batch: offer.mentorBatch })}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {offer.mentorCollegeName} ·{" "}
                            {t(`levels.${offer.mentorExperienceLevel}`, {
                              defaultValue: offer.mentorExperienceLevel,
                            })}
                          </p>
                        </div>
                      </div>

                      <div className="text-end shrink-0 tabular-nums">
                        <div className="flex items-center justify-end gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                          <Star className="w-3.5 h-3.5 fill-current" />
                          <span>
                            {offer.avgRating > 0 ? offer.avgRating.toFixed(1) : t("common.newLabel")}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 dark:text-slate-500">
                          {t("common.reviewsCount", { count: offer.reviewCount })}
                        </p>
                        {offer.hasDemoReviews && offer.reviewCount > 0 && (
                          <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                            {t("college.demoRatingBadge")}
                          </p>
                        )}
                      </div>
                    </div>

                    {offer.mentorBio && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {offer.mentorBio}
                      </p>
                    )}

                    {offer.mentorSkills.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {offer.mentorSkills.slice(0, 4).map((skill) => (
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

                  {/* Availability + Action */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-xs tabular-nums">
                      {offer.isFullyBooked ? (
                        <span className="font-semibold text-rose-600 dark:text-rose-400">
                          {t("statuses.FullyBooked")}
                        </span>
                      ) : (
                        <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                          {t("marketplace.openSlots", { count: offer.availableSlotCount })}
                          {nextOpenSlot
                            ? ` · ${t("marketplace.nextSlot", {
                                time: `${formatShortDate(nextOpenSlot.startTime, loc)} ${formatTime(
                                  nextOpenSlot.startTime,
                                  loc
                                )}`,
                              })}`
                            : ""}
                        </span>
                      )}
                    </div>

                    {isOwnOffer ? (
                      <button
                        type="button"
                        disabled
                        title={t("errors.SELF_BOOKING")}
                        className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500 bg-slate-50 dark:bg-slate-800/50 cursor-not-allowed whitespace-nowrap shrink-0"
                      >
                        {t("statuses.YourOffer")}
                      </button>
                    ) : offer.isFullyBooked ? (
                      <button
                        type="button"
                        disabled
                        className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500 bg-slate-50 dark:bg-slate-800/50 cursor-not-allowed whitespace-nowrap shrink-0"
                      >
                        {t("statuses.FullyBooked")}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSelectOffer(offer)}
                        className="px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-colors whitespace-nowrap shrink-0"
                      >
                        {t("marketplace.bookSession")}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
