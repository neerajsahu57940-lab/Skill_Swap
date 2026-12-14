import { useMemo, useState } from "react";
import { CheckCircle2, Download } from "lucide-react";
import { useTranslation } from "react-i18next";
import type {
  LedgerTransaction,
  TransactionType,
  UserProfile,
  WalletSummary,
} from "../types/skillswap";
import { exportTransactionsCsv, formatDateTime, formatNumber } from "../lib/format";

interface WalletViewProps {
  currentUser: UserProfile;
  wallet: WalletSummary;
  transactions: LedgerTransaction[];
  onExportCsv: () => void;
}

export function WalletView({
  currentUser,
  wallet,
  transactions,
  onExportCsv,
}: WalletViewProps) {
  const { t, i18n } = useTranslation();
  const loc = i18n.language;
  const [typeFilter, setTypeFilter] = useState<"All" | TransactionType>("All");

  const filteredTx = useMemo(() => {
    if (typeFilter === "All") return transactions;
    return transactions.filter((tx) => tx.type === typeFilter);
  }, [transactions, typeFilter]);

  const nonSignupDelta = transactions
    .filter((tx) => tx.type !== "Signup Bonus")
    .reduce((sum, tx) => sum + tx.amount, 0);

  function handleDownloadCsv() {
    exportTransactionsCsv(transactions, currentUser.name);
    onExportCsv();
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t("wallet.title")}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {t("wallet.subtitle", { initial: wallet.initialCredits })}
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadCsv}
          disabled={transactions.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" />
          {t("wallet.exportCsv")}
        </button>
      </div>

      {/* Wallet KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("wallet.currentBalance")}
          </p>
          <p className="mt-1.5 text-3xl font-bold font-mono text-indigo-600 dark:text-indigo-400 tabular-nums">
            {formatNumber(wallet.balance, loc)} {t("common.cr")}
          </p>
          <p className="mt-2 text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5 tabular-nums">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            {t("wallet.ledgerEquation", {
              initial: wallet.initialCredits,
              net: nonSignupDelta >= 0 ? `+${nonSignupDelta}` : nonSignupDelta,
            })}
          </p>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("wallet.totalEarned")}
          </p>
          <p className="mt-1.5 text-3xl font-bold font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
            +{formatNumber(wallet.totalEarned, loc)} {t("common.cr")}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {t("wallet.earnedHint")}
          </p>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("wallet.totalSpent")}
          </p>
          <p className="mt-1.5 text-3xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums">
            {formatNumber(wallet.totalSpent, loc)} {t("common.cr")}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {t("wallet.spentHint")}
          </p>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("wallet.totalRefunded")}
          </p>
          <p className="mt-1.5 text-3xl font-bold font-mono text-amber-700 dark:text-amber-400 tabular-nums">
            +{formatNumber(wallet.totalRefunded, loc)} {t("common.cr")}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {t("wallet.refundHint")}
          </p>
        </div>
      </div>

      {/* Ledger Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            {t("wallet.txHistory", { count: filteredTx.length })}
          </h2>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              ["All", "Signup Bonus", "Booking Deduction", "Refund", "Mentor Earning"] as const
            ).map((tp) => (
              <button
                key={tp}
                type="button"
                onClick={() => setTypeFilter(tp)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  typeFilter === tp
                    ? "bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                {tp === "All" ? t("common.all") : t(`txTypes.${tp}`, { defaultValue: tp })}
              </button>
            ))}
          </div>
        </div>

        {filteredTx.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            {t("wallet.noTx")}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/40">
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">{t("wallet.colTxId")}</th>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">
                    {t("wallet.colDateTime")}
                  </th>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">{t("wallet.colType")}</th>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">
                    {t("wallet.colSession")}
                  </th>
                  <th className="py-3 px-4 font-semibold">{t("wallet.colDesc")}</th>
                  <th className="py-3 px-4 font-semibold text-end whitespace-nowrap">
                    {t("wallet.colAmount")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredTx.map((tx) => {
                  const isPositive = tx.amount > 0;
                  return (
                    <tr
                      key={tx.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap tabular-nums">
                        {tx.id}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                        {formatDateTime(tx.createdAt, loc)}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                        <span
                          className={
                            tx.type === "Mentor Earning"
                              ? "text-emerald-700 dark:text-emerald-400"
                              : tx.type === "Signup Bonus"
                                ? "text-indigo-700 dark:text-indigo-400"
                                : tx.type === "Refund"
                                  ? "text-amber-700 dark:text-amber-400"
                                  : "text-slate-700 dark:text-slate-300"
                          }
                        >
                          {t(`txTypes.${tx.type}`, { defaultValue: tx.type })}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                        {tx.bookingId ?? "—"}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 min-w-[220px]">
                        {tx.description}
                      </td>
                      <td
                        className={`py-3 px-4 text-end font-mono text-sm font-semibold whitespace-nowrap tabular-nums ${
                          isPositive
                            ? "text-emerald-700 dark:text-emerald-400"
                            : tx.amount < 0
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        {isPositive ? `+${tx.amount}` : tx.amount} {t("common.cr")}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
