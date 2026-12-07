"""Shared helpers for the js-video scripts (ffmpeg lookup, words.json I/O, SRT)."""
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")


def find_bin(name: str) -> str:
    env = os.environ.get(name.upper())
    if env and Path(env).exists():
        return env
    p = shutil.which(name)
    if p:
        return p
    la = os.environ.get("LOCALAPPDATA", "")
    link = Path(la, "Microsoft", "WinGet", "Links", name + ".exe")
    if link.exists():
        return str(link)
    pk = Path(la, "Microsoft", "WinGet", "Packages")
    if pk.exists():
        for d in pk.iterdir():
            if "ffmpeg" in d.name.lower():
                for f in d.rglob(name + ".exe"):
                    return str(f)
    raise SystemExit(f"{name} not found: install it with `winget install Gyan.FFmpeg` or set the {name.upper()} variable")


def ffmpeg() -> str:
    return find_bin("ffmpeg")


def ffprobe() -> str:
    return find_bin("ffprobe")


def media_duration(path) -> float:
    out = subprocess.run([ffprobe(), "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", str(path)],
                         capture_output=True, text=True, check=True).stdout.strip()
    return float(out)


def srt_time(t: float) -> str:
    ms = int(round(t * 1000))
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def words_to_cues(words, max_chars=42, gap=0.55):
    """Group words into subtitle lines (same logic as C.captions)."""
    cues, cur = [], None
    for w in words:
        prev = cur["words"][-1] if cur else None
        brk = (cur is None or w["s"] - prev["e"] > gap or prev["w"][-1:] in ".?!;:"
               or cur["len"] + len(w["w"]) + 1 > max_chars)
        if brk:
            cur = {"words": [], "len": 0, "s": w["s"], "e": w["e"]}
            cues.append(cur)
        cur["words"].append(w)
        cur["len"] += len(w["w"]) + 1
        cur["e"] = w["e"]
    return [{"s": c["s"], "e": c["e"], "text": " ".join(x["w"] for x in c["words"])} for c in cues]


def display_words(words):
    """Words to SHOW: use 'd' (original text) when present; words with d=='' extend the previous one."""
    out = []
    for w in words:
        d = w.get("d", w["w"])
        if d == "" and out:
            out[-1]["e"] = w["e"]
        elif d != "":
            out.append({"w": d, "s": w["s"], "e": w["e"]})
    return out


# Artifacts carry speech and transcripts, so they belong to the local user and nobody else (security item S9).
# A new file is created with its final mode, and an existing one is narrowed before any content is written, so
# there is no window in which the data sits in a file another local account can read.
FILE_MODE = 0o600
DIR_MODE = 0o700


def private_write(path, text, encoding="utf-8"):
    """Write text to a file only the owner can read."""
    target = Path(path)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.parent.chmod(DIR_MODE)
    fd = os.open(target, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, FILE_MODE)
    # The mode argument only applies at creation: a file that already existed keeps its bits, so they are narrowed
    # here, before the first byte of the new content is written.
    os.fchmod(fd, FILE_MODE)
    with os.fdopen(fd, "w", encoding=encoding) as handle:
        handle.write(text)
    return target


def private_bytes(path, body):
    """Write bytes to a file only the owner can read."""
    target = Path(path)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.parent.chmod(DIR_MODE)
    fd = os.open(target, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, FILE_MODE)
    os.fchmod(fd, FILE_MODE)
    with os.fdopen(fd, "wb") as handle:
        handle.write(body)
    return target


def write_srt(words, path, max_chars=42):
    lines = []
    for i, c in enumerate(words_to_cues(words, max_chars), 1):
        lines += [str(i), f"{srt_time(c['s'])} --> {srt_time(c['e'])}", c["text"], ""]
    private_write(path, "\n".join(lines))


def write_words(data: dict, path):
    private_write(path, json.dumps(data, ensure_ascii=False, indent=1))


def sentences(words, max_len=22):
    """Group words into sentences (strong punctuation or max_len words)."""
    out, cur = [], []
    for w in words:
        cur.append(w)
        if w["w"][-1:] in ".?!:;" or len(cur) >= max_len:
            out.append(cur)
            cur = []
    if cur:
        out.append(cur)
    return [{"text": " ".join(x["w"] for x in c), "s": c[0]["s"], "e": c[-1]["e"]} for c in out]


def write_transcript_txt(data: dict, path):
    """Readable transcript, one sentence per line with timestamps: used to plan scenes and pick cues."""
    out = [f"[{s['s']:7.2f} - {s['e']:7.2f}] {s['text'].strip()}" for s in sentences(data.get("words", []))]
    private_write(path, "\n".join(out) + "\n")
