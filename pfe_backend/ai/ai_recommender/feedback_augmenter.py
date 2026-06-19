from __future__ import annotations

import argparse
import json
import random
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from shared_utils import load_json, load_jsonl, normalize_locale, to_float_or_none, write_jsonl

SUPPORTED_OUTCOMES = ("clicked", "booked", "ignored")


# Infers property type.
def infer_property_type(filters: Dict[str, Any], message: str) -> str:
    ptype = str(filters.get("property_type") or "").strip().upper()
    if ptype in {"APARTMENT", "HOUSE", "VILLA", "LAND", "COMMERCIAL"}:
        return ptype

    normalized = str(message or "").lower()
    if "villa" in normalized:
        return "VILLA"
    if "apart" in normalized or "flat" in normalized:
        return "APARTMENT"
    if "land" in normalized or "terrain" in normalized:
        return "LAND"
    if "commercial" in normalized or "local" in normalized or "office" in normalized:
        return "COMMERCIAL"
    return "HOUSE"


# Infers gouvernorate.
def infer_gouvernorate(filters: Dict[str, Any]) -> str:
    gov = str(filters.get("gouvernorate") or "").strip().upper()
    if gov:
        return gov
    alternatives = filters.get("gouvernorates")
    if isinstance(alternatives, list):
        for item in alternatives:
            value = str(item or "").strip().upper()
            if value:
                return value
    return "TUNIS"


# Chooses outcome.
def choose_outcome(rng: random.Random, booked_rate: float, clicked_rate: float) -> str:
    roll = rng.random()
    if roll < booked_rate:
        return "booked"
    if roll < (booked_rate + clicked_rate):
        return "clicked"
    return "ignored"


# Builds candidate.
def build_candidate(
    idx: int,
    property_id: str,
    transaction_type: str,
    property_type: str,
    gouvernorate: str,
    budget_ref: Optional[float],
    low_budget_mode: bool,
) -> Dict[str, Any]:
    if transaction_type == "SALE":
        base = budget_ref if budget_ref is not None else 260_000.0
        multipliers = (0.88, 0.97, 1.08)
        price = max(55_000.0, base * multipliers[min(idx, len(multipliers) - 1)])
    else:
        base = budget_ref if budget_ref is not None else (900.0 if low_budget_mode else 1_250.0)
        multipliers = (0.86, 0.95, 1.09)
        price = max(350.0, base * multipliers[min(idx, len(multipliers) - 1)])

    return {
        "id": property_id,
        "title": f"{property_type.title()} option {idx + 1}",
        "transaction_type": transaction_type,
        "type": property_type,
        "price": round(price, 2),
        "gouvernorats": gouvernorate,
        "address": gouvernorate.replace("_", " ").title(),
    }


# Builds feedback row.
def build_feedback_row(
    source: Dict[str, Any],
    row_id: str,
    timestamp: datetime,
    rng: random.Random,
    booked_rate: float,
    clicked_rate: float,
) -> Dict[str, Any]:
    message = str(source.get("message") or "").strip()
    history = source.get("history") if isinstance(source.get("history"), list) else []
    locale = normalize_locale(source.get("locale"))
    expected_filters = source.get("expected_filters") if isinstance(source.get("expected_filters"), dict) else {}

    transaction_type = str(expected_filters.get("transaction_type") or "RENT").upper()
    if transaction_type not in {"RENT", "SALE"}:
        transaction_type = "RENT"

    gouvernorate = infer_gouvernorate(expected_filters)
    property_type = infer_property_type(expected_filters, message)
    max_budget = to_float_or_none(expected_filters.get("max_budget"))
    low_budget_mode = bool(expected_filters.get("low_budget_mode"))

    shown_property_ids = [f"{row_id}_p{index + 1}" for index in range(3)]
    shown_candidates = [
        build_candidate(
            idx=index,
            property_id=shown_property_ids[index],
            transaction_type=transaction_type,
            property_type=property_type,
            gouvernorate=gouvernorate,
            budget_ref=max_budget,
            low_budget_mode=low_budget_mode,
        )
        for index in range(3)
    ]

    outcome = choose_outcome(rng, booked_rate=booked_rate, clicked_rate=clicked_rate)
    chosen_property_id = None if outcome == "ignored" else shown_property_ids[rng.choice([0, 1])]

    return {
        "id": row_id,
        "timestamp": timestamp.isoformat().replace("+00:00", "Z"),
        "locale": locale,
        "message": message,
        "history": history,
        "shown_property_ids": shown_property_ids,
        "chosen_property_id": chosen_property_id,
        "outcome": outcome,
        "expected_filters": expected_filters,
        "shown_candidates": shown_candidates,
        "source": "synthetic_feedback_from_message_types",
    }


# Handles main.
def main() -> None:
    parser = argparse.ArgumentParser(description="Augment real_feedback.jsonl from message type catalog.")
    parser.add_argument(
        "--message-types",
        default="ai/ai_recommender/data/recommender_message_types_100.json",
        help="Path to message-type catalog JSON.",
    )
    parser.add_argument(
        "--output",
        default="ai/ai_recommender/data/real_feedback.jsonl",
        help="Feedback JSONL output path.",
    )
    parser.add_argument(
        "--append-count",
        type=int,
        default=120,
        help="Number of synthetic feedback rows to append.",
    )
    parser.add_argument("--seed", type=int, default=91, help="Random seed.")
    parser.add_argument(
        "--booked-rate",
        type=float,
        default=0.28,
        help="Probability for booked outcome.",
    )
    parser.add_argument(
        "--clicked-rate",
        type=float,
        default=0.50,
        help="Probability for clicked outcome.",
    )
    args = parser.parse_args()

    append_count = max(0, int(args.append_count))
    booked_rate = min(0.9, max(0.0, float(args.booked_rate)))
    clicked_rate = min(0.95, max(0.0, float(args.clicked_rate)))
    if booked_rate + clicked_rate > 0.98:
        clicked_rate = 0.98 - booked_rate

    catalog_path = Path(args.message_types)
    output_path = Path(args.output)

    catalog_raw = load_json(catalog_path)
    if not isinstance(catalog_raw, list):
        raise ValueError("Message-type catalog must be a JSON array.")

    pool = [
        row
        for row in catalog_raw
        if isinstance(row, dict)
        and str(row.get("expected_mode") or "").strip().lower() == "recommendations"
        and str(row.get("message") or "").strip()
    ]
    if not pool:
        raise ValueError("No recommendation message types available for augmentation.")

    existing = load_jsonl(output_path)
    rng = random.Random(args.seed)
    generated: List[Dict[str, Any]] = []
    base_timestamp = datetime.now(timezone.utc) - timedelta(days=1)

    for index in range(append_count):
        source = rng.choice(pool)
        row_id = f"feedback_aug_{len(existing) + index + 1:05d}"
        row = build_feedback_row(
            source=source,
            row_id=row_id,
            timestamp=base_timestamp + timedelta(seconds=index * 37),
            rng=rng,
            booked_rate=booked_rate,
            clicked_rate=clicked_rate,
        )
        generated.append(row)

    merged = existing + generated
    write_jsonl(output_path, merged)

    print(
        json.dumps(
            {
                "message_types_used": len(pool),
                "existing_rows": len(existing),
                "appended_rows": len(generated),
                "total_rows": len(merged),
                "output": str(output_path),
            },
            ensure_ascii=False,
        )
    )


if __name__ == "__main__":
    main()
