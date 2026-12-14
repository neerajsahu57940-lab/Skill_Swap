import { useEffect, useState } from "react";
import {
  AlertCircle,
  BadgeCheck,
  Check,
  Lock,
  MailCheck,
  Plus,
  Save,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  ACADEMIC_YEARS,
  COLLEGE_COURSES,
  COLLEGE_DEPARTMENTS,
  PRIMARY_COLLEGE,
  SKILL_CATEGORIES,
  SKILL_LEVELS,
} from "../config/constants";
import type { SkillLevel, UserProfile, VerificationRequestItem } from "../types/skillswap";
import { Avatar } from "./Avatar";
import { translateError } from "../lib/format";

interface ProfileViewProps {
  profile: UserProfile;
  verificationRequests?: VerificationRequestItem[];
  onSaveProfile: (payload: {
    name: string;
    title: string;
    location: string;
    bio: string;
    course?: string;
    department?: string;
    academicYear?: string;
    studentId?: string;
    experienceLevel?: SkillLevel;
    skillsKnown: string[];
    skillsInterested: string[];
    interestCategories: string[];
  }) => Promise<void>;
  onRequestEmailCode?: (
    collegeEmail: string
  ) => Promise<{ codePreview: string; collegeEmail: string }>;
  onConfirmEmailCode?: (code: string) => Promise<void>;
  onSubmitAdminVerification?: (payload: {
    collegeName: string;
    universityName: string;
    course: string;
    department: string;
    admissionYear: number;
    graduationYear: number;
    studentId: string;
    collegeEmail: string;
  }) => Promise<void>;
  onReviewVerificationRequest?: (
    requestId: string,
    action: "approve" | "reject",
    notes?: string
  ) => Promise<void>;
}

export function ProfileView({
  profile,
  verificationRequests = [],
  onSaveProfile,
  onRequestEmailCode,
  onConfirmEmailCode,
  onSubmitAdminVerification,
  onReviewVerificationRequest,
}: ProfileViewProps) {
  const { t } = useTranslation();

  const [name, setName] = useState(profile.name);
  const [title, setTitle] = useState(profile.title);
  const [location, setLocation] = useState(profile.location);
  const [bio, setBio] = useState(profile.bio);
  const [course, setCourse] = useState(profile.course);
  const [department, setDepartment] = useState(profile.department);
  const [academicYear, setAcademicYear] = useState(profile.academicYear);
  const [studentId, setStudentId] = useState(profile.studentId);
  const [experienceLevel, setExperienceLevel] = useState<SkillLevel>(profile.experienceLevel);
  const [skillsKnown, setSkillsKnown] = useState<string[]>(profile.skillsKnown);
  const [skillsInterested, setSkillsInterested] = useState<string[]>(profile.skillsInterested);
  const [interestCategories, setInterestCategories] = useState<string[]>(
    profile.interests.map((i) => i.category)
  );

  // Institutional email verification state
  const [verifyEmail, setVerifyEmail] = useState(profile.collegeEmail);
  const [codePreview, setCodePreview] = useState<string | null>(null);
  const [verifyCode, setVerifyCode] = useState("");
  const [emailVerifyError, setEmailVerifyError] = useState<string | null>(null);
  const [emailBusy, setEmailBusy] = useState(false);

  // Admin verification request state
  const [reqCollegeName, setReqCollegeName] = useState(profile.collegeName);
  const [reqUniversityName, setReqUniversityName] = useState(profile.universityName);
  const [reqAdmissionYear, setReqAdmissionYear] = useState(profile.admissionYear);
  const [reqGraduationYear, setReqGraduationYear] = useState(profile.graduationYear);
  const [reqStudentId, setReqStudentId] = useState(profile.studentId);
  const [reqCollegeEmail, setReqCollegeEmail] = useState(profile.collegeEmail);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [adminBusy, setAdminBusy] = useState(false);

  const [knownInput, setKnownInput] = useState("");
  const [interestedInput, setInterestedInput] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setName(profile.name);
    setTitle(profile.title);
    setLocation(profile.location);
    setBio(profile.bio);
    setCourse(profile.course);
    setDepartment(profile.department);
    setAcademicYear(profile.academicYear);
    setStudentId(profile.studentId);
    setExperienceLevel(profile.experienceLevel);
    setSkillsKnown(profile.skillsKnown);
    setSkillsInterested(profile.skillsInterested);
    setInterestCategories(profile.interests.map((i) => i.category));
    setVerifyEmail(profile.collegeEmail);
    setReqCollegeName(profile.collegeName);
    setReqUniversityName(profile.universityName);
    setReqAdmissionYear(profile.admissionYear);
    setReqGraduationYear(profile.graduationYear);
    setReqStudentId(profile.studentId);
    setReqCollegeEmail(profile.collegeEmail);
    setCodePreview(null);
    setVerifyCode("");
    setEmailVerifyError(null);
    setAdminError(null);
  }, [profile]);

  function addTag(
    raw: string,
    list: string[],
    setList: (v: string[]) => void,
    clearInput: () => void
  ) {
    const clean = raw.trim();
    if (!clean) return;
    if (!list.some((item) => item.toLowerCase() === clean.toLowerCase())) {
      setList([...list, clean]);
    }
    clearInput();
  }

  function toggleCategory(cat: string) {
    setInterestCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveProfile({
        name,
        title,
        location,
        bio,
        course,
        department,
        academicYear,
        studentId,
        experienceLevel,
        skillsKnown,
        skillsInterested,
        interestCategories,
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleRequestCode(e: React.FormEvent) {
    e.preventDefault();
    if (!onRequestEmailCode) return;
    setEmailVerifyError(null);
    setEmailBusy(true);
    try {
      const res = await onRequestEmailCode(verifyEmail);
      setCodePreview(res.codePreview);
    } catch (err) {
      setEmailVerifyError(translateError(err, t));
    } finally {
      setEmailBusy(false);
    }
  }

  async function handleConfirmCode(e: React.FormEvent) {
    e.preventDefault();
    if (!onConfirmEmailCode) return;
    setEmailVerifyError(null);
    setEmailBusy(true);
    try {
      await onConfirmEmailCode(verifyCode);
      setCodePreview(null);
      setVerifyCode("");
    } catch (err) {
      setEmailVerifyError(translateError(err, t));
    } finally {
      setEmailBusy(false);
    }
  }

  async function handleSubmitAdmin(e: React.FormEvent) {
    e.preventDefault();
    if (!onSubmitAdminVerification) return;
    setAdminError(null);
    setAdminBusy(true);
    try {
      await onSubmitAdminVerification({
        collegeName: reqCollegeName,
        universityName: reqUniversityName,
        course,
        department,
        admissionYear: Number(reqAdmissionYear),
        graduationYear: Number(reqGraduationYear),
        studentId: reqStudentId,
        collegeEmail: reqCollegeEmail,
      });
    } catch (err) {
      setAdminError(translateError(err, t));
    } finally {
      setAdminBusy(false);
    }
  }

  const isVerified = profile.verificationStatus === "verified";
  const isPending = profile.verificationStatus === "pending";

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          {t("profile.title")}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {t("profile.subtitle")}
        </p>
      </div>

      {/* Main Profile & Academic Membership Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6"
      >
        {/* Member Header + Verification Status */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-4">
            <Avatar src={profile.avatar} name={profile.name} size="xl" />
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {profile.name}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                {profile.email} · {profile.id}
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                {profile.collegeName} · {profile.course} ({profile.department}) ·{" "}
                {t("college.batchLabel", { batch: profile.batch })}
              </p>
            </div>
          </div>

          {profile.isDemo ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 self-start sm:self-auto bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
              {t("college.demoProfileBadge")}
            </span>
          ) : (
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 self-start sm:self-auto ${
                isVerified
                  ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                  : isPending
                    ? "bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                    : "bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
              }`}
            >
              {isVerified ? (
                <BadgeCheck className="w-4 h-4" />
              ) : (
                <ShieldAlert className="w-4 h-4" />
              )}
              {isVerified
                ? t("college.verifiedStudent")
                : isPending
                  ? t("college.pendingVerification")
                  : t("college.unverifiedStudent")}
            </span>
          )}
        </div>

        {/* College Academic Identity Card */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {t("college.collegeMembershipTitle")}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t("college.collegeMembershipSubtitle")}
              </p>
            </div>
            {profile.verifiedAdmissionYear && profile.verifiedGraduationYear && (
              <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-indigo-700 dark:text-indigo-300">
                <Lock className="w-3 h-3" />
                {profile.verifiedAdmissionYear}–{profile.verifiedGraduationYear}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                {t("college.collegeNameLabel")}
              </label>
              <input
                type="text"
                readOnly
                value={profile.collegeName}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                {t("college.universityNameLabel")}
              </label>
              <input
                type="text"
                readOnly
                value={profile.universityName}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                {t("college.collegeEmailLabel")}
              </label>
              <input
                type="text"
                readOnly
                value={profile.collegeEmail || "—"}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 font-mono cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                {t("college.courseLabel")}
              </label>
              <select
                value={course}
                onChange={(e) => setCourse(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {COLLEGE_COURSES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                {t("college.departmentLabel")}
              </label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {COLLEGE_DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                {t("college.academicYearLabel")}
              </label>
              <select
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {ACADEMIC_YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                {t("college.admissionYearLabel")}
              </label>
              <input
                type="text"
                readOnly
                value={String(profile.verifiedAdmissionYear ?? profile.admissionYear)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 font-mono tabular-nums cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                {t("college.graduationYearLabel")}
              </label>
              <input
                type="text"
                readOnly
                value={String(profile.verifiedGraduationYear ?? profile.graduationYear)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 font-mono tabular-nums cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                {t("college.studentIdLabel")}
              </label>
              <input
                type="text"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                {t("college.experienceLevelLabel")}
              </label>
              <select
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value as SkillLevel)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {SKILL_LEVELS.map((lv) => (
                  <option key={lv} value={lv}>
                    {t(`levels.${lv}`, { defaultValue: lv })}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {profile.verifiedAdmissionYear && profile.verifiedGraduationYear && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Lock className="w-3 h-3 shrink-0" />
              {t("college.verifiedLockNotice", {
                admission: profile.verifiedAdmissionYear,
                graduation: profile.verifiedGraduationYear,
              })}
            </p>
          )}
        </div>

        {/* Basic Info */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              {t("profile.displayName")}
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              {t("profile.roleHeadline")}
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              {t("profile.location")}
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              {t("profile.bio")}
            </label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        {/* Skills Known */}
        <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
            {t("profile.skillsKnown")}
          </label>
          <div className="flex flex-wrap gap-2">
            {skillsKnown.map((skill) => (
              <span
                key={skill}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200"
              >
                {skill}
                <button
                  type="button"
                  onClick={() => setSkillsKnown((prev) => prev.filter((s) => s !== skill))}
                  aria-label={`Remove ${skill}`}
                  className="text-slate-400 hover:text-rose-500"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={knownInput}
              onChange={(e) => setKnownInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addTag(knownInput, skillsKnown, setSkillsKnown, () => setKnownInput(""));
                }
              }}
              placeholder={t("profile.addKnownPlaceholder")}
              className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={() =>
                addTag(knownInput, skillsKnown, setSkillsKnown, () => setKnownInput(""))
              }
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Plus className="w-3.5 h-3.5" />
              {t("common.add")}
            </button>
          </div>
        </div>

        {/* Skills Interested In */}
        <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
            {t("profile.skillsInterested")}
          </label>
          <div className="flex flex-wrap gap-2">
            {skillsInterested.map((skill) => (
              <span
                key={skill}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300"
              >
                {skill}
                <button
                  type="button"
                  onClick={() => setSkillsInterested((prev) => prev.filter((s) => s !== skill))}
                  aria-label={`Remove ${skill}`}
                  className="text-indigo-400 hover:text-rose-500"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={interestedInput}
              onChange={(e) => setInterestedInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addTag(interestedInput, skillsInterested, setSkillsInterested, () =>
                    setInterestedInput("")
                  );
                }
              }}
              placeholder={t("profile.addInterestedPlaceholder")}
              className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={() =>
                addTag(interestedInput, skillsInterested, setSkillsInterested, () =>
                  setInterestedInput("")
                )
              }
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Plus className="w-3.5 h-3.5" />
              {t("common.add")}
            </button>
          </div>
        </div>

        {/* Learning Categories */}
        <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
            {t("profile.preferredCategories")}
          </label>
          <div className="flex flex-wrap gap-2">
            {SKILL_CATEGORIES.map((cat) => {
              const selected = interestCategories.includes(cat);
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => toggleCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    selected
                      ? "border-indigo-600 bg-indigo-600 text-white"
                      : "border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  {t(`categories.${cat}`, { defaultValue: cat })}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {saving ? t("profile.savingProfile") : t("profile.saveProfile")}
          </button>
        </div>
      </form>

      {/* College Verification Methods (Email + Admin Approval Queue) */}
      {(onRequestEmailCode || onSubmitAdminVerification) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Method 1: Institutional Email */}
          {onRequestEmailCode && onConfirmEmailCode && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
              <div className="flex items-start gap-3">
                <MailCheck className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {t("college.emailVerifyTitle")}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {t("college.emailVerifyHint", { domain: PRIMARY_COLLEGE.emailDomain })}
                  </p>
                </div>
              </div>

              {emailVerifyError && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{emailVerifyError}</span>
                </div>
              )}

              <form onSubmit={handleRequestCode} className="space-y-3">
                <input
                  type="email"
                  required
                  value={verifyEmail}
                  onChange={(e) => setVerifyEmail(e.target.value)}
                  placeholder={`student@${PRIMARY_COLLEGE.emailDomain}`}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
                />
                <button
                  type="submit"
                  disabled={emailBusy}
                  className="w-full py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50"
                >
                  {t("college.sendCodeBtn")}
                </button>
              </form>

              {codePreview && (
                <form
                  onSubmit={handleConfirmCode}
                  className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5"
                >
                  <p className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                    {t("college.demoCodePreview", { code: codePreview })}
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={verifyCode}
                      onChange={(e) => setVerifyCode(e.target.value)}
                      placeholder={t("college.codePlaceholder")}
                      className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                    />
                    <button
                      type="submit"
                      disabled={emailBusy}
                      className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
                    >
                      {t("college.confirmCodeBtn")}
                    </button>
                  </div>
                </form>
              )}
            </section>
          )}

          {/* Method 2: Admin-Approved Verification Request */}
          {onSubmitAdminVerification && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {t("college.adminVerifyTitle")}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {t("college.adminVerifyHint")}
                  </p>
                </div>
              </div>

              {adminError && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{adminError}</span>
                </div>
              )}

              <form onSubmit={handleSubmitAdmin} className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    required
                    value={reqCollegeName}
                    onChange={(e) => setReqCollegeName(e.target.value)}
                    placeholder={t("college.collegeNameLabel")}
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                  <input
                    type="text"
                    required
                    value={reqUniversityName}
                    onChange={(e) => setReqUniversityName(e.target.value)}
                    placeholder={t("college.universityNameLabel")}
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                  <input
                    type="number"
                    required
                    min={2015}
                    max={2035}
                    value={reqAdmissionYear}
                    onChange={(e) => setReqAdmissionYear(Number(e.target.value))}
                    placeholder={t("college.admissionYearLabel")}
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                  />
                  <input
                    type="number"
                    required
                    min={2018}
                    max={2040}
                    value={reqGraduationYear}
                    onChange={(e) => setReqGraduationYear(Number(e.target.value))}
                    placeholder={t("college.graduationYearLabel")}
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                  />
                  <input
                    type="text"
                    required
                    value={reqStudentId}
                    onChange={(e) => setReqStudentId(e.target.value)}
                    placeholder={t("college.studentIdLabel")}
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                  />
                  <input
                    type="email"
                    value={reqCollegeEmail}
                    onChange={(e) => setReqCollegeEmail(e.target.value)}
                    placeholder={t("college.collegeEmailLabel")}
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                  />
                </div>
                <button
                  type="submit"
                  disabled={adminBusy}
                  className="w-full py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-50"
                >
                  {t("college.submitVerificationBtn")}
                </button>
              </form>
            </section>
          )}
        </div>
      )}

      {/* Admin Verification Queue */}
      {onReviewVerificationRequest && verificationRequests.length > 0 && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {t("college.adminQueueTitle", {
                count: verificationRequests.filter((r) => r.status === "pending").length,
              })}
            </h3>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {verificationRequests.map((req) => (
              <div
                key={req.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div>
                  <p className="font-bold text-slate-900 dark:text-slate-100">
                    {req.userName} · <span className="font-mono">{req.studentId}</span>
                  </p>
                  <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                    {req.collegeName} ({req.universityName}) · {req.course} {req.department} ·{" "}
                    <span className="font-mono">
                      {req.admissionYear}–{req.graduationYear}
                    </span>
                  </p>
                  {req.notes && (
                    <p className="text-slate-400 dark:text-slate-500 mt-0.5">{req.notes}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {req.status === "pending" ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onReviewVerificationRequest(req.id, "approve")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                      >
                        <Check className="w-3.5 h-3.5" />
                        {t("college.approveBtn")}
                      </button>
                      <button
                        type="button"
                        onClick={() => onReviewVerificationRequest(req.id, "reject")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-semibold"
                      >
                        <X className="w-3.5 h-3.5" />
                        {t("college.rejectBtn")}
                      </button>
                    </>
                  ) : (
                    <span
                      className={`px-2.5 py-1 rounded font-semibold uppercase text-[10px] ${
                        req.status === "approved"
                          ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                          : "bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300"
                      }`}
                    >
                      {req.status}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
