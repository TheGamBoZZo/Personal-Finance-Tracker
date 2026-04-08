"""
Categorizer Service
Uses Claude to batch-categorize bank transactions into spending categories.
"""
from __future__ import annotations

import json
import logging
from typing import Optional

import anthropic

from app.config import settings

logger = logging.getLogger(__name__)

CATEGORIES = [
    "Groceries",
    "Dining & Restaurants",
    "Fuel & Transport",
    "Utilities & Bills",
    "Entertainment & Subscriptions",
    "Healthcare & Pharmacy",
    "Shopping & Retail",
    "Insurance",
    "Education",
    "Rent & Housing",
    "ATM & Cash",
    "Transfers & Payments",
    "Savings & Investments",
    "Income & Salary",
    "Fees & Charges",
    "Travel & Accommodation",
    "Other",
]

CATEGORIZE_PROMPT = """You are a financial transaction categorizer for South African bank statements.

Categorize each transaction into EXACTLY one of these categories:
{categories}

Rules:
- Identify the merchant/payee from the description
- Use context clues (e.g. "PnP" = "Pick n Pay" = Groceries, "DSTV" = Entertainment & Subscriptions)
- Salary/payroll credits = "Income & Salary"
- Bank fees, interest = "Fees & Charges"  
- Debit orders to known insurers = "Insurance"
- EFT transfers = "Transfers & Payments"
- ATM withdrawals = "ATM & Cash"

Return ONLY a valid JSON array, no other text:
[
  {{"id": 0, "category": "Groceries", "subcategory": "Supermarket", "merchant": "Pick n Pay"}},
  ...
]

Transactions to categorize:
{transactions}
"""


def categorize_transactions(descriptions: list[dict]) -> list[dict]:
    """
    Batch categorize transactions using Claude.
    Input: [{"id": 0, "description": "...", "amount": 123.45, "type": "debit"}, ...]
    Output: [{"id": 0, "category": "...", "subcategory": "...", "merchant": "..."}, ...]
    """
    if not descriptions:
        return []

    client = anthropic.Anthropic(api_key=settings.anthropic_api_key)

    # Process in batches of 50 to stay within token limits
    batch_size = 50
    results: list[dict] = []

    for i in range(0, len(descriptions), batch_size):
        batch = descriptions[i : i + batch_size]
        txn_text = json.dumps(batch, indent=2)

        prompt = CATEGORIZE_PROMPT.format(
            categories="\n".join(f"- {c}" for c in CATEGORIES),
            transactions=txn_text,
        )

        try:
            response = client.messages.create(
                model="claude-opus-4-6",
                max_tokens=4096,
                messages=[{"role": "user", "content": prompt}],
            )
            raw = response.content[0].text.strip()
            # Strip markdown fences if present
            if raw.startswith("```"):
                raw = raw.split("```")[1]
                if raw.startswith("json"):
                    raw = raw[4:]
            batch_results = json.loads(raw)
            results.extend(batch_results)
        except (json.JSONDecodeError, Exception) as e:
            logger.error(f"Categorization batch {i} failed: {e}")
            # Fallback: mark all as Other
            for item in batch:
                results.append({
                    "id": item["id"],
                    "category": "Other",
                    "subcategory": None,
                    "merchant": None,
                })

    return results
