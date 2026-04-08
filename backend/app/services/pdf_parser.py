"""
PDF Parser Service
Extracts structured transaction data from bank statement PDFs.
Handles common South African bank formats (FNB, Standard Bank, Nedbank, Absa, Capitec).
"""
from __future__ import annotations

import re
import logging
from dataclasses import dataclass, field
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Optional

import pdfplumber

logger = logging.getLogger(__name__)

# ── Data containers ───────────────────────────────────────────────────────────

@dataclass
class ParsedTransaction:
    transaction_date: date
    description: str
    amount: Decimal
    transaction_type: str          # "debit" | "credit"
    balance_after: Optional[Decimal] = None
    reference: Optional[str] = None


@dataclass
class ParsedStatement:
    bank_name: Optional[str] = None
    account_number: Optional[str] = None
    period_start: Optional[date] = None
    period_end: Optional[date] = None
    opening_balance: Optional[Decimal] = None
    closing_balance: Optional[Decimal] = None
    currency: str = "ZAR"
    raw_text: str = ""
    transactions: list[ParsedTransaction] = field(default_factory=list)

    @property
    def total_debits(self) -> Decimal:
        return sum(t.amount for t in self.transactions if t.transaction_type == "debit")

    @property
    def total_credits(self) -> Decimal:
        return sum(t.amount for t in self.transactions if t.transaction_type == "credit")

    @property
    def statement_month(self) -> Optional[int]:
        if self.period_start:
            return self.period_start.month
        if self.period_end:
            return self.period_end.month
        return None

    @property
    def statement_year(self) -> Optional[int]:
        if self.period_start:
            return self.period_start.year
        if self.period_end:
            return self.period_end.year
        return None


# ── Amount parsing helpers ────────────────────────────────────────────────────

def _parse_amount(raw: str) -> Optional[Decimal]:
    """Parse strings like '1 234.56', '-1234.56', '1,234.56 CR'."""
    cleaned = raw.strip().upper().replace("CR", "").replace("DR", "")
    cleaned = re.sub(r"[^\d.,\-]", "", cleaned)
    # Handle both comma-as-thousands and comma-as-decimal
    if cleaned.count(",") == 1 and cleaned.count(".") == 0:
        # Could be European decimal or SA thousands separator
        parts = cleaned.split(",")
        if len(parts[1]) <= 2:
            cleaned = cleaned.replace(",", ".")
        else:
            cleaned = cleaned.replace(",", "")
    else:
        cleaned = cleaned.replace(",", "")
    try:
        return Decimal(cleaned)
    except InvalidOperation:
        return None


def _parse_date(raw: str) -> Optional[date]:
    """Try common SA bank date formats."""
    formats = [
        "%d/%m/%Y", "%d-%m-%Y", "%d %b %Y",
        "%d %B %Y", "%Y/%m/%d", "%Y-%m-%d",
        "%d/%m/%y", "%d %b %y",
    ]
    raw = raw.strip()
    for fmt in formats:
        try:
            return datetime.strptime(raw, fmt).date()
        except ValueError:
            continue
    return None


# ── Bank detection ────────────────────────────────────────────────────────────

BANK_PATTERNS = {
    "FNB": [r"first national bank", r"\bfnb\b"],
    "Standard Bank": [r"standard bank"],
    "Nedbank": [r"nedbank"],
    "Absa": [r"\babsa\b"],
    "Capitec": [r"capitec"],
    "Investec": [r"investec"],
    "Discovery Bank": [r"discovery bank"],
    "TymeBank": [r"tymebank"],
}


def _detect_bank(text: str) -> Optional[str]:
    lower = text.lower()
    for bank, patterns in BANK_PATTERNS.items():
        for pat in patterns:
            if re.search(pat, lower):
                return bank
    return None


# ── Transaction row parsing ───────────────────────────────────────────────────

# Generic pattern: date | description | debit | credit | balance
TRANSACTION_ROW_PATTERN = re.compile(
    r"(?P<date>\d{1,2}[/\-\s]\w{2,9}[/\-\s]\d{2,4}|\d{4}[/\-]\d{2}[/\-]\d{2})"
    r"\s+"
    r"(?P<description>.{3,80}?)"
    r"\s+"
    r"(?P<amount>[\d,\s]+\.\d{2})\s*"
    r"(?P<type>CR|DR|credit|debit)?",
    re.IGNORECASE,
)

ACCOUNT_PATTERN = re.compile(r"(?:account|acc(?:ount)?)\s*(?:number|no\.?|#)?\s*:?\s*([\d\s\*X]{6,20})", re.IGNORECASE)
PERIOD_PATTERN = re.compile(r"(?:statement\s+period|period)\s*:?\s*(\d{1,2}[/\-\s]\w{2,9}[/\-\s]\d{2,4})\s+(?:to|-)\s+(\d{1,2}[/\-\s]\w{2,9}[/\-\s]\d{2,4})", re.IGNORECASE)
OPENING_PATTERN = re.compile(r"(?:opening|brought\s+forward|balance\s+brought)\s+balance\s*:?\s*([\d,\s]+\.\d{2})", re.IGNORECASE)
CLOSING_PATTERN = re.compile(r"(?:closing|carried\s+forward)\s+balance\s*:?\s*([\d,\s]+\.\d{2})", re.IGNORECASE)


def _parse_table_rows(table: list[list]) -> list[ParsedTransaction]:
    """Parse a pdfplumber table into transactions."""
    txns: list[ParsedTransaction] = []
    if not table or len(table) < 2:
        return txns

    # Try to identify column indices from header
    header = [str(c).lower() if c else "" for c in table[0]]
    date_col = next((i for i, h in enumerate(header) if "date" in h), 0)
    desc_col = next((i for i, h in enumerate(header) if any(k in h for k in ("desc", "detail", "narr", "particulars", "transaction"))), 1)
    debit_col = next((i for i, h in enumerate(header) if "debit" in h or "withdrawal" in h), None)
    credit_col = next((i for i, h in enumerate(header) if "credit" in h or "deposit" in h), None)
    amount_col = next((i for i, h in enumerate(header) if h == "amount"), None)
    balance_col = next((i for i, h in enumerate(header) if "balance" in h), None)

    for row in table[1:]:
        if not row or all(c is None or str(c).strip() == "" for c in row):
            continue
        try:
            raw_date = str(row[date_col]).strip() if row[date_col] else ""
            txn_date = _parse_date(raw_date)
            if not txn_date:
                continue

            description = str(row[desc_col]).strip() if row[desc_col] else ""
            if not description:
                continue

            balance = None
            if balance_col is not None and row[balance_col]:
                balance = _parse_amount(str(row[balance_col]))

            # Determine amount and type
            if debit_col is not None and credit_col is not None:
                raw_debit = str(row[debit_col]).strip() if row[debit_col] else ""
                raw_credit = str(row[credit_col]).strip() if row[credit_col] else ""
                if raw_debit and raw_debit not in ("-", ""):
                    amount = _parse_amount(raw_debit)
                    txn_type = "debit"
                elif raw_credit and raw_credit not in ("-", ""):
                    amount = _parse_amount(raw_credit)
                    txn_type = "credit"
                else:
                    continue
            elif amount_col is not None:
                raw_amount = str(row[amount_col]).strip() if row[amount_col] else ""
                amount = _parse_amount(raw_amount)
                # Negative = debit
                txn_type = "debit" if (amount and amount < 0) else "credit"
                if amount:
                    amount = abs(amount)
            else:
                continue

            if amount is None or amount == 0:
                continue

            txns.append(ParsedTransaction(
                transaction_date=txn_date,
                description=description,
                amount=amount,
                transaction_type=txn_type,
                balance_after=balance,
            ))
        except (IndexError, Exception) as e:
            logger.debug(f"Skipping row: {e}")
            continue

    return txns


# ── Text-based fallback parser ────────────────────────────────────────────────

def _parse_text_fallback(text: str) -> list[ParsedTransaction]:
    """Regex-based fallback when table extraction fails."""
    txns: list[ParsedTransaction] = []
    for match in TRANSACTION_ROW_PATTERN.finditer(text):
        txn_date = _parse_date(match.group("date"))
        if not txn_date:
            continue
        description = match.group("description").strip()
        amount = _parse_amount(match.group("amount"))
        if not amount:
            continue
        raw_type = (match.group("type") or "").upper()
        txn_type = "credit" if "CR" in raw_type or "credit" in raw_type.lower() else "debit"
        txns.append(ParsedTransaction(
            transaction_date=txn_date,
            description=description,
            amount=abs(amount),
            transaction_type=txn_type,
        ))
    return txns


# ── Main entry point ──────────────────────────────────────────────────────────

def parse_bank_statement(file_path: str | Path) -> ParsedStatement:
    """
    Parse a bank statement PDF and return structured data.
    Tries table extraction first, falls back to regex on raw text.
    """
    result = ParsedStatement()

    with pdfplumber.open(str(file_path)) as pdf:
        full_text = "\n".join(
            page.extract_text() or "" for page in pdf.pages
        )
        result.raw_text = full_text

        # ── Metadata from text ──────────────────────────────────────────────
        result.bank_name = _detect_bank(full_text)

        acc_match = ACCOUNT_PATTERN.search(full_text)
        if acc_match:
            raw_acc = acc_match.group(1).strip()
            # Mask middle digits
            result.account_number = re.sub(r"\d(?=\d{4})", "*", raw_acc)

        period_match = PERIOD_PATTERN.search(full_text)
        if period_match:
            result.period_start = _parse_date(period_match.group(1))
            result.period_end = _parse_date(period_match.group(2))

        opening_match = OPENING_PATTERN.search(full_text)
        if opening_match:
            result.opening_balance = _parse_amount(opening_match.group(1))

        closing_match = CLOSING_PATTERN.search(full_text)
        if closing_match:
            result.closing_balance = _parse_amount(closing_match.group(1))

        # ── Transaction extraction ─────────────────────────────────────────
        all_transactions: list[ParsedTransaction] = []

        for page in pdf.pages:
            tables = page.extract_tables()
            for table in tables:
                parsed = _parse_table_rows(table)
                all_transactions.extend(parsed)

        # Fallback to regex if table extraction yielded nothing
        if not all_transactions:
            logger.info("Table extraction empty, falling back to text parsing")
            all_transactions = _parse_text_fallback(full_text)

        # Deduplicate by (date, description, amount)
        seen: set[tuple] = set()
        for txn in all_transactions:
            key = (txn.transaction_date, txn.description[:30], txn.amount, txn.transaction_type)
            if key not in seen:
                seen.add(key)
                result.transactions.append(txn)

    logger.info(
        f"Parsed {len(result.transactions)} transactions from {file_path} "
        f"(bank={result.bank_name}, period={result.period_start}→{result.period_end})"
    )
    return result
