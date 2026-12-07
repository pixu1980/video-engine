"""Synthesized sound effects for a js-video project (no external library needed).

usage: python -I tools/sfx_synth.py <project> [--music audio/music.wav]
                                    [--music-gain 0.30] [--sfx-gain 1.0]
                                    [--out audio/bed.wav] [--sfx-only audio/sfx.wav]
                                    [--duration 0]

Reads the events declared in scenes.js (defineVideo({ sfx: () => [...] })) through
`render.mjs <project> --meta`, synthesizes each one deterministically, writes the
effects track and (optionally) a bed = music + effects to hand to mux.py:

    python -I tools/sfx_synth.py <project> --music <project>/audio/music.wav
    python -I scripts/mux.py <project> --music <project>/audio/bed.wav --music-vol 1.0

Types: whoosh thump hit pop tick click key chime success riser drop.
Times are the instants when the element is SEEN, not when the animation starts.
"""
import argparse
import json
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

SR = 48000
SKILL = Path(__file__).resolve().parent.parent


def read_meta(project: Path):
    p = subprocess.run(
        ["node", str(SKILL / "scripts" / "render.mjs"), str(project), "--meta"],
        capture_output=True, text=True,
    )
    out = (p.stdout or "") + (p.stderr or "")
    if p.returncode != 0:
        sys.exit("render.mjs --meta failed:\n" + out[-4000:])
    i = out.find("{")
    if i < 0:
        sys.exit("no JSON from render.mjs --meta:\n" + out[-2000:])
    return json.loads(out[i:])


def fft_filter(x, lo=None, hi=None, slope=2.0):
    """Zero-phase gentle band filter (FFT), fine for short effects."""
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    H = np.ones_like(f)
    if hi:
        H = H / np.sqrt(1 + (f / hi) ** (2 * slope))
    if lo:
        H = H * (1 - 1 / np.sqrt(1 + (np.maximum(f, 1e-6) / lo) ** (2 * slope)))
    return np.fft.irfft(X * H, n=len(x))


def tvec(dur):
    return np.arange(max(1, int(SR * dur))) / SR


def noise(rng, dur):
    return rng.standard_normal(max(1, int(SR * dur)))


def synth(kind, rng, length=None, n=None):
    length = max(0.02, float(length or 0.6))
    if kind == "whoosh":
        x = noise(rng, length)
        k = np.array_split(x, 4)
        cut = [600, 1500, 2800, 1100]
        x = np.concatenate([fft_filter(seg, hi=c, lo=240) for seg, c in zip(k, cut)])
        env = np.sin(np.linspace(0, np.pi, len(x))) ** 1.7
        return x * env
    if kind == "thump":
        t = tvec(min(length, 0.5))
        f = 46 + 78 * np.exp(-t / 0.045)
        x = np.sin(np.cumsum(2 * np.pi * f / SR)) * np.exp(-t / 0.14)
        x += 0.35 * fft_filter(noise(rng, len(t) / SR), hi=2400) * np.exp(-t / 0.012)
        return x
    if kind == "hit":
        t = tvec(0.3)
        x = fft_filter(noise(rng, 0.3), hi=5200) * np.exp(-t / 0.028)
        x += 0.7 * np.sin(2 * np.pi * 165 * t) * np.exp(-t / 0.075)
        return x
    if kind == "pop":
        t = tvec(0.14)
        f = 480 + 620 * np.exp(-t / 0.004)
        x = np.sin(np.cumsum(2 * np.pi * f / SR)) * np.exp(-t / 0.019)
        x += 0.3 * fft_filter(noise(rng, len(t) / SR), hi=8000) * np.exp(-t / 0.003)
        return x
    if kind == "tick":
        t = tvec(0.03)
        x = fft_filter(noise(rng, 0.03), lo=2600, hi=7600) * np.exp(-t / 0.004)
        return x
    if kind == "click":
        t = tvec(0.05)
        x = fft_filter(noise(rng, 0.05), hi=6200) * np.exp(-t / 0.006)
        x += 0.4 * np.sin(2 * np.pi * 1300 * t) * np.exp(-t / 0.009)
        return x
    if kind == "key":
        count = int(n or 8)
        total = max(0.06, length)
        out = np.zeros(int(SR * total) + int(0.03 * SR))
        step = total / max(1, count)
        for i in range(count):
            at = int((i * step + rng.uniform(0, step * 0.5)) * SR)
            c = synth("tick", rng) * rng.uniform(0.55, 1.0)
            out[at:at + len(c)] += c
        return out
    if kind == "chime":
        t = tvec(min(1.6, length + 0.5))
        x = np.zeros_like(t)
        for mult, amp, tau in ((1.0, 0.6, 0.9), (2.01, 0.24, 0.6), (3.02, 0.12, 0.42), (4.18, 0.06, 0.3)):
            x += amp * np.sin(2 * np.pi * 880 * mult * t) * np.exp(-t / tau)
        att = np.clip(t / 0.004, 0, 1)
        return x * att
    if kind == "success":
        t = tvec(0.9)
        x = np.zeros_like(t)
        for i, f in enumerate((659.25, 783.99, 1046.5)):
            off = i * 0.085
            tt = np.clip(t - off, 0, None)
            gate = (t >= off).astype(float)
            x += gate * 0.5 * (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(4 * np.pi * f * tt)) * np.exp(-tt / 0.32)
        return x
    if kind == "riser":
        t = tvec(length)
        f = 240 + (1500 - 240) * (t / t[-1]) ** 1.6
        tone = np.sin(np.cumsum(2 * np.pi * f / SR))
        air = fft_filter(noise(rng, length), lo=600, hi=6000)
        env = (t / t[-1]) ** 1.8
        return (0.55 * tone + 0.45 * air) * env
    if kind == "drop":
        t = tvec(min(0.8, length))
        f = 90 + 480 * np.exp(-t / 0.09)
        x = np.sin(np.cumsum(2 * np.pi * f / SR)) * np.exp(-t / 0.22)
        return x
    return np.zeros(int(SR * 0.05))


def normalize(x, peak=1.0):
    m = float(np.max(np.abs(x))) or 1.0
    return x * (peak / m)


def read_wav(path: Path):
    with wave.open(str(path), "rb") as w:
        sr, ch, sw, n = w.getframerate(), w.getnchannels(), w.getsampwidth(), w.getnframes()
        raw = w.readframes(n)
    if sw != 2:
        sys.exit(f"{path}: only 16-bit PCM is supported")
    x = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    if ch > 1:
        x = x.reshape(-1, ch).mean(axis=1)
    if sr != SR:
        # linear resample (music.py writes 48 kHz; this is only a safety net)
        idx = np.linspace(0, len(x) - 1, int(len(x) * SR / sr))
        x = np.interp(idx, np.arange(len(x)), x)
    return x


def write_wav(path: Path, x):
    path.parent.mkdir(parents=True, exist_ok=True)
    x = np.clip(x, -1, 1)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((x * 32767).astype(np.int16).tobytes())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("project")
    ap.add_argument("--music", default=None, help="music track to mix under the effects")
    ap.add_argument("--music-gain", type=float, default=0.30)
    ap.add_argument("--sfx-gain", type=float, default=1.0)
    ap.add_argument("--out", default=None, help="default: <project>/audio/bed.wav when --music is given")
    ap.add_argument("--sfx-only", default=None, help="default: <project>/audio/sfx.wav")
    ap.add_argument("--duration", type=float, default=0)
    a = ap.parse_args()

    project = Path(a.project).resolve()
    meta = read_meta(project)
    events = meta.get("sfx") or []
    if not events:
        sys.exit("scenes.js declares no sfx (defineVideo({ sfx: ... }))")
    duration = a.duration or float(meta["duration"])
    total = int(SR * (duration + 0.2))
    track = np.zeros(total, dtype=np.float32)

    counts = {}
    for i, ev in enumerate(events):
        kind = ev.get("type", "click")
        counts[kind] = counts.get(kind, 0) + 1
        rng = np.random.default_rng(1980 + i * 17)
        x = normalize(synth(kind, rng, ev.get("len"), ev.get("n")), 1.0)
        g = float(ev.get("g", 1.0))
        x *= 0.26 * g
        at = int(round(float(ev["t"]) * SR))
        if at < 0:
            x = x[-at:]
            at = 0
        end = min(total, at + len(x))
        if end > at:
            track[at:end] += x[:end - at]

    # soft clip and keep headroom
    track = np.tanh(track * 1.1) * 0.9
    sfx_path = Path(a.sfx_only) if a.sfx_only else project / "audio" / "sfx.wav"
    write_wav(sfx_path, track)

    if a.music:
        music = read_wav(Path(a.music))
        n = min(total, max(len(music), total))
        bed = np.zeros(n, dtype=np.float32)
        bed[:len(music)] += music * a.music_gain
        bed[:len(track)] += track * a.sfx_gain
        bed = np.tanh(bed * 1.05) * 0.92
        out = Path(a.out) if a.out else project / "audio" / "bed.wav"
        write_wav(out, bed)
        print(f"OK {out}  {n / SR:.2f}s  music x{a.music_gain} + {len(events)} sfx")
    print(f"OK {sfx_path}  {len(events)} events  types: " + ", ".join(f"{k}×{v}" for k, v in sorted(counts.items())))


if __name__ == "__main__":
    main()
