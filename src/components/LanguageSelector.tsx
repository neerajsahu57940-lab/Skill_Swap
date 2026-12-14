import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown, Globe, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  SUPPORTED_LANGUAGES,
  type SupportedLanguage,
  getLanguageMeta,
} from "../i18n/languages";
import { setManualLanguage } from "../i18n";

interface LanguageSelectorProps {
  compact?: boolean;
  align?: "start" | "end";
  onLanguageChange?: (language: SupportedLanguage) => void;
}

export function LanguageSelector({
  compact = false,
  align = "end",
  onLanguageChange,
}: LanguageSelectorProps) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const currentLang = useMemo(
    () => getLanguageMeta(i18n.language || "en"),
    [i18n.language]
  );

  const filteredLanguages = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SUPPORTED_LANGUAGES;
    return SUPPORTED_LANGUAGES.filter(
      (lang) =>
        lang.nativeName.toLowerCase().includes(q) ||
        lang.englishName.toLowerCase().includes(q) ||
        lang.code.toLowerCase().includes(q)
    );
  }, [query]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  useEffect(() => {
    if (open) {
      setQuery("");
      const timer = window.setTimeout(() => {
        searchRef.current?.focus();
      }, 40);
      return () => window.clearTimeout(timer);
    }
  }, [open]);

  const handleSelect = async (lang: SupportedLanguage) => {
    setOpen(false);
    if (lang.code === currentLang.code) return;
    await setManualLanguage(lang.code);
    onLanguageChange?.(lang);
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t("nav.selectLanguage")}
        data-testid="language-selector-trigger"
        className={`flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors ${
          compact ? "px-2 py-1.5 text-xs" : "px-2.5 py-1.5 text-xs font-medium"
        }`}
      >
        <Globe className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
        <span className="max-w-[84px] truncate font-medium">{currentLang.nativeName}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            role="listbox"
            aria-label={t("nav.selectLanguage")}
            className={`absolute ${
              align === "start" ? "start-0" : "end-0"
            } mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg z-50 overflow-hidden`}
          >
            <div className="p-2.5 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between px-1 pb-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t("nav.selectLanguage")} ({SUPPORTED_LANGUAGES.length})
                </span>
                <span className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400">
                  {currentLang.code.toUpperCase()}
                </span>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t("nav.searchLanguage")}
                  data-testid="language-search-input"
                  className="w-full ps-8 pe-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>
            </div>

            <div className="max-h-72 overflow-y-auto py-1 divide-y divide-slate-100/60 dark:divide-slate-800/60">
              {filteredLanguages.length === 0 ? (
                <div className="px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  {t("nav.noLanguageFound")}
                </div>
              ) : (
                filteredLanguages.map((lang) => {
                  const selected = lang.code === currentLang.code;
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      data-testid={`lang-option-${lang.code}`}
                      onClick={() => handleSelect(lang)}
                      className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-start text-xs transition-colors ${
                        selected
                          ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 font-semibold"
                          : "text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70"
                      }`}
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <span
                          dir={lang.dir}
                          className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate"
                        >
                          {lang.nativeName}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {lang.englishName}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {lang.dir === "rtl" && (
                          <span className="text-[10px] font-mono uppercase text-slate-400 dark:text-slate-500">
                            RTL
                          </span>
                        )}
                        {selected && (
                          <Check className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
