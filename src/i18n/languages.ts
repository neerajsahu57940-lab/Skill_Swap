export type TextDirection = "ltr" | "rtl";

export interface SupportedLanguage {
  code: string;
  nativeName: string;
  englishName: string;
  dir: TextDirection;
  localeTag: string;
}

export const LANGUAGE_STORAGE_KEY = "skillswap_language";

export const SUPPORTED_LANGUAGES: SupportedLanguage[] = [
  { code: "en", nativeName: "English", englishName: "English", dir: "ltr", localeTag: "en-IN" },
  { code: "hi", nativeName: "हिन्दी", englishName: "Hindi", dir: "ltr", localeTag: "hi-IN" },
  { code: "mr", nativeName: "मराठी", englishName: "Marathi", dir: "ltr", localeTag: "mr-IN" },
  { code: "bn", nativeName: "বাংলা", englishName: "Bengali", dir: "ltr", localeTag: "bn-IN" },
  { code: "ta", nativeName: "தமிழ்", englishName: "Tamil", dir: "ltr", localeTag: "ta-IN" },
  { code: "te", nativeName: "తెలుగు", englishName: "Telugu", dir: "ltr", localeTag: "te-IN" },
  { code: "gu", nativeName: "ગુજરાતી", englishName: "Gujarati", dir: "ltr", localeTag: "gu-IN" },
  { code: "kn", nativeName: "ಕನ್ನಡ", englishName: "Kannada", dir: "ltr", localeTag: "kn-IN" },
  { code: "ml", nativeName: "മലയാളം", englishName: "Malayalam", dir: "ltr", localeTag: "ml-IN" },
  { code: "pa", nativeName: "ਪੰਜਾਬੀ", englishName: "Punjabi", dir: "ltr", localeTag: "pa-IN" },
  { code: "or", nativeName: "ଓଡ଼ିଆ", englishName: "Odia", dir: "ltr", localeTag: "or-IN" },
  { code: "as", nativeName: "অসমীয়া", englishName: "Assamese", dir: "ltr", localeTag: "as-IN" },
  { code: "ur", nativeName: "اردو", englishName: "Urdu", dir: "rtl", localeTag: "ur-IN" },
  { code: "sa", nativeName: "संस्कृतम्", englishName: "Sanskrit", dir: "ltr", localeTag: "sa-IN" },
  { code: "ks", nativeName: "کٲشُر", englishName: "Kashmiri", dir: "rtl", localeTag: "ks-IN" },
  { code: "kok", nativeName: "कोंकणी", englishName: "Konkani", dir: "ltr", localeTag: "kok-IN" },
  { code: "mni", nativeName: "মৈতৈলোন্", englishName: "Manipuri", dir: "ltr", localeTag: "mni-IN" },
  { code: "ne", nativeName: "नेपाली", englishName: "Nepali", dir: "ltr", localeTag: "ne-NP" },
  { code: "sd", nativeName: "سنڌي", englishName: "Sindhi", dir: "rtl", localeTag: "sd-IN" },
  { code: "doi", nativeName: "डोगरी", englishName: "Dogri", dir: "ltr", localeTag: "doi-IN" },
  { code: "mai", nativeName: "मैथिली", englishName: "Maithili", dir: "ltr", localeTag: "mai-IN" },
  { code: "sat", nativeName: "ᱥᱟᱱᱛᱟᱲᱤ", englishName: "Santali", dir: "ltr", localeTag: "sat-IN" },
  { code: "brx", nativeName: "बड़ो", englishName: "Bodo", dir: "ltr", localeTag: "brx-IN" },
];

export const SUPPORTED_CODE_SET = new Set(SUPPORTED_LANGUAGES.map((l) => l.code));

export function getLanguageMeta(code: string): SupportedLanguage {
  const base = normalizeLanguageCode(code);
  return SUPPORTED_LANGUAGES.find((l) => l.code === base) ?? SUPPORTED_LANGUAGES[0];
}

export function normalizeLanguageCode(raw?: string | null): string {
  if (!raw) return "en";
  const cleaned = raw.trim().toLowerCase().replace(/_/g, "-");
  if (SUPPORTED_CODE_SET.has(cleaned)) return cleaned;
  const primary = cleaned.split("-")[0];
  if (primary === "ory") return "or";
  if (primary === "pan") return "pa";
  if (primary === "asm") return "as";
  if (primary === "mar") return "mr";
  if (primary === "hin") return "hi";
  if (primary === "ben") return "bn";
  if (primary === "tam") return "ta";
  if (primary === "tel") return "te";
  if (primary === "guj") return "gu";
  if (primary === "kan") return "kn";
  if (primary === "mal") return "ml";
  if (primary === "urd") return "ur";
  if (primary === "san") return "sa";
  if (primary === "kas") return "ks";
  if (primary === "nep") return "ne";
  if (primary === "snd") return "sd";
  if (SUPPORTED_CODE_SET.has(primary)) return primary;
  return "en";
}

export function detectBrowserLanguage(
  navigatorLanguages?: readonly string[] | null,
  navigatorLanguage?: string | null
): string {
  const candidates: string[] = [];
  if (Array.isArray(navigatorLanguages)) {
    candidates.push(...navigatorLanguages);
  }
  if (navigatorLanguage) {
    candidates.push(navigatorLanguage);
  }

  for (const tag of candidates) {
    const cleaned = tag.trim().toLowerCase().replace(/_/g, "-");
    if (SUPPORTED_CODE_SET.has(cleaned)) return cleaned;
    const primary = cleaned.split("-")[0];
    if (SUPPORTED_CODE_SET.has(primary)) return primary;
  }

  return "en";
}
