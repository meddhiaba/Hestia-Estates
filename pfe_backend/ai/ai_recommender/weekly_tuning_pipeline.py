from __future__ import annotations

import argparse
import json
import shutil
import sys
from datetime import datetime, timezone
from pathlib import Path

from shared_utils import count_jsonl_rows, load_json, metric, resolve_path, run_command, slice_top_hit


# Handles main.
def main() -> None:
    parser = argparse.ArgumentParser(
        description="Weekly AI tuning batch: regenerate dataset, evaluate, optimize, and promote with quality gates."
    )
    parser.add_argument("--output-dir", default="ai/ai_recommender/data")
    parser.add_argument("--train-size", type=int, default=2400)
    parser.add_argument("--test-size", type=int, default=600)
    parser.add_argument("--message-type-count", type=int, default=100)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--trials", type=int, default=160)
    parser.add_argument("--real-feedback", default="ai/ai_recommender/data/real_feedback.jsonl")
    parser.add_argument("--real-feedback-weight", type=float, default=3.0)
    parser.add_argument(
        "--augment-feedback-count",
        type=int,
        default=120,
        help="How many synthetic feedback rows to append before optimization.",
    )
    parser.add_argument("--min-typo-gain", type=float, default=0.003)
    parser.add_argument(
        "--min-followup-no-drop",
        action="store_true",
        help="Require follow-up slice top-hit not to drop from baseline.",
    )
    parser.add_argument(
        "--min-codeswitch-no-drop",
        action="store_true",
        help="Require code-switch slice top-hit not to drop from baseline.",
    )
    parser.add_argument("--evaluation-report", default="ai/ai_recommender/data/evaluation_report.json")
    parser.add_argument("--optimizer-report", default="ai/ai_recommender/data/optimized_scoring.json")
    parser.add_argument("--optimizer-env", default="ai/ai_recommender/data/optimized_scoring.env")
    parser.add_argument("--promoted-env-output", default="ai/ai_recommender/data/optimized_scoring_promoted.env")
    parser.add_argument("--status-output", default="ai/ai_recommender/data/weekly_batch_status.json")
    args = parser.parse_args()

    script_dir = Path(__file__).resolve().parent
    repo_root = script_dir.parents[1] if script_dir.parts[-2:] == ("ai", "ai_recommender") else script_dir.parent

    generator_path = script_dir / "dataset_generator.py"
    augmenter_path = script_dir / "feedback_augmenter.py"
    evaluator_path = script_dir / "dataset_evaluator.py"
    optimizer_path = script_dir / "weight_optimizer.py"

    output_dir_path = resolve_path(args.output_dir)
    dataset_path = output_dir_path / "recommender_test.jsonl"
    message_types_path = output_dir_path / "recommender_message_types_100.json"
    evaluation_report_path = resolve_path(args.evaluation_report)
    optimizer_report_path = resolve_path(args.optimizer_report)
    optimizer_env_path = resolve_path(args.optimizer_env)
    promoted_env_path = resolve_path(args.promoted_env_output)
    status_path = resolve_path(args.status_output)
    feedback_path = resolve_path(args.real_feedback)

    run_command(
        [
            sys.executable,
            str(generator_path),
            "--output-dir",
            str(output_dir_path),
            "--train-size",
            str(args.train_size),
            "--test-size",
            str(args.test_size),
            "--message-type-count",
            str(args.message_type_count),
            "--message-types-output",
            str(message_types_path),
            "--seed",
            str(args.seed),
        ],
        cwd=repo_root,
    )

    feedback_before = count_jsonl_rows(feedback_path)
    if int(args.augment_feedback_count) > 0:
        run_command(
            [
                sys.executable,
                str(augmenter_path),
                "--message-types",
                str(message_types_path),
                "--output",
                str(feedback_path),
                "--append-count",
                str(int(args.augment_feedback_count)),
                "--seed",
                str(args.seed + 19),
            ],
            cwd=repo_root,
        )
    feedback_after = count_jsonl_rows(feedback_path)

    run_command(
        [
            sys.executable,
            str(evaluator_path),
            "--dataset",
            str(dataset_path),
            "--report",
            str(evaluation_report_path),
        ],
        cwd=repo_root,
    )

    run_command(
        [
            sys.executable,
            str(optimizer_path),
            "--dataset",
            str(dataset_path),
            "--trials",
            str(args.trials),
            "--real-feedback",
            str(feedback_path),
            "--real-feedback-weight",
            str(args.real_feedback_weight),
            "--merged-dataset-output",
            str(output_dir_path / "recommender_merged_eval.jsonl"),
            "--report",
            str(optimizer_report_path),
            "--env-output",
            str(optimizer_env_path),
        ],
        cwd=repo_root,
    )

    baseline_report = load_json(evaluation_report_path)
    baseline_summary = baseline_report.get("summary") if isinstance(baseline_report.get("summary"), dict) else {}
    candidate_report = load_json(optimizer_report_path)
    candidate_summary = candidate_report.get("summary") if isinstance(candidate_report.get("summary"), dict) else {}

    baseline_mode = metric(baseline_summary, "mode_accuracy")
    baseline_filter = metric(baseline_summary, "filter_accuracy")
    baseline_top = metric(baseline_summary, "top_hit_rate")
    baseline_typo = slice_top_hit(baseline_summary, "typo_en")
    baseline_followup = slice_top_hit(baseline_summary, "followup_clarification")
    baseline_codeswitch = slice_top_hit(baseline_summary, "codeswitch_en")

    candidate_mode = metric(candidate_summary, "mode_accuracy")
    candidate_filter = metric(candidate_summary, "filter_accuracy")
    candidate_top = metric(candidate_summary, "top_hit_rate")
    candidate_typo = slice_top_hit(candidate_summary, "typo_en")
    candidate_followup = slice_top_hit(candidate_summary, "followup_clarification")
    candidate_codeswitch = slice_top_hit(candidate_summary, "codeswitch_en")

    gate_overall = (
        (candidate_mode >= baseline_mode)
        and (candidate_filter >= baseline_filter)
        and (candidate_top >= baseline_top)
    )
    gate_typo = candidate_typo >= (baseline_typo + float(args.min_typo_gain))
    gate_followup = (candidate_followup >= baseline_followup) if args.min_followup_no_drop else True
    gate_codeswitch = (candidate_codeswitch >= baseline_codeswitch) if args.min_codeswitch_no_drop else True
    promoted = gate_overall and gate_typo and gate_followup and gate_codeswitch and optimizer_env_path.exists()

    if promoted:
        promoted_env_path.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(optimizer_env_path, promoted_env_path)

    status = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "baseline": {
            "mode_accuracy": baseline_mode,
            "filter_accuracy": baseline_filter,
            "top_hit_rate": baseline_top,
            "typo_en_top_hit_rate": baseline_typo,
            "followup_top_hit_rate": baseline_followup,
            "codeswitch_top_hit_rate": baseline_codeswitch,
        },
        "candidate": {
            "mode_accuracy": candidate_mode,
            "filter_accuracy": candidate_filter,
            "top_hit_rate": candidate_top,
            "typo_en_top_hit_rate": candidate_typo,
            "followup_top_hit_rate": candidate_followup,
            "codeswitch_top_hit_rate": candidate_codeswitch,
        },
        "gates": {
            "no_drop_overall": gate_overall,
            "typo_gain": gate_typo,
            "min_typo_gain": float(args.min_typo_gain),
            "followup_no_drop": gate_followup,
            "codeswitch_no_drop": gate_codeswitch,
            "enforce_followup_no_drop": bool(args.min_followup_no_drop),
            "enforce_codeswitch_no_drop": bool(args.min_codeswitch_no_drop),
        },
        "promoted": promoted,
        "artifacts": {
            "dataset": str(dataset_path),
            "evaluation_report": str(evaluation_report_path),
            "optimizer_report": str(optimizer_report_path),
            "optimizer_env": str(optimizer_env_path),
            "promoted_env": str(promoted_env_path) if promoted else None,
            "real_feedback": str(args.real_feedback),
            "real_feedback_path": str(feedback_path),
            "real_feedback_before": feedback_before,
            "real_feedback_after": feedback_after,
            "real_feedback_added": max(0, feedback_after - feedback_before),
        },
    }

    status_path.parent.mkdir(parents=True, exist_ok=True)
    status_path.write_text(json.dumps(status, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(status, ensure_ascii=False))


if __name__ == "__main__":
    main()
