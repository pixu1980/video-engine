"""Tests for tools/check_cues.py (plan step WS8-T2).

The tool reads a project folder from argv and prints one line per problem, so these tests run it as
a process: that is the interface it actually has. A cue that is missing must be reported, a cue that
falls after its scene must be reported, and a clean project must print zero errors.
"""
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TOOL = ROOT / "tools" / "check_cues.py"


def run(project):
    """Run the tool on a project folder and return (exit code, stdout)."""
    done = subprocess.run(
        [sys.executable, "-I", str(TOOL), str(project)],
        capture_output=True,
        text=True,
        check=False,
    )

    return done.returncode, done.stdout + done.stderr


def test_a_clean_project_reports_zero_errors(project):
    code, out = run(project)

    assert "2 scenes, 0 errors" in out
    assert code == 0


def test_a_start_cue_that_is_not_in_the_transcript_is_reported(project):
    (project / "scenes.js").write_text(
        "JSV.defineVideo({ scenes: [ { id: 'one', start: '@words nobody said', draw() {} } ], overlays: [] });\n",
        encoding="utf-8",
    )
    code, out = run(project)

    assert "START NOT FOUND" in out
    assert "1 errors" in out


def test_an_inner_cue_outside_its_scene_is_reported(project):
    (project / "scenes.js").write_text(
        "JSV.defineVideo({ scenes: [\n"
        "  { id: 'one', start: '@the server', draw() {} },\n"
        "  { id: 'two', start: '@second scene', draw() {} },\n"
        "], overlays: [ { cue: '@leaked' } ] });\n",
        encoding="utf-8",
    )
    code, out = run(project)

    assert "errors" in out


def test_scenes_out_of_order_are_reported(project):
    (project / "scenes.js").write_text(
        "JSV.defineVideo({ scenes: [\n"
        "  { id: 'later', start: '@second scene', draw() {} },\n"
        "  { id: 'earlier', start: '@the server', draw() {} },\n"
        "], overlays: [] });\n",
        encoding="utf-8",
    )
    code, out = run(project)

    assert "ORDER" in out
