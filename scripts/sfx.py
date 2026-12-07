"""RECORDED sound effects on a js-video video, with Real SFX (Clipwing).

  python -I "$SKILL/scripts/sfx.py" <project>                       # no voice: out/video.mp4 -> out/final.mp4
  python -I "$SKILL/scripts/sfx.py" <project> --with-voice          # after mux.py: out/final.mp4 -> out/final_sfx.mp4, SFX under the voice
  python -I "$SKILL/scripts/sfx.py" <project> --plan                # only the sound choice, no render

The events live in scenes.js: defineVideo({ sfx: [{ t, type, g?, len?, n? }] }) (or a function returning them),
computed from the same constants as the animation. The script reads them with render.mjs --meta and calls Real SFX:
from_cues.py (sounds from the library + sync check against the picture), mix.py, critique.py, review.py.
All the work goes to <project>/sfx/: events.json, cues.json, critique.md, verify.txt, review.png, sync_N.png.

SYNC: judge it on sfx/sync_N.png (render.mjs --sfx-sheet): for every accent the exact frames at -0.1 / 0 / +0.1 s.
The automatic Real SFX check on "picture changes" does NOT see fading texts (its documentation says so for soft
animations): on our videos its warning is only indicative.
verify.py instead checks that every sound is really placed on its t: if it fails, it exits with code 2.

Real SFX (Clipwing, third-party tool to install separately): folder given by --real-sfx or the REAL_SFX_DIR variable.
The sound library is the one registered in its config.json (setup.py add-library ..., then build_index.py);
it grows with CC0 sounds (e.g. from Openverse), in folders named by type: whoosh, impact, pop, click, chime, riser...
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path as _Path

sys.path.insert(0, str(_Path(__file__).resolve().parent))
from jsv_common import private_write  # noqa: E402
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEFAULT_REAL_SFX = Path(".")


def run(cmd, cwd=None, env=None, check=True):
    p = subprocess.run(cmd, cwd=cwd, env=env, capture_output=True, text=True, encoding="utf-8", errors="replace")
    out = (p.stdout or "") + (p.stderr or "")
    if check and p.returncode != 0:
        sys.exit(f"ERRORE ({p.returncode}) in {' '.join(str(c) for c in cmd[:3])} ...\n{out[-3000:]}")
    return p.returncode, out


def read_meta(project: Path):
    node = shutil.which("node") or "node"
    _, out = run([node, str(HERE / "render.mjs"), str(project), "--meta"])
    i = out.find("{")
    if i < 0:
        sys.exit("render.mjs --meta returned no JSON:\n" + out[-2000:])
    meta, _ = json.JSONDecoder().raw_decode(out[i:])
    return meta


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("project")
    ap.add_argument("--with-voice", action="store_true", help="the video has voice/music: start from out/final.mp4 and lower the SFX under speech")
    ap.add_argument("--video", help="input video (default out/video.mp4, with --with-voice out/final.mp4)")
    ap.add_argument("--out", help="output video (default out/final.mp4, with --with-voice out/final_sfx.mp4)")
    ap.add_argument("--plan", action="store_true", help="only show which sounds would go where")
    ap.add_argument("--voice-depth", choices=["light", "normal", "deep"], default="normal",
                    help="with --with-voice: how much Real SFX lowers the effects while speaking (light ~-4 dB, normal ~-9, deep ~-24). "
                         "If the critique reports low 'audibility' for clicks and pops: light")
    ap.add_argument("--lufs", type=float, default=-16.0, help="perceived loudness of the final file (default -16, like mux.py)")
    ap.add_argument("--level-roles", action="store_true",
                    help="let Real SFX level perceived loudness per role. Default off: the g values from scenes.js win "
                         "(with f5 levelling it stayed at -21 LUFS, without it reaches -16)")
    ap.add_argument("--real-sfx", default=os.environ.get("REAL_SFX_DIR") or str(DEFAULT_REAL_SFX))
    ap.add_argument("--extra", nargs=argparse.REMAINDER, default=[], help="options forwarded to from_cues.py (e.g. --kind bead=click)")
    a = ap.parse_args()

    prog = Path(a.project).resolve()
    rs = Path(a.real_sfx)
    if not (rs / "scripts" / "from_cues.py").exists():
        sys.exit(f"Real SFX not found in {rs} (set REAL_SFX_DIR or --real-sfx)")
    video = Path(a.video).resolve() if a.video else prog / ("out/final.mp4" if a.with_voice else "out/video.mp4")
    out = Path(a.out).resolve() if a.out else prog / ("out/final_sfx.mp4" if a.with_voice else "out/final.mp4")
    if not video.exists():
        sys.exit(f"missing input video: {video} (run render.mjs first{', then mux.py' if a.with_voice else ''})")
    if video == out:
        sys.exit("--video and --out are the same: choose a different output")

    meta = read_meta(prog)
    events = meta.get("sfx")
    if not events:
        sys.exit("scenes.js declares no effects: add sfx: [{ t, type, ... }] to JSV.defineVideo (see SKILL.md, Sound effects)")

    work = prog / "sfx"
    work.mkdir(exist_ok=True)
    private_write(work / "events.json", json.dumps(events, ensure_ascii=False, indent=1))
    print(f"{len(events)} events from scenes.js -> sfx/events.json")

    env = dict(os.environ, PYTHONUTF8="1")
    py = sys.executable
    S = rs / "scripts"

    # 1. sounds from the library + sync check against the picture
    _, log1 = run([py, str(S / "from_cues.py"), str(work / "events.json"), "--video", str(video),
                   "--out", str(work / "cues.json"), "--ui", "library", *a.extra], cwd=rs, env=env)
    for r in (r for r in log1.splitlines() if r.strip()):
        if r.startswith(("WARN sync", "VERDICT")):
            print("  (indicative, it cannot see fades) " + r[:160])
        elif r.startswith(("WARN", "declared", "routes", "thinned", "note")):
            print("  " + r)

    # 2. mix
    stem = work / "film_sfx.mp4"
    mix = [py, str(S / "mix.py"), str(work / "cues.json"), "--out", str(stem), "--target-lufs", str(a.lufs)]
    if not a.level_roles:
        mix.append("--no-level-roles")
    if a.with_voice:
        mix += ["--voice-safe", "--voice-depth", a.voice_depth]
    if a.plan:
        _, log = run(mix + ["--plan"], cwd=rs, env=env)
        print(log[-6000:])
        return
    _, log2 = run(mix, cwd=rs, env=env)
    for r in log2.splitlines():
        if r.startswith(("WARN", "loudness", "cues:")):
            print("  " + r)
    resolved = work / "film_sfx_resolved_cues.json"
    wav = work / "film_sfx_sfx_track.wav"

    # 3. critique, timing verification, control image
    _, crit = run([py, str(S / "critique.py"), str(resolved), str(wav)], cwd=rs, env=env, check=False)
    private_write(work / "critique.md", crit)
    vcode, ver = run([py, str(S / "verify.py"), str(resolved), str(wav)], cwd=rs, env=env, check=False)
    private_write(work / "verify.txt", ver)
    run([py, str(S / "review.py"), str(resolved), str(wav), "--out", str(work / "review.png")], cwd=rs, env=env, check=False)

    node = shutil.which("node") or "node"
    _, log3 = run([node, str(HERE / "render.mjs"), str(prog), "--sfx-sheet", "--scale", "0.3"], check=False)
    sheets = [r.strip() for r in log3.splitlines() if r.strip().endswith(".png")]

    out.parent.mkdir(parents=True, exist_ok=True)
    # the Real SFX mix does not carry the mux.py subtitle track: take it back from the input video
    sys.path.insert(0, str(HERE))
    from jsv_common import ffmpeg as _ffmpeg, ffprobe as _ffprobe
    ffprobe, ffmpeg = _ffprobe(), _ffmpeg()
    _, subs = run([ffprobe, "-v", "error", "-select_streams", "s", "-show_entries", "stream=index", "-of", "csv=p=0", str(video)], check=False)
    if subs.strip():
        run([ffmpeg, "-hide_banner", "-loglevel", "error", "-y", "-i", str(stem), "-i", str(video),
             "-map", "0:v", "-map", "0:a", "-map", "1:s", "-c", "copy", str(out)])
    else:
        shutil.copyfile(stem, out)

    verdict = next((r for r in crit.splitlines() if r.startswith("**")), "critique: see sfx/critique.md")
    print(f"\n{verdict}")
    print(f"sounds on their t (verify.py): {'ok' if vcode == 0 else 'PROBLEMS, see sfx/verify.txt'}")
    print(f"video: {out}\ncritique: {work / 'critique.md'}")
    print("SYNC WITH THE PICTURE, look at it (Read) before delivering: the '>' frame must show the element that just appeared:")
    for f in sheets:
        print("  " + f)
    if vcode != 0:
        sys.exit(2)


if __name__ == "__main__":
    main()
