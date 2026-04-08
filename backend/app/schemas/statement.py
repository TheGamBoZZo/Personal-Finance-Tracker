from __future__ import annotations
from datetime import date, datetime
from decimal import Decimal
from typing import Optional, List, Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict


# ── Transaction ─────────────────────────────────────────────────────────────

class TransactionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    statement_id: UUID
    transaction_date: date
    description: str
    reference: Optional[str]
    amount: Decimal
    transaction_type: str
    balance_after: Optional[Decimal]
    category: Optional[str]
    subcategory: Optional[str]
    merchant: Optional[str]
    is_recurring: bool
    created_at: datetime


# ── Statement ────────────────────────────────────────────────────────────────

class StatementOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    filename: str
    bank_name: Optional[str]
    account_number: Optional[str]
    statement_month: Optional[int]
    statement_year: Optional[int]
    period_start: Optional[date]
    period_end: Optional[date]
    opening_balance: Optional[Decimal]
    closing_balance: Optional[Decimal]
    total_credits: Optional[Decimal]
    total_debits: Optional[Decimal]
    currency: str
    parsed: bool
    analysis_complete: bool
    created_at: datetime
    transaction_count: Optional[int] = None


class StatementDetail(StatementOut):
    transactions: List[TransactionOut] = []


# ── Analysis ─────────────────────────────────────────────────────────────────

class CategoryItem(BaseModel):
    category: str
    amount: Decimal
    count: int
    percentage: float


class MerchantItem(BaseModel):
    merchant: str
    amount: Decimal
    count: int


class AnalysisOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    statement_id: UUID
    category_breakdown: Optional[Any]  # parsed JSON
    top_merchants: Optional[Any]
    recurring_expenses: Optional[Any]
    daily_spending: Optional[Any]
    weekly_spending: Optional[Any]
    ai_summary: Optional[str]
    ai_insights: Optional[Any]
    ai_recommendations: Optional[Any]
    spending_score: Optional[int]
    created_at: datetime
