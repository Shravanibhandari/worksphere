"""Command line entry point."""
import argparse
import csv
import sys
from datetime import date
from pathlib import Path

from .metrics import TaskTracker, summarize
from .models import RecordError
from .overdue import iter_overdue
from .reader import InputFormatError, read_records
from .reports import write_json, write_overdue_csv


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="worksphere_processing")
    p.add_argument("--input", required=True, help="activity CSV export")
    p.add_argument("--out-dir", default="out")
    p.add_argument("--as-of", help="YYYY-MM-DD (default: today)")
    p.add_argument("--strict", action="store_true", help="fail on first bad row")
    return p


def main(argv=None) -> int:
    args = build_parser().parse_args(argv)
    try:
        as_of = date.fromisoformat(args.as_of) if args.as_of else date.today()
    except ValueError:
        print("error: --as-of must be YYYY-MM-DD", file=sys.stderr)
        return 2

    out = Path(args.out_dir)
    out.mkdir(parents=True, exist_ok=True)
    tracker = TaskTracker()
    valid = rejected = 0

    with (out / "rejects.csv").open("w", newline="", encoding="utf-8") as rf:
        rw = csv.writer(rf)
        rw.writerow(["line", "reason"])

        def on_reject(line, reason, row):
            nonlocal rejected
            rejected += 1
            rw.writerow([line, reason])

        try:
            for rec in read_records(args.input, on_reject=on_reject, strict=args.strict):
                tracker.add(rec)
                valid += 1
        except (InputFormatError, RecordError) as exc:
            print(f"error: {exc}", file=sys.stderr)
            return 2

    summary = summarize(tracker, as_of)
    summary["rows_valid"] = valid
    summary["rows_rejected"] = rejected
    write_json(out / "summary.json", summary)
    overdue = write_overdue_csv(out / "overdue.csv", iter_overdue(tracker.tasks(), as_of))

    print(f"valid={valid} rejected={rejected} overdue={overdue} -> {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
