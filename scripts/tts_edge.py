"""Free speech synthesis with Edge-TTS (Microsoft neural voices) + per-word timestamps.

usage: python -I tts_edge.py <script.txt> <project-folder> [--voice it-IT-IsabellaNeural] [--rate -8%] [--no-preprocess] [--list]

Default: Isabella voice, speed -8%. OPTIONAL pronunciation preprocessor (accents, acronyms, abbreviations,
numbers/dates/percentages spelled out): a module exposing preprocess_italian(text) and _ACCENTI, passed with
--preprocessor or through the JSV_TTS_PREPROCESSOR variable. Without it the voice reads the text as it is.

The voice reads the PREPROCESSED text; captions and captions.srt show the ORIGINAL text ("DPR 487 del 1994").
words.json and transcript.txt hold the SPOKEN form: cues in scenes.js must be written as in transcript.txt
(e.g. '@trenta per cento', '@Dipierre').

In the text: blank lines = longer pause; [pause 5] = 5 seconds of silence (quiz countdowns).
[en]She works[/en] = read by the English voice (--en-voice, default en-GB-SoniaNeural), without the preprocessor.
[es]¿De dónde eres?[/es] = Spanish chunk (--es-voice, default es-ES-ElviraNeural, --es-rate -10%), without the preprocessor.
[voice:it-IT-DiegoNeural]...[/voice] = a second Italian speaker with another voice.
Italian voices: it-IT-IsabellaNeural, it-IT-ElsaNeural, it-IT-DiegoNeural, it-IT-GiuseppeNeural (--list for all).

Output: audio/voice.mp3, words.json, transcript.txt, captions.srt
"""

import argparse
import asyncio
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from jsv_common import DIR_MODE, FILE_MODE, display_words, ffmpeg, media_duration, write_srt, write_transcript_txt, write_words  # noqa: E402
from tts_lib import (  # noqa: E402
    DEFAULT_PREPROCESSOR,
    attach_display,
    attach_punct,
    load_preprocessor,
    load_settings,
    resolve_voice,
    segments_from_words,
    split_languages,
    synth,
)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("script", nargs="?")
    ap.add_argument("project", nargs="?")
    ap.add_argument("--voice", default="it-IT-IsabellaNeural")
    ap.add_argument("--rate", default="-8%", help="default -8%%")
    ap.add_argument("--pitch", default="+0Hz")
    ap.add_argument("--en-voice", default="en-GB-SoniaNeural", help="voice for the [en]...[/en] chunks")
    ap.add_argument("--es-voice", default="es-ES-ElviraNeural", help="voice for the [es]...[/es] chunks")
    ap.add_argument("--es-rate", default="-10%", help="speed of the [es] chunks: a bit slow, for learners")
    ap.add_argument("--no-preprocess", action="store_true", help="do not use the pronunciation preprocessor")
    ap.add_argument("--preprocessor", default=DEFAULT_PREPROCESSOR,
                    help="Python module with preprocess_italian(text) and _ACCENTI (default: JSV_TTS_PREPROCESSOR variable)")
    ap.add_argument("--settings", default=None, help="JSON file with per-block voice, rate and pitch (index counts speech chunks)")
    ap.add_argument("--list", action="store_true", help="list the Italian voices")
    ap.add_argument("--offline", action="store_true",
                    help="refuse every network call: use transcribe.py on a recorded voice instead")
    a = ap.parse_args()
    if a.offline:
        # The point of the flag is that it fails loudly rather than quietly doing something else (privacy item F3).
        print("offline: this tool synthesizes speech over the network. "
              "For a recorded voice use scripts/transcribe.py; for an existing voice run render.mjs.", file=sys.stderr)
        return 2
    if a.list:
        import edge_tts
        vs = asyncio.run(edge_tts.list_voices())
        for v in vs:
            if v["Locale"].startswith("it-"):
                print(v["ShortName"], v["Gender"])
        return
    settings = load_settings(a.settings) if a.settings else None
    if settings and settings["blocks"]:
        print(f"Settings: {len(settings['blocks'])} block override(s) from {a.settings}")
    cli = {"voice": a.voice, "rate": a.rate, "pitch": a.pitch, "enVoice": a.en_voice, "esVoice": a.es_voice, "esRate": a.es_rate}
    text = Path(a.script).read_text(encoding="utf-8").strip()
    text = re.sub(r"\n\s*\n", "\n\n", text)
    # One line before the first call that leaves the machine (privacy item F3).
    print(f"preflight: {len(text)} characters of script text go to the Microsoft Edge TTS service; "
          "the audio and the transcript stay here", file=sys.stderr)
    proj = Path(a.project).resolve()
    (proj / "audio").mkdir(parents=True, exist_ok=True)
    (proj / "audio").chmod(DIR_MODE)
    mp3 = proj / "audio" / "voice.mp3"
    pre = None
    if not a.no_preprocess and a.preprocessor:
        if Path(a.preprocessor).is_file():
            pre = load_preprocessor(a.preprocessor)
            print(f"Pronunciation preprocessor: {a.preprocessor}")
        else:
            print(f"WARNING: pronunciation preprocessor not found ({a.preprocessor}), using the text as it is")
    # [pause N] = N seconds of silence. Edge-TTS does not accept custom SSML,
    # so we synthesize the chunks separately and join them with ffmpeg, shifting the timestamps.
    parts = re.split(r"\[pause\s+(\d+(?:[.,]\d+)?)\s*s?\]", text, flags=re.I)
    words = []
    with tempfile.TemporaryDirectory() as td:
        concat, offset = [], 0.0
        speech_index = 0
        for i in range(0, len(parts), 2):
            chunk = parts[i].strip()
            for n, (tag, sub) in enumerate(split_languages(chunk)):
                # [en]/[es]: read by a native voice, without the Italian preprocessor
                foreign = tag in ("en", "es")
                f = Path(td) / f"p{i}_{n}.mp3"
                spoken = sub if foreign or not pre else pre(sub)
                chosen = resolve_voice(settings, speech_index, tag, cli)
                voice, rate, pitch = chosen["voice"], chosen["rate"], chosen["pitch"]
                speech_index += 1
                w = attach_punct(asyncio.run(synth(spoken, voice, rate, pitch, f)), spoken)
                if not w:
                    raise SystemExit("No WordBoundary received: upgrade edge-tts (pip install -U edge-tts)")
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
    # ffmpeg writes with the process umask, so the mode is set on the file it produced (S9).
    mp3.chmod(FILE_MODE)
    data = {"source": "audio/voice.mp3", "duration": round(media_duration(mp3), 3), "voice": a.voice, "rate": a.rate,
            "preprocessed": bool(pre), "settings": a.settings, "words": words, "segments": segments_from_words(words)}
    write_words(data, proj / "words.json")
    write_transcript_txt(data, proj / "transcript.txt")
    write_srt(display_words(words), proj / "captions.srt")
    print(f"OK: {mp3} ({data['duration']:.1f}s, {len(words)} words, voice {a.voice}, rate {a.rate})")


if __name__ == "__main__":
    # A return value is an exit code: `--offline` answers 2, and a bare main() call would swallow it and report
    # success for a refusal, which is the failure mode the flag exists to prevent.
    raise SystemExit(main() or 0)
