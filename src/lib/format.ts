import type { TFunction } from "i18next";
import i18n from "../i18n";
import { getLanguageMeta } from "../i18n/languages";
import type { LedgerTransaction } from "../types/skillswap";
import { ApiError } from "./api";

function getActiveLocale(explicitLocale?: string): string {
  const code = explicitLocale || i18n.language || "en";
  return getLanguageMeta(code).localeTag;
}

export function formatShortDate(iso: string, locale?: string): string {
  const loc = getActiveLocale(locale);
  try {
    return new Date(iso).toLocaleDateString(loc, {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  } catch {
    return new Date(iso).toLocaleDateString("en-IN", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  }
}

export function formatFullDate(iso: string, locale?: string): string {
  const loc = getActiveLocale(locale);
  try {
    return new Date(iso).toLocaleDateString(loc, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return new Date(iso).toLocaleDateString("en-IN", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }
}

export function formatTime(iso: string, locale?: string): string {
  const loc = getActiveLocale(locale);
  try {
    return new Date(iso).toLocaleTimeString(loc, {
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return new Date(iso).toLocaleTimeString("en-IN", {
      hour: "numeric",
      minute: "2-digit",
    });
  }
}

export function formatDateTime(iso: string, locale?: string): string {
  return `${formatShortDate(iso, locale)} · ${formatTime(iso, locale)}`;
}

export function formatNumber(value: number, locale?: string): string {
  const loc = getActiveLocale(locale);
  try {
    return new Intl.NumberFormat(loc).format(value);
  } catch {
    return String(value);
  }
}

export function getDayKey(iso: string): string {
  const d = new Date(iso);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function hoursUntilStart(startIso: string): number {
  return (new Date(startIso).getTime() - Date.now()) / (1000 * 60 * 60);
}

export function formatRelativeTime(iso: string, locale?: string): string {
  const diffSec = Math.round((new Date(iso).getTime() - Date.now()) / 1000);
  const loc = getActiveLocale(locale);
  try {
    const rtf = new Intl.RelativeTimeFormat(loc, { numeric: "auto", style: "short" });
    if (Math.abs(diffSec) < 60) return rtf.format(0, "second");
    const mins = Math.round(diffSec / 60);
    if (Math.abs(mins) < 60) return rtf.format(mins, "minute");
    const hrs = Math.round(mins / 60);
    if (Math.abs(hrs) < 24) return rtf.format(hrs, "hour");
    const days = Math.round(hrs / 24);
    return rtf.format(days, "day");
  } catch {
    const absSec = Math.abs(diffSec);
    if (absSec < 60) return "just now";
    const mins = Math.round(absSec / 60);
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.round(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.round(hrs / 24);
    return `${days}d ago`;
  }
}

export function translateError(err: unknown, t: TFunction): string {
  if (err instanceof ApiError && err.code) {
    const key = `errors.${err.code}`;
    const translated = err.params ? t(key, { ...err.params }) : t(key);
    if (translated && translated !== key) {
      return translated;
    }
  }
  return err instanceof Error ? err.message : t("common.loading");
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportTransactionsCsv(
  transactions: LedgerTransaction[],
  memberName: string
): void {
  const headers = [
    "Transaction ID",
    "Date",
    "Type",
    "Amount (Credits)",
    "Related Session / Booking ID",
    "Skill Offer",
    "Description",
  ];

  const rows = transactions.map((tx) => [
    escapeCsvCell(tx.id),
    escapeCsvCell(new Date(tx.createdAt).toISOString()),
    escapeCsvCell(tx.type),
    escapeCsvCell(tx.amount > 0 ? `+${tx.amount}` : String(tx.amount)),
    escapeCsvCell(tx.bookingId ?? "—"),
    escapeCsvCell(tx.offerTitle ?? "—"),
    escapeCsvCell(tx.description),
  ]);

  const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const safeName = memberName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  link.href = url;
  link.download = `skillswap-ledger-${safeName}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
