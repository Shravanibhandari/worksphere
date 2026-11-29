import csv
import json
from pathlib import Path

from worksphere_processing.cli import main

SAMPLE = Path(__file__).parent.parent / "samples" / "activity_sample.csv"


def test_end_to_end_on_sample(tmp_path):
    code = main(["--input", str(SAMPLE), "--out-dir", str(tmp_path),
                 "--as-of", "2026-11-29"])
    assert code == 0
    summary = json.loads((tmp_path / "summary.json").read_text())
    assert summary["rows_valid"] == 8 and summary["rows_rejected"] == 3
    with (tmp_path / "overdue.csv").open() as f:
        rows = list(csv.DictReader(f))
    assert [r["task_id"] for r in rows] == ["T-2"]


def test_strict_mode_returns_error_code(tmp_path, capsys):
    code = main(["--input", str(SAMPLE), "--out-dir", str(tmp_path),
                 "--as-of", "2026-11-29", "--strict"])
    assert code == 2
    assert "line 10" in capsys.readouterr().err


def test_missing_input_returns_error_code(tmp_path):
    code = main(["--input", str(tmp_path / "nope.csv"), "--out-dir", str(tmp_path)])
    assert code == 2


def test_invalid_as_of_returns_error_code(tmp_path):
    code = main(["--input", str(SAMPLE), "--out-dir", str(tmp_path),
                 "--as-of", "29/11/2026"])
    assert code == 2
