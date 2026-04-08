import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(
  amount: number | null | undefined,
  currency = "ZAR"
): string {
  if (amount === null || amount === undefined) return "—";
  return new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(amount);
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  return new Intl.DateTimeFormat("en-ZA", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(dateStr));
}

export function getMonthName(month: number): string {
  return new Intl.DateTimeFormat("en", { month: "long" }).format(
    new Date(2000, month - 1, 1)
  );
}

export const CATEGORY_COLORS: Record<string, string> = {
  "Groceries": "#22c55e",
  "Dining & Restaurants": "#f97316",
  "Fuel & Transport": "#3b82f6",
  "Utilities & Bills": "#8b5cf6",
  "Entertainment & Subscriptions": "#ec4899",
  "Healthcare & Pharmacy": "#14b8a6",
  "Shopping & Retail": "#f59e0b",
  "Insurance": "#6366f1",
  "Education": "#0ea5e9",
  "Rent & Housing": "#ef4444",
  "ATM & Cash": "#a3a3a3",
  "Transfers & Payments": "#64748b",
  "Savings & Investments": "#10b981",
  "Income & Salary": "#84cc16",
  "Fees & Charges": "#dc2626",
  "Travel & Accommodation": "#7c3aed",
  "Other": "#94a3b8",
};
