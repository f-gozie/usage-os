"""Soundtrack for the UsageOS Wrapped film. Synthesised from scratch, so it is ours to post.

120 BPM, 20 bars, 40 seconds. Every scene change in design/wrapped-film.html sits on a bar line of
this track; change BPM or the arrangement here and the film's BAR constant has to follow.

    python3 make_track.py out.wav
"""
import sys
import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 44100
BEAT = 0.5            # 120 BPM
S16 = BEAT / 4
BAR = 4 * BEAT
BARS = 20
N = int(SR * BARS * BAR)
rng = np.random.default_rng(11)


def bus():
    return np.zeros((N, 2))


def place(buf, snd, t, gain=1.0, pan=0.0):
    i = int(round(t * SR))
    n = min(len(snd), N - i)
    if n <= 0 or i < 0:
        return
    left, right = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    buf[i:i + n, 0] += snd[:n] * gain * left
    buf[i:i + n, 1] += snd[:n] * gain * right


def filt(x, kind, freq, order=2):
    return signal.sosfilt(signal.butter(order, freq, kind, fs=SR, output="sos"), x)


def tsec(dur):
    return np.arange(int(dur * SR)) / SR


def fade_out(x, ms=6):
    n = int(SR * ms / 1000)
    x[-n:] *= np.linspace(1, 0, n)
    return x


# ── drums ──────────────────────────────────────────────────────────────
def kick():
    t = tsec(0.42)
    freq = 47 + 120 * np.exp(-t / 0.032)
    body = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t / 0.15)
    click = filt(rng.standard_normal(len(t)), "highpass", 1800) * np.exp(-t / 0.004) * 0.3
    return fade_out(np.tanh(1.7 * (body + click)))


def hat(tau, hp=7500):
    t = tsec(tau * 6)
    return fade_out(filt(rng.standard_normal(len(t)), "highpass", hp, 4) * np.exp(-t / tau))


def clap():
    t = tsec(0.32)
    noise = filt(rng.standard_normal(len(t)), "bandpass", [900, 3800])
    env = sum(np.where(t >= d, np.exp(-(t - d) / 0.006), 0) for d in (0, 0.011, 0.023)) * 0.7
    env += np.where(t >= 0.023, np.exp(-(t - 0.023) / 0.075), 0)
    return fade_out(noise * env)


def tom(f0=110):
    t = tsec(0.3)
    freq = f0 + 70 * np.exp(-t / 0.03)
    return fade_out(np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t / 0.09))


def tick(f=2100):
    t = tsec(0.05)
    return np.sin(2 * np.pi * f * t) * np.exp(-t / 0.005)


def crash(tau=0.7):
    t = tsec(tau * 5)
    return fade_out(filt(rng.standard_normal(len(t)), "highpass", 3500, 2) * np.exp(-t / tau), 30)


def boom():
    t = tsec(1.4)
    freq = 38 + 50 * np.exp(-t / 0.08)
    return fade_out(np.tanh(2 * np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t / 0.45)), 40)


def riser(dur):
    t = tsec(dur)
    p = t / dur
    noise = filt(rng.standard_normal(len(t)), "highpass", 1800, 2) * p ** 2.2
    sweep = np.sin(2 * np.pi * np.cumsum(180 * (2 ** (p * 3.4))) / SR) * p ** 2 * 0.35
    return fade_out((noise * 0.6 + sweep) * (1 + 0.25 * np.sin(2 * np.pi * 8 * t * (1 + p))), 4)


# ── pitched ────────────────────────────────────────────────────────────
def hz(note):          # MIDI note number → Hz
    return 440 * 2 ** ((note - 69) / 12)


def saw(f0, dur, cut0, cut1, tau_f, tau_a, attack=0.002, nharm=48):
    """Additive saw through a falling low-pass: each harmonic gets the filter's gain over time."""
    t = tsec(dur)
    cutoff = cut1 + (cut0 - cut1) * np.exp(-t / tau_f)
    out = np.zeros(len(t))
    for k in range(1, nharm + 1):
        fk = f0 * k
        if fk > SR * 0.45:
            break
        out += np.sin(2 * np.pi * fk * t + rng.uniform(0, 6.28)) / k / np.sqrt(1 + (fk / cutoff) ** 4)
    return fade_out(out * (1 - np.exp(-t / attack)) * np.exp(-t / tau_a))


def bass(note):
    f = hz(note)
    t = tsec(0.26)
    sub = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.16)
    return fade_out(np.tanh(1.4 * (saw(f, 0.26, 1800, 320, 0.06, 0.15) * 0.95 + sub * 0.6)))


def stab(notes, bright=3800):
    out = sum(saw(hz(n) * d, 0.5, bright, 520, 0.07, 0.17) for n in notes for d in (0.996, 1.004))
    return out / len(notes)


def pad(notes, dur):
    t = tsec(dur)
    out = sum(saw(hz(n) * d, dur, 1300, 1300, 1, 99, attack=0.25, nharm=14) for n in notes for d in (0.994, 1.006))
    rel = np.clip((dur - t) / 0.3, 0, 1)
    return out / len(notes) * rel


def pluck(note):
    return saw(hz(note), 0.3, 5200, 900, 0.05, 0.085)


def bell(note):
    f = hz(note)
    t = tsec(3.0)
    mod = 3.2 * np.exp(-t / 0.5) * np.sin(2 * np.pi * f * 3.51 * t)
    return fade_out(np.sin(2 * np.pi * f * t + mod) * np.exp(-t / 0.9), 60)


def sub_drone(note, dur):
    t = tsec(dur)
    env = np.clip(t / 0.6, 0, 1) * np.clip((dur - t) / 0.6, 0, 1)
    return np.sin(2 * np.pi * hz(note) * t) * env


# ── arrangement ────────────────────────────────────────────────────────
A, F, C, G = (57, 60, 64, 67), (53, 57, 60, 64), (48, 55, 60, 64), (55, 59, 62, 65)   # Am7 · Fmaj7 · C · G7
ROOT = {A: 33, F: 29, C: 36, G: 31}
PROG = [A, F, C, G]
chord = lambda bar: PROG[bar % 4]
bt = lambda bar, beat=0.0: bar * BAR + beat * BEAT

drums, low, mid, air, wet = bus(), bus(), bus(), bus(), bus()
K, CH, OH, CL = kick(), hat(0.016), hat(0.085, 6500), clap()
kicks = []

GROOVE = list(range(2, 16)) + [18]          # bars with the full four-on-the-floor
for bar in range(BARS):
    c = chord(bar)
    if bar in GROOVE:
        for b in range(4):
            place(drums, K, bt(bar, b), 0.78)
            kicks.append(bt(bar, b))
        for b in (1, 3):
            place(drums, CL, bt(bar, b), 0.46)
            place(wet, CL, bt(bar, b), 0.10)
        quiet = bar == 6                    # the count-up starts bare
        for s in range(16):
            if quiet:
                continue
            vel = (0.20, 0.07, 0.13, 0.08)[s % 4] * (1.25 if bar >= 8 else 1)
            place(air, CH, bar * BAR + s * S16, vel, pan=0.25 if s % 2 else -0.2)
        if not quiet:
            for b in range(4):
                place(air, OH, bt(bar, b + 0.5), 0.15, pan=-0.3)
        for s, g in ((2, 1), (3, .5), (6, 1), (10, 1), (11, .5), (14, 1), (15, .6)):
            place(low, bass(ROOT[c]), bar * BAR + s * S16, 0.36 * g)
        hits = (0, 4, 8, 12) if bar == 5 else (3, 6, 11, 14)      # bar 5: one hit per category
        for s in hits:
            snd = stab(c, 5200 if bar == 5 else 3800)
            place(mid, snd, bar * BAR + s * S16, 0.44 if bar == 5 else 0.34, pan=0.15)
            place(wet, snd, bar * BAR + s * S16, 0.12)
        place(mid, pad([n + 12 for n in c[:3]], BAR), bt(bar), 0.13)

# intro: a clock, a swell, then the roll into the drop
for b in range(8):
    place(air, tick(2100 if b % 4 == 0 else 1500), b * BEAT, 0.20 if b % 4 == 0 else 0.13)
    if b >= 4:
        place(air, tick(1100), (b + 0.5) * BEAT, 0.07)
swell = pad([69, 72, 76], 2 * BAR)
swell *= np.linspace(0, 1, len(swell)) ** 1.6
place(mid, swell, 0, 0.16)
place(low, sub_drone(33, 2 * BAR) * np.linspace(0, 1, int(2 * BAR * SR)), 0, 0.12)
for s in range(8, 16):
    place(air, CH, BAR + s * S16, 0.05 + 0.014 * (s - 8))
place(air, riser(BAR), BAR, 0.20)
for i, t0 in enumerate([3.0, 3.125, 3.25, 3.375, 3.5, 3.5625, 3.625, 3.6875, 3.75, 3.8125, 3.875, 3.9375]):
    place(drums, CL, t0, 0.10 + 0.02 * i)
place(air, crash(), bt(2), 0.28)
place(wet, crash(), bt(2), 0.12)

# bars 6–7: a line that climbs while the hours count up, then a fill
climb = [57, 60, 64, 67, 69, 72, 76, 79, 81, 84, 88, 91]
for i in range(24):
    n = climb[min(i // 2, len(climb) - 1)]
    snd = pluck(n)
    place(mid, snd, bt(6) + i * S16, 0.16 + 0.006 * i, pan=0.3 if i % 2 else -0.3)
    place(wet, snd, bt(6) + i * S16, 0.06)
place(air, riser(BAR), bt(7), 0.16)
for s in range(8, 16):
    place(drums, CL, bt(7) + s * S16, 0.08 + 0.02 * (s - 8))
place(air, crash(0.5), bt(8), 0.22)

# bars 8–15: lead arpeggio with a dotted-eighth echo
PATTERN = [0, 2, 1, 3, 2, 0, 3, 1, 0, 3, 2, 1, 3, 2, 0, 2]
for bar in range(8, 16):
    c = chord(bar)
    for s in range(16):
        if s % 4 == 0 and bar % 2 == 0 and s:
            continue
        snd = pluck(c[PATTERN[s]] + 24)
        for echo, g in ((0, 1), (3 * S16, 0.42), (6 * S16, 0.18)):
            place(mid, snd, bar * BAR + s * S16 + echo, 0.15 * g, pan=(-0.45, 0.45, -0.2)[int(echo > 0) + int(echo > 0.4)])
        place(wet, snd, bar * BAR + s * S16, 0.035)

# bars 10–11: one thump for each project name (the film slams a name on each of these)
SLAMS = [0, 3, 6, 9, 12, 16, 19, 22, 25, 28]
for i, s in enumerate(SLAMS):
    place(drums, tom(120 + 14 * (i % 5)), bt(10) + s * S16, 0.36, pan=(-0.3, 0.3)[i % 2])

# bars 12–15: one hit for each of the four facts
for bar in range(12, 16):
    place(air, crash(0.45), bt(bar), 0.2)
    place(drums, tom(150), bt(bar), 0.4)
    place(drums, tom(110), bt(bar, 0.5), 0.3, pan=0.3)

# bars 16–17: night. No kick; a drone, a clock, three bells
place(air, crash(1.1), bt(16), 0.16)
place(wet, crash(1.1), bt(16), 0.14)
place(low, sub_drone(33, 2 * BAR), bt(16), 0.12)
night = pad([57, 64, 69, 72], 2 * BAR)
place(mid, night, bt(16), 0.14)
place(wet, night, bt(16), 0.06)
for b in range(8):
    place(air, tick(2100 if b % 4 == 0 else 1500), bt(16, b), 0.16 if b % 4 == 0 else 0.10)
for b, n in ((0, 76), (3, 81), (5, 84), (6.5, 79)):
    place(wet, bell(n), bt(16, b), 0.26)
    place(mid, bell(n), bt(16, b), 0.10, pan=0.2)
place(low, boom(), bt(16, 2.5), 0.28)          # the marker lands
place(air, riser(BAR), bt(17), 0.20)
for s in range(12, 16):
    place(drums, CL, bt(17) + s * S16, 0.12 + 0.04 * (s - 12))

# bars 18–19: the end card. One bar of the groove, then a last chord left to ring
place(air, crash(1.0), bt(18), 0.30)
place(wet, crash(1.0), bt(18), 0.16)
place(low, boom(), bt(18), 0.3)
place(drums, K, bt(19), 0.78)
kicks.append(bt(19))
last = stab((57, 60, 64, 67, 71), 6000)
place(mid, last, bt(19), 0.5)
place(wet, last, bt(19), 0.30)
place(low, bass(33), bt(19), 0.4)
place(air, crash(1.3), bt(19), 0.22)
place(wet, bell(81), bt(19), 0.18)

# ── mix ────────────────────────────────────────────────────────────────
duck = np.ones(N)
for k in kicks:
    i = int(k * SR)
    n = min(int(0.32 * SR), N - i)
    duck[i:i + n] = np.minimum(duck[i:i + n], 1 - 0.7 * np.exp(-np.arange(n) / (0.085 * SR)))
for b in (low, mid):
    b *= duck[:, None]

ir_t = tsec(2.2)
ir = np.stack([filt(rng.standard_normal(len(ir_t)), "highpass", 350) * np.exp(-ir_t / 0.5) for _ in range(2)], 1)
ir /= np.sqrt((ir ** 2).sum(0))
reverb = np.stack([signal.fftconvolve(wet[:, ch], ir[:, ch])[:N] for ch in range(2)], 1)

mix = drums + low + mid * 1.6 + air * 1.1 + reverb * 1.1
mix[:, 0] = filt(mix[:, 0], "highpass", 28)
mix[:, 1] = filt(mix[:, 1], "highpass", 28)
mix = np.tanh(mix * 0.9)
tail = int(0.35 * SR)
mix[-tail:] *= np.linspace(1, 0, tail)[:, None] ** 2
mix *= 0.72 / np.abs(mix).max()
wavfile.write(sys.argv[1], SR, (mix * 32767).astype(np.int16))
print(f"{N / SR:.1f}s  peak {np.abs(mix).max():.2f}  rms {np.sqrt((mix ** 2).mean()):.3f}")
