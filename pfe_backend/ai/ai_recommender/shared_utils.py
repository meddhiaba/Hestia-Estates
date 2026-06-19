from __future__ import annotations

import json
import subprocess
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Sequence


# Handles run command.
def run_command(command: Sequence[str], cwd: Path) -> None:
    completed = subprocess.run(command, cwd=str(cwd), check=True, capture_output=True, text=True)
    if completed.stdout.strip():
        print(completed.stdout.strip())
    if completed.stderr.strip():
        print(completed.stderr.strip())


# Loads json.
def load_json(path: Path) -> Any:
    if not path.exists():
        return None
    return json.loads(path.read_text(encoding="utf-8"))


# Loads jsonl.
def load_jsonl(path: Path) -> List[Dict[str, Any]]:
    rows: List[Dict[str, Any]] = []
    if not path.exists():
        return rows

    with path.open("r", encoding="utf-8") as handle:
        for line in handle:
            content = line.strip()
            if not content:
                continue
            item = json.loads(content)
            if isinstance(item, dict):
                rows.append(item)

    return rows


# Handles write jsonl.
def write_jsonl(path: Path, rows: Iterable[Dict[str, Any]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as handle:
        for row in rows:
            handle.write(json.dumps(row, ensure_ascii=False) + "\n")


# Normalizes locale.
def normalize_locale(value: Any) -> str:
    raw = str(value or "").strip().lower()
    if raw.startswith("fr"):
        return "fr"
    if raw.startswith("ar"):
        return "ar"
    return "en"


# Handles to float or none.
def to_float_or_none(value: Any) -> Optional[float]:
    if value is None:
        return None
    try:
        parsed = float(value)
    except (TypeError, ValueError):
        return None
    return parsed if parsed == parsed else None


# Handles metric.
def metric(summary: Dict[str, Any], key: str) -> float:
    try:
        return float(summary.get(key) or 0.0)
    except (TypeError, ValueError):
        return 0.0


# Handles slice top hit.
def slice_top_hit(summary: Dict[str, Any], slice_name: str) -> float:
    slices = summary.get("scenario_slices") if isinstance(summary.get("scenario_slices"), dict) else {}
    selected = slices.get(slice_name) if isinstance(slices.get(slice_name), dict) else {}
    try:
        return float(selected.get("top_hit_rate") or 0.0)
    except (TypeError, ValueError):
        return 0.0


# Handles count jsonl rows.
def count_jsonl_rows(path: Path) -> int:
    if not path.exists():
        return 0
    count = 0
    with path.open("r", encoding="utf-8") as handle:
        for line in handle:
            if line.strip():
                count += 1
    return count


# Resolves path.
def resolve_path(path_like: str, base_dir: Path | None = None) -> Path:
    target = Path(path_like)
    if target.is_absolute():
        return target
    root = base_dir or Path.cwd()
    return (root / target).resolve()
