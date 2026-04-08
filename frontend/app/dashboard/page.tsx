import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import Link from "next/link";
import { Upload, TrendingUp, TrendingDown, CreditCard, Activity, ArrowRight } from "lucide-react";
import { StatCard } from "@/components/dashboard/StatCard";
import { formatCurrency, getMonthName } from "@/lib/utils";

async function getStatements(userId: string) {
  try {
    const res = await fetch(
      `${process.env.INTERNAL_API_URL}/api/v1/statements`,
      {
        headers: {
          "x-service-secret": process.env.SERVICE_SECRET || "",
          "x-user-id": userId,
        },
        cache: "no-store",
      }
    );
    if (!res.ok) return [];
    return res.json();
  } catch {
    return [];
  }
}

export default async function DashboardPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  const statements = await getStatements(session!.user.id);
  const latest = statements[0];

  const firstName = session!.user.name.split(" ")[0];

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Good {getGreeting()}, {firstName} 👋
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {statements.length === 0
              ? "Upload your first bank statement to get started"
              : `You have ${statements.length} statement${statements.length !== 1 ? "s" : ""} analysed`}
          </p>
        </div>
        <Link
          href="/dashboard/upload"
          className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-violet-600 to-indigo-600 text-white text-sm font-semibold rounded-xl hover:from-violet-700 hover:to-indigo-700 transition shadow-sm shadow-violet-200"
        >
          <Upload className="w-4 h-4" />
          Upload statement
        </Link>
      </div>

      {statements.length === 0 ? (
        /* Empty state */
        <div className="bg-white rounded-2xl border border-dashed border-gray-200 p-16 flex flex-col items-center justify-center text-center">
          <div className="w-16 h-16 rounded-2xl bg-violet-50 flex items-center justify-center mb-4">
            <Activity className="w-8 h-8 text-violet-400" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900">No statements yet</h3>
          <p className="text-sm text-gray-400 mt-1 max-w-sm">
            Upload a PDF bank statement and our AI will categorise your spending and provide insights.
          </p>
          <Link
            href="/dashboard/upload"
            className="mt-6 flex items-center gap-2 px-5 py-2.5 bg-violet-600 text-white text-sm font-semibold rounded-xl hover:bg-violet-700 transition"
          >
            <Upload className="w-4 h-4" />
            Upload your first statement
          </Link>
        </div>
      ) : (
        <>
          {/* Stat cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Total Spent"
              value={latest?.total_debits ? formatCurrency(latest.total_debits, latest.currency) : "—"}
              subtitle={latest ? `${getMonthName(latest.statement_month)} ${latest.statement_year}` : ""}
              icon={TrendingDown}
              color="red"
            />
            <StatCard
              title="Total Income"
              value={latest?.total_credits ? formatCurrency(latest.total_credits, latest.currency) : "—"}
              subtitle="Credits this month"
              icon={TrendingUp}
              color="green"
            />
            <StatCard
              title="Transactions"
              value={latest?.transaction_count ? String(latest.transaction_count) : "—"}
              subtitle="This statement"
              icon={CreditCard}
              color="violet"
            />
            <StatCard
              title="Statements"
              value={String(statements.length)}
              subtitle="Total uploaded"
              icon={Activity}
              color="blue"
            />
          </div>

          {/* Recent statements */}
          <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-50">
              <h2 className="text-sm font-semibold text-gray-900">Recent Statements</h2>
              <Link
                href="/dashboard/statements"
                className="text-xs text-violet-600 hover:underline flex items-center gap-1"
              >
                View all <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            <div className="divide-y divide-gray-50">
              {statements.slice(0, 5).map((s: any) => (
                <Link
                  key={s.id}
                  href={`/dashboard/analysis?id=${s.id}`}
                  className="flex items-center justify-between px-6 py-4 hover:bg-gray-50/50 transition group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-violet-50 flex items-center justify-center shrink-0">
                      <CreditCard className="w-4 h-4 text-violet-500" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        {s.bank_name || "Bank"} — {s.statement_month ? getMonthName(s.statement_month) : "Statement"} {s.statement_year || ""}
                      </p>
                      <p className="text-xs text-gray-400">{s.filename}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right hidden sm:block">
                      <p className="text-sm font-semibold text-gray-900">
                        {s.total_debits ? formatCurrency(s.total_debits, s.currency) : "—"}
                      </p>
                      <p className="text-xs text-gray-400">{s.transaction_count ?? "—"} transactions</p>
                    </div>
                    <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                      s.analysis_complete
                        ? "bg-green-50 text-green-600"
                        : s.parsed
                        ? "bg-amber-50 text-amber-600"
                        : "bg-gray-100 text-gray-500"
                    }`}>
                      {s.analysis_complete ? "Done" : s.parsed ? "Analysing" : "Processing"}
                    </span>
                    <ArrowRight className="w-4 h-4 text-gray-300 group-hover:text-violet-400 transition" />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  return "evening";
}
