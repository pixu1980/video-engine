"""Talking avatar (generated clips, e.g. Google Flow / Veo) in a fixed box + js-video transparent layer on top.

Usage:
  python -I tools/compose_avatar.py <project> base      # clips -> audio/voice.mp3 + out/base.mp4 (+ data.json)
  python -I tools/compose_avatar.py <project> still 2,5 # base + overlay from render --still --alpha -> out/stills/comp_*.png

Clips: <project>/assets/flow/NN.mp4 (01.mp4, 02.mp4...), sorted by name, one line per clip.
When NN.mine.mp4 sits next to it (same clip with the voice replaced) that one is used.
Every clip is trimmed to the speech (silencedetect): from voice start - PRE to voice end + POST.
The box lives in data.json and scenes.js reads it too: change it only there.
Full pipeline:
  base -> transcribe.py audio/voice.mp3 -> render.mjs --alpha -> compose.py --base out/base.mp4 --loudnorm
"""
import json, re, shutil, subprocess, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from jsv_common import private_write  # noqa: E402

PRE, POST = 0.12, 0.35
BOX = {"x": 1150, "y": 110, "w": 660, "h": 825, "r": 28}
SLATE = "0x0f172a"


def ffbin(name):
    p = shutil.which(name)
    if p:
        return p
    for c in Path.home().glob(f"AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg*/ffmpeg-*/bin/{name}.exe"):
        return str(c)
    sys.exit(f"{name} not found")


def duration(f):
    out = subprocess.run([ffbin("ffprobe"), "-v", "error", "-show_entries", "format=duration", "-of", "json", str(f)],
                         capture_output=True, text=True, check=True).stdout
    return float(json.loads(out)["format"]["duration"])


def speech_span(f, threshold="-35dB", minsil=0.25):
    """(start, end) of the speech inside the clip."""
    err = subprocess.run([ffbin("ffmpeg"), "-hide_banner", "-i", str(f), "-af", f"silencedetect=n={threshold}:d={minsil}", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    d = duration(f)
    starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", err)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", err)]
    start = ends[0] if starts and starts[0] < 0.05 and ends else 0.0
    end = d
    if starts and starts[-1] > start and (len(ends) < len(starts)):  # trailing silence reaching the end of the clip
        end = starts[-1]
    return max(0.0, start - PRE), min(d, end + POST)


def clips(P):
    out = []
    for f in sorted((P / "assets" / "flow").glob("[0-9][0-9].mp4")):
        mine = f.with_name(f.stem + ".mine.mp4")
        if not mine.exists():
            print(f"  [!] {f.name}: missing {mine.name}, using the Flow voice")
        out.append(mine if mine.exists() else f)
    if not out:
        sys.exit("no clips in assets/flow/NN.mp4")
    return out


def build_base(P):
    data_f = P / "data.json"
    data = json.loads(data_f.read_text(encoding="utf-8")) if data_f.exists() else {}
    box = data.setdefault("box", BOX)
    items = clips(P)
    cuts, inputs, parts = [], [], []
    for i, f in enumerate(items):
        a, b = speech_span(f)
        cuts.append({"clip": f.relative_to(P).as_posix(), "from": round(a, 3), "to": round(b, 3)})
        inputs += ["-i", str(f)]
        # centre crop with the box ratio, then scale to the box size
        parts.append(f"[{i}:v]trim={a}:{b},setpts=PTS-STARTPTS,fps=30,crop=ih*{box['w']}/{box['h']}:ih,"
                     f"scale={box['w']}:{box['h']}:flags=lanczos,setsar=1[v{i}];"
                     f"[{i}:a]atrim={a}:{b},asetpts=PTS-STARTPTS,aresample=48000[a{i}];")
    n = len(items)
    conc = "".join(f"[v{i}][a{i}]" for i in range(n)) + f"concat=n={n}:v=1:a=1[av][aa];"
    fc = "".join(parts) + conc + f"color=c={SLATE}:s=1920x1080:r=30[bg];[bg][av]overlay={box['x']}:{box['y']}:shortest=1[vout]"
    (P / "out").mkdir(exist_ok=True)
    (P / "audio").mkdir(exist_ok=True)
    out = P / "out" / "base.mp4"
    subprocess.run([ffbin("ffmpeg"), "-v", "error", "-y", *inputs, "-filter_complex", fc, "-map", "[vout]", "-map", "[aa]",
                    "-c:v", "libx264", "-crf", "16", "-preset", "medium", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", str(out)], check=True)
    subprocess.run([ffbin("ffmpeg"), "-v", "error", "-y", "-i", str(out), "-vn", "-c:a", "libmp3lame", "-b:a", "192k",
                    str(P / "audio" / "voice.mp3")], check=True)
    t, starts = 0.0, []
    for c in cuts:
        starts.append(round(t, 3)); t += c["to"] - c["from"]
    data["cuts"] = cuts
    data["clip_starts"] = starts  # time in the video where each clip (each line) starts
    private_write(data_f, json.dumps(data, indent=2, ensure_ascii=False))
    print(f"base: {out} ({duration(out):.2f}s, {n} clips); line starts: {starts}")


def still(P, times):
    render = Path(__file__).resolve().parents[1] / "scripts" / "render.mjs"
    subprocess.run(["node", str(render), str(P), "--still", times, "--alpha"], check=True)
    sd = P / "out" / "stills"
    for t in times.split(","):
        tag = f"{float(t):.2f}".replace(".", "s")  # render.mjs writes NN_1s50.png
        pngs = sorted(sd.glob(f"[0-9][0-9]_{tag}.png"))
        if not pngs:
            print(f"  [!] no still for {t}"); continue
        out = sd / f"comp_{t}.png"
        subprocess.run([ffbin("ffmpeg"), "-v", "error", "-y", "-ss", t, "-i", str(P / "out" / "base.mp4"), "-i", str(pngs[0]),
                        "-filter_complex", "[0:v][1:v]overlay=0:0", "-frames:v", "1", str(out)], check=True)
        print("  ", out)


if __name__ == "__main__":
    P = Path(sys.argv[1]).resolve()
    cmd = sys.argv[2] if len(sys.argv) > 2 else "base"
    if cmd == "base":
        build_base(P)
    elif cmd == "still":
        still(P, sys.argv[3])
    else:
        sys.exit(__doc__)
