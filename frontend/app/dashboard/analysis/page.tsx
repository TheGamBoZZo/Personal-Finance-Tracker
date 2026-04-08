"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  Loader2, AlertCircle, RefreshCw, Lightbulb,
  Target, TrendingDown, TrendingUp, Repeat, Store,
} from "lucide-react";
import { statementsApi, analysisApi, Statement, Analysis } from "@/lib/api";
import { formatCurrency, formatDate, getMonthName, CATEGORY_COLORS } from "@/lib/utils";
import { CategoryChart } from "@/components/dashboard/CategoryChart";
import { DailySpendingChart } from "@/components/dashboard/DailySpendingChart";
import { SpendingScore } from "@/components/dashboard/SpendingScore";
import { StatCard } from "@/components/dashboard/StatCard";

function AnalysisInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const statementId = searchParams.get("id");

  const [statements, setStatements] = useState<Statement[]>([]);
  const [selected, setSelected] = useState<Statement | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    statementsApi.list().then((list) => {
      setStatements(list);
      const target = statementId
        ? list.find((s) => s.id === statementId) ?? list[0]
        : list[0];
      if (target) setSelected(target);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [statementId]);

  useEffect(() => {
    if (!selected?.analysis_complete) { setAnalysis(null); return; }
    setAnalysisLoading(true);
    setError("");
    analysisApi.get(selected.id)
      .then(setAnalysis)
      .catch((e: Error) => setError(e.message))
      .finally(() => setAnalysisLoading(false));
  }, [selected]);

  const handleSelect = (s: Statement) => {
    setSelected(s);
    router.push(`/dashboard/analysis?id=${s.id}`, { scroll: false });
  };

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <Loader2 className="w-6 h-6 animate-spin text-violet-500" />
    </div>
  );

  if (statements.length === 0) return (
    <div className="max-w-md mx-auto text-center py-20">
      <AlertCircle className="w-10 h-10 text-gray-300 mx-auto mb-3" />
      <h2 className="text-lg font-semibold text-gray-900">No statements found</h2>
      <p className="text-sm text-gray-400 mt-1">Upload a statement to see analysis</p>
      <a href="/dashboard/upload" className="mt-4 inline-block text-sm text-violet-600 hover:underline">Upload now →</a>
    </div>
  );

  return (
    <div className="max-w-6xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Analysis</h1>
          <p className="text-sm text-gray-500 mt-0.5">AI-powered spending breakdown</p>
        </div>
        <select
          className="px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-violet-400 bg-white"
          value={selected?.id ?? ""}
          onChange={(e) => { const s = statements.find((s) => s.id === e.target.value); if (s) handleSelect(s); }}
        >
          {statements.map((s) => (
            <option key={s.id} value={s.id}>
              {s.bank_name ?? "Bank"} — {s.statement_month ? getMonthName(s.statement_month) : "Statement"} {s.statement_year ?? ""}
            </option>
          ))}
        </select>
      </div>

      {selected && !selected.analysis_complete && (
        <div className="bg-amber-50 border border-amber-100 rounded-2xl p-6 flex items-center gap-4">
          <Loader2 className="w-6 h-6 text-amber-500 animate-spin shrink-0" />
          <div>
            <p className="text-sm font-semibold text-amber-900">{selected.parsed ? "Generating AI analysis…" : "Parsing PDF…"}</p>
            <p className="text-xs text-amber-600 mt-0.5">This usually takes 30–60 seconds. Refresh to check progress.</p>
          </div>
          <button onClick={() => window.location.reload()} className="ml-auto flex items-center gap-1.5 text-xs text-amber-700 hover:underline">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      )}

      {analysisLoading && <div className="flex items-center justify-center h-48"><Loader2 className="w-6 h-6 animate-spin text-violet-400" /></div>}
      {error && <div className="bg-red-50 border border-red-100 rounded-xl p-4 text-sm text-red-700 flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" /> {error}</div>}

      {analysis && selected && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard title="Total Spent" value={formatCurrency(selected.total_debits, selected.currency)} subtitle={`${selected.transaction_count ?? "—"} transactions`} icon={TrendingDown} color="red" />
            <StatCard title="Total Income" value={formatCurrency(selected.total_credits, selected.currency)} subtitle="Credits received" icon={TrendingUp} color="green" />
            <StatCard title="Opening Balance" value={formatCurrency(selected.opening_balance, selected.currency)} subtitle={selected.period_start ? formatDate(selected.period_start) : ""} icon={TrendingUp} color="blue" />
            <StatCard title="Closing Balance" value={formatCurrency(selected.closing_balance, selected.currency)} subtitle={selected.period_end ? formatDate(selected.period_end) : ""} icon={TrendingDown} color="violet" />
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            <div className="bg-white rounded-2xl border border-gray-100 p-5">
              <h3 className="text-sm font-semibold text-gray-900 mb-4">Financial Health</h3>
              <SpendingScore score={analysis.spending_score} />
            </div>
            <div className="bg-white rounded-2xl border border-gray-100 p-5 lg:col-span-2">
              <h3 className="text-sm font-semibold text-gray-900 mb-1">Spending by Category</h3>
              <p className="text-xs text-gray-400 mb-4">Where your money went this month</p>
              {analysis.category_breakdown?.length ? (
                <CategoryChart data={analysis.category_breakdown} currency={selected.currency} />
              ) : <p className="text-sm text-gray-400 text-center py-10">No category data</p>}
            </div>
          </div>

          <div className="grid lg:grid-cols-5 gap-6">
            <div className="bg-white rounded-2xl border border-gray-100 p-5 lg:col-span-3">
              <h3 className="text-sm font-semibold text-gray-900 mb-1">Daily Spending</h3>
              <p className="text-xs text-gray-400 mb-4">Day-by-day expenditure pattern</p>
              {analysis.daily_spending?.length ? (
                <DailySpendingChart data={analysis.daily_spending} currency={selected.currency} />
              ) : <p className="text-sm text-gray-400 text-center py-10">No daily data</p>}
            </div>
            <div className="bg-white rounded-2xl border border-gray-100 p-5 lg:col-span-2">
              <h3 className="text-sm font-semibold text-gray-900 mb-4">Category Breakdown</h3>
              <div className="space-y-3 overflow-y-auto max-h-52">
                {(analysis.category_breakdown ?? []).map((cat) => (
                  <div key={cat.category}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: CATEGORY_COLORS[cat.category] ?? "#94a3b8" }} />
                        <span className="font-medium text-gray-700 truncate max-w-[120px]">{cat.category}</span>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-semibold text-gray-900">{formatCurrency(cat.amount, selected.currency)}</span>
                        <span className="text-gray-400 ml-1">({cat.percentage}%)</span>
                      </div>
                    </div>
                    <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                      <div className="h-full rounded-full transition-all duration-700" style={{ width: `${cat.percentage}%`, backgroundColor: CATEGORY_COLORS[cat.category] ?? "#94a3b8" }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-gray-100 p-5">
              <div className="flex items-center gap-2 mb-4"><Store className="w-4 h-4 text-violet-500" /><h3 className="text-sm font-semibold text-gray-900">Top Merchants</h3></div>
              <div className="space-y-2.5">
                {(analysis.top_merchants ?? []).slice(0, 6).map((m, i) => (
                  <div key={m.merchant} className="flex items-center justify-between">
                    <div className="flex items-center gap-3"><span className="text-xs font-mono text-gray-300 w-4">{i + 1}</span><span className="text-sm text-gray-700 truncate max-w-[160px]">{m.merchant}</span></div>
                    <div className="text-right shrink-0"><span className="text-sm font-semibold text-gray-900">{formatCurrency(m.amount, selected.currency)}</span><span className="text-xs text-gray-400 ml-1.5">{m.count}×</span></div>
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-gray-100 p-5">
              <div className="flex items-center gap-2 mb-4"><Repeat className="w-4 h-4 text-violet-500" /><h3 className="text-sm font-semibold text-gray-900">Recurring Expenses</h3></div>
              {!analysis.recurring_expenses?.length
                ? <p className="text-sm text-gray-400 text-center py-6">No recurring expenses detected</p>
                : <div className="space-y-2.5">
                  {(analysis.recurring_expenses ?? []).slice(0, 6).map((r) => (
                    <div key={r.merchant} className="flex items-center justify-between">
                      <span className="text-sm text-gray-700 truncate max-w-[140px]">{r.merchant}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs bg-violet-50 text-violet-600 px-2 py-0.5 rounded-full">{r.count}× monthly</span>
                        <span className="text-sm font-semibold text-gray-900">{formatCurrency(r.amount, selected.currency)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              }
            </div>
          </div>

          {analysis.ai_summary && (
            <div className="bg-gradient-to-br from-violet-50 to-indigo-50 border border-violet-100 rounded-2xl p-6">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-5 h-5 rounded-lg bg-violet-600 flex items-center justify-center"><span className="text-white text-[10px] font-bold">AI</span></div>
                <h3 className="text-sm font-semibold text-violet-900">AI Summary</h3>
              </div>
              <p className="text-sm text-violet-800 leading-relaxed">{analysis.ai_summary}</p>
            </div>
          )}

          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-gray-100 p-5">
              <div className="flex items-center gap-2 mb-4"><Lightbulb className="w-4 h-4 text-amber-500" /><h3 className="text-sm font-semibold text-gray-900">Key Insights</h3></div>
              <ul className="space-y-3">
                {(analysis.ai_insights ?? []).map((insight, i) => (
                  <li key={i} className="flex gap-3 text-sm text-gray-700">
                    <span className="w-5 h-5 rounded-full bg-amber-50 text-amber-600 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">{i + 1}</span>
                    {insight}
                  </li>
                ))}
              </ul>
            </div>
            <div className="bg-white rounded-2xl border border-gray-100 p-5">
              <div className="flex items-center gap-2 mb-4"><Target className="w-4 h-4 text-green-500" /><h3 className="text-sm font-semibold text-gray-900">Recommendations</h3></div>
              <ul className="space-y-3">
                {(analysis.ai_recommendations ?? []).map((rec, i) => (
                  <li key={i} className="flex gap-3 text-sm text-gray-700">
                    <span className="text-green-500 shrink-0 mt-0.5">✓</span>{rec}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default function AnalysisPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center h-64"><Loader2 className="w-6 h-6 animate-spin text-violet-500" /></div>}>
      <AnalysisInner />
    </Suspense>
  );
}
