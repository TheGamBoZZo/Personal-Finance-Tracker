"use client";

import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import { CategoryItem } from "@/lib/api";
import { CATEGORY_COLORS, formatCurrency } from "@/lib/utils";

interface Props {
  data: CategoryItem[];
  currency?: string;
}

const CustomTooltip = ({ active, payload, currency }: any) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="bg-white border border-gray-100 rounded-xl p-3 shadow-lg text-sm">
      <p className="font-semibold text-gray-900">{d.category}</p>
      <p className="text-gray-500">{formatCurrency(d.amount, currency)}</p>
      <p className="text-gray-400 text-xs">{d.count} transactions · {d.percentage}%</p>
    </div>
  );
};

export function CategoryChart({ data, currency = "ZAR" }: Props) {
  const top = data.slice(0, 8);

  return (
    <ResponsiveContainer width="100%" height={280}>
      <PieChart>
        <Pie
          data={top}
          cx="50%"
          cy="45%"
          innerRadius={65}
          outerRadius={100}
          paddingAngle={2}
          dataKey="amount"
          nameKey="category"
        >
          {top.map((entry) => (
            <Cell
              key={entry.category}
              fill={CATEGORY_COLORS[entry.category] || "#94a3b8"}
            />
          ))}
        </Pie>
        <Tooltip content={<CustomTooltip currency={currency} />} />
        <Legend
          formatter={(value) => (
            <span className="text-xs text-gray-600">{value}</span>
          )}
          iconType="circle"
          iconSize={8}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}
