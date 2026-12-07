"""Fa partire la voce D secondi dopo (per una copertina iniziale senza parlato).
Uso: python -I sposta_voce.py <progetto> <secondi>
- audio/voice.mp3 resta com'è; scrive audio/voice_cover.mp3 = D s di silenzio + voce
- words.json: tempi spostati di D, durata +D, source -> audio/voice_cover.mp3, campo "shift" (rifiuta un secondo spostamento)
- rigenera captions.srt e transcript.txt
"""
import json
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from jsv_common import display_words, ffmpeg, write_srt, write_transcript_txt  # noqa: E402

prog, D = Path(sys.argv[1]).resolve(), float(sys.argv[2])
wj = prog / "words.json"
data = json.loads(wj.read_text(encoding="utf-8"))
if data.get("shift"):
    sys.exit(f"words.json è già spostato di {data['shift']} s: rigenera la voce prima di spostarla di nuovo")
src = prog / "audio" / "voice.mp3"
out = prog / "audio" / "voice_cover.mp3"
ms = int(round(D * 1000))
subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", str(src), "-af", f"adelay={ms}:all=1", "-c:a", "libmp3lame", "-b:a", "128k", str(out)], check=True)
for w in data["words"]:
    w["s"] = round(w["s"] + D, 3)
    w["e"] = round(w["e"] + D, 3)
for s in data.get("segments", []) or []:
    s["s"] = round(s["s"] + D, 3)
    s["e"] = round(s["e"] + D, 3)
data["duration"] = round(data["duration"] + D, 3)
data["source"] = "audio/voice_cover.mp3"
data["shift"] = D
wj.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
write_srt(display_words(data["words"]), prog / "captions.srt")   # come tts_edge.py: mostra "pnpm", non la forma parlata
write_transcript_txt(data, prog / "transcript.txt")
print(f"OK {prog.name}: voce spostata di {D} s, durata {data['duration']} s -> {out.name}")
