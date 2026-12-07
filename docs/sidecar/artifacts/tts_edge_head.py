"""Sintesi vocale gratuita con Edge-TTS (voci neurali Microsoft) + timestamp per parola.

uso: python -I tts_edge.py <script.txt> <cartella-progetto> [--voice it-IT-IsabellaNeural] [--rate -8%] [--no-preprocess] [--list]

Default: voce Isabella, velocità -8%. Preprocessore di pronuncia italiano FACOLTATIVO (accenti, sigle, abbreviazioni,
numeri/date/percentuali in lettere): un modulo con preprocess_italian(text) e _ACCENTI, indicato con --preprocessor
o con la variabile JSV_TTS_PREPROCESSOR. Senza, la voce legge il testo così com'è.

La voce legge il testo PREPROCESSATO; didascalie e captions.srt mostrano il testo ORIGINALE ("DPR 487 del 1994").
words.json e transcript.txt contengono la forma PARLATA: le cue in scenes.js vanno scritte come in transcript.txt
(es. '@trenta per cento', '@Dipierre').

Nel testo: righe vuote = pausa più lunga; [pausa 5] = 5 secondi di silenzio (countdown dei quiz).
[en]She works[/en] = pezzo letto dalla voce inglese (--en-voice, default en-GB-SoniaNeural), senza preprocessore.
[es]¿De dónde eres?[/es] = pezzo in spagnolo (--es-voice, default es-ES-ElviraNeural, --es-rate -10%), senza preprocessore.
Voci italiane: it-IT-IsabellaNeural, it-IT-ElsaNeural, it-IT-DiegoNeural, it-IT-GiuseppeNeural (--list per tutte).

Output: audio/voice.mp3, words.json, transcript.txt, captions.srt
"""
import argparse
import asyncio
import difflib
import importlib.util
import os
import re
import subprocess
import sys
import tempfile
import warnings
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from jsv_common import display_words, ffmpeg, media_duration, write_srt, write_transcript_txt, write_words  # noqa: E402

DEFAULT_PREPROCESSOR = os.environ.get("JSV_TTS_PREPROCESSOR", "")  # vuoto = nessun preprocessore
QUOTES = "«»\"“”()"


def load_preprocessor(path):
    """Importa preprocess_italian() dal modulo indicato, senza modificarne il file.
    Correzione locale: 'se' e 'ne' non vengono accentati (nel modulo originale diventano sempre 'sé'/'né',
    anche quando sono congiunzioni: "Se la somma..." -> "Sé la somma...")."""
    warnings.filterwarnings("ignore", category=SyntaxWarning)
    spec = importlib.util.spec_from_file_location("jsv_italian_preprocessor", str(path))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    for k in ("se", "ne"):
        m._ACCENTI.pop(k, None)
    # omografi: senza accento sono parole valide (participi, aggettivi, verbi), es. "obbligatoria e gratuita",
    # "comunità unita", "è stabilita dalla legge"; i sostantivi in -tà si scrivono comunque con l'accento
    for k in ("unita", "stabilita", "gratuita", "facilita", "necessita", "abilita", "calamita", "felicita", "mobilita", "immobilita"):
        m._ACCENTI.pop(k, None)
    keys = sorted((k for k in m._ACCENTI if not k.endswith("'")), key=len, reverse=True)
    m._ACCENTI_PATTERN = re.compile(r"\b(" + "|".join(re.escape(k) for k in keys) + r")\b", re.IGNORECASE)
    # hook per normalizzare il testo prima del preprocessore (qui non serve)
    return lambda text: m.preprocess_italian(text)


async def synth(text, voice, rate, pitch, out_mp3, tries=6):
    # Il servizio Edge a volte rifiuta la connessione (403) in modo intermittente: riprova con attesa crescente.
    for n in range(tries):
        try:
            return await _synth_once(text, voice, rate, pitch, out_mp3)
        except Exception as e:
            if "403" not in str(e) or n == tries - 1:
                raise
            print(f"  Edge 403, nuovo tentativo {n + 2}/{tries}...")
            await asyncio.sleep(3 * (n + 1))


async def _synth_once(text, voice, rate, pitch, out_mp3):
    import edge_tts
    try:
        com = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch, boundary="WordBoundary")
    except TypeError:  # versioni vecchie: WordBoundary di default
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
    """Edge restituisce parole senza punteggiatura e a volte più parole in un blocco ("via generale").
    Divide i blocchi (tempi proporzionali alla lunghezza), riattacca la punteggiatura dal testo e
    annota in _k l'indice del token corrispondente."""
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
        for k in range(j, min(j + 6, len(toks))):  # cerca poco avanti: un mancato allineamento non deve bloccare il resto
            if norm(toks[k]) == target:
                w["w"] = toks[k].strip(QUOTES)
                w["_k"] = k
                j = k + 1
                break
    return split


def attach_display(words, orig, spoken):
    """Aggiunge 'd' (testo da mostrare) quando differisce dalla forma parlata. In un blocco sostituito
    (es. 'DPR 487' -> 'Dipierre quattrocentoottantasette') la prima parola mostra tutto il testo originale, le altre ''."""
    a, b = re.findall(r"\S+", orig), re.findall(r"\S+", spoken)
    owner = {}  # indice token parlato -> (id blocco, testo originale)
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


def lingue(chunk):
    """Divide un pezzo in [(inglese?, testo)] sui tag [en]...[/en]. La punteggiatura rimasta sola
    ("?" dopo [/en]) si attacca al pezzo prima: da sola Edge non restituisce parole."""
    # [voce:it-IT-DiegoNeural]...[/voce] = un secondo personaggio con un'altra voce italiana (preprocessore attivo).
    # [es]...[/es] = pezzo in spagnolo, voce --es-voice, senza preprocessore (come [en]).
    # Ritorna [(tag, testo)] con tag = None (voce principale), "en", "es" o il nome della voce.
    out = []
    parts = re.split(r"\[(en|es|voce:[\w-]+)\](.*?)\[/(?:en|es|voce)\]", chunk, flags=re.I | re.S)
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


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("script", nargs="?")
    ap.add_argument("project", nargs="?")
    ap.add_argument("--voice", default="it-IT-IsabellaNeural")
    ap.add_argument("--rate", default="-8%", help="default -8%%")
    ap.add_argument("--pitch", default="+0Hz")
    ap.add_argument("--en-voice", default="en-GB-SoniaNeural", help="voce per i pezzi [en]...[/en]")
    ap.add_argument("--es-voice", default="es-ES-ElviraNeural", help="voce per i pezzi [es]...[/es]")
    ap.add_argument("--es-rate", default="-10%", help="velocità dei pezzi [es]: un po' lenta, per chi impara")
    ap.add_argument("--no-preprocess", action="store_true", help="non usare il preprocessore di pronuncia")
    ap.add_argument("--preprocessor", default=DEFAULT_PREPROCESSOR,
                    help="modulo Python con preprocess_italian(text) e _ACCENTI (default: variabile JSV_TTS_PREPROCESSOR)")
    ap.add_argument("--list", action="store_true", help="elenca le voci italiane")
    a = ap.parse_args()
    if a.list:
        import edge_tts
        vs = asyncio.run(edge_tts.list_voices())
        for v in vs:
            if v["Locale"].startswith("it-"):
                print(v["ShortName"], v["Gender"])
        return
    text = Path(a.script).read_text(encoding="utf-8").strip()
    text = re.sub(r"\n\s*\n", "\n\n", text)
    proj = Path(a.project).resolve()
    (proj / "audio").mkdir(parents=True, exist_ok=True)
    mp3 = proj / "audio" / "voice.mp3"
    pre = None
    if not a.no_preprocess and a.preprocessor:
        if Path(a.preprocessor).is_file():
            pre = load_preprocessor(a.preprocessor)
            print(f"Preprocessore pronuncia: {a.preprocessor}")
        else:
            print(f"ATTENZIONE: preprocessore di pronuncia non trovato ({a.preprocessor}), uso il testo così com'è")
    # [pausa N] = N secondi di silenzio. Edge-TTS non accetta SSML personalizzato,
    # quindi sintetizziamo i pezzi separatamente e li uniamo con ffmpeg spostando i timestamp.
    parts = re.split(r"\[pausa\s+(\d+(?:[.,]\d+)?)\s*s?\]", text, flags=re.I)
    words = []
    with tempfile.TemporaryDirectory() as td:
        concat, offset = [], 0.0
        for i in range(0, len(parts), 2):
            chunk = parts[i].strip()
            for n, (tag, sub) in enumerate(lingue(chunk)):
                # [en]/[es]: lo legge una voce madrelingua, senza il preprocessore italiano
                straniero = tag in ("en", "es")
                f = Path(td) / f"p{i}_{n}.mp3"
                spoken = sub if straniero or not pre else pre(sub)
                voce = a.en_voice if tag == "en" else a.es_voice if tag == "es" else (tag or a.voice)
                rate = a.es_rate if tag == "es" else a.rate
                w = attach_punct(asyncio.run(synth(spoken, voce, rate, a.pitch, f)), spoken)
                if not w:
                    raise SystemExit("Nessun WordBoundary ricevuto: aggiorna edge-tts (pip install -U edge-tts)")
                w = attach_display(w, sub, spoken)
                for x in w:
                    x["s"] = round(x["s"] + offset, 3)
                    x["e"] = round(x["e"] + offset, 3)
                words += w
                concat.append(f)
                offset += media_duration(f)
            if i + 1 < len(parts):
                sec = float(parts[i + 1].replace(",", "."))
                f = Path(td) / f"s{i}.mp3"
                subprocess.run([ffmpeg(), "-v", "error", "-y", "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono", "-t", str(sec),
                                "-c:a", "libmp3lame", "-b:a", "48k", str(f)], check=True)
                concat.append(f)
                offset += media_duration(f)
        lst = Path(td) / "list.txt"
        lst.write_text("\n".join(f"file '{p.as_posix()}'" for p in concat), encoding="utf-8")
        subprocess.run([ffmpeg(), "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(lst),
                        "-c:a", "libmp3lame", "-b:a", "128k", str(mp3)], check=True)
    data = {"source": "audio/voice.mp3", "duration": round(media_duration(mp3), 3), "voice": a.voice, "rate": a.rate,
            "preprocessed": bool(pre), "words": words, "segments": segments_from_words(words)}
    write_words(data, proj / "words.json")
    write_transcript_txt(data, proj / "transcript.txt")
    write_srt(display_words(words), proj / "captions.srt")
    print(f"OK: {mp3} ({data['duration']:.1f}s, {len(words)} parole, voce {a.voice}, rate {a.rate})")


if __name__ == "__main__":
    main()
