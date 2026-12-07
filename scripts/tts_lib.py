"""Speech synthesis helpers shared by the TTS CLI and the checking tools (plan step WS4-T5).

Scripts/tts_edge.py keeps the argument parsing and the file writes; this module owns the parts a tool
can import and test without a network: the pronunciation preprocessor loader, the Edge synthesis call,
the word alignment and the language split. No top-level side effect, no argparse.
"""
import asyncio
import difflib
import importlib.util
import os
import re
import warnings
from pathlib import Path

DEFAULT_PREPROCESSOR = os.environ.get("JSV_TTS_PREPROCESSOR", "")  # empty = no preprocessor
QUOTES = "«»\"“”()"

def load_preprocessor(path):
    """Import preprocess_italian() from the given module, without touching its file.
    Local fix: 'se' and 'ne' are not accented (the original module always turns them into 'sé'/'né',
    even when they are conjunctions: "Se la somma..." -> "Sé la somma...")."""
    warnings.filterwarnings("ignore", category=SyntaxWarning)
    spec = importlib.util.spec_from_file_location("jsv_italian_preprocessor", str(path))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    for k in ("se", "ne"):
        m._ACCENTI.pop(k, None)
    # homographs: without the accent they are valid words (participles, adjectives, verbs), e.g. "obbligatoria e gratuita",
    # "comunità unita", "è stabilita dalla legge"; nouns ending in -tà keep the accent anyway
    for k in ("unita", "stabilita", "gratuita", "facilita", "necessita", "abilita", "calamita", "felicita", "mobilita", "immobilita"):
        m._ACCENTI.pop(k, None)
    keys = sorted((k for k in m._ACCENTI if not k.endswith("'")), key=len, reverse=True)
    m._ACCENTI_PATTERN = re.compile(r"\b(" + "|".join(re.escape(k) for k in keys) + r")\b", re.IGNORECASE)
    # hook to normalize the text before the preprocessor (not needed here)
    return lambda text: m.preprocess_italian(text)


async def synth(text, voice, rate, pitch, out_mp3, tries=6):
    # The Edge service sometimes refuses the connection (403) intermittently: retry with growing backoff.
    for n in range(tries):
        try:
            return await _synth_once(text, voice, rate, pitch, out_mp3)
        except Exception as e:
            if "403" not in str(e) or n == tries - 1:
                raise
            print(f"  Edge 403, retry {n + 2}/{tries}...")
            await asyncio.sleep(3 * (n + 1))


async def _synth_once(text, voice, rate, pitch, out_mp3):
    import edge_tts
    try:
        com = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch, boundary="WordBoundary")
    except TypeError:  # older versions: WordBoundary by default
        com = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch)
    words = []
    with open(out_mp3, "wb") as f:
        async for ch in com.stream():
            if ch["type"] == "audio":
                f.write(ch["data"])
            elif ch["type"] == "WordBoundary":
                s = ch["offset"] / 1e7
                words.append({"w": ch["text"], "s": round(s, 3), "e": round(s + ch["duration"] / 1e7, 3)})
    return words


def attach_punct(words, text):
    """Edge returns words without punctuation and sometimes several words in one block ("via generale").
    Split the blocks (times proportional to length), re-attach the punctuation from the text and
    store in _k the index of the matching token."""
    split = []
    for w in words:
        subs = w["w"].split()
        if len(subs) <= 1:
            split.append(w)
            continue
        tot = sum(len(x) for x in subs)
        t = w["s"]
        for x in subs:
            d = (w["e"] - w["s"]) * len(x) / tot
            split.append({"w": x, "s": round(t, 3), "e": round(t + d, 3)})
            t += d
    toks = re.findall(r"\S+", text)
    norm = lambda s: re.sub(r"[^\w]", "", s.lower())
    j = 0
    for w in split:
        target = norm(w["w"])
        for k in range(j, min(j + 6, len(toks))):  # look a little ahead: one missed alignment must not break the rest
            if norm(toks[k]) == target:
                w["w"] = toks[k].strip(QUOTES)
                w["_k"] = k
                j = k + 1
                break
    return split


def attach_display(words, orig, spoken):
    """Add 'd' (text to display) when it differs from the spoken form. In a replaced block
    (e.g. 'DPR 487' -> 'Dipierre quattrocentoottantasette') the first word shows the whole original text, the rest ''."""
    a, b = re.findall(r"\S+", orig), re.findall(r"\S+", spoken)
    owner = {}  # spoken token index -> (block id, original text)
    for n, (op, i1, i2, j1, j2) in enumerate(difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes()):
        for j in range(j1, j2):
            owner[j] = (None, a[i1 + j - j1]) if op == "equal" else (n, " ".join(a[i1:i2]))
    shown = set()
    for w in words:
        k = w.pop("_k", None)
        if k is None or k not in owner:
            continue
        blk, text = owner[k]
        if blk is not None:
            if blk in shown:
                w["d"] = ""
                continue
            shown.add(blk)
        text = text.strip(QUOTES)
        if text != w["w"]:
            w["d"] = text
    return words


def split_languages(chunk):
    """Split a chunk into [(language?, text)] on the [en]...[/en] tags. Leftover punctuation
    ("?" after [/en]) is attached to the previous chunk: on its own Edge returns no words."""
    # [voice:it-IT-DiegoNeural]...[/voice] = a second speaker with another Italian voice (preprocessor on).
    # [es]...[/es] = Spanish chunk, --es-voice voice, without preprocessor (like [en]).
    # Returns [(tag, text)] with tag = None (main voice), "en", "es" or the voice name.
    out = []
    parts = re.split(r"\[(en|es|voice:[\w-]+)\](.*?)\[/(?:en|es|voice)\]", chunk, flags=re.I | re.S)
    for k, sub in enumerate(parts):
        if k % 3 == 1:
            continue
        tag = None if k % 3 == 0 else (parts[k - 1].lower() if parts[k - 1].lower() in ("en", "es") else parts[k - 1].split(":", 1)[1])
        sub = sub.strip()
        if not sub:
            continue
        if out and not re.search(r"\w", sub):
            out[-1] = (out[-1][0], out[-1][1] + sub)
        else:
            out.append((tag, sub))
    return out


def segments_from_words(words):
    segs, cur = [], []
    for w in words:
        cur.append(w)
        if w["w"][-1:] in ".?!:":
            segs.append(cur)
            cur = []
    if cur:
        segs.append(cur)
    return [{"text": " ".join(x["w"] for x in s), "s": s[0]["s"], "e": s[-1]["e"]} for s in segs]


VOICE_NAME = re.compile(r"^[a-z]{2}-[A-Z]{2}-[A-Za-z]+Neural$")
RATE = re.compile(r"^[+-][0-9]{1,3}%$")
PITCH = re.compile(r"^[+-][0-9]{1,4}Hz$")


def load_settings(path):
    """Read a settings file for per-block voice, rate and pitch (plan step WS4-T6).

    Shape: {voice, rate, pitch, enVoice, esVoice, esRate, blocks: [{index, voice, rate, pitch}]}.
    `index` counts speech chunks only, in file order: pause markers do not take a number. That is the
    same order `split_languages` produces and the same order `tools/script-compile.mjs` writes.
    Unknown keys raise: a settings file that silently ignores a typo is worse than one that stops.
    """
    import json

    data = json.loads(Path(path).read_text(encoding="utf-8"))
    allowed = {"voice", "rate", "pitch", "enVoice", "esVoice", "esRate", "blocks"}
    unknown = sorted(set(data) - allowed)
    if unknown:
        raise SystemExit(f"settings: unknown key {unknown[0]} in {path}")
    for key in ("voice", "enVoice", "esVoice"):
        if key in data and not VOICE_NAME.match(str(data[key])):
            raise SystemExit(f"settings: {key} is not a voice name: {data[key]}")
    for key in ("rate", "esRate"):
        if key in data and not RATE.match(str(data[key])):
            raise SystemExit(f"settings: {key} is not a rate: {data[key]}")
    if "pitch" in data and not PITCH.match(str(data["pitch"])):
        raise SystemExit(f"settings: pitch is not a pitch: {data['pitch']}")
    blocks = {}
    for position, block in enumerate(data.get("blocks") or []):
        if "index" not in block or not isinstance(block["index"], int) or block["index"] < 0:
            raise SystemExit(f"settings: blocks[{position}].index must be a non-negative integer")
        extra = sorted(set(block) - {"index", "voice", "rate", "pitch"})
        if extra:
            raise SystemExit(f"settings: blocks[{position}] has unknown key {extra[0]}")
        if "voice" in block and not VOICE_NAME.match(str(block["voice"])):
            raise SystemExit(f"settings: blocks[{position}].voice is not a voice name")
        if "rate" in block and not RATE.match(str(block["rate"])):
            raise SystemExit(f"settings: blocks[{position}].rate is not a rate")
        if "pitch" in block and not PITCH.match(str(block["pitch"])):
            raise SystemExit(f"settings: blocks[{position}].pitch is not a pitch")
        if block["index"] in blocks:
            raise SystemExit(f"settings: blocks[{position}].index {block['index']} appears twice")
        blocks[block["index"]] = block
    return {"defaults": {k: v for k, v in data.items() if k != "blocks"}, "blocks": blocks}


def resolve_voice(settings, index, tag, cli):
    """Voice, rate and pitch for one speech chunk.

    Precedence, highest first: settings block by index, the [voice:x] tag or the en/es language,
    settings defaults, CLI flags. A block without `rate` keeps the settings or CLI rate.
    """
    block = (settings or {}).get("blocks", {}).get(index, {})
    defaults = (settings or {}).get("defaults", {})
    if tag == "en":
        voice = defaults.get("enVoice") or cli["enVoice"]
        rate = defaults.get("rate") or cli["rate"]
    elif tag == "es":
        voice = defaults.get("esVoice") or cli["esVoice"]
        rate = defaults.get("esRate") or cli["esRate"]
    else:
        voice = tag or defaults.get("voice") or cli["voice"]
        rate = defaults.get("rate") or cli["rate"]
    voice = block.get("voice", voice)
    rate = block.get("rate", rate)
    pitch = block.get("pitch", defaults.get("pitch") or cli["pitch"])
    return {"voice": voice, "rate": rate, "pitch": pitch}

