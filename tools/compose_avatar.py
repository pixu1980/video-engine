"""Avatar parlante (clip generate, es. Google Flow / Veo) in un riquadro fisso + livello js-video trasparente sopra.

Uso:
  python -I tools/monta_avatar.py <progetto> base      # clip -> audio/voice.mp3 + out/base.mp4 (+ data.json)
  python -I tools/monta_avatar.py <progetto> still 2,5 # base + overlay di render --still --alpha -> out/stills/comp_*.png

Clip: <progetto>/assets/flow/NN.mp4 (01.mp4, 02.mp4...), in ordine di nome, una battuta per clip.
Se accanto c'è NN.mia.mp4 (stessa clip con la voce sostituita) usa quella.
Ogni clip si taglia sul parlato (silencedetect): da inizio voce - PRE a fine voce + POST.
Il riquadro (box) sta in data.json e lo legge anche scenes.js: cambiarlo solo lì.
Flusso completo:
  base -> transcribe.py audio/voice.mp3 -> render.mjs --alpha -> compose.py --base out/base.mp4 --loudnorm
"""
import json, re, shutil, subprocess, sys
from pathlib import Path

PRE, POST = 0.12, 0.35
BOX = {"x": 1150, "y": 110, "w": 660, "h": 825, "r": 28}
SLATE = "0x0f172a"


def ffbin(name):
    p = shutil.which(name)
    if p:
        return p
    for c in Path.home().glob(f"AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg*/ffmpeg-*/bin/{name}.exe"):
        return str(c)
    sys.exit(f"{name} non trovato")


def durata(f):
    out = subprocess.run([ffbin("ffprobe"), "-v", "error", "-show_entries", "format=duration", "-of", "json", str(f)],
                         capture_output=True, text=True, check=True).stdout
    return float(json.loads(out)["format"]["duration"])


def parlato(f, soglia="-35dB", minsil=0.25):
    """(inizio, fine) del parlato nella clip."""
    err = subprocess.run([ffbin("ffmpeg"), "-hide_banner", "-i", str(f), "-af", f"silencedetect=n={soglia}:d={minsil}", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    d = durata(f)
    starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", err)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", err)]
    inizio = ends[0] if starts and starts[0] < 0.05 and ends else 0.0
    fine = d
    if starts and starts[-1] > inizio and (len(ends) < len(starts)):  # silenzio finale che arriva a fine clip
        fine = starts[-1]
    return max(0.0, inizio - PRE), min(d, fine + POST)


def clips(P):
    out = []
    for f in sorted((P / "assets" / "flow").glob("[0-9][0-9].mp4")):
        mia = f.with_name(f.stem + ".mia.mp4")
        if not mia.exists():
            print(f"  [!] {f.name}: manca {mia.name}, uso la voce di Flow")
        out.append(mia if mia.exists() else f)
    if not out:
        sys.exit("nessuna clip in assets/flow/NN.mp4")
    return out


def base(P):
    data_f = P / "data.json"
    data = json.loads(data_f.read_text(encoding="utf-8")) if data_f.exists() else {}
    box = data.setdefault("box", BOX)
    lista = clips(P)
    tagli, inputs, parts = [], [], []
    for i, f in enumerate(lista):
        a, b = parlato(f)
        tagli.append({"clip": f.relative_to(P).as_posix(), "da": round(a, 3), "a": round(b, 3)})
        inputs += ["-i", str(f)]
        # ritaglio centrale con il rapporto del riquadro, poi scala alla misura del riquadro
        parts.append(f"[{i}:v]trim={a}:{b},setpts=PTS-STARTPTS,fps=30,crop=ih*{box['w']}/{box['h']}:ih,"
                     f"scale={box['w']}:{box['h']}:flags=lanczos,setsar=1[v{i}];"
                     f"[{i}:a]atrim={a}:{b},asetpts=PTS-STARTPTS,aresample=48000[a{i}];")
    n = len(lista)
    conc = "".join(f"[v{i}][a{i}]" for i in range(n)) + f"concat=n={n}:v=1:a=1[av][aa];"
    fc = "".join(parts) + conc + f"color=c={SLATE}:s=1920x1080:r=30[bg];[bg][av]overlay={box['x']}:{box['y']}:shortest=1[vout]"
    (P / "out").mkdir(exist_ok=True)
    (P / "audio").mkdir(exist_ok=True)
    out = P / "out" / "base.mp4"
    subprocess.run([ffbin("ffmpeg"), "-v", "error", "-y", *inputs, "-filter_complex", fc, "-map", "[vout]", "-map", "[aa]",
                    "-c:v", "libx264", "-crf", "16", "-preset", "medium", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", str(out)], check=True)
    subprocess.run([ffbin("ffmpeg"), "-v", "error", "-y", "-i", str(out), "-vn", "-c:a", "libmp3lame", "-b:a", "192k",
                    str(P / "audio" / "voice.mp3")], check=True)
    t, inizi = 0.0, []
    for tg in tagli:
        inizi.append(round(t, 3)); t += tg["a"] - tg["da"]
    data["tagli"] = tagli
    data["inizi_clip"] = inizi  # tempo nel video in cui parte ogni clip (= ogni battuta)
    data_f.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"base: {out} ({durata(out):.2f}s, {n} clip); inizi battute: {inizi}")


def still(P, tempi):
    skill = Path(__file__).resolve().parents[1] / "scripts" / "render.mjs"
    subprocess.run(["node", str(skill), str(P), "--still", tempi, "--alpha"], check=True)
    sd = P / "out" / "stills"
    for t in tempi.split(","):
        tag = f"{float(t):.2f}".replace(".", "s")  # render.mjs scrive NN_1s50.png
        pngs = sorted(sd.glob(f"[0-9][0-9]_{tag}.png"))
        if not pngs:
            print(f"  [!] nessuno still per {t}"); continue
        out = sd / f"comp_{t}.png"
        subprocess.run([ffbin("ffmpeg"), "-v", "error", "-y", "-ss", t, "-i", str(P / "out" / "base.mp4"), "-i", str(pngs[0]),
                        "-filter_complex", "[0:v][1:v]overlay=0:0", "-frames:v", "1", str(out)], check=True)
        print("  ", out)


if __name__ == "__main__":
    P = Path(sys.argv[1]).resolve()
    cmd = sys.argv[2] if len(sys.argv) > 2 else "base"
    if cmd == "base":
        base(P)
    elif cmd == "still":
        still(P, sys.argv[3])
    else:
        sys.exit(__doc__)
