"""Shared fixtures for the Python suites (plan step WS8-T2).

The tools live outside any package, so the repository root and `scripts/` go on `sys.path` once here
instead of in every file. pytest collects the existing unittest files too: one command runs the whole
Python surface.
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

for folder in (ROOT, ROOT / "scripts", ROOT / "tools"):
    if str(folder) not in sys.path:
        sys.path.insert(0, str(folder))

import pytest  # noqa: E402


@pytest.fixture()
def project(tmp_path):
    """A project folder with a words.json and a scenes.js, the two files check_cues.py reads."""
    words = [
        {"w": "The", "s": 0.0, "e": 0.3},
        {"w": "server", "s": 0.3, "e": 0.9},
        {"w": "leaked", "s": 0.9, "e": 1.4},
        {"w": "a", "s": 1.4, "e": 1.5},
        {"w": "file", "s": 1.5, "e": 2.0},
        {"w": "Second", "s": 2.0, "e": 2.4},
        {"w": "scene", "s": 2.4, "e": 3.0},
    ]

    (tmp_path / "words.json").write_text(json.dumps({"duration": 3.0, "words": words, "segments": []}), encoding="utf-8")
    (tmp_path / "scenes.js").write_text(
        "JSV.defineVideo({\n"
        "  scenes: [\n"
        "    { id: 'one', start: '@the server leaked a file', draw() {} },\n"
        "    { id: 'two', start: '@second scene', draw() {} },\n"
        "  ],\n"
        "  overlays: [],\n"
        "});\n",
        encoding="utf-8",
    )

    return tmp_path
