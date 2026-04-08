"""
Analyzer Service
Computes spending statistics and uses Claude to generate narrative insights.
"""
from __future__ import annotations

import json
import logging
from collections import defaultdict
from datetime import date
from decimal import Decimal

import anthropic

from app.config import settings
from app.models.statement import Transaction, BankStatement, StatementAnalysis

logger = logging.getLogger(__name__)


def _decimal_default(obj):
    if isinstance(obj, Decimal):
        return float(obj)
    if isinstance(obj, date):
        return obj.isoformat()
    raise TypeError(f"Not serializable: {type(obj)}")


def compute_statistics(
    transactions: list[Transaction],
    statement: BankStatement,
) -> dict:
    """Compute raw spending statistics from transactions."""
    debits = [t for t in transactions if t.transaction_type == "debit"]
    credits = [t for t in transactions if t.transaction_type == "credit"]

    # Category breakdown
    category_totals: dict[str, dict] = defaultdict(lambda: {"amount": Decimal(0), "count": 0})
    for t in debits:
        cat = t.category or "Other"
        category_totals[cat]["amount"] += t.amount
        category_totals[cat]["count"] += 1

    total_spending = sum(t.amount for t in debits) or Decimal(1)
    category_breakdown = [
        {
            "category": cat,
            "amount": float(data["amount"]),
            "count": data["count"],
            "percentage": round(float(data["amount"] / total_spending * 100), 1),
        }
        for cat, data in sorted(category_totals.items(), key=lambda x: -x[1]["amount"])
    ]

    # Top merchants
    merchant_totals: dict[str, dict] = defaultdict(lambda: {"amount": Decimal(0), "count": 0})
    for t in debits:
        merchant = t.merchant or t.description[:40]
        merchant_totals[merchant]["amount"] += t.amount
        merchant_totals[merchant]["count"] += 1

    top_merchants = [
        {"merchant": m, "amount": float(d["amount"]), "count": d["count"]}
        for m, d in sorted(merchant_totals.items(), key=lambda x: -x[1]["amount"])[:10]
    ]

    # Recurring expenses (same merchant appearing 3+ times)
    recurring = [
        m for m, d in merchant_totals.items() if d["count"] >= 3
    ]
    recurring_expenses = [
        {"merchant": m, "amount": float(merchant_totals[m]["amount"]), "count": merchant_totals[m]["count"]}
        for m in recurring
    ]

    # Daily spending
    daily: dict[str, float] = defaultdict(float)
    for t in debits:
        daily[t.transaction_date.isoformat()] += float(t.amount)
    daily_spending = [{"date": d, "amount": amt} for d, amt in sorted(daily.items())]

    # Weekly spending (sum by ISO week)
    weekly: dict[str, float] = defaultdict(float)
    for t in debits:
        week_key = f"{t.transaction_date.isocalendar().year}-W{t.transaction_date.isocalendar().week:02d}"
        weekly[week_key] += float(t.amount)
    weekly_spending = [{"week": w, "amount": amt} for w, amt in sorted(weekly.items())]

    return {
        "category_breakdown": category_breakdown,
        "top_merchants": top_merchants,
        "recurring_expenses": recurring_expenses,
        "daily_spending": daily_spending,
        "weekly_spending": weekly_spending,
        "total_debits": float(total_spending),
        "total_credits": float(sum(t.amount for t in credits)),
        "transaction_count": len(transactions),
        "debit_count": len(debits),
        "credit_count": len(credits),
    }


ANALYSIS_PROMPT = """You are a personal finance advisor analyzing a South African bank statement.

Statement context:
- Bank: {bank_name}
- Period: {period}
- Total spent: R{total_debits:.2f}
- Total received: R{total_credits:.2f}
- Transactions: {transaction_count}

Category breakdown (top spending):
{category_breakdown}

Top merchants:
{top_merchants}

Recurring expenses:
{recurring_expenses}

Please provide a thorough financial analysis. Return ONLY valid JSON with this exact structure:
{{
  "summary": "2-3 sentence overview of this month's financial activity",
  "insights": [
    "Specific insight about spending pattern 1",
    "Specific insight about spending pattern 2",
    "Specific insight about spending pattern 3",
    "Specific insight about spending pattern 4",
    "Specific insight about spending pattern 5"
  ],
  "recommendations": [
    "Actionable recommendation 1",
    "Actionable recommendation 2",
    "Actionable recommendation 3"
  ],
  "spending_score": 72
}}

spending_score rules (0-100):
- Start at 100
- Deduct for high discretionary spending (dining, entertainment)
- Deduct if no visible savings/investment transactions
- Deduct for excessive fees and bank charges
- Add for consistent savings contributions
- Add for diverse income sources
Be specific and reference actual amounts and merchants from the data.
"""


def generate_ai_analysis(stats: dict, statement: BankStatement) -> dict:
    """Use Claude to generate narrative financial insights."""
    client = anthropic.Anthropic(api_key=settings.anthropic_api_key)

    period = ""
    if statement.period_start and statement.period_end:
        period = f"{statement.period_start.strftime('%d %b')} – {statement.period_end.strftime('%d %b %Y')}"
    elif statement.statement_month:
        from calendar import month_name
        period = f"{month_name[statement.statement_month]} {statement.statement_year}"

    cat_text = "\n".join(
        f"  {i+1}. {c['category']}: R{c['amount']:.2f} ({c['percentage']}%, {c['count']} transactions)"
        for i, c in enumerate(stats["category_breakdown"][:8])
    )
    merchant_text = "\n".join(
        f"  - {m['merchant']}: R{m['amount']:.2f} ({m['count']} times)"
        for m in stats["top_merchants"][:6]
    )
    recurring_text = "\n".join(
        f"  - {r['merchant']}: R{r['amount']:.2f} ({r['count']} payments)"
        for r in stats["recurring_expenses"][:5]
    ) or "  None detected"

    prompt = ANALYSIS_PROMPT.format(
        bank_name=statement.bank_name or "Unknown Bank",
        period=period,
        total_debits=stats["total_debits"],
        total_credits=stats["total_credits"],
        transaction_count=stats["transaction_count"],
        category_breakdown=cat_text,
        top_merchants=merchant_text,
        recurring_expenses=recurring_text,
    )

    try:
        response = client.messages.create(
            model="claude-opus-4-6",
            max_tokens=2048,
            messages=[{"role": "user", "content": prompt}],
        )
        raw = response.content[0].text.strip()
        if raw.startswith("```"):
            raw = raw.split("```")[1]
            if raw.startswith("json"):
                raw = raw[4:]
        return json.loads(raw)
    except Exception as e:
        logger.error(f"AI analysis failed: {e}")
        return {
            "summary": "Analysis could not be generated at this time.",
            "insights": [],
            "recommendations": [],
            "spending_score": None,
        }
