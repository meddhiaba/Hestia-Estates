from __future__ import annotations

import argparse
import json
import math
import random
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import engine
from dataset_evaluator import evaluate_case, summarize
from shared_utils import load_jsonl, normalize_locale, slice_top_hit, to_float_or_none, write_jsonl

TUNABLE_RANGES: Dict[str, Tuple[float, float]] = {
    "transaction_match": (24.0, 70.0),
    "transaction_mismatch": (-80.0, -8.0),
    "type_match": (8.0, 40.0),
    "type_mismatch": (-22.0, -2.0),
    "location_match": (14.0, 48.0),
    "location_alt_match": (8.0, 36.0),
    "nearby_location": (2.0, 30.0),
    "location_mismatch": (-20.0, -1.0),
    "budget_fit": (12.0, 42.0),
    "budget_near": (8.0, 32.0),
    "budget_stretch": (2.0, 20.0),
    "budget_far_penalty_scale": (12.0, 55.0),
    "budget_candidate_close": (8.0, 34.0),
    "family_surface": (2.0, 18.0),
    "family_surface_penalty": (-14.0, -1.0),
    "family_bathrooms": (1.0, 12.0),
    "family_bathrooms_penalty": (-10.0, -1.0),
    "must_have_match_per_item": (1.0, 8.0),
    "must_have_miss_penalty": (-12.0, -1.0),
    "query_match_per_token": (0.3, 3.0),
    "query_match_cap": (2.0, 16.0),
    "freshness_cap": (0.0, 7.0),
}

ENV_MAPPING = {
    "transaction_match": "AI_SCORE_TRANSACTION_MATCH",
    "transaction_mismatch": "AI_SCORE_TRANSACTION_MISMATCH",
    "type_match": "AI_SCORE_TYPE_MATCH",
    "type_mismatch": "AI_SCORE_TYPE_MISMATCH",
    "location_match": "AI_SCORE_LOCATION_MATCH",
    "location_alt_match": "AI_SCORE_LOCATION_ALT_MATCH",
    "nearby_location": "AI_SCORE_NEARBY_LOCATION",
    "location_mismatch": "AI_SCORE_LOCATION_MISMATCH",
    "budget_fit": "AI_SCORE_BUDGET_FIT",
    "budget_near": "AI_SCORE_BUDGET_NEAR",
    "budget_stretch": "AI_SCORE_BUDGET_STRETCH",
    "budget_far_penalty_scale": "AI_SCORE_BUDGET_FAR_PENALTY_SCALE",
    "budget_candidate_close": "AI_SCORE_BUDGET_CANDIDATE_CLOSE",
    "family_surface": "AI_SCORE_FAMILY_SURFACE",
    "family_surface_penalty": "AI_SCORE_FAMILY_SURFACE_PENALTY",
    "family_bathrooms": "AI_SCORE_FAMILY_BATHROOMS",
    "family_bathrooms_penalty": "AI_SCORE_FAMILY_BATHROOMS_PENALTY",
    "must_have_match_per_item": "AI_SCORE_MUST_HAVE_PER_ITEM",
    "must_have_miss_penalty": "AI_SCORE_MUST_HAVE_MISS_PENALTY",
    "query_match_per_token": "AI_SCORE_QUERY_PER_TOKEN",
    "query_match_cap": "AI_SCORE_QUERY_CAP",
    "freshness_cap": "AI_SCORE_FRESHNESS_CAP",
}
REAL_FEEDBACK_OUTCOMES = {"clicked", "booked", "ignored"}


# Handles clamp.
def clamp(value: float, low: float, high: float) -> float:
    return min(high, max(low, value))


# Handles locale quality.
def locale_quality(results: List[Dict[str, Any]], locale: str) -> Dict[str, float]:
    subset = [row for row in results if row.get("locale") == locale]
    if not subset:
        return {
            "mode_accuracy": 0.0,
            "filter_accuracy": 0.0,
            "top_hit_rate": 0.0,
        }

    mode_accuracy = sum(1 for row in subset if row.get("mode_ok")) / len(subset)
    filter_checks = sum(int(row.get("filter_checks") or 0) for row in subset)
    filter_hits = sum(int(row.get("filter_hits") or 0) for row in subset)
    top_rows = [row for row in subset if row.get("top_hit") is not None]
    top_hits = sum(1 for row in top_rows if row.get("top_hit"))

    return {
        "mode_accuracy": mode_accuracy,
        "filter_accuracy": (filter_hits / filter_checks) if filter_checks else 0.0,
        "top_hit_rate": (top_hits / len(top_rows)) if top_rows else 0.0,
    }


# Handles to non empty text.
def to_non_empty_text(value: Any) -> Optional[str]:
    text = str(value or "").strip()
    return text if text else None


# Handles default feedback candidate.
def default_feedback_candidate(
    property_id: str,
    expected_filters: Dict[str, Any],
    index: int,
) -> Dict[str, Any]:
    transaction_type = str(expected_filters.get("transaction_type") or "RENT")
    property_type = str(expected_filters.get("property_type") or "HOUSE")
    gouvernorate = str(expected_filters.get("gouvernorate") or "TUNIS")
    max_budget = to_float_or_none(expected_filters.get("max_budget"))

    if transaction_type == "SALE":
        budget_hint = max_budget if max_budget is not None else 260_000.0
        base_price = max(60_000.0, budget_hint * (0.92 + (index * 0.03)))
    else:
        budget_hint = max_budget if max_budget is not None else 1_200.0
        base_price = max(350.0, budget_hint * (0.92 + (index * 0.03)))

    return {
        "id": property_id,
        "title": f"Feedback listing {index + 1}",
        "description": "Recovered from feedback log",
        "transaction_type": transaction_type,
        "type": property_type,
        "price": round(base_price, 2),
        "address": gouvernorate.title(),
        "gouvernorats": gouvernorate,
        "bathrooms": 2,
        "number_floors": 1,
        "surface": 120.0,
        "features": ["parking", "security"],
        "created_at": "2026-01-01T00:00:00Z",
    }


# Handles safe feedback candidates.
def safe_feedback_candidates(
    shown_property_ids: List[str],
    shown_candidates_raw: Any,
    expected_filters: Dict[str, Any],
) -> List[Dict[str, Any]]:
    if isinstance(shown_candidates_raw, list):
        cleaned: List[Dict[str, Any]] = []
        for entry in shown_candidates_raw:
            if not isinstance(entry, dict):
                continue
            property_id = to_non_empty_text(entry.get("id"))
            if not property_id:
                continue
            candidate = dict(entry)
            candidate["id"] = property_id
            cleaned.append(candidate)
        if cleaned:
            return cleaned

    return [
        default_feedback_candidate(property_id, expected_filters, index)
        for index, property_id in enumerate(shown_property_ids)
    ]


# Loads real feedback rows.
def load_real_feedback_rows(
    feedback_path: Path,
    real_weight: float,
) -> List[Dict[str, Any]]:
    if not feedback_path.exists():
        return []

    feedback_entries = load_jsonl(feedback_path)
    rows: List[Dict[str, Any]] = []
    for index, entry in enumerate(feedback_entries):
        if not isinstance(entry, dict):
            continue

        message = to_non_empty_text(entry.get("message"))
        if not message:
            continue

        shown_ids_raw = entry.get("shown_property_ids")
        if not isinstance(shown_ids_raw, list):
            continue
        shown_property_ids = [to_non_empty_text(item) for item in shown_ids_raw]
        shown_property_ids = [item for item in shown_property_ids if item]
        if not shown_property_ids:
            continue

        outcome = str(entry.get("outcome") or "").strip().lower()
        if outcome not in REAL_FEEDBACK_OUTCOMES:
            continue

        expected_filters = entry.get("expected_filters") if isinstance(entry.get("expected_filters"), dict) else {}
        chosen_property_id = to_non_empty_text(entry.get("chosen_property_id"))
        if chosen_property_id and chosen_property_id not in shown_property_ids:
            shown_property_ids.insert(0, chosen_property_id)

        candidates = safe_feedback_candidates(
            shown_property_ids=shown_property_ids,
            shown_candidates_raw=entry.get("shown_candidates"),
            expected_filters=expected_filters,
        )

        top_property_ids: List[str] = []
        if outcome in {"clicked", "booked"} and chosen_property_id:
            top_property_ids = [chosen_property_id]

        case_weight = real_weight
        if outcome == "booked":
            case_weight *= 1.20
        elif outcome == "ignored":
            case_weight *= 0.65

        case_id = to_non_empty_text(entry.get("id")) or f"real_feedback_{index:05d}"
        payload = {
            "message": message,
            "history": entry.get("history") if isinstance(entry.get("history"), list) else [],
            "locale": normalize_locale(entry.get("locale")),
            "client_id": None,
            "candidates": candidates,
            "client_signals": {
                "favorite_property_ids": [],
                "booked_property_ids": [],
                "seen_property_ids": [],
                "preference_weights": {"transaction_type": {}, "property_type": {}, "gouvernorate": {}},
                "query_tokens": [],
            },
        }
        expected = {
            "mode": "recommendations",
            "filters": expected_filters,
            "top_property_ids": top_property_ids,
            "min_recommendations": 1,
        }
        rows.append(
            {
                "id": case_id,
                "split": "feedback",
                "scenario_kind": "real_feedback",
                "case_weight": round(max(0.1, case_weight), 4),
                "payload": payload,
                "expected": expected,
                "meta": {
                    "timestamp": to_non_empty_text(entry.get("timestamp")),
                    "outcome": outcome,
                },
            }
        )

    return rows


# Applies synthetic case weights.
def apply_synthetic_case_weights(
    rows: List[Dict[str, Any]],
    default_weight: float,
    typo_weight: float,
) -> List[Dict[str, Any]]:
    weighted_rows: List[Dict[str, Any]] = []
    for row in rows:
        cloned = dict(row)
        scenario_kind = str(cloned.get("scenario_kind") or "")
        if scenario_kind == "typo":
            cloned["case_weight"] = round(max(0.05, typo_weight), 4)
        else:
            cloned["case_weight"] = round(max(0.05, default_weight), 4)
        weighted_rows.append(cloned)
    return weighted_rows


# Handles weighted metrics.
def weighted_metrics(results: List[Dict[str, Any]]) -> Dict[str, float]:
    if not results:
        return {
            "mode_accuracy": 0.0,
            "filter_accuracy": 0.0,
            "missing_fields_recall": 0.0,
            "top_hit_rate": 0.0,
        }

    mode_weight_total = 0.0
    mode_weight_hits = 0.0
    filter_weight_checks = 0.0
    filter_weight_hits = 0.0
    missing_weight_required = 0.0
    missing_weight_hits = 0.0
    top_weight_total = 0.0
    top_weight_hits = 0.0

    for row in results:
        weight = max(0.0, float(row.get("case_weight") or 1.0))
        mode_weight_total += weight
        if row.get("mode_ok"):
            mode_weight_hits += weight

        checks = float(row.get("filter_checks") or 0.0)
        hits = float(row.get("filter_hits") or 0.0)
        if checks > 0:
            filter_weight_checks += weight * checks
            filter_weight_hits += weight * hits

        required = float(row.get("missing_required") or 0.0)
        missing_hits = float(row.get("missing_hits") or 0.0)
        if required > 0:
            missing_weight_required += weight * required
            missing_weight_hits += weight * missing_hits

        top_hit = row.get("top_hit")
        if top_hit is not None:
            top_weight_total += weight
            if bool(top_hit):
                top_weight_hits += weight

    return {
        "mode_accuracy": (mode_weight_hits / mode_weight_total) if mode_weight_total else 0.0,
        "filter_accuracy": (filter_weight_hits / filter_weight_checks) if filter_weight_checks else 0.0,
        "missing_fields_recall": (missing_weight_hits / missing_weight_required) if missing_weight_required else 0.0,
        "top_hit_rate": (top_weight_hits / top_weight_total) if top_weight_total else 0.0,
    }


# Handles evaluate weights.
def evaluate_weights(rows: List[Dict[str, Any]], weights: Dict[str, float]) -> Dict[str, Any]:
    snapshot = dict(engine.SCORING)
    engine.SCORING.update(weights)
    try:
        results = [evaluate_case(row) for row in rows]
        summary = summarize(results)
        weighted = weighted_metrics(results)
        ar_quality = locale_quality(results, "ar")
        fr_quality = locale_quality(results, "fr")
        en_quality = locale_quality(results, "en")
        typo_en_top_hit = slice_top_hit(summary, "typo_en")
        human_noisy_top_hit = slice_top_hit(summary, "human_noisy_en")
        codeswitch_top_hit = slice_top_hit(summary, "codeswitch_en")
        followup_top_hit = slice_top_hit(summary, "followup_clarification")

        # Weighted objective with extra emphasis on multilingual follow-up robustness.
        objective = (
            (weighted["mode_accuracy"] * 0.19)
            + (weighted["filter_accuracy"] * 0.17)
            + (weighted["top_hit_rate"] * 0.24)
            + (weighted["missing_fields_recall"] * 0.05)
            + (ar_quality["top_hit_rate"] * 0.16)
            + (ar_quality["filter_accuracy"] * 0.07)
            + (fr_quality["top_hit_rate"] * 0.03)
            + (en_quality["top_hit_rate"] * 0.02)
            + (typo_en_top_hit * 0.02)
            + (human_noisy_top_hit * 0.03)
            + (codeswitch_top_hit * 0.04)
            + (followup_top_hit * 0.06)
        )
        objective = objective - min(0.02, max(0.0, summary["avg_latency_ms"] / 1000.0))
    finally:
        engine.SCORING.clear()
        engine.SCORING.update(snapshot)

    return {
        "objective": objective,
        "summary": summary,
        "weighted_metrics": weighted,
        "locales": {
            "ar": ar_quality,
            "fr": fr_quality,
            "en": en_quality,
        },
    }


# Handles sample candidate weights.
def sample_candidate_weights(
    rng: random.Random,
    best_weights: Dict[str, float],
    base_weights: Dict[str, float],
    trial_index: int,
    trials: int,
) -> Dict[str, float]:
    progress = (trial_index + 1) / max(1, trials)
    temperature = max(0.20, 1.05 - progress)

    sampled: Dict[str, float] = {}
    for key, (low, high) in TUNABLE_RANGES.items():
        center = best_weights.get(key, base_weights.get(key, (low + high) / 2.0))
        if rng.random() < 0.18:
            value = rng.uniform(low, high)
        else:
            base_span = max(abs(center) * 0.22, (high - low) * 0.06)
            sigma = max(0.15, base_span * temperature)
            value = rng.gauss(center, sigma)

        if key.endswith("mismatch") or key.endswith("penalty"):
            value = min(value, -0.5)
        sampled[key] = round(clamp(value, low, high), 4)
    return sampled


# Handles to env lines.
def to_env_lines(weights: Dict[str, float]) -> List[str]:
    lines: List[str] = []
    for key in sorted(weights):
        env_name = ENV_MAPPING.get(key)
        if not env_name:
            continue
        value = weights[key]
        number = int(value) if float(value).is_integer() else value
        lines.append(f"{env_name}={number}")
    return lines


# Handles main.
def main() -> None:
    parser = argparse.ArgumentParser(description="Tune AI recommender scoring weights with random search.")
    parser.add_argument(
        "--dataset",
        default="ai/ai_recommender/data/recommender_test.jsonl",
        help="Path to JSONL dataset.",
    )
    parser.add_argument("--seed", type=int, default=17, help="Random seed.")
    parser.add_argument("--trials", type=int, default=260, help="Number of random-search trials.")
    parser.add_argument(
        "--real-feedback",
        default="ai/ai_recommender/data/real_feedback.jsonl",
        help="Optional JSONL file with anonymized real feedback samples.",
    )
    parser.add_argument(
        "--real-feedback-weight",
        type=float,
        default=3.0,
        help="Base case weight for real feedback entries.",
    )
    parser.add_argument(
        "--synthetic-default-weight",
        type=float,
        default=1.0,
        help="Default case weight for synthetic entries.",
    )
    parser.add_argument(
        "--synthetic-typo-weight",
        type=float,
        default=0.85,
        help="Case weight for synthetic typo/noise entries.",
    )
    parser.add_argument(
        "--merged-dataset-output",
        default="ai/ai_recommender/data/recommender_merged_eval.jsonl",
        help="Where to write merged weighted dataset used for optimization.",
    )
    parser.add_argument(
        "--report",
        default="ai/ai_recommender/data/optimized_scoring.json",
        help="Where to write optimization report JSON.",
    )
    parser.add_argument(
        "--env-output",
        default="ai/ai_recommender/data/optimized_scoring.env",
        help="Where to write environment variables for best scoring profile.",
    )
    parser.add_argument(
        "--log-every",
        type=int,
        default=25,
        help="Print progress every N trials.",
    )
    args = parser.parse_args()

    synthetic_rows = load_jsonl(Path(args.dataset))
    if not synthetic_rows:
        raise ValueError("Dataset is empty.")

    weighted_synthetic = apply_synthetic_case_weights(
        synthetic_rows,
        default_weight=float(args.synthetic_default_weight),
        typo_weight=float(args.synthetic_typo_weight),
    )
    real_rows = load_real_feedback_rows(
        feedback_path=Path(args.real_feedback),
        real_weight=max(0.1, float(args.real_feedback_weight)),
    )
    rows = weighted_synthetic + real_rows
    merged_output_path = Path(args.merged_dataset_output)
    write_jsonl(merged_output_path, rows)

    rng = random.Random(args.seed)
    base_weights = {key: float(engine.SCORING.get(key, 0.0)) for key in TUNABLE_RANGES}
    best_weights = dict(base_weights)
    best_eval = evaluate_weights(rows, best_weights)

    for trial in range(args.trials):
        candidate_weights = sample_candidate_weights(
            rng=rng,
            best_weights=best_weights,
            base_weights=base_weights,
            trial_index=trial,
            trials=args.trials,
        )
        candidate_eval = evaluate_weights(rows, candidate_weights)

        better = candidate_eval["objective"] > (best_eval["objective"] + 1e-9)
        tie_break = (
            math.isclose(candidate_eval["objective"], best_eval["objective"], rel_tol=1e-7, abs_tol=1e-9)
            and candidate_eval["summary"]["top_hit_rate"] > best_eval["summary"]["top_hit_rate"]
        )
        if better or tie_break:
            best_weights = candidate_weights
            best_eval = candidate_eval

        if args.log_every > 0 and ((trial + 1) % args.log_every == 0 or trial == 0):
            print(
                json.dumps(
                    {
                        "trial": trial + 1,
                        "best_objective": round(best_eval["objective"], 6),
                        "best_top_hit_rate": round(best_eval["weighted_metrics"]["top_hit_rate"], 6),
                        "best_ar_top_hit_rate": round(best_eval["locales"]["ar"]["top_hit_rate"], 6),
                        "best_typo_en_top_hit_rate": round(
                            slice_top_hit(best_eval["summary"], "typo_en"),
                            6,
                        ),
                        "best_human_noisy_top_hit_rate": round(
                            slice_top_hit(best_eval["summary"], "human_noisy_en"),
                            6,
                        ),
                        "best_codeswitch_top_hit_rate": round(
                            slice_top_hit(best_eval["summary"], "codeswitch_en"),
                            6,
                        ),
                        "best_followup_top_hit_rate": round(
                            slice_top_hit(best_eval["summary"], "followup_clarification"),
                            6,
                        ),
                    }
                )
            )

    result = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "dataset": args.dataset,
        "seed": args.seed,
        "trials": args.trials,
        "dataset_breakdown": {
            "synthetic_rows": len(weighted_synthetic),
            "real_feedback_rows": len(real_rows),
            "merged_rows": len(rows),
        },
        "merged_dataset": str(merged_output_path),
        "best_objective": best_eval["objective"],
        "summary": best_eval["summary"],
        "weighted_metrics": best_eval["weighted_metrics"],
        "locale_quality": best_eval["locales"],
        "weights": best_weights,
        "base_weights": base_weights,
    }

    report_path = Path(args.report)
    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text(json.dumps(result, indent=2, ensure_ascii=False), encoding="utf-8")

    env_lines = to_env_lines(best_weights)
    env_output_path = Path(args.env_output)
    env_output_path.parent.mkdir(parents=True, exist_ok=True)
    env_output_path.write_text("\n".join(env_lines) + "\n", encoding="utf-8")

    print(
        json.dumps(
            {
                "best_objective": best_eval["objective"],
                "summary": best_eval["summary"],
                "weighted_metrics": best_eval["weighted_metrics"],
                "dataset_breakdown": result["dataset_breakdown"],
                "merged_dataset": result["merged_dataset"],
                "report": str(report_path),
                "env_file": str(env_output_path),
            },
            ensure_ascii=False,
        )
    )


if __name__ == "__main__":
    main()
