/**
 * API Client
 * All requests go through Next.js /api/proxy/* which adds auth headers.
 */

const BASE = "/api/proxy";

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || `Request failed: ${res.status}`);
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

// ── Statements ────────────────────────────────────────────────────────────────

export interface Statement {
  id: string;
  filename: string;
  bank_name: string | null;
  account_number: string | null;
  statement_month: number | null;
  statement_year: number | null;
  period_start: string | null;
  period_end: string | null;
  opening_balance: number | null;
  closing_balance: number | null;
  total_credits: number | null;
  total_debits: number | null;
  currency: string;
  parsed: boolean;
  analysis_complete: boolean;
  transaction_count: number | null;
  created_at: string;
}

export interface Transaction {
  id: string;
  statement_id: string;
  transaction_date: string;
  description: string;
  reference: string | null;
  amount: number;
  transaction_type: "debit" | "credit";
  balance_after: number | null;
  category: string | null;
  subcategory: string | null;
  merchant: string | null;
  is_recurring: boolean;
  created_at: string;
}

export interface CategoryItem {
  category: string;
  amount: number;
  count: number;
  percentage: number;
}

export interface MerchantItem {
  merchant: string;
  amount: number;
  count: number;
}

export interface Analysis {
  id: string;
  statement_id: string;
  category_breakdown: CategoryItem[] | null;
  top_merchants: MerchantItem[] | null;
  recurring_expenses: MerchantItem[] | null;
  daily_spending: { date: string; amount: number }[] | null;
  weekly_spending: { week: string; amount: number }[] | null;
  ai_summary: string | null;
  ai_insights: string[] | null;
  ai_recommendations: string[] | null;
  spending_score: number | null;
  created_at: string;
}

// Statements API
export const statementsApi = {
  list: () => request<Statement[]>("/api/v1/statements"),

  get: (id: string) => request<Statement>(`/api/v1/statements/${id}`),

  upload: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return fetch(`${BASE}/api/v1/statements`, {
      method: "POST",
      body: form,
    }).then(async (res) => {
      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: res.statusText }));
        throw new Error(err.detail || "Upload failed");
      }
      return res.json() as Promise<Statement>;
    });
  },

  delete: (id: string) =>
    request<void>(`/api/v1/statements/${id}`, { method: "DELETE" }),
};

// Transactions API
export const transactionsApi = {
  list: (params: {
    statement_id?: string;
    category?: string;
    transaction_type?: string;
    limit?: number;
    offset?: number;
  }) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null) qs.set(k, String(v));
    });
    return request<Transaction[]>(`/api/v1/transactions?${qs}`);
  },
};

// Analysis API
export const analysisApi = {
  get: (statementId: string) =>
    request<Analysis>(`/api/v1/analysis/${statementId}`),
};
