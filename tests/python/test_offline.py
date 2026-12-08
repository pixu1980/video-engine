"""`--offline` refuses before anything is imported or sent (privacy item F3, sub-item 3.4).

The stub on PYTHONPATH raises on import and writes a sentinel first, so "no call happened" is proven by the absence
of the sentinel rather than by a network failure. The control matters as much as the test: the same stub runs without
`--offline` and must fire, otherwise a broken stub would pass the offline case for the wrong reason.
"""
import os
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
STUBS = Path(__file__).resolve().parent / "stubs"
SCRIPT = ROOT / "scripts" / "tts_edge.py"


@pytest.fixture()
def project(tmp_path):
    """A project folder and a script with an `[en]` chunk, which is the case a network call is needed for."""
    proj = tmp_path / "demo"
    (proj / "audio").mkdir(parents=True)
    script = tmp_path / "script.txt"
    script.write_text("Ciao a tutti.\n\n[en]This part would need the English voice.[/en]\n", encoding="utf-8")

    return proj, script


def run(project, script, sentinel, *args):
    env = dict(os.environ, PYTHONPATH=str(STUBS), JSV_STUB_SENTINEL=str(sentinel))

    return subprocess.run(
        # No -I here: isolated mode ignores PYTHONPATH, and the stub is the instrument.
        [sys.executable, str(SCRIPT), str(script), str(project), *args],
        cwd=ROOT, env=env, capture_output=True, text=True,
    )


def test_offline_refuses_and_never_imports_the_speech_client(project, tmp_path):
    proj, script = project
    sentinel = tmp_path / "imported.txt"

    done = run(proj, script, sentinel, "--offline")

    assert done.returncode == 2, done.stderr
    assert "offline:" in done.stderr
    assert "transcribe.py" in done.stderr
    assert not sentinel.exists(), "the speech client was imported, so the flag refused too late"
    assert not (proj / "audio" / "voice.mp3").exists()


def test_the_stub_fires_when_the_flag_is_absent(project, tmp_path):
    # The control: without this, a stub that never loads would make the test above pass for the wrong reason.
    proj, script = project
    sentinel = tmp_path / "imported.txt"

    done = run(proj, script, sentinel)

    assert sentinel.exists(), "the stub must fire when the tool is allowed to synthesize"
    assert done.returncode != 0
    assert "stub" in done.stderr.lower()
