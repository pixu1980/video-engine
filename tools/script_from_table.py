"""Extract the "Voice" column from the table in script-table.md and write script.txt for tts_edge.py.

Usage: python -I tools/script_from_table.py <project-folder> [--quiz-pause 10] [--questions 26,28,30,32,34]
One line = one paragraph (blank line = longer pause). After the question lines it appends [pause N] (countdown).
"""
import argparse
import re
from pathlib import Path

ap = argparse.ArgumentParser()
ap.add_argument("project")
ap.add_argument("--quiz-pause", type=int, default=10)
ap.add_argument("--questions", default="")
a = ap.parse_args()

proj = Path(a.project)
questions = {int(x) for x in a.questions.split(",") if x.strip()}
rows = (proj / "script-table.md").read_text(encoding="utf-8").splitlines()
lines = []
for r in rows:
    m = re.match(r"^\|\s*(\d+)\s*\|(.+?)\|", r)
    if m:
        n, voice = int(m.group(1)), m.group(2).strip()
        lines.append((n, voice))

out = []
for n, voice in lines:
    out.append(voice)
    if n in questions:
        out.append(f"[pause {a.quiz_pause}]")
(proj / "script.txt").write_text("\n\n".join(out) + "\n", encoding="utf-8")
print(f"{len(lines)} lines -> {proj / 'script.txt'} ({sum(len(v.split()) for _, v in lines)} words, {len(questions)} quiz pauses)")
