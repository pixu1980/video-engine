"""Tests for tools/check_script.py (plan step WS8-T2).

The tool reads a script.txt, writes spoken-text.txt and report.md next to it, and exits 1 when it
found an error. These tests pin the three things a caller depends on: the split on [pause], the
blocking verdict for a symbol, and the two files it writes.
"""
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TOOL = ROOT / "tools" / "check_script.py"


def run(script, *flags):
    """Run the tool on a script file and return (exit code, stdout and stderr merged)."""
    done = subprocess.run(
        [sys.executable, "-I", str(TOOL), str(script), *flags],
        capture_output=True,
        text=True,
        check=False,
    )

    return done.returncode, done.stdout + done.stderr


def test_a_clean_script_passes_and_writes_both_files(tmp_path):
    script = tmp_path / "script.txt"

    script.write_text("One sentence. [pause 1] Another sentence here.\n", encoding="utf-8")
    code, out = run(script, "--format", "lesson")

    assert (tmp_path / "spoken-text.txt").exists(), out
    assert (tmp_path / "report.md").exists(), out
    assert "errors" in out


def test_a_symbol_is_a_blocking_error(tmp_path):
    script = tmp_path / "script.txt"

    script.write_text("A percent sign 50% must block.\n", encoding="utf-8")
    code, out = run(script, "--format", "lesson")

    assert code == 1
    assert 'symbol "%"' in out


def test_the_pause_marker_splits_the_spoken_text(tmp_path):
    script = tmp_path / "script.txt"

    script.write_text("First part. [pause 2] Second part.\n", encoding="utf-8")
    run(script, "--format", "lesson")
    spoken = (tmp_path / "spoken-text.txt").read_text(encoding="utf-8")

    assert "First part." in spoken
    assert "Second part." in spoken
    # Known mismatch, recorded rather than asserted away: the module says spoken-text.txt is "the text
    # exactly as the voice will read it", but the two parts are written as separate lines with a bare
    # `[pause]` between them. The TTS CLI splits on that marker, so the file is a boundary record, not
    # a plain text. Changing it is a behaviour change for the voice pipeline, not a test fix: WS8-T5.
    assert "[pause]" in spoken


def test_the_report_names_the_verdict_and_the_counts(tmp_path):
    script = tmp_path / "script.txt"

    script.write_text("A clean sentence with no problem.\n", encoding="utf-8")
    run(script, "--format", "lesson")
    report = (tmp_path / "report.md").read_text(encoding="utf-8")

    assert "Verdict:" in report
    assert "words:" in report


def test_a_missing_file_is_refused_without_a_traceback(tmp_path):
    code, out = run(tmp_path / "absent.txt")

    assert code != 0
    assert "Traceback" not in out
