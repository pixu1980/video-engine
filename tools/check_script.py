"""
Check a script (script.txt of the js-video skill) before generating the audio.

It uses the same pipeline as scripts/tts_lib.py: it splits the text on the [pause N] markers
and, when a pronunciation preprocessor is available (--preprocessor or the JSV_TTS_PREPROCESSOR
variable, the same one as scripts/tts_lib.py), it runs every piece through the preprocessor.
Acronyms are compared against the preprocessor dictionary (_ACRONIMI_PAROLA and, when the module
exposes it, the JSON at _PRONUNCE_CUSTOM_PATH); without a dictionary they become warnings.
Next to the script it writes:
  - spoken-text.txt : the text exactly as the voice will read it
  - report.md       : errors (blocking) and warnings, with the line number

Usage:
    python tools/check_script.py videos/my-video/script.txt [--format short] [--preprocessor my_prep.py]

Exits with code 1 when there is at least one error: the script must not be sent to the TTS.
"""

from __future__ import annotations

import argparse
import importlib.util
import json
import re
import sys
import warnings
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parent.parent / "scripts"
WORDS_PER_MINUTE = 125          # measured on Italian lessons with Edge TTS at speed -8%
DURATIONS = {"lesson": (15, 25), "short": (0.5, 1.5)}  # minutes: YouTube lesson, 9:16 short
LONG_SENTENCE = 35              # words
PAUSE = re.compile(r"\[pause\s+(\d+(?:[.,]\d+)?)\s*s?\]", re.IGNORECASE)
# [en]...[/en]: read by the English voice of the TTS CLI, without preprocessor: out of scope here
ENGLISH = re.compile(r"\[en\].*?\[/en\]", re.IGNORECASE | re.DOTALL)

VOWELS = "aeiouàèéìòù"
# masculine articles and prepositions -> elided form before an acronym read with an initial vowel
ELISION = {"il": "l'", "del": "dell'", "al": "all'", "dal": "dall'", "nel": "nell'", "sul": "sull'"}
FEMININE = {"la", "della", "alla", "dalla", "nella", "sulla"}

ACRONYM = re.compile(r"\b[A-Z][A-Za-z]*[A-Z][A-Za-z]*\b")  # at least two capitals: ANAC, NASpI, AdE
ABBREVIATION = re.compile(
    r"\b(?:art|artt|c|co|lett|cfr|ecc|ss|nn?|pag|pagg|sez|cost|cass|par|cap|cpv|sent|ord|"
    r"L|D|DL|DM|Lgs|cod|reg|dir|all|tab)\.(?=\s|$|\d)", re.IGNORECASE)
DOTTED_ACRONYM = re.compile(r"\b(?:[A-Za-z]{1,3}\.){2,}")      # D.P.R., P.A., D.Lgs.
NUMBER_YEAR = re.compile(r"\b\d{1,4}\s*/\s*\d{2,4}\b")
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from jsv_common import private_write  # noqa: E402

DECIMAL = re.compile(r"\b\d+[.,]\d+\b")
SYMBOL = re.compile(r"[§%°º€&/=<>+*#_\[\]{}|~^@]")


def load_preprocessor(chosen: str | None):
    """(pronunciation function or None, acronym -> spoken form dictionary or None, path or None)."""
    sys.path.insert(0, str(SCRIPTS))
    warnings.filterwarnings("ignore", category=SyntaxWarning)
    import tts_lib
    path = chosen if chosen is not None else tts_lib.DEFAULT_PREPROCESSOR
    if not path:
        return None, None, None
    path = Path(path)
    if not path.is_file():
        sys.exit(f"preprocessor not found: {path}")
    pre = tts_lib.load_preprocessor(path)
    spec = importlib.util.spec_from_file_location("check_preprocessor", str(path))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    if not hasattr(m, "_ACRONIMI_PAROLA"):
        return pre, None, path
    pronunciations = {k.upper(): v for k, v in m._ACRONIMI_PAROLA.items()}
    custom = getattr(m, "_PRONUNCE_CUSTOM_PATH", None)
    if custom and Path(custom).exists():
        pronunciations.update({k.upper(): v for k, v in json.loads(Path(custom).read_text(encoding="utf-8")).items()})
    return pre, pronunciations, path


class Report:
    def __init__(self):
        self.errors: list[str] = []
        self.warnings: list[str] = []

    def error(self, line, msg):
        self.errors.append(f"line {line}: {msg}" if line else msg)

    def warning(self, line, msg):
        self.warnings.append(f"line {line}: {msg}" if line else msg)


def check_source(lines: list[str], pronunciations: dict | None, report: Report):
    for n, line in enumerate(lines, 1):
        s = PAUSE.sub(" ", line).strip()
        if not s:
            continue
        if re.match(r"^(#|[-*+]\s|\d+[.)]\s|\||>|```)", s):
            report.error(n, "Markdown syntax (heading, list, table, quote or code): the script is plain text and it would be read aloud")
        if re.search(r"\*\*|__|\[[^\]]+\]\(", s):
            report.error(n, "Markdown bold, italic or link: the symbols would be read aloud")

        for m in DOTTED_ACRONYM.finditer(s):
            report.error(n, f"\"{m.group(0)}\": acronym with dots, spell it out (e.g. \"decreto legislativo\")")
        for m in ABBREVIATION.finditer(s):
            report.error(n, f"\"{m.group(0)}\": abbreviation, spell it out (article, paragraph, letter, law...)")
        for m in NUMBER_YEAR.finditer(s):
            report.error(n, f"\"{m.group(0)}\": write \"number of the year\" (e.g. \"241 del 1990\")")
        for m in DECIMAL.finditer(s):
            report.error(n, f"\"{m.group(0)}\": number with decimals or a separator, write it in words")
        for m in re.finditer(r"\b\d{6,}\b", s):
            report.error(n, f"\"{m.group(0)}\": number too big for the preprocessor, write it in words")
        for m in re.finditer(r"\b\d+[A-Za-z]+\b|\b[A-Za-z]+\d+\b", s):
            report.error(n, f"\"{m.group(0)}\": digits attached to letters, separate them or write them in words")
        for m in SYMBOL.finditer(s):
            report.error(n, f"symbol \"{m.group(0)}\": write it in words")
        if "(" in s or ")" in s:
            report.warning(n, "parentheses: the voice does not pause, prefer a sentence with commas")

        for m in ACRONYM.finditer(s):
            acronym = m.group(0)
            if pronunciations is None:
                report.warning(n, f"acronym \"{acronym}\": without a pronunciation dictionary, listen to how the voice reads it")
                continue
            if acronym.upper() not in pronunciations:
                report.error(n, f"acronym \"{acronym}\" has no pronunciation in the preprocessor dictionary")
                continue
            spoken = pronunciations[acronym.upper()].strip()
            vowel = spoken[:1].lower() in VOWELS
            before = s[:m.start()]
            article = re.search(r"(\b\w+)\s+$", before)
            elided = re.search(r"\b(\w+)['’]$", before)
            if article and vowel and article.group(1).lower() in ELISION:
                a = article.group(1)
                report.error(n, f"\"{a} {acronym}\": it reads \"{a} {spoken}\", write \"{ELISION[a.lower()]}{acronym}\"")
            elif article and vowel and article.group(1).lower() in FEMININE:
                report.warning(n, f"\"{article.group(1)} {acronym}\": it reads \"{article.group(1)} {spoken}\", consider elision")
            elif elided and not vowel:
                report.error(n, f"\"{elided.group(0)}{acronym}\": it reads \"{spoken}\", the elision is wrong here")

        for sentence in re.split(r"(?<=[.!?])\s+", s):
            words = len(sentence.split())
            if words > LONG_SENTENCE:
                report.warning(n, f"{words}-word sentence: split it, the voice never breathes (\"{sentence[:60]}…\")")


def check_spoken(pieces: list[str], report: Report):
    for i, text in enumerate(pieces, 1):
        where = f"spoken text, piece {i}"
        def ctx(m):
            return text[max(0, m.start() - 30): m.end() + 30]
        for m in re.finditer(r"\d+", text):
            report.error(None, f"{where}: digits left: \"…{ctx(m)}…\"")
        for m in re.finditer(r"\b[A-Z]{2,}\b", text):
            report.error(None, f"{where}: capitals left (unhandled acronym?): \"…{ctx(m)}…\"")
        for m in re.finditer(r"\b[A-Za-z]{1,4}\.\s+[a-z]", text):
            report.error(None, f"{where}: abbreviation left: \"…{ctx(m)}…\"")
        for m in re.finditer(r"[§%°º€&/=<>+*#_\[\]{}|~^@()]", text):
            report.error(None, f"{where}: symbol left \"{m.group(0)}\": \"…{ctx(m)}…\"")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("script", type=Path, help="script.txt of the project")
    ap.add_argument("--format", choices=DURATIONS, default="lesson", help="lesson (15-25 min) or short (30-90 s)")
    ap.add_argument("--preprocessor", help="pronunciation module (default: the JSV_TTS_PREPROCESSOR variable, if set)")
    args = ap.parse_args()

    if not args.script.is_file():
        print(f"check_script: not a file: {args.script}", file=sys.stderr)

        return 2

    pre, pronunciations, prep_path = load_preprocessor(args.preprocessor)
    text = args.script.read_text(encoding="utf-8")
    text = ENGLISH.sub("", text)
    lines = text.splitlines()
    report = Report()

    check_source(lines, pronunciations, report)
    # same split as the TTS CLI: the pieces between one [pause N] and the next
    pieces = [p.strip() for i, p in enumerate(PAUSE.split(text)) if i % 2 == 0 and p.strip()]
    if pre:
        spoken_pieces = [pre(p) for p in pieces]
        check_spoken(spoken_pieces, report)  # leftover digits and acronyms = the preprocessor did not handle them
    else:
        spoken_pieces = pieces  # without a preprocessor the voice reads the text as it is

    words = len(PAUSE.sub(" ", text).split())
    minutes = words / WORDS_PER_MINUTE
    lo, hi = DURATIONS[args.format]
    if not lo <= minutes <= hi:
        report.warning(None, f"estimated duration {minutes * 60:.0f} s, outside the {lo * 60:.0f}-{hi * 60:.0f} s of the {args.format} format")

    folder = args.script.parent
    private_write(folder / "spoken-text.txt", "\n\n[pause]\n\n".join(spoken_pieces) + "\n")

    acronyms = sorted({m.group(0) for r in lines for m in ACRONYM.finditer(r)})
    # Built as a list: a nested f-string with the same quote character needs Python 3.12, and this
    # repository still has to run on 3.11 (ruff E9 caught it, WS8-T5).
    acronym_list = ", ".join(
        "{} → {}".format(s, (pronunciations or {}).get(s.upper(), "???")) for s in acronyms
    ) or "none"
    verdict = "TO FIX" if report.errors else "READY FOR AUDIO"
    out = [f"# Script check · {args.script}", "",
           f"**Verdict: {verdict}** · {len(report.errors)} errors · {len(report.warnings)} warnings", "",
           f"- words: {words} · estimated duration: {minutes:.0f} min (at {WORDS_PER_MINUTE} words per minute)",
           f"- pieces split by [pause]: {len(pieces)}",
           f"- acronyms: {acronym_list}",
           f"- preprocessor: {prep_path or 'none'}",
           "- text as the voice will read it: spoken-text.txt", ""]
    out += ["## Errors (blocking)", ""] + ([f"- {e}" for e in report.errors] or ["none"]) + [""]
    out += ["## Warnings", ""] + ([f"- {w}" for w in report.warnings] or ["none"]) + [""]
    private_write(folder / "report.md", "\n".join(out))

    print("\n".join(out))
    return 1 if report.errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
