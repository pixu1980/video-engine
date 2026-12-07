"""Overlay a transparent js-video layer (render.mjs --alpha) on top of a base video, e.g. shot or AI-generated clips.

usage: python -I compose.py <project-folder> --base <video.mp4> [--overlay out/overlay.mov] [--out out/final.mp4] [--loudnorm]

The base video provides picture and audio; the layer carries texts, subtitles, logo and cards.
Base and layer must have the same resolution; if the durations differ, the shorter one wins.
"""
import argparse
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from jsv_common import ffmpeg, media_duration  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("project")
    ap.add_argument("--base", required=True, help="video under the layer (picture + audio)")
    ap.add_argument("--overlay", default="out/overlay.mov")
    ap.add_argument("--out", default="out/final.mp4")
    ap.add_argument("--loudnorm", action="store_true", help="normalize loudness (-16 LUFS, like mux.py)")
    ap.add_argument("--crf", type=int, default=18)
    args = ap.parse_args()

    proj = Path(args.project).resolve()
    rel = lambda p: Path(p) if Path(p).is_absolute() else proj / p  # noqa: E731
    base, overlay, out = rel(args.base), rel(args.overlay), rel(args.out)
    for f in (base, overlay):
        if not f.exists():
            raise SystemExit(f"missing {f}")
    out.parent.mkdir(parents=True, exist_ok=True)

    db, do = media_duration(base), media_duration(overlay)
    if abs(db - do) > 0.1:
        print(f"WARNING: base {db:.2f}s, layer {do:.2f}s: the result lasts {min(db, do):.2f}s")

    cmd = [ffmpeg(), "-hide_banner", "-loglevel", "error", "-y", "-i", str(base), "-i", str(overlay),
           "-filter_complex", "[0:v][1:v]overlay=0:0:format=auto:shortest=1,format=yuv420p[v]",
           "-map", "[v]", "-map", "0:a?"]
    if args.loudnorm:
        cmd += ["-af", "loudnorm=I=-16:TP=-1.5:LRA=11"]
    cmd += ["-c:v", "libx264", "-preset", "medium", "-crf", str(args.crf),
            "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest", "-movflags", "+faststart", str(out)]
    subprocess.run(cmd, check=True)
    print(f"OK -> {out}  ({media_duration(out):.2f}s, {out.stat().st_size / 1e6:.1f} MB)")


if __name__ == "__main__":
    main()
