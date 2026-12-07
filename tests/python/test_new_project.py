"""Tests for scripts/new_project.py (security item S4, plan step WS2-T2).

Measured before the fix: `new_project.py ../escaped --root /tmp/np2` created `/tmp/escaped`, because the
tool joined the raw argument to the root. A CLI that writes folders has to refuse a path where it wants
a name.
"""
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
TOOL = ROOT / "scripts" / "new_project.py"


def run(slug, root):
    """Run the tool and return (exit code, output)."""
    done = subprocess.run(
        [sys.executable, "-I", str(TOOL), slug, "--root", str(root)],
        capture_output=True,
        text=True,
        check=False,
    )

    return done.returncode, done.stdout + done.stderr


@pytest.mark.parametrize("slug", ["../escaped", "/abs", "a..b", ""])
def test_a_path_or_a_dirty_name_is_refused_and_creates_nothing(slug, tmp_path):
    root = tmp_path / "videos"

    code, out = run(slug, root)

    assert code == 1, out
    assert "slug" in out.lower()
    assert not root.exists() or list(root.iterdir()) == [], "nothing may be created"


def test_a_clean_slug_creates_the_project(tmp_path):
    root = tmp_path / "videos"

    code, out = run("my-video", root)

    assert code == 0, out
    assert (root / "my-video" / "scenes.js").exists()
    assert (root / "my-video" / "brief.md").exists()


def test_a_name_that_needs_repair_is_refused_with_the_usable_form(tmp_path):
    code, out = run("My Video!", tmp_path / "videos")

    assert code == 1
    assert "'my-video'" in out, "the message names the form the caller can pass"
