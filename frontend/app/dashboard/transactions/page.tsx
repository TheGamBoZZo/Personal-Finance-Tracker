"use client";

import { useEffect, useState } from "react";
import { Search, ArrowDownCircle, ArrowUpCircle, Filter } from "lucide-react";
import { transactionsApi, statementsApi, Transaction, Statement } from "@/lib/api";
import { formatCurrency, formatDate, CATEGORY_COLORS } from "@/lib/utils";
import { cn } from "@/lib/utils";

const CATEGORIES = [
  "All", "Groceries", "Dining & Restaurants", "Fuel & Transport",
  "Utilities & Bills", "Entertainment & Subscriptions", "Healthcare & Pharmacy",
  "Shopping & Retail", "Insurance", "ATM & Cash", "Transfers & Payments",
  "Income & Salary", "Fees & Charges", "Other",
];

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [statements, setStatements] = useState<Statement[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedStatement, setSelectedStatement] = useState("all");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [typeFilter, setTypeFilter] = useState<"all" | "debit" | "credit">("all");

  useEffect(() => {
    Promise.all([
      statementsApi.list(),
      transactionsApi.list({ limit: 500 }),
    ]).then(([stmts, txns]) => {
      setStatements(stmts);
      setTransactions(txns);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const filtered = transactions.filter((t) => {
    if (selectedStatement !== "all" && t.statement_id !== selectedStatement) return false;
    if (selectedCategory !== "All" && t.category !== selectedCategory) return false;
    if (typeFilter !== "all" && t.transaction_type !== typeFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        t.description.toLowerCase().includes(q) ||
        (t.merchant || "").toLowerCase().includes(q) ||
        (t.category || "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  // const totalShown = filtered.reduce((sum, t) => {
  //   return t.transaction_type === "debit" ? sum + t.amount : sum - t.amount;
  // }, 0);

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Transactions</h1>
        <p className="text-sm text-gray-500 mt-1">{filtered.length} transactions shown</p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-gray-100 p-4 space-y-3">
        <div className="flex gap-3 flex-wrap">
          {/* Search */}
          <div className="relative flex-1 min-w-[180px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-300" />
            <input
              type="text"
              placeholder="Search transactions…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
            />
          </div>

          {/* Statement filter */}
          <select
            value={selectedStatement}
            onChange={(e) => setSelectedStatement(e.target.value)}
            className="px-3 py-2 rounded-xl border border-gray-200 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-violet-400"
          >
            <option value="all">All statements</option>
            {statements.map((s) => (
              <option key={s.id} value={s.id}>
                {s.bank_name} — {s.statement_year}
              </option>
            ))}
          </select>

          {/* Type filter */}
          <div className="flex rounded-xl border border-gray-200 overflow-hidden text-sm">
            {(["all", "debit", "credit"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTypeFilter(t)}
                className={cn(
                  "px-3 py-2 font-medium capitalize transition",
                  typeFilter === t ? "bg-violet-600 text-white" : "text-gray-500 hover:bg-gray-50"
                )}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* Category pills */}
        <div className="flex gap-1.5 flex-wrap">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={cn(
                "px-3 py-1 rounded-full text-xs font-medium transition",
                selectedCategory === cat
                  ? "bg-violet-600 text-white"
                  : "bg-gray-100 text-gray-500 hover:bg-gray-200"
              )}
              style={selectedCategory === cat && cat !== "All" ? { backgroundColor: CATEGORY_COLORS[cat] } : undefined}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Transactions table */}
      <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
        {loading ? (
          <div className="divide-y divide-gray-50">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-6 py-4">
                <div className="w-9 h-9 rounded-xl bg-gray-100 shimmer shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3.5 w-48 rounded bg-gray-100 shimmer" />
                  <div className="h-3 w-28 rounded bg-gray-100 shimmer" />
                </div>
                <div className="h-4 w-20 rounded bg-gray-100 shimmer" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16">
            <Filter className="w-8 h-8 text-gray-200 mx-auto mb-2" />
            <p className="text-sm text-gray-400">No transactions match your filters</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {filtered.map((t) => (
              <div key={t.id} className="flex items-center gap-4 px-6 py-3.5 hover:bg-gray-50/50 transition">
                <div className={cn(
                  "w-9 h-9 rounded-xl flex items-center justify-center shrink-0",
                  t.transaction_type === "debit" ? "bg-red-50" : "bg-green-50"
                )}>
                  {t.transaction_type === "debit"
                    ? <ArrowDownCircle className="w-4 h-4 text-red-400" />
                    : <ArrowUpCircle className="w-4 h-4 text-green-400" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {t.merchant || t.description}
                  </p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs text-gray-400">{formatDate(t.transaction_date)}</span>
                    {t.category && (
                      <span
                        className="text-xs px-2 py-0.5 rounded-full font-medium"
                        style={{
                          backgroundColor: (CATEGORY_COLORS[t.category] || "#94a3b8") + "20",
                          color: CATEGORY_COLORS[t.category] || "#64748b",
                        }}
                      >
                        {t.category}
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className={cn(
                    "text-sm font-semibold",
                    t.transaction_type === "debit" ? "text-gray-900" : "text-green-600"
                  )}>
                    {t.transaction_type === "credit" ? "+" : "−"}
                    {formatCurrency(t.amount)}
                  </p>
                  {t.balance_after !== null && t.balance_after !== undefined && (
                    <p className="text-xs text-gray-400">Bal: {formatCurrency(t.balance_after)}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
