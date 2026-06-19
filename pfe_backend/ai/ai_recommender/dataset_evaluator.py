from __future__ import annotations

import argparse
import json
import statistics
import time
from pathlib import Path
from typing import Any, Callable, Dict, List

from engine import build_response


# Loads jsonl.
def load_jsonl(path: Path) -> List[Dict[str, Any]]:
    rows: List[Dict[str, Any]] = []
    with path.open("r", encoding="utf-8") as handle:
        for line in handle:
            content = line.strip()
            if not content:
                continue
            rows.append(json.loads(content))
    return rows


# Compares value.
def compare_value(expected: Any, actual: Any) -> bool:
    if expected is None:
        return actual is None
    if isinstance(expected, (int, float)) and isinstance(actual, (int, float)):
        return abs(float(expected) - float(actual)) <= 0.01
    return expected == actual


# Handles percentile.
def percentile(values: List[float], p: float) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    if len(ordered) == 1:
        return ordered[0]
    position = (len(ordered) - 1) * p
    lower = int(position)
    upper = min(lower + 1, len(ordered) - 1)
    weight = position - lower
    return ordered[lower] * (1 - weight) + ordered[upper] * weight


# Handles evaluate case.
def evaluate_case(row: Dict[str, Any]) -> Dict[str, Any]:
    payload = row.get("payload") if isinstance(row.get("payload"), dict) else {}
    expected = row.get("expected") if isinstance(row.get("expected"), dict) else {}

    started = time.perf_counter()
    output = build_response(payload)
    elapsed_ms = (time.perf_counter() - started) * 1000.0

    mode_expected = expected.get("mode")
    mode_actual = output.get("mode")
    mode_ok = mode_expected == mode_actual

    filter_checks = 0
    filter_hits = 0
    missing_required = 0
    missing_hits = 0
    top_hit = None
    min_items_ok = None

    if mode_expected == "recommendations":
        expected_filters = expected.get("filters") if isinstance(expected.get("filters"), dict) else {}
        actual_filters = output.get("filters_used") if isinstance(output.get("filters_used"), dict) else {}
        for key, value in expected_filters.items():
            filter_checks += 1
            if compare_value(value, actual_filters.get(key)):
                filter_hits += 1

        expected_top = expected.get("top_property_ids") if isinstance(expected.get("top_property_ids"), list) else []
        actual_items = output.get("items") if isinstance(output.get("items"), list) else []
        actual_top = {str(item.get("property_id") or "") for item in actual_items if isinstance(item, dict)}
        top_hit = True if not expected_top else any(str(prop_id) in actual_top for prop_id in expected_top)

        min_required = int(expected.get("min_recommendations") or 0)
        min_items_ok = len(actual_items) >= min_required

    if mode_expected == "clarification":
        required_missing = expected.get("required_missing_fields") if isinstance(expected.get("required_missing_fields"), list) else []
        missing_required = len(required_missing)
        actual_missing = output.get("missing_fields") if isinstance(output.get("missing_fields"), list) else []
        actual_missing_set = {str(value) for value in actual_missing}
        for field in required_missing:
            if str(field) in actual_missing_set:
                missing_hits += 1

    return {
        "id": row.get("id"),
        "scenario_kind": row.get("scenario_kind"),
        "locale": payload.get("locale"),
        "case_weight": float(row.get("case_weight") or 1.0),
        "mode_expected": mode_expected,
        "mode_actual": mode_actual,
        "mode_ok": mode_ok,
        "filter_checks": filter_checks,
        "filter_hits": filter_hits,
        "missing_required": missing_required,
        "missing_hits": missing_hits,
        "top_hit": top_hit,
        "min_items_ok": min_items_ok,
        "elapsed_ms": elapsed_ms,
    }


# Handles summarize subset.
def summarize_subset(results: List[Dict[str, Any]]) -> Dict[str, Any]:
    total = len(results)
    if total == 0:
        return {
            "count": 0,
            "mode_accuracy": 0.0,
            "filter_accuracy": 0.0,
            "top_hit_rate": 0.0,
            "avg_latency_ms": 0.0,
        }

    mode_ok = sum(1 for row in results if row["mode_ok"])
    total_filter_checks = sum(row["filter_checks"] for row in results)
    total_filter_hits = sum(row["filter_hits"] for row in results)
    top_rows = [row for row in results if row["top_hit"] is not None]
    top_hits = sum(1 for row in top_rows if row["top_hit"])
    latencies = [row["elapsed_ms"] for row in results]
    return {
        "count": total,
        "mode_accuracy": mode_ok / total,
        "filter_accuracy": (total_filter_hits / total_filter_checks) if total_filter_checks else 0.0,
        "top_hit_rate": (top_hits / len(top_rows)) if top_rows else 0.0,
        "avg_latency_ms": statistics.fmean(latencies) if latencies else 0.0,
    }


# Handles summarize.
def summarize(results: List[Dict[str, Any]]) -> Dict[str, Any]:
    total = len(results)
    mode_ok = sum(1 for row in results if row["mode_ok"])

    total_filter_checks = sum(row["filter_checks"] for row in results)
    total_filter_hits = sum(row["filter_hits"] for row in results)

    total_missing_required = sum(row["missing_required"] for row in results)
    total_missing_hits = sum(row["missing_hits"] for row in results)

    top_rows = [row for row in results if row["top_hit"] is not None]
    top_hits = sum(1 for row in top_rows if row["top_hit"])

    min_items_rows = [row for row in results if row["min_items_ok"] is not None]
    min_items_hits = sum(1 for row in min_items_rows if row["min_items_ok"])

    latencies = [row["elapsed_ms"] for row in results]

    by_locale: Dict[str, Dict[str, Any]] = {}
    for locale in {"en", "fr", "ar"}:
        subset = [row for row in results if row.get("locale") == locale]
        if not subset:
            continue
        by_locale[locale] = {
            "count": len(subset),
            "mode_accuracy": sum(1 for row in subset if row["mode_ok"]) / len(subset),
            "avg_latency_ms": statistics.fmean(row["elapsed_ms"] for row in subset),
        }

    scenario_slices: Dict[str, Dict[str, Any]] = {}
    slice_specs: Dict[str, Callable[[Dict[str, Any]], bool]] = {
        "typo_en": lambda row: row.get("locale") == "en" and row.get("scenario_kind") == "typo",
        "human_noisy_en": lambda row: row.get("locale") == "en" and row.get("scenario_kind") == "human_noisy",
        "codeswitch_en": lambda row: row.get("locale") == "en" and row.get("scenario_kind") == "code_switch",
        "multilingual_clean": lambda row: str(row.get("scenario_kind") or "") in {
            "full",
            "multi_location",
            "budget_range",
            "must_haves",
            "personalized",
        },
        "followup_clarification": lambda row: str(row.get("scenario_kind") or "") in {
            "followup_budget",
            "expand_area",
            "adjust_budget_followup",
            "expand_area_explicit",
            "partial_followup",
        },
    }
    for slice_name, predicate in slice_specs.items():
        subset = [row for row in results if predicate(row)]
        scenario_slices[slice_name] = summarize_subset(subset)

    return {
        "total_cases": total,
        "mode_accuracy": (mode_ok / total) if total else 0.0,
        "filter_accuracy": (total_filter_hits / total_filter_checks) if total_filter_checks else 0.0,
        "missing_fields_recall": (total_missing_hits / total_missing_required) if total_missing_required else 0.0,
        "top_hit_rate": (top_hits / len(top_rows)) if top_rows else 0.0,
        "min_items_rate": (min_items_hits / len(min_items_rows)) if min_items_rows else 0.0,
        "avg_latency_ms": statistics.fmean(latencies) if latencies else 0.0,
        "p95_latency_ms": percentile(latencies, 0.95),
        "locales": by_locale,
        "scenario_slices": scenario_slices,
    }


# Handles main.
def main() -> None:
    parser = argparse.ArgumentParser(description="Evaluate AI recommender against generated dataset.")
    parser.add_argument(
        "--dataset",
        default="ai/ai_recommender/data/recommender_test.jsonl",
        help="Path to dataset JSONL file",
    )
    parser.add_argument(
        "--report",
        default="ai/ai_recommender/data/evaluation_report.json",
        help="Path to output report JSON file",
    )
    args = parser.parse_args()

    dataset_path = Path(args.dataset)
    report_path = Path(args.report)
    rows = load_jsonl(dataset_path)

    results = [evaluate_case(row) for row in rows]
    summary = summarize(results)
    report = {
        "dataset": str(dataset_path),
        "summary": summary,
        "results": results,
    }

    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False))


if __name__ == "__main__":
    main()
