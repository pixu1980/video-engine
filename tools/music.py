"""Parametric synthesized soundtrack (92 BPM, A minor) — originally for the RuleMCP video.
Usage: python -I music.py <out.wav> <duration> <beat_in> <light_from> <full_from> <pad_only_from> <pad_only_to>
                      [<cover_from> <cover_to>]
The times are the scene starts: problem, key point, installation, summary, call to action.
Optional: an opening cover with the full beat (e.g. from the title to the end of the cover), then back to pad only.
Deterministic: noise with a fixed seed.
"""
import sys
import wave
import numpy as np

SR = 48000
DUR, T_IN, T_LIGHT, T_FULL, T_PAD, T_PAD_END = [float(x) for x in sys.argv[2:8]]
COV = [float(x) for x in sys.argv[8:10]] if len(sys.argv) >= 10 else None
BPM = 92.0
BEAT = 60.0 / BPM
N = int(SR * DUR)
t = np.arange(N) / SR
rng = np.random.default_rng(1980)

def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)

# Am - F - C - G, two bars (8 beats) per chord
CHORDS = [[57, 60, 64], [53, 57, 60], [48, 55, 60], [55, 59, 62]]
ROOTS = [45, 41, 48, 43]
BAR = 4 * BEAT
CH_LEN = 2 * BAR

def chord_at(sec):
    return int(sec // CH_LEN) % 4

def env_sections(x_times, levels):
    """piecewise linear envelope (times, levels)"""
    return np.interp(t, x_times, levels)

# ---------- pad: detuned saws, filtered ----------
# onepole_lp and saw were removed (WS8-T5): lp_fast replaced the filter and the saw is written inline
# in the pad loop, so both functions had no caller left.

pad = np.zeros(N)
nseg = int(np.ceil(DUR / CH_LEN))
for k in range(nseg):
    s0, s1 = k * CH_LEN, min(DUR, (k + 1) * CH_LEN)
    i0, i1 = int(s0 * SR), int(s1 * SR)
    seg_t = t[i0:i1] - s0
    tones = CHORDS[k % 4]
    v = np.zeros(i1 - i0)
    for m in tones + [tones[0] + 12]:
        for det in (-0.12, 0.0, 0.12):
            f = hz(m + det / 1.0)
            v += 2 * ((seg_t * f + rng.random()) % 1.0) - 1
    att = np.clip(seg_t / 0.8, 0, 1)
    rel = np.clip((s1 - s0 - seg_t) / 0.6, 0, 1)
    pad[i0:i1] += v * att * rel
# block low-pass filter (vectorized): two passes of an approximated exponential moving average
from numpy.lib.stride_tricks import sliding_window_view  # noqa: F401
def lp_fast(x, fc):
    # IIR filter without scipy: a manual vectorized lfilter with cumsum is not exact; use the FFT
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    H = 1 / np.sqrt(1 + (f / fc) ** 4)
    return np.fft.irfft(X * H, n=len(x))
pad = lp_fast(pad, 900.0)
pad *= 0.045 * (1 + 0.15 * np.sin(2 * np.pi * 0.11 * t))

# ---------- arpeggio: sixteenth-note plucks, echo ----------
arp = np.zeros(N)
step = BEAT / 2  # eighths
pattern = [0, 1, 2, 3, 2, 1, 0, 2]
n_steps = int(DUR / step)
for i in range(n_steps):
    s = i * step
    tones = CHORDS[chord_at(s)]
    seq = tones + [tones[0] + 12]
    m = seq[pattern[i % 8]] + 12
    i0 = int(s * SR)
    L = int(0.45 * SR)
    i1 = min(N, i0 + L)
    tt = np.arange(i1 - i0) / SR
    f = hz(m)
    tone = np.sin(2 * np.pi * f * tt) + 0.35 * np.sin(2 * np.pi * 2 * f * tt) * np.exp(-tt * 18)
    vel = 0.75 + 0.25 * ((i % 4) == 0)
    arp[i0:i1] += tone * np.exp(-tt * 9) * vel
# echo at 3/8 of the bar
d = int(0.75 * BEAT * SR)
echo = np.zeros(N); echo[d:] = arp[:-d] * 0.35
echo2 = np.zeros(N); echo2[2 * d:] = arp[:-2 * d] * 0.12
arp = (arp + echo + echo2) * 0.05

# ---------- bass ----------
bass = np.zeros(N)
for i in range(int(DUR / BEAT)):
    s = i * BEAT
    if i % 2:  # only on beats 1 and 3
        continue
    f = hz(ROOTS[chord_at(s)])
    i0 = int(s * SR); i1 = min(N, i0 + int(BEAT * 1.8 * SR))
    tt = np.arange(i1 - i0) / SR
    bass[i0:i1] += (np.sin(2 * np.pi * f * tt) + 0.2 * np.sin(2 * np.pi * 2 * f * tt)) * np.exp(-tt * 2.2) * np.clip(tt / 0.01, 0, 1)
bass *= 0.11

# ---------- soft drums ----------
kick = np.zeros(N); hat = np.zeros(N)
for i in range(int(DUR / BEAT)):
    s = i * BEAT
    i0 = int(s * SR)
    if i % 2 == 0:
        L = int(0.35 * SR); i1 = min(N, i0 + L); tt = np.arange(i1 - i0) / SR
        fsw = 50 + 70 * np.exp(-tt * 30)
        kick[i0:i1] += np.sin(2 * np.pi * np.cumsum(fsw) / SR) * np.exp(-tt * 9)
    # off-beat hat
    h0 = int((s + BEAT / 2) * SR); L = int(0.06 * SR); h1 = min(N, h0 + L)
    if h0 < N:
        nz = rng.standard_normal(h1 - h0)
        nz = np.diff(np.concatenate([[0], nz]))  # crude high-pass
        hat[h0:h1] += nz * np.exp(-np.arange(h1 - h0) / SR * 60)
kick *= 0.16; hat *= 0.018

# ---------- sections ----------
#                     0    9.3  10.5  44.7 46   56.4 57   63.3 64.3 74.4 76   81.3 82.5
E = DUR  # end: fades out over the last 3 s
g_drums = env_sections([0, T_IN, T_IN + 1.2, T_LIGHT - 0.5, T_LIGHT + 0.5, T_FULL - 0.5, T_FULL + 0.5, T_PAD - 0.4, T_PAD + 0.1, T_PAD_END, T_PAD_END + 1.0, E - 3, E],
                       [0, 0,    1,          1,             0,             0,            1,            1,           0,           0,         1,                 1,     0])
g_hat = env_sections([0, T_IN, T_IN + 1.2, T_LIGHT - 0.5, T_LIGHT + 0.5, T_FULL - 0.5, T_FULL + 0.5, T_PAD - 0.4, T_PAD + 0.1, T_PAD_END, T_PAD_END + 1.0, E - 3, E],
                     [0, 0,    1,          1,             0.6,           0.6,          1,            1,           0,           0,         1,                 1,     0])
g_bass = env_sections([0, T_IN - 0.3, T_IN + 1.2, T_PAD - 0.4, T_PAD + 0.6, T_PAD_END, T_PAD_END + 1.0, E - 3, E],
                      [0, 0,          1,          1,           0.3,         0.3,       1,                 1,     0])
g_arp = env_sections([0, 1.5, T_PAD - 0.4, T_PAD + 0.6, T_PAD_END, T_PAD_END + 1.0, E - 2.5, E],
                     [0.5, 1, 1,           0.35,        0.35,      1,                 0.8,     0])
g_pad = env_sections([0, 2.0, T_PAD - 0.4, T_PAD + 0.6, T_PAD_END, T_PAD_END + 1.0, E - 3, E],
                     [0, 1,   1,           1.5,         1.5,       1,                 1,     0])

if COV:  # cover: kick, hat and bass full from the title to the end, with a hard cut (0.3 s) before the voice
    a, b = COV
    cov = env_sections([0, a - 0.05, a, b - 0.3, b], [0, 0, 1, 1, 0])
    g_drums = np.maximum(g_drums, cov)
    g_hat = np.maximum(g_hat, cov)
    g_bass = np.maximum(g_bass, cov)
mono_core = bass * g_bass + kick * g_drums
L = pad * g_pad + mono_core + arp * g_arp * 0.8 + hat * g_hat * 1.0
R = pad * g_pad * 0.95 + mono_core + arp * g_arp * 1.0 + hat * g_hat * 0.8
# small pad widening: 11 ms delay on the right channel
dl = int(0.011 * SR)
R[dl:] += pad[:-dl] * g_pad[dl:] * 0.25
st = np.stack([L, R], axis=1)
st /= np.max(np.abs(st)) / 0.89
if COV:  # the cover has no voice: full music; afterwards the rest drops by 8 dB (raise mux --music-vol by 2.5x)
    REST = 0.4
    st *= env_sections([0, COV[1] - 0.2, COV[1] + 0.4, DUR], [1, 1, REST, REST])[:, None]
pcm = (st * 32767).astype(np.int16)
with wave.open(sys.argv[1], "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print(f"OK {sys.argv[1]}  {DUR}s  {BPM} BPM  sections {T_IN} {T_LIGHT} {T_FULL} {T_PAD}-{T_PAD_END}")
