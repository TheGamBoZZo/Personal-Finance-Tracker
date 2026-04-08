"""Initial migration — create all tables

Revision ID: 001_initial
Revises:
Create Date: 2025-01-01 00:00:00.000000
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "001_initial"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"')

    op.create_table(
        "bank_statements",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("user_id", sa.String(), nullable=False),
        sa.Column("filename", sa.String(), nullable=False),
        sa.Column("bank_name", sa.String(), nullable=True),
        sa.Column("account_number", sa.String(), nullable=True),
        sa.Column("statement_month", sa.Integer(), nullable=True),
        sa.Column("statement_year", sa.Integer(), nullable=True),
        sa.Column("period_start", sa.Date(), nullable=True),
        sa.Column("period_end", sa.Date(), nullable=True),
        sa.Column("opening_balance", sa.Numeric(15, 2), nullable=True),
        sa.Column("closing_balance", sa.Numeric(15, 2), nullable=True),
        sa.Column("total_credits", sa.Numeric(15, 2), nullable=True),
        sa.Column("total_debits", sa.Numeric(15, 2), nullable=True),
        sa.Column("currency", sa.String(3), server_default="ZAR"),
        sa.Column("parsed", sa.Boolean(), server_default="false"),
        sa.Column("analysis_complete", sa.Boolean(), server_default="false"),
        sa.Column("raw_text", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_bank_statements_user_id", "bank_statements", ["user_id"])

    op.create_table(
        "transactions",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("statement_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("bank_statements.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id", sa.String(), nullable=False),
        sa.Column("transaction_date", sa.Date(), nullable=False),
        sa.Column("description", sa.String(), nullable=False),
        sa.Column("reference", sa.String(), nullable=True),
        sa.Column("amount", sa.Numeric(15, 2), nullable=False),
        sa.Column("transaction_type", sa.Enum("debit", "credit", name="transactiontype"), nullable=False),
        sa.Column("balance_after", sa.Numeric(15, 2), nullable=True),
        sa.Column("category", sa.String(), nullable=True),
        sa.Column("subcategory", sa.String(), nullable=True),
        sa.Column("merchant", sa.String(), nullable=True),
        sa.Column("is_recurring", sa.Boolean(), server_default="false"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_transactions_user_id", "transactions", ["user_id"])
    op.create_index("ix_transactions_statement_id", "transactions", ["statement_id"])

    op.create_table(
        "statement_analyses",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("statement_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("bank_statements.id", ondelete="CASCADE"), nullable=False, unique=True),
        sa.Column("user_id", sa.String(), nullable=False),
        sa.Column("category_breakdown", sa.Text(), nullable=True),
        sa.Column("top_merchants", sa.Text(), nullable=True),
        sa.Column("recurring_expenses", sa.Text(), nullable=True),
        sa.Column("daily_spending", sa.Text(), nullable=True),
        sa.Column("weekly_spending", sa.Text(), nullable=True),
        sa.Column("ai_summary", sa.Text(), nullable=True),
        sa.Column("ai_insights", sa.Text(), nullable=True),
        sa.Column("ai_recommendations", sa.Text(), nullable=True),
        sa.Column("spending_score", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_statement_analyses_user_id", "statement_analyses", ["user_id"])


def downgrade() -> None:
    op.drop_table("statement_analyses")
    op.drop_table("transactions")
    op.drop_table("bank_statements")
    op.execute("DROP TYPE IF EXISTS transactiontype")
