"""
Statements Router
Handles PDF upload, parsing, and statement retrieval.
"""
from __future__ import annotations

import json
import logging
import os
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status, BackgroundTasks
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db, SessionLocal
from app.middleware.auth import require_service_auth
from app.models.statement import BankStatement, Transaction, StatementAnalysis, TransactionType
from app.schemas.statement import StatementOut, StatementDetail
from app.services.pdf_parser import parse_bank_statement
from app.services.categorizer import categorize_transactions
from app.services.analyzer import compute_statistics, generate_ai_analysis

router = APIRouter(prefix="/statements", tags=["statements"])
logger = logging.getLogger(__name__)

ALLOWED_CONTENT_TYPES = {
    "application/pdf",
    "application/x-pdf",
    "application/acrobat",
}


def _process_statement(statement_id: str, file_path: str) -> None:
    """
    Background task — creates its OWN db session.
    The request session is already closed by the time this runs.
    """
    db: Session = SessionLocal()
    try:
        statement = db.query(BankStatement).filter(BankStatement.id == statement_id).first()
        if not statement:
            return

        # 1. Parse PDF
        parsed = parse_bank_statement(file_path)
        statement.bank_name = parsed.bank_name
        statement.account_number = parsed.account_number
        statement.period_start = parsed.period_start
        statement.period_end = parsed.period_end
        statement.opening_balance = parsed.opening_balance
        statement.closing_balance = parsed.closing_balance
        statement.total_credits = parsed.total_credits
        statement.total_debits = parsed.total_debits
        statement.statement_month = parsed.statement_month
        statement.statement_year = parsed.statement_year
        statement.raw_text = parsed.raw_text[:50_000]
        statement.parsed = True
        db.commit()

        if not parsed.transactions:
            statement.analysis_complete = True
            db.commit()
            return

        # 2. Save transactions
        txn_inputs = []
        for i, pt in enumerate(parsed.transactions):
            txn = Transaction(
                id=uuid.uuid4(),
                statement_id=statement.id,
                user_id=statement.user_id,
                transaction_date=pt.transaction_date,
                description=pt.description,
                reference=pt.reference,
                amount=pt.amount,
                transaction_type=TransactionType(pt.transaction_type.lower()),
                balance_after=pt.balance_after,
            )
            db.add(txn)
            txn_inputs.append({
                "id": i,
                "description": pt.description,
                "amount": float(pt.amount),
                "type": pt.transaction_type,
            })
        db.commit()

        # 3. AI categorization
        if settings.anthropic_api_key and txn_inputs:
            try:
                categories = categorize_transactions(txn_inputs)
                cat_map = {c["id"]: c for c in categories}
                txns = db.query(Transaction).filter(Transaction.statement_id == statement.id).all()
                for i, txn in enumerate(txns):
                    cat_data = cat_map.get(i, {})
                    txn.category = cat_data.get("category")
                    txn.subcategory = cat_data.get("subcategory")
                    txn.merchant = cat_data.get("merchant")
                db.commit()
            except Exception as e:
                logger.error(f"Categorization failed for {statement_id}: {e}")

        # 4. Statistics + AI analysis
        txns = db.query(Transaction).filter(Transaction.statement_id == statement.id).all()
        stats = compute_statistics(txns, statement)

        ai_result: dict = {}
        if settings.anthropic_api_key:
            try:
                ai_result = generate_ai_analysis(stats, statement)
            except Exception as e:
                logger.error(f"AI analysis failed for {statement_id}: {e}")

        analysis = StatementAnalysis(
            id=uuid.uuid4(),
            statement_id=statement.id,
            user_id=statement.user_id,
            category_breakdown=json.dumps(stats["category_breakdown"]),
            top_merchants=json.dumps(stats["top_merchants"]),
            recurring_expenses=json.dumps(stats["recurring_expenses"]),
            daily_spending=json.dumps(stats["daily_spending"]),
            weekly_spending=json.dumps(stats["weekly_spending"]),
            ai_summary=ai_result.get("summary"),
            ai_insights=json.dumps(ai_result.get("insights", [])),
            ai_recommendations=json.dumps(ai_result.get("recommendations", [])),
            spending_score=ai_result.get("spending_score"),
        )
        db.add(analysis)
        statement.analysis_complete = True
        db.commit()
        logger.info(f"Statement {statement_id} complete — {len(txns)} transactions")

    except Exception as e:
        logger.exception(f"Error processing statement {statement_id}: {e}")
        db.rollback()
        try:
            stmt = db.query(BankStatement).filter(BankStatement.id == statement_id).first()
            if stmt:
                stmt.analysis_complete = True
                db.commit()
        except Exception:
            pass
    finally:
        db.close()
        try:
            os.remove(file_path)
        except OSError:
            pass


@router.post("", response_model=StatementOut, status_code=status.HTTP_202_ACCEPTED)
async def upload_statement(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    user_id: str = Depends(require_service_auth),
    db: Session = Depends(get_db),
):
    is_pdf = (file.filename or "").lower().endswith(".pdf") or file.content_type in ALLOWED_CONTENT_TYPES
    if not is_pdf:
        raise HTTPException(status_code=422, detail="Only PDF files are accepted")

    content = await file.read()
    if len(content) / 1024 / 1024 > settings.max_upload_size_mb:
        raise HTTPException(status_code=413, detail=f"File exceeds {settings.max_upload_size_mb} MB limit")

    upload_dir = Path(settings.upload_dir)
    upload_dir.mkdir(parents=True, exist_ok=True)
    file_id = uuid.uuid4()
    file_path = upload_dir / f"{file_id}.pdf"
    file_path.write_bytes(content)

    statement = BankStatement(id=file_id, user_id=user_id, filename=file.filename or "statement.pdf")
    db.add(statement)
    db.commit()
    db.refresh(statement)

    # Pass only IDs/paths — NOT the db session
    background_tasks.add_task(_process_statement, str(statement.id), str(file_path))
    return statement


@router.get("", response_model=list[StatementOut])
def list_statements(
    user_id: str = Depends(require_service_auth),
    db: Session = Depends(get_db),
):
    statements = (
        db.query(BankStatement)
        .filter(BankStatement.user_id == user_id)
        .order_by(BankStatement.created_at.desc())
        .all()
    )
    result = []
    for s in statements:
        out = StatementOut.model_validate(s)
        out.transaction_count = db.query(Transaction).filter(Transaction.statement_id == s.id).count()
        result.append(out)
    return result


@router.get("/{statement_id}", response_model=StatementDetail)
def get_statement(
    statement_id: str,
    user_id: str = Depends(require_service_auth),
    db: Session = Depends(get_db),
):
    statement = db.query(BankStatement).filter(
        BankStatement.id == statement_id, BankStatement.user_id == user_id
    ).first()
    if not statement:
        raise HTTPException(status_code=404, detail="Statement not found")
    return statement


@router.delete("/{statement_id}", status_code=204)
def delete_statement(
    statement_id: str,
    user_id: str = Depends(require_service_auth),
    db: Session = Depends(get_db),
):
    statement = db.query(BankStatement).filter(
        BankStatement.id == statement_id, BankStatement.user_id == user_id
    ).first()
    if not statement:
        raise HTTPException(status_code=404, detail="Statement not found")
    db.delete(statement)
    db.commit()
