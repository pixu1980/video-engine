"""Create the folder for a new video.

usage: python -I new_project.py <slug> [--root ./videos] [--format lesson|short] [--audio file.mp3] [--profile explainer-generic]

Creates: <root>/<slug>/{brief.md, scenes.js (from the format example), audio/, assets/, storyboard/, out/}
"""
import argparse
import re
import datetime
import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from jsv_common import private_write  # noqa: E402

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
SKILL = Path(__file__).resolve().parent.parent
EXAMPLES = {"lesson": "lesson-16x9.scenes.js", "short": "short-quiz-9x16.scenes.js"}

BRIEF = """# Brief — {slug}
Date: {date}
Profile: {profile}
Format: {fmt}

## Teaching goal
- Topic:
- Audience / subject:
- What the viewer should be able to do at the end:

## Audio
- Source: (recorded / edge-tts / none)
- File:
- Duration:

## Style
- Theme: institutional
- References:

## Structure (scenes with timings)
| # | id | start | end | content | components |
|---|----|-------|-----|---------|------------|

## To verify (legal references, numbers, dates)
-

## Revision log
-
"""


SLUG_OK = re.compile(r"^[a-z0-9][a-z0-9-]*$")


def slugify(raw: str) -> str:
    """A folder name from a human string: lowercase, [a-z0-9-], no leading dot or dash.

    The traversal fix (S4) is here rather than in the join: `Path(root) / "../escaped"` escapes the
    root by construction, so the only safe move is to stop a separator from surviving at all.
    """
    lowered = str(raw).strip().lower()
    cleaned = re.sub(r"[^a-z0-9]+", "-", lowered).strip("-")

    return cleaned


def check_slug(raw: str) -> str:
    """The slug to use, or SystemExit with a reason. Nothing is created before this passes."""
    if not str(raw).strip():
        raise SystemExit("slug is empty: give a name, e.g. my-video")

    slug = slugify(raw)

    if not slug:
        raise SystemExit(f"slug {raw!r} has no usable characters: use letters, digits and dashes")
    if not SLUG_OK.match(slug):
        raise SystemExit(f"slug {raw!r} is not usable after sanitising: {slug!r}")
    if "/" in raw or "\\" in raw or Path(raw).is_absolute():
        raise SystemExit(f"slug {raw!r} contains a path separator: give a name, not a path")

    # Strict on purpose (S4, gate case `a..b`): a name that has to be repaired is a name the caller did
    # not mean. Refuse and print the form they can pass instead of creating a folder nobody expected.
    if slug != str(raw):
        raise SystemExit(f"slug {raw!r} is not a clean slug: use {slug!r}")

    return slug


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("slug")
    ap.add_argument("--root", default="videos")
    ap.add_argument("--format", default="lesson", choices=sorted(EXAMPLES))
    ap.add_argument("--audio", default=None)
    ap.add_argument("--profile", default="explainer-generic", help="name of a file in profiles/ (only noted in the brief)")
    a = ap.parse_args()
    slug = check_slug(a.slug)
    root = Path(a.root).resolve()
    proj = root / slug

    # Belt and braces: even after sanitising, the resolved parent must be the root.
    if proj.resolve().parent != root:
        raise SystemExit(f"refusing to create outside {root}: {proj}")
    if (proj / "scenes.js").exists():
        raise SystemExit(f"Already exists: {proj} (not overwriting)")
    for d in ("audio", "assets", "storyboard", "out"):
        (proj / d).mkdir(parents=True, exist_ok=True)
    shutil.copy(SKILL / "engine" / "examples" / EXAMPLES[a.format], proj / "scenes.js")
    private_write(proj / "brief.md", BRIEF.format(slug=slug, date=datetime.date.today().isoformat(), profile=a.profile, fmt=a.format))
    if a.audio:
        src = Path(a.audio).resolve()
        shutil.copy(src, proj / "audio" / src.name)
        print(f"Audio copied to {proj / 'audio' / src.name}")
    print(f"Project created: {proj}")


if __name__ == "__main__":
    main()
