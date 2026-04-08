import uuid
from datetime import datetime, date
from decimal import Decimal

from sqlalchemy import (
    Column, String, Numeric, Date, DateTime, Boolean,
    ForeignKey, Text, Integer, Enum as SAEnum
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
import enum

from app.database import Base


class TransactionType(str, enum.Enum):
    DEBIT = "debit"
    CREDIT = "credit"


class BankStatement(Base):
    __tablename__ = "bank_statements"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=False, index=True)  # Better Auth user ID
    filename = Column(String, nullable=False)
    bank_name = Column(String, nullable=True)
    account_number = Column(String, nullable=True)  # masked
    statement_month = Column(Integer, nullable=True)   # 1-12
    statement_year = Column(Integer, nullable=True)
    period_start = Column(Date, nullable=True)
    period_end = Column(Date, nullable=True)
    opening_balance = Column(Numeric(15, 2), nullable=True)
    closing_balance = Column(Numeric(15, 2), nullable=True)
    total_credits = Column(Numeric(15, 2), nullable=True)
    total_debits = Column(Numeric(15, 2), nullable=True)
    currency = Column(String(3), default="ZAR")
    parsed = Column(Boolean, default=False)
    analysis_complete = Column(Boolean, default=False)
    raw_text = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    transactions = relationship("Transaction", back_populates="statement", cascade="all, delete-orphan")
    analysis = relationship("StatementAnalysis", back_populates="statement", uselist=False, cascade="all, delete-orphan")


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    statement_id = Column(UUID(as_uuid=True), ForeignKey("bank_statements.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(String, nullable=False, index=True)
    transaction_date = Column(Date, nullable=False)
    description = Column(String, nullable=False)
    reference = Column(String, nullable=True)
    amount = Column(Numeric(15, 2), nullable=False)
    transaction_type = Column(SAEnum(TransactionType), nullable=False)
    balance_after = Column(Numeric(15, 2), nullable=True)
    category = Column(String, nullable=True)          # AI-assigned category
    subcategory = Column(String, nullable=True)
    merchant = Column(String, nullable=True)          # Cleaned merchant name
    is_recurring = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    statement = relationship("BankStatement", back_populates="transactions")


class StatementAnalysis(Base):
    __tablename__ = "statement_analyses"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    statement_id = Column(UUID(as_uuid=True), ForeignKey("bank_statements.id", ondelete="CASCADE"), nullable=False, unique=True)
    user_id = Column(String, nullable=False, index=True)

    # Spending summary (JSON-like columns stored as Text / use JSONB in prod)
    category_breakdown = Column(Text, nullable=True)   # JSON string
    top_merchants = Column(Text, nullable=True)         # JSON string
    recurring_expenses = Column(Text, nullable=True)    # JSON string
    daily_spending = Column(Text, nullable=True)        # JSON string
    weekly_spending = Column(Text, nullable=True)       # JSON string

    # AI narrative
    ai_summary = Column(Text, nullable=True)
    ai_insights = Column(Text, nullable=True)           # JSON array of insight strings
    ai_recommendations = Column(Text, nullable=True)    # JSON array
    spending_score = Column(Integer, nullable=True)     # 0-100 health score

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    statement = relationship("BankStatement", back_populates="analysis")
