"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FileText, ArrowRight, Trash2, Upload, Loader2 } from "lucide-react";
import { statementsApi, Statement } from "@/lib/api";
import { formatCurrency, formatDate, getMonthName } from "@/lib/utils";
import { toast } from "sonner";
import {
  Dialog, DialogContent, DialogDescription,
  DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export default function StatementsPage() {
  const [statements, setStatements] = useState<Statement[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  useEffect(() => {
    statementsApi.list()
      .then(setStatements)
      .catch(() => toast.error("Failed to load statements"))
      .finally(() => setLoading(false));
  }, []);

  const handleDelete = async () => {
    if (!confirmId) return;
    setDeleting(confirmId);
    try {
      await statementsApi.delete(confirmId);
      setStatements((prev) => prev.filter((s) => s.id !== confirmId));
      toast.success("Statement deleted");
    } catch {
      toast.error("Failed to delete statement");
    } finally {
      setDeleting(null);
      setConfirmId(null);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Statements</h1>
          <p className="text-sm text-gray-500 mt-1">
            {loading ? "Loading…" : `${statements.length} statement${statements.length !== 1 ? "s" : ""} uploaded`}
          </p>
        </div>
        <Link
          href="/dashboard/upload"
          className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-violet-600 to-indigo-600 text-white text-sm font-semibold rounded-xl hover:from-violet-700 hover:to-indigo-700 transition shadow-sm shadow-violet-200"
        >
          <Upload className="w-4 h-4" />
          Upload new
        </Link>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-gray-100 divide-y divide-gray-50">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 px-6 py-4">
              <div className="w-9 h-9 rounded-xl bg-gray-100 shimmer shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-48 rounded bg-gray-100 shimmer" />
                <div className="h-3 w-32 rounded bg-gray-100 shimmer" />
              </div>
              <div className="h-4 w-20 rounded bg-gray-100 shimmer" />
            </div>
          ))}
        </div>
      ) : statements.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-gray-200 p-16 text-center">
          <FileText className="w-12 h-12 text-gray-200 mx-auto mb-3" />
          <p className="text-sm font-medium text-gray-500">No statements uploaded yet</p>
          <Link href="/dashboard/upload" className="text-xs text-violet-600 hover:underline mt-1 inline-block">
            Upload your first statement →
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-50">
                <th className="text-left text-xs font-semibold text-gray-400 uppercase tracking-wide px-6 py-3">Statement</th>
                <th className="text-left text-xs font-semibold text-gray-400 uppercase tracking-wide px-4 py-3 hidden md:table-cell">Period</th>
                <th className="text-right text-xs font-semibold text-gray-400 uppercase tracking-wide px-4 py-3 hidden sm:table-cell">Spent</th>
                <th className="text-right text-xs font-semibold text-gray-400 uppercase tracking-wide px-4 py-3 hidden lg:table-cell">Txns</th>
                <th className="text-center text-xs font-semibold text-gray-400 uppercase tracking-wide px-4 py-3">Status</th>
                <th className="px-6 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {statements.map((s) => (
                <tr key={s.id} className="hover:bg-gray-50/50 transition group">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-violet-50 flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4 text-violet-500" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-gray-900 truncate max-w-[180px]">
                          {s.bank_name ?? "Bank"} — {s.statement_month ? getMonthName(s.statement_month) : "Statement"} {s.statement_year ?? ""}
                        </p>
                        <p className="text-xs text-gray-400 truncate max-w-[180px]">{s.filename}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4 text-gray-500 hidden md:table-cell text-xs">
                    {s.period_start && s.period_end
                      ? `${formatDate(s.period_start)} – ${formatDate(s.period_end)}`
                      : "—"}
                  </td>
                  <td className="px-4 py-4 text-right font-semibold text-gray-900 hidden sm:table-cell">
                    {s.total_debits ? formatCurrency(s.total_debits, s.currency) : "—"}
                  </td>
                  <td className="px-4 py-4 text-right text-gray-500 hidden lg:table-cell">
                    {s.transaction_count ?? "—"}
                  </td>
                  <td className="px-4 py-4 text-center">
                    <span className={`inline-flex text-xs px-2.5 py-1 rounded-full font-medium ${
                      s.analysis_complete
                        ? "bg-green-50 text-green-600"
                        : s.parsed
                        ? "bg-amber-50 text-amber-600"
                        : "bg-gray-100 text-gray-500"
                    }`}>
                      {s.analysis_complete ? "Complete" : s.parsed ? "Analysing" : "Processing"}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => setConfirmId(s.id)}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-gray-300 hover:text-red-400 hover:bg-red-50 transition opacity-0 group-hover:opacity-100"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <Link
                        href={`/dashboard/analysis?id=${s.id}`}
                        className="flex items-center gap-1 text-xs text-violet-600 hover:underline"
                      >
                        View <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Delete confirmation dialog */}
      <Dialog open={!!confirmId} onOpenChange={(open) => !open && setConfirmId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete statement?</DialogTitle>
            <DialogDescription>
              This will permanently delete the statement and all its transactions and analysis. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmId(null)} disabled={!!deleting}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={!!deleting}
              className="bg-red-600 hover:bg-red-700"
            >
              {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
