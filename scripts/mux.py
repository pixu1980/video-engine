"""Join the rendered video with the voice (+ optional music) and subtitles -> out/final.mp4

usage: python -I mux.py <project-folder> [--video out/video.mp4] [--audio audio/voice.mp3]
                     [--music music.mp3 --music-vol 0.12] [--offset 0.0] [--no-subs] [--out out/final.mp4]

- The voice is normalized to -16 LUFS (YouTube/social standard).
- The music (optional) sits under the voice with automatic ducking.
- captions.srt is embedded as a switchable subtitle track (language ita).
"""
import argparse
import json
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from jsv_common import ffmpeg, media_duration  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("project")
    ap.add_argument("--video", default="out/video.mp4")
    ap.add_argument("--audio", default=None, help="default: 'source' in words.json")
    ap.add_argument("--music", default=None)
    ap.add_argument("--music-vol", type=float, default=0.12)
    ap.add_argument("--offset", type=float, default=0.0, help="voice delay in seconds")
    ap.add_argument("--no-subs", action="store_true")
    ap.add_argument("--out", default="out/final.mp4")
    a = ap.parse_args()
    proj = Path(a.project).resolve()
    video = proj / a.video
    out = proj / a.out
    audio = a.audio
    if not audio and (proj / "words.json").exists():
        src = json.loads((proj / "words.json").read_text(encoding="utf-8")).get("source")
        if src:
            audio = src if (proj / src).exists() else ("audio/" + src if (proj / "audio" / src).exists() else src)
    vdur = media_duration(video)
    cmd = [ffmpeg(), "-v", "error", "-y", "-i", str(video)]
    filt, maps = [], ["-map", "0:v"]
    idx = 1
    if audio:
        cmd += ["-i", str((proj / audio) if not Path(audio).is_absolute() else audio)]
        d = int(a.offset * 1000)
        filt.append(f"[{idx}:a]adelay={d}|{d},loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000,apad[voice]")
        idx += 1
    if a.music:
        cmd += ["-stream_loop", "-1", "-i", str(Path(a.music).resolve())]
        filt.append(f"[{idx}:a]volume={a.music_vol},aresample=48000[mus]")
        if audio:
            filt.append("[voice]asplit=2[v1][vsc];[mus][vsc]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=400[duck];"
                        "[v1][duck]amix=inputs=2:duration=first:normalize=0[aout]")
        else:
            filt.append("[mus]anull[aout]")
        idx += 1
    elif audio:
        filt.append("[voice]anull[aout]")
    subs = proj / "captions.srt"
    use_subs = subs.exists() and not a.no_subs
    if use_subs:
        cmd += ["-i", str(subs)]
        sub_idx = idx
    if filt:
        cmd += ["-filter_complex", ";".join(filt)]
        maps += ["-map", "[aout]"]
    if use_subs:
        maps += ["-map", f"{sub_idx}:s"]
    cmd += maps + ["-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-t", f"{vdur:.3f}"]
    if use_subs:
        cmd += ["-c:s", "mov_text", "-metadata:s:s:0", "language=ita"]
    cmd += ["-movflags", "+faststart", str(out)]
    out.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(cmd, check=True)
    print(f"OK: {out}  ({media_duration(out):.1f}s, audio={'yes' if audio or a.music else 'no'}, subtitles={'yes' if use_subs else 'no'})")


if __name__ == "__main__":
    main()
