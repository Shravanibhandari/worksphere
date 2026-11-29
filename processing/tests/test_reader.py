import pytest

from worksphere_processing.models import RecordError
from worksphere_processing.reader import InputFormatError, read_records

HEADER = "org_id,task_id,project_id,user_id,event_type,timestamp,due_date\n"
GOOD = "org1,T-1,P-1,U-1,created,2026-11-01T09:00:00Z,2026-11-10\n"


def write(tmp_path, text):
    p = tmp_path / "in.csv"
    p.write_text(text, encoding="utf-8")
    return p


def test_valid_rows_are_yielded(tmp_path):
    recs = list(read_records(write(tmp_path, HEADER + GOOD)))
    assert len(recs) == 1
    assert recs[0].task_id == "T-1"


def test_bad_rows_are_rejected_with_reason_and_line(tmp_path):
    bad = "org1,T-2,P-1,,created,2026-11-01T09:00:00Z,\n"
    rejects = []
    recs = list(read_records(
        write(tmp_path, HEADER + GOOD + bad),
        on_reject=lambda n, reason, row: rejects.append((n, reason)),
    ))
    assert len(recs) == 1
    assert rejects == [(3, "missing value for 'user_id'")]


def test_strict_mode_fails_on_first_bad_row(tmp_path):
    bad = "org1,T-2,P-1,U-1,archived,2026-11-01T09:00:00Z,\n"
    with pytest.raises(RecordError, match="line 2"):
        list(read_records(write(tmp_path, HEADER + bad), strict=True))


def test_missing_file_raises_input_error(tmp_path):
    with pytest.raises(InputFormatError):
        list(read_records(tmp_path / "nope.csv"))


def test_missing_columns_and_empty_file_raise_input_error(tmp_path):
    with pytest.raises(InputFormatError, match="missing required columns"):
        list(read_records(write(tmp_path, "org_id,task_id\nx,y\n")))
    with pytest.raises(InputFormatError):
        list(read_records(write(tmp_path, "")))


def test_header_only_file_yields_nothing(tmp_path):
    assert list(read_records(write(tmp_path, HEADER))) == []
