"""
Transactions + Analysis Routers
"""
from __future__ import annotations

import json
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.middleware.auth import require_service_auth
from app.models.statement import Transaction, StatementAnalysis, BankStatement
from app.schemas.statement import TransactionOut, AnalysisOut

# ── Transactions ──────────────────────────────────────────────────────────────

transactions_router = APIRouter(prefix="/transactions", tags=["transactions"])


@transactions_router.get("", response_model=list[TransactionOut])
def list_transactions(
    statement_id: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    transaction_type: Optional[str] = Query(None),
    limit: int = Query(100, le=500),
    offset: int = Query(0, ge=0),
    user_id: str = Depends(require_service_auth),
    db: Session = Depends(get_db),
):
    q = db.query(Transaction).filter(Transaction.user_id == user_id)
    if statement_id:
        q = q.filter(Transaction.statement_id == statement_id)
    if category:
        q = q.filter(Transaction.category == category)
    if transaction_type:
        q = q.filter(Transaction.transaction_type == transaction_type)
    q = q.order_by(Transaction.transaction_date.desc())
    return q.offset(offset).limit(limit).all()


# ── Analysis ──────────────────────────────────────────────────────────────────

analysis_router = APIRouter(prefix="/analysis", tags=["analysis"])


def _parse_json_field(value) -> Optional[list | dict]:
    if value is None:
        return None
    if isinstance(value, str):
        try:
            return json.loads(value)
        except (json.JSONDecodeError, Exception):
            return None
    return value


@analysis_router.get("/{statement_id}", response_model=AnalysisOut)
def get_analysis(
    statement_id: str,
    user_id: str = Depends(require_service_auth),
    db: Session = Depends(get_db),
):
    # Ensure statement belongs to user
    statement = (
        db.query(BankStatement)
        .filter(BankStatement.id == statement_id, BankStatement.user_id == user_id)
        .first()
    )
    if not statement:
        raise HTTPException(status_code=404, detail="Statement not found")

    analysis = (
        db.query(StatementAnalysis)
        .filter(StatementAnalysis.statement_id == statement_id)
        .first()
    )
    if not analysis:
        if not statement.analysis_complete:
            raise HTTPException(status_code=202, detail="Analysis still processing")
        raise HTTPException(status_code=404, detail="Analysis not found")

    # Parse JSON string fields before returning
    out = AnalysisOut.model_validate(analysis)
    out.category_breakdown = _parse_json_field(analysis.category_breakdown)
    out.top_merchants = _parse_json_field(analysis.top_merchants)
    out.recurring_expenses = _parse_json_field(analysis.recurring_expenses)
    out.daily_spending = _parse_json_field(analysis.daily_spending)
    out.weekly_spending = _parse_json_field(analysis.weekly_spending)
    out.ai_insights = _parse_json_field(analysis.ai_insights)
    out.ai_recommendations = _parse_json_field(analysis.ai_recommendations)
    return out
