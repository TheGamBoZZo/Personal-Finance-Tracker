"use client";

interface SpendingScoreProps {
  score: number | null;
}

function getScoreColor(score: number) {
  if (score >= 75) return { stroke: "#22c55e", text: "text-green-600", label: "Healthy" };
  if (score >= 50) return { stroke: "#f59e0b", text: "text-amber-600", label: "Moderate" };
  return { stroke: "#ef4444", text: "text-red-600", label: "Needs attention" };
}

export function SpendingScore({ score }: SpendingScoreProps) {
  if (score === null) {
    return (
      <div className="flex flex-col items-center justify-center h-40 text-gray-400">
        <p className="text-sm">No score available</p>
      </div>
    );
  }

  const { stroke, text, label } = getScoreColor(score);
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  return (
    <div className="flex flex-col items-center justify-center py-4">
      <div className="relative">
        <svg width="140" height="140" className="-rotate-90">
          <circle cx="70" cy="70" r={radius} fill="none" stroke="#f3f4f6" strokeWidth="10" />
          <circle
            cx="70" cy="70" r={radius}
            fill="none"
            stroke={stroke}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{ transition: "stroke-dashoffset 1s ease" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={`text-3xl font-bold ${text}`}>{score}</span>
          <span className="text-xs text-gray-400 font-medium">/100</span>
        </div>
      </div>
      <p className={`text-sm font-semibold mt-2 ${text}`}>{label}</p>
      <p className="text-xs text-gray-400 mt-0.5">Financial health score</p>
    </div>
  );
}
