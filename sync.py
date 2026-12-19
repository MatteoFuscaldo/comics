#!/usr/bin/env python3
"""Validate comics.json and generate comics-data.js for file:// viewing."""

from __future__ import annotations

import json
import os
import sys
import tempfile
from pathlib import Path
from typing import Any

DEFAULT_DIR = Path(__file__).resolve().parent


def validate_library(data: Any) -> dict[str, Any]:
    """Validate the top-level library structure and return it if valid."""
    if not isinstance(data, dict):
        raise ValueError("Library JSON root must be an object.")

    for key, expected_type in (
        ("profile", dict),
        ("recommendations", list),
        ("history", list),
    ):
        if key not in data:
            raise ValueError(f"Missing required top-level key: '{key}'.")
        if not isinstance(data[key], expected_type):
            raise ValueError(
                f"Key '{key}' must be a {expected_type.__name__}, got {type(data[key]).__name__}."
            )

    return data


def atomic_write_text(target: Path, content: str) -> None:
    """Write text atomically using a temporary file in the target directory."""
    fd, tmp_path = tempfile.mkstemp(
        dir=str(target.parent), prefix=f".{target.name}.", suffix=".tmp"
    )
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            handle.write(content)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(tmp_path, target)
    except Exception:
        if os.path.exists(tmp_path):
            os.unlink(tmp_path)
        raise


def write_comics_data_js(data: dict[str, Any], target_path: Path) -> None:
    """Serialize validated library data into window.COMICS_LIBRARY_DATA JS file."""
    pretty_json = json.dumps(data, indent=2, ensure_ascii=False)
    js_payload = (
        "// Auto-generated from comics.json by sync.py — do not edit manually.\n"
        f"window.COMICS_LIBRARY_DATA = {pretty_json};\n"
    )
    atomic_write_text(target_path, js_payload)


def resolve_comics_json_path(base_dir: Path = DEFAULT_DIR) -> Path:
    """Resolve comics.json preferring the private data/ repository when present."""
    private_dir = base_dir / "data"
    private_json = private_dir / "comics.json"
    if private_json.exists() or private_dir.is_dir():
        return private_json
    return base_dir / "comics.json"


def sync_library(base_dir: Path = DEFAULT_DIR) -> dict[str, Any]:
    """Read comics.json, validate it, and regenerate comics-data.js."""
    json_path = resolve_comics_json_path(base_dir)
    js_path = base_dir / "comics-data.js"

    if not json_path.exists():
        raise FileNotFoundError(f"Could not find {json_path}")

    with json_path.open("r", encoding="utf-8") as handle:
        raw_data = json.load(handle)

    data = validate_library(raw_data)
    write_comics_data_js(data, js_path)
    return data


def main() -> int:
    try:
        data = sync_library(DEFAULT_DIR)
    except (OSError, json.JSONDecodeError, ValueError) as exc:
        print(f"Sync failed: {exc}", file=sys.stderr)
        return 1

    history_count = len(data["history"])
    rec_count = len(data["recommendations"])
    print(
        f"Synced comics-data.js successfully "
        f"({history_count} history item(s), {rec_count} recommendation(s))."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
