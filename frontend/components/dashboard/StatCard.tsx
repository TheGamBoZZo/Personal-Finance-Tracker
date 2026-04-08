import { cn } from "@/lib/utils";
import { type LucideIcon } from "lucide-react";

interface StatCardProps {
  title: string;
  value: string;
  subtitle?: string;
  icon: LucideIcon;
  trend?: { value: number; label: string };
  color?: "violet" | "green" | "red" | "blue" | "orange";
  loading?: boolean;
}

const COLOR_MAP: Record<NonNullable<StatCardProps["color"]>, string> = {
  violet: "bg-violet-50 text-violet-600",
  green:  "bg-green-50 text-green-600",
  red:    "bg-red-50 text-red-600",
  blue:   "bg-blue-50 text-blue-600",
  orange: "bg-orange-50 text-orange-600",
};

export function StatCard({
  title, value, subtitle, icon: Icon, trend, color = "violet", loading,
}: StatCardProps) {
  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-gray-100 p-5 space-y-3">
        <div className="flex justify-between items-start">
          <div className="h-4 w-24 rounded bg-gray-100 shimmer" />
          <div className="h-9 w-9 rounded-xl bg-gray-100 shimmer" />
        </div>
        <div className="h-7 w-32 rounded bg-gray-100 shimmer" />
        <div className="h-3 w-20 rounded bg-gray-100 shimmer" />
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-5 hover:shadow-sm transition-shadow">
      <div className="flex items-start justify-between mb-3">
        <p className="text-sm font-medium text-gray-500">{title}</p>
        <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center shrink-0", COLOR_MAP[color])}>
          <Icon className="w-4 h-4" />
        </div>
      </div>
      <p className="text-2xl font-bold text-gray-900 tracking-tight">{value}</p>
      {subtitle && <p className="text-xs text-gray-400 mt-1">{subtitle}</p>}
      {trend && (
        <p className={cn("text-xs font-medium mt-2", trend.value >= 0 ? "text-red-500" : "text-green-500")}>
          {trend.value >= 0 ? "↑" : "↓"} {Math.abs(trend.value)}% {trend.label}
        </p>
      )}
    </div>
  );
}
