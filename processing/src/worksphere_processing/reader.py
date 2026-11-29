"""Streaming reader: yields valid records one at a time."""
from __future__ import annotations

import csv
from collections.abc import Callable, Iterator
from pathlib import Path

from .models import REQUIRED_COLUMNS, ActivityRecord, RecordError, parse_row

RejectHandler = Callable[[int, str, dict], None]


class InputFormatError(Exception):
    """Raised when the file itself is unusable (missing file/columns)."""


def read_records(
    path: str | Path,
    on_reject: RejectHandler | None = None,
    strict: bool = False,
) -> Iterator[ActivityRecord]:
    """Stream ActivityRecords from a CSV without loading it all in memory.

    Bad rows are passed to ``on_reject(line_no, reason, row)`` and skipped.
    With ``strict=True`` the first bad row raises RecordError instead.
    """
    path = Path(path)
    try:
        f = path.open(newline="", encoding="utf-8-sig")
    except OSError as exc:
        raise InputFormatError(f"cannot open input file: {exc.strerror}") from exc

    with f:
        reader = csv.DictReader(f)
        missing = [c for c in REQUIRED_COLUMNS if c not in (reader.fieldnames or [])]
        if missing:
            raise InputFormatError(f"missing required columns: {', '.join(missing)}")

        for row in reader:
            try:
                yield parse_row(row)
            except RecordError as exc:
                if strict:
                    raise RecordError(f"line {reader.line_num}: {exc}") from exc
                if on_reject:
                    on_reject(reader.line_num, str(exc), row)