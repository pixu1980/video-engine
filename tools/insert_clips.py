"""Monta clip esterne (es. Google Flow / Veo) a tutto schermo sopra un video js-video, nelle pause della narrazione.

Uso:
  python -I tools/monta_clip.py <progetto> --clip assets/clip/01-intro.mp4@20.2 --clip ...@98.7 [--out out/final.mp4]

- base video: <progetto>/out/video.mp4 (render.mjs), voce: <progetto>/audio/voice.mp3
- ogni clip: scalata a 1920x1080 (lanczos), dissolvenza 0.2 s in entrata e in uscita, il suo audio mescolato alla voce
- audio finale normalizzato a -16 LUFS (come mux.py)
"""
import argparse, json, shutil, subprocess, sys
from pathlib import Path


def ffbin(name):
    p = shutil.which(name)
    if p:
        return p
    for c in Path.home().glob(f"AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg*/ffmpeg-*/bin/{name}.exe"):
        return str(c)
    sys.exit(f"{name} non trovato")


def durata(f):
    out = subprocess.run([ffbin("ffprobe"), "-v", "error", "-show_entries", "format=duration", "-of", "json", str(f)], capture_output=True, text=True, check=True).stdout
    return float(json.loads(out)["format"]["duration"])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("project")
    ap.add_argument("--clip", action="append", required=True,
                    help="file@inizio[@fine] (percorso relativo al progetto). Con @fine la clip copre tutto l'intervallo: "
                         "primo fotogramma fermo per --pad-in s (la voce parte dopo), ultimo fermo fino a fine")
    ap.add_argument("--pad-in", type=float, default=0.4)
    ap.add_argument("--video", default="out/video.mp4")
    ap.add_argument("--voice", default="audio/voice.mp3")
    ap.add_argument("--out", default="out/final.mp4")
    ap.add_argument("--clip-vol", type=float, default=1.0)
    ap.add_argument("--fade", type=float, default=0.2)
    a = ap.parse_args()
    P = Path(a.project).resolve()
    clips = []
    for c in a.clip:
        parts = c.split("@")
        clips.append((P / parts[0], float(parts[1]), float(parts[2]) if len(parts) > 2 else None))
    inputs = ["-i", str(P / a.video), "-i", str(P / a.voice)]
    for f, _, _ in clips:
        inputs += ["-i", str(f)]
    fv, fa = [], []
    last = "[0:v]"
    amix = ["[1:a]"]
    for i, (f, t, end) in enumerate(clips):
        k = i + 2
        d0 = durata(f)
        pin = a.pad_in if end is not None else 0.0
        pout = max(0.0, end - t - pin - d0) if end is not None else 0.0
        d = pin + d0 + pout
        pad = f"tpad=start_mode=clone:start_duration={pin:.3f}:stop_mode=clone:stop_duration={pout:.3f}," if end is not None else ""
        fv.append(f"[{k}:v]scale=1920:1080:flags=lanczos,fps=30,{pad}format=yuva420p,"
                  f"fade=t=in:st=0:d={a.fade}:alpha=1,fade=t=out:st={d - a.fade:.3f}:d={a.fade}:alpha=1,"
                  f"setpts=PTS-STARTPTS+{t}/TB[c{i}]")
        fv.append(f"{last}[c{i}]overlay=eof_action=pass:enable='between(t,{t},{t + d:.3f})'[v{i}]")
        last = f"[v{i}]"
        ms = int(round((t + pin) * 1000))
        fa.append(f"[{k}:a]aresample=48000,volume={a.clip_vol},adelay={ms}|{ms}[a{i}]")
        amix.append(f"[a{i}]")
    fa.append(f"[1:a]aresample=48000[voce]")
    amix[0] = "[voce]"
    fa.append(f"{''.join(amix)}amix=inputs={len(amix)}:duration=first:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11[aout]")
    graph = ";".join(fv + fa)
    out = P / a.out
    cmd = [ffbin("ffmpeg"), "-v", "error", "-stats", "-y", *inputs, "-filter_complex", graph,
           "-map", last, "-map", "[aout]", "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
           "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", str(out)]
    subprocess.run(cmd, check=True)
    print(f"OK: {out} ({durata(out):.1f}s)")


if __name__ == "__main__":
    main()
