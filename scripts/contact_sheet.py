"""Contact sheet of an already encoded MP4 (final check of the real file).

usage: python -I contact_sheet.py <video.mp4> [--n 16] [--cols 4] [--width 480] [--out sheet.png]
     python -I contact_sheet.py <video.mp4> --times 3.2,7.5,12   (frames at exact times)

While iterating during development `render.mjs --sheet` is faster (no video encoding needed).
"""
import argparse
import subprocess
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from jsv_common import ffmpeg, media_duration  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("video")
    ap.add_argument("--n", type=int, default=16)
    ap.add_argument("--cols", type=int, default=4)
    ap.add_argument("--width", type=int, default=480)
    ap.add_argument("--times", default=None)
    ap.add_argument("--out", default=None)
    a = ap.parse_args()
    vid = Path(a.video).resolve()
    dur = media_duration(vid)
    times = [float(x) for x in a.times.split(",")] if a.times else [dur * (i + 0.5) / a.n for i in range(a.n)]
    out = Path(a.out) if a.out else vid.with_name(vid.stem + "_sheet.png")
    font = "C\\:/Windows/Fonts/consola.ttf" if Path("C:/Windows/Fonts/consola.ttf").exists() else None
    with tempfile.TemporaryDirectory() as td:
        files = []
        for i, t in enumerate(times):
            f = Path(td) / f"f{i:03d}.png"
            label = f"{int(t // 60)}\\:{t % 60:05.2f}"
            vf = f"scale={a.width}:-2"
            if font:
                vf += (f",drawtext=fontfile='{font}':text='{label}':x=8:y=8:fontsize=22:fontcolor=white"
                       f":box=1:boxcolor=black@0.6:boxborderw=6")
            subprocess.run([ffmpeg(), "-v", "error", "-y", "-ss", f"{t:.3f}", "-i", str(vid), "-frames:v", "1", "-vf", vf, str(f)], check=True)
            files.append(f)
        rows = -(-len(files) // a.cols)
        # fill the last row by duplicating the last frame (xstack needs a full grid)
        while len(files) < rows * a.cols:
            files.append(files[-1])
        inputs = []
        for f in files:
            inputs += ["-i", str(f)]
        cells = []
        for i in range(len(files)):
            c, r = i % a.cols, i // a.cols
            x = "+".join(["w0"] * c) or "0"
            y = "+".join(["h0"] * r) or "0"
            cells.append(f"{x}_{y}")
        subprocess.run([ffmpeg(), "-v", "error", "-y", *inputs, "-filter_complex",
                        f"xstack=inputs={len(files)}:layout={'|'.join(cells)}:fill=black", "-frames:v", "1", str(out)], check=True)
    print(f"Contact sheet: {out}  ({len(times)} frames over {dur:.1f}s)")


if __name__ == "__main__":
    main()
