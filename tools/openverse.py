"""Search and download free-licensed images or audio from Openverse (api.openverse.org), with credits.

Usage:
  python tools/openverse.py audio "whoosh" --out sfx-library/whoosh --n 8 --max-dur 2
  python tools/openverse.py image "ancient library" --out videos/X/img --n 5 --licenses by,cc0
  python tools/openverse.py audio "pop" --list-only           # show the results without downloading

Licenses: by default only cc0 and pdm (public domain), which need no attribution.
With --licenses by,by-sa the credits must appear in the video description: the script writes them
to <out>/CREDITS.txt (lines ready to paste) and <out>/credits.json (every field).
NC and ND licenses are not allowed: they do not suit a channel nor trimmed/re-edited material.

Without a key the API returns at most 240 results per search.
Freesound audio comes as a good-quality MP3 preview, not as the original file.
The license is the one declared by the uploader: for a central element of the video
open the origin page ("page" in credits.json) and check it.
"""
import argparse
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

API = "https://api.openverse.org/v1"
UA = "video-gen-openverse/1.0"
ALLOWED = {"cc0", "pdm", "by", "by-sa"}


def get_json(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


# The same rule tools/fetch-source.mjs sets for text: a type we did not ask for is not a file we write, and a
# body with no ceiling is a body that can fill the disk. A media downloader is a network boundary like any other.
MEDIA_TYPES = {
    "audio": ("audio/",),
    "image": ("image/",),
}
MAX_BYTES = 10 * 1024 * 1024


def content_type_of(response):
    """The base type of a response, lowercased and without parameters."""
    raw = response.headers.get("content-type") or ""
    return raw.split(";")[0].strip().lower()


def download(url, dest, kind):
    """Write a response to disk, or raise before a byte is written.

    The checks run in this order on purpose: the type first, because an HTML page mistaken for a sound is the
    common case, then the declared length, then the body as it arrives. `dest` is only touched after the first two
    pass, and a truncated body removes the file instead of leaving half a sound behind.
    """
    allowed = MEDIA_TYPES[kind]
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        base = content_type_of(r)
        if not base.startswith(allowed):
            raise ValueError(f"refused content type: {base or 'none'} (expected {' or '.join(allowed)})")
        declared = r.headers.get("content-length")
        if declared and int(declared) > MAX_BYTES:
            raise ValueError(f"refused size: {declared} bytes over the {MAX_BYTES} cap")
        body = r.read(MAX_BYTES + 1)
        if len(body) > MAX_BYTES:
            raise ValueError(f"refused size: over the {MAX_BYTES} cap")
        if not body:
            raise ValueError("refused empty body")
        dest.write_bytes(body)


def slug(s, n=40):
    s = re.sub(r"[^A-Za-z0-9]+", "-", s or "").strip("-").lower()
    return s[:n] or "untitled"


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("kind", choices=["audio", "image"])
    ap.add_argument("query")
    ap.add_argument("--out", help="destination folder")
    ap.add_argument("--n", type=int, default=6, help="how many files to download (default 6)")
    ap.add_argument("--licenses", default="cc0,pdm", help="among cc0,pdm,by,by-sa (default cc0,pdm)")
    ap.add_argument("--max-dur", type=float, help="audio only: maximum duration in seconds")
    ap.add_argument("--min-dur", type=float, help="audio only: minimum duration in seconds")
    ap.add_argument("--source", help="e.g. freesound, jamendo, wikimedia, flickr")
    ap.add_argument("--prefix", default="", help="text in front of the file name (e.g. 'whoosh ')")
    ap.add_argument("--list-only", action="store_true", help="show the results without downloading")
    a = ap.parse_args()

    licenses = [x.strip() for x in a.licenses.split(",") if x.strip()]
    forbidden = [x for x in licenses if x not in ALLOWED]
    if forbidden:
        sys.exit(f"licenses not allowed: {forbidden} (allowed: {sorted(ALLOWED)})")
    if not a.list_only and not a.out:
        sys.exit("--out is required (or --list-only)")

    chosen, page = [], 1
    while len(chosen) < a.n and page <= 12:
        q = {"q": a.query, "license": ",".join(licenses), "page_size": 20, "page": page, "mature": "false"}
        if a.source:
            q["source"] = a.source
        data = get_json(f"{API}/{a.kind}/?{urllib.parse.urlencode(q)}")
        res = data.get("results", [])
        if not res:
            break
        for r in res:
            if a.kind == "audio":
                dur = (r.get("duration") or 0) / 1000
                if a.max_dur and (not dur or dur > a.max_dur):
                    continue
                if a.min_dur and dur < a.min_dur:
                    continue
                r["_dur"] = dur
            chosen.append(r)
            if len(chosen) >= a.n:
                break
        if page >= data.get("page_count", 1):
            break
        page += 1
        time.sleep(0.5)

    if not chosen:
        sys.exit("no results with these filters")

    if a.list_only:
        for r in chosen:
            dur = f"{r['_dur']:.2f}s " if a.kind == "audio" else ""
            print(f"{r['license']:6} {dur}{r.get('source',''):10} {r.get('title','')[:50]} | {r.get('foreign_landing_url','')}")
        return

    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    credits_json = out / "credits.json"
    credits = json.loads(credits_json.read_text(encoding="utf-8")) if credits_json.exists() else []
    seen = {c["id"] for c in credits}
    new_lines = []
    for r in chosen:
        if r["id"] in seen:
            continue
        url = r["url"]
        ext = Path(urllib.parse.urlparse(url).path).suffix.lower() or (".mp3" if a.kind == "audio" else ".jpg")
        name = f"{a.prefix}{slug(r.get('title'))}_{r['id'][:8]}{ext}"
        try:
            download(url, out / name, a.kind)
        except Exception as e:  # file gone or source refusing: skip it
            print(f"skipped {r.get('title')}: {e}", file=sys.stderr)
            continue
        credits.append({
            "id": r["id"], "file": name, "title": r.get("title"), "author": r.get("creator"),
            "license": r["license"], "license_version": r.get("license_version"), "license_url": r.get("license_url"),
            "source": r.get("source"), "page": r.get("foreign_landing_url"), "duration_s": r.get("_dur"),
            "attribution": r.get("attribution"),
        })
        if r["license"] in ("by", "by-sa"):
            new_lines.append(r.get("attribution") or f"{r.get('title')} by {r.get('creator')} ({r['license']})")
        print(f"ok {r['license']:6} {name}")
        time.sleep(0.3)

    credits_json.write_text(json.dumps(credits, ensure_ascii=False, indent=1), encoding="utf-8")
    if new_lines:
        with open(out / "CREDITS.txt", "a", encoding="utf-8") as f:
            f.write("\n".join(new_lines) + "\n")
    print(f"{len(credits)} files in {out} (credits.json)" + (" + CREDITS.txt to cite" if new_lines else ""))


if __name__ == "__main__":
    main()
