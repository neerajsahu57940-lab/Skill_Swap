import i18n from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { initReactI18next } from "react-i18next";
import {
  LANGUAGE_STORAGE_KEY,
  SUPPORTED_CODE_SET,
  detectBrowserLanguage,
  getLanguageMeta,
  normalizeLanguageCode,
} from "./languages";
import { en } from "./locales/en";
import { hi, mr, bn, ta, te, gu } from "./locales/group1";
import { kn, ml, pa, or, as, ur } from "./locales/group2";
import { sa, ks, kok, mni, ne, sd } from "./locales/group3";
import { doi, mai, sat, brx } from "./locales/group4";
import { mrTail, bnTail, taTail, teTail, guTail } from "./locales/regional_modules";
import { knTail, mlTail, paTail, orTail, asTail } from "./locales/regional_modules_2";

const resources = {
  en: { translation: en },
  hi: { translation: hi },
  mr: { translation: { ...mr, ...mrTail } },
  bn: { translation: { ...bn, ...bnTail } },
  ta: { translation: { ...ta, ...taTail } },
  te: { translation: { ...te, ...teTail } },
  gu: { translation: { ...gu, ...guTail } },
  kn: { translation: { ...kn, ...knTail } },
  ml: { translation: { ...ml, ...mlTail } },
  pa: { translation: { ...pa, ...paTail } },
  or: { translation: { ...or, ...orTail } },
  as: { translation: { ...as, ...asTail } },
  ur: { translation: ur },
  sa: { translation: sa },
  ks: { translation: ks },
  kok: { translation: kok },
  mni: { translation: mni },
  ne: { translation: ne },
  sd: { translation: sd },
  doi: { translation: doi },
  mai: { translation: mai },
  sat: { translation: sat },
  brx: { translation: brx },
};

const languageDetector = new LanguageDetector();
languageDetector.addDetector({
  name: "skillswapNavigator",
  lookup() {
    if (typeof navigator === "undefined") return "en";
    return detectBrowserLanguage(navigator.languages, navigator.language);
  },
});

languageDetector.addDetector({
  name: "skillswapStorage",
  lookup() {
    if (typeof window === "undefined") return undefined;
    try {
      const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (stored) {
        const normalized = normalizeLanguageCode(stored);
        if (SUPPORTED_CODE_SET.has(normalized)) return normalized;
      }
    } catch {
      // Ignore storage access errors
    }
    return undefined;
  },
  cacheUserLanguage(lng: string) {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, normalizeLanguageCode(lng));
    } catch {
      // Ignore storage access errors
    }
  },
});

export function applyDocumentLanguageAttributes(lng: string) {
  if (typeof document === "undefined") return;
  const meta = getLanguageMeta(lng);
  document.documentElement.lang = meta.code;
  document.documentElement.dir = meta.dir;
}

if (!i18n.isInitialized) {
  i18n
    .use(languageDetector)
    .use(initReactI18next)
    .init({
      resources,
      fallbackLng: "en",
      supportedLngs: Array.from(SUPPORTED_CODE_SET),
      nonExplicitSupportedLngs: true,
      load: "languageOnly",
      detection: {
        order: ["skillswapStorage", "skillswapNavigator"],
        caches: [],
        convertDetectedLanguage: (lng: string) => normalizeLanguageCode(lng),
      },
      interpolation: {
        escapeValue: false,
      },
      react: {
        useSuspense: false,
      },
    });
}

applyDocumentLanguageAttributes(i18n.language || "en");

i18n.on("languageChanged", (lng) => {
  applyDocumentLanguageAttributes(lng);
});

export function setManualLanguage(code: string) {
  const normalized = normalizeLanguageCode(code);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, normalized);
    } catch {
      // Ignore storage errors
    }
  }
  return i18n.changeLanguage(normalized);
}

export default i18n;
