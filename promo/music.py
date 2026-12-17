"""The film's soundtrack: an upbeat little tune at 120 bpm in F major, plus the sound effects, placed on the
cues the film fires (promo/render.cjs cues). Everything is synthesised here with numpy, so there is nothing
to license.

    python3 promo/music.py cues.json out.wav
"""
import json
import sys
import wave

import numpy as np

SR = 48000
BEAT = 0.5
RNG = np.random.default_rng(7)


def midi(n):
    return 440.0 * 2 ** ((n - 69) / 12)


def tt(dur):
    return np.arange(int(dur * SR)) / SR


# ------------------------------------------------------------------ filters (frequency domain, whole buffers)
def fftfilt(x, lo=None, hi=None, order=2):
    n = len(x)
    if n < 8:
        return x
    X = np.fft.rfft(x, n * 2)
    f = np.fft.rfftfreq(n * 2, 1 / SR)
    g = np.ones_like(f)
    if hi is not None:
        g *= 1 / np.sqrt(1 + (f / hi) ** (2 * order))
    if lo is not None:
        g *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1e-3)) ** (2 * order))
    return np.fft.irfft(X * g)[:n]


def conv(x, ir):
    n = len(x) + len(ir) - 1
    N = 1 << (n - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(x, N) * np.fft.rfft(ir, N))[: len(x)]


# ------------------------------------------------------------------ voices
def env_ad(t, a, d):
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t * d)


def pluck(freq, dur=0.8, bright=0.6, decay=0.996):
    """Karplus-Strong, computed a whole period at a time."""
    N = max(2, int(round(SR / freq)))
    total = int(dur * SR)
    buf = RNG.uniform(-1, 1, N)
    buf = fftfilt(np.tile(buf, 4), hi=2000 + 8000 * bright)[:N]
    out = np.empty(total + N)
    out[:N] = buf
    k = N
    while k < total + N:
        prev = out[k - N:k]
        shifted = np.concatenate(([out[k - N - 1] if k - N - 1 >= 0 else prev[0]], prev[:-1]))
        blk = decay * 0.5 * (prev + shifted)
        m = min(N, total + N - k)
        out[k:k + m] = blk[:m]
        k += N
    y = out[N:N + total]
    t = tt(dur)
    y *= np.minimum(1, t / 0.002) * np.minimum(1, (dur - t) / 0.03)
    return y / (np.max(np.abs(y)) + 1e-9)


def marimba(freq, dur=0.7, d=7):
    t = tt(dur)
    y = np.sin(2 * np.pi * freq * t) * np.exp(-t * d)
    y += 0.28 * np.sin(2 * np.pi * freq * 4.0 * t) * np.exp(-t * d * 3.2)
    y += 0.06 * np.sin(2 * np.pi * freq * 9.9 * t) * np.exp(-t * d * 7)
    y *= np.minimum(1, t / 0.0015)
    click = RNG.normal(0, 1, len(t)) * np.exp(-t * 900) * 0.15
    return y + click


def bell(freq, dur=1.6, d=2.6):
    t = tt(dur)
    y = np.zeros_like(t)
    for r, a, k in [(1, 1, 1), (2.0, 0.35, 1.6), (2.756, 0.32, 2.2), (5.404, 0.16, 3.6), (8.93, 0.07, 6)]:
        y += a * np.sin(2 * np.pi * freq * r * t) * np.exp(-t * d * k)
    return y * np.minimum(1, t / 0.001)


def bass(freq, dur=0.24):
    t = tt(dur)
    y = np.sin(2 * np.pi * freq * t) + 0.35 * np.sin(2 * np.pi * freq * 2 * t) + 0.12 * np.sin(2 * np.pi * freq * 3 * t)
    y *= np.minimum(1, t / 0.004) * np.exp(-t * 4) * np.minimum(1, (dur - t) / 0.02)
    return np.tanh(y * 1.6) * 0.8


def pad(freqs, dur, attack=0.35, release=0.6):
    t = tt(dur)
    y = np.zeros_like(t)
    for f in freqs:
        for det in (-0.06, 0.0, 0.07):
            ff = f * 2 ** (det / 12)
            for h in range(1, 9):
                y += np.sin(2 * np.pi * ff * h * t + RNG.uniform(0, 6.28)) / h
    y *= np.minimum(1, t / attack) * np.minimum(1, np.maximum(0, dur - t) / release)
    return fftfilt(y, hi=1400) / (len(freqs) * 6)


def kick(dur=0.45):
    t = tt(dur)
    f = 46 + 110 * np.exp(-t * 32)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7.5)
    y += RNG.normal(0, 1, len(t)) * np.exp(-t * 600) * 0.25
    return np.tanh(y * 1.4)


def clap(dur=0.35):
    t = tt(dur)
    e = np.zeros_like(t)
    for o in (0, 0.009, 0.018):
        e += np.where(t >= o, np.exp(-(t - o) * 180), 0)
    e += np.exp(-t * 18) * 0.35
    return fftfilt(RNG.normal(0, 1, len(t)), lo=900, hi=4200) * e * 0.9


def hat(dur=0.08, d=70):
    t = tt(dur)
    return fftfilt(RNG.normal(0, 1, len(t)), lo=7000) * np.exp(-t * d)


def shaker(dur=0.09):
    t = tt(dur)
    return fftfilt(RNG.normal(0, 1, len(t)), lo=4500, hi=11000) * np.minimum(1, t / 0.012) * np.exp(-t * 45)


def snare(dur=0.25):
    t = tt(dur)
    y = fftfilt(RNG.normal(0, 1, len(t)), lo=1500, hi=9000) * np.exp(-t * 22)
    y += 0.5 * np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30)
    return y


def crash(dur=2.4):
    t = tt(dur)
    return fftfilt(RNG.normal(0, 1, len(t)), lo=3500) * np.exp(-t * 2.2) * np.minimum(1, t / 0.003)


def whoosh(dur=0.5, up=True, lo=300, hi=6000):
    """Noise swept smoothly through a moving band: shaped frame by frame with heavily overlapping windows
    whose power adds up to a constant, so the noise never flutters."""
    n = int(dur * SR)
    F, hop = 2048, 256
    frames = (n + F) // hop + 1
    noise = RNG.normal(0, 1, frames * hop + F)
    win = np.sqrt(np.hanning(F + 1)[:F])
    f = np.fft.rfftfreq(F, 1 / SR)
    out = np.zeros(frames * hop + F)
    norm = np.zeros_like(out)
    for k in range(frames):
        u = min(1.0, k * hop / max(1, n))
        c = lo * (hi / lo) ** (u if up else 1 - u)
        g = np.exp(-0.5 * (np.log2(np.maximum(f, 1) / c) / 0.9) ** 2)
        seg = np.fft.irfft(np.fft.rfft(noise[k * hop:k * hop + F] * win) * g, F) * win
        out[k * hop:k * hop + F] += seg
        norm[k * hop:k * hop + F] += win ** 2
    out = (out / np.maximum(norm, 1e-3))[F // 2:F // 2 + n]
    t = tt(dur)
    return out / (np.std(out) + 1e-9) * 0.3 * np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.5


def sweep(f0, f1, dur, d=0.0, shape='exp'):
    t = tt(dur)
    f = f0 * (f1 / f0) ** (t / dur) if shape == 'exp' else f0 + (f1 - f0) * t / dur
    y = np.sin(2 * np.pi * np.cumsum(f) / SR)
    return y * np.minimum(1, t / 0.003) * np.minimum(1, (dur - t) / 0.01) * (np.exp(-t * d) if d else 1)


# ------------------------------------------------------------------ the mix
class Mix:
    def __init__(self, dur):
        self.n = int(dur * SR) + SR
        self.bus = {k: np.zeros((self.n, 2)) for k in ('drums', 'bass', 'keys', 'lead', 'pad', 'sfx', 'verb')}

    def add(self, bus, t, y, gain=1.0, pan=0.0, verb=0.0):
        i = int(round(t * SR))
        if i >= self.n or i + len(y) <= 0:
            return
        if i < 0:
            y = y[-i:]
            i = 0
        y = y[: self.n - i]
        if len(y) > 1200:
            y = y.copy()
            y[-480:] *= np.linspace(1, 0, 480)
        l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        self.bus[bus][i:i + len(y), 0] += y * gain * l * 1.414
        self.bus[bus][i:i + len(y), 1] += y * gain * r * 1.414
        if verb:
            self.bus['verb'][i:i + len(y), 0] += y * gain * verb * l
            self.bus['verb'][i:i + len(y), 1] += y * gain * verb * r


# chords as midi notes: (bass root, triad)
CH = {
    'F': (41, [65, 69, 72]), 'Dm': (38, [62, 65, 69]), 'Bb': (46, [62, 65, 70]), 'C': (36, [64, 67, 72]),
    'Fmaj7': (41, [64, 65, 69, 72]), 'Dm7': (38, [60, 62, 65, 69]), 'Bbmaj7': (46, [62, 65, 69, 70]), 'Am': (45, [64, 69, 72]),
}
PROG = ['F', 'Dm', 'Bb', 'C']
# the hook: (beat, midi, beats), 16 beats over F Dm Bb C
HOOK = [
    (0, 69, .5), (.5, 72, .5), (1, 77, .75), (1.75, 76, .25), (2, 77, .5), (2.5, 72, .5), (3, 69, 1),
    (4, 74, .5), (4.5, 72, .5), (5, 69, .5), (5.5, 65, .5), (6, 69, .5), (6.5, 72, 1.5),
    (8, 70, .5), (8.5, 74, .5), (9, 77, .75), (9.75, 76, .25), (10, 77, .5), (10.5, 79, .5), (11, 77, .5), (11.5, 74, .5),
    (12, 76, .5), (12.5, 72, .5), (13, 67, .5), (13.5, 72, .5), (14, 76, 1), (15.5, 72, .5),
]
PENTA = [65, 67, 69, 72, 74, 77, 79, 81, 84, 86, 89]


def groove_bar(m, t0, chord, kick_on=True, extra_kick=False, hats=True, clap_on=True, chords=True, bass_on=True, bars=1.0):
    root, tri = CH[chord]
    n8 = int(8 * bars)
    for e in range(n8):
        t = t0 + e * BEAT / 2
        if kick_on and e in (0, 4) or (extra_kick and e == 7):
            m.add('drums', t, kick(), 0.95)
        if clap_on and e in (2, 6):
            m.add('drums', t, clap(), 0.42, pan=0.05, verb=0.25)
        if hats and e % 2 == 1:
            m.add('drums', t, fftfilt(hat(), hi=11000), 0.085, pan=0.3)
        if bass_on:
            pat = {0: 0, 2: 12, 3: 0, 4: 0, 6: 7, 7: 12}
            if e in pat:
                m.add('bass', t, bass(midi(root + pat[e])), 0.5)
        if chords and e % 2 == 1:
            for k, note in enumerate(tri):
                m.add('keys', t + k * 0.006, pluck(midi(note), 0.5, bright=0.5), 0.13, pan=-0.3 + 0.3 * k, verb=0.2)


def lead(m, t0, beats=(0, 16), octave=0, gain=0.3, glock=False):
    for b, n, d in HOOK:
        if beats[0] <= b < beats[1]:
            t = t0 + b * BEAT
            m.add('lead', t, marimba(midi(n + octave), 0.25 + d * BEAT, d=5), gain, verb=0.25)
            m.add('lead', t, pluck(midi(n + octave), 0.3 + d * BEAT, bright=0.8), gain * 0.35, pan=0.15)
            if glock:
                m.add('lead', t, bell(midi(n + 12 + octave), 0.9, d=3.5), gain * 0.18, pan=-0.2, verb=0.4)


def fill(m, t0, dur, start=None, end=None):
    """Into the next section: a few marimba notes running up (no drum roll)."""
    notes = [65, 69, 72, 74, 77, 81]
    k = min(len(notes), max(3, int(dur / (BEAT / 2))))
    for i, n in enumerate(notes[-k:]):
        m.add('lead', t0 + dur - (k - i) * BEAT / 2, marimba(midi(n), 0.35, d=9), 0.16 + 0.03 * i, pan=-0.2 + 0.08 * i, verb=0.3)


def riser(m, t0, dur, gain=0.35):
    m.add('sfx', t0, whoosh(dur, up=True, lo=200, hi=7000), gain * 0.7)
    m.add('sfx', t0, sweep(midi(53), midi(77), dur) * np.linspace(0, 1, int(dur * SR)) ** 2, gain * 0.25)


def build(cues, dur):
    m = Mix(dur)

    # ---- 0-4: lonely. A music box over a soft pad, then a roll into the drop
    for k, (ch, arp) in enumerate([('Fmaj7', [65, 69, 72, 76, 72, 69, 72, 76]), ('Dm7', [62, 65, 69, 72, 69, 65, 69, 72])]):
        t0 = k * 2
        m.add('pad', t0, pad([midi(x) for x in CH[ch][1]], 2.3, attack=0.6), 0.2)
        for i, n in enumerate(arp):
            m.add('keys', t0 + i * BEAT / 2, bell(midi(n + 12), 1.4, d=3.2), 0.09 + 0.03 * (i % 4 == 0), pan=0.2 * np.sin(i), verb=0.5)
    m.add('bass', 0, bass(midi(41), 1.8) * np.exp(-tt(1.8) * 1.2), 0.35)
    m.add('bass', 2, bass(midi(38), 1.8) * np.exp(-tt(1.8) * 1.2), 0.35)
    fill(m, 3.0, 0.92)
    riser(m, 3.0, 1.0, 0.28)

    # ---- 4-10: the crowd arrives. Groove; the landings play the tune
    m.add('drums', 4.0, crash(), 0.22, pan=-0.2, verb=0.3)
    for k, ch in enumerate(['F', 'Dm', 'Bb']):
        groove_bar(m, 4 + k * 2, ch, extra_kick=k % 2 == 1)
        m.add('pad', 4 + k * 2, pad([midi(x) for x in CH[ch][1]], 2.15), 0.2)
    # 10-11: a 2/4 bar on C, rolling into the Mac
    groove_bar(m, 10, 'C', bars=0.5, clap_on=False)
    m.add('pad', 10, pad([midi(x) for x in CH['C'][1]], 1.1), 0.2)
    fill(m, 10.0, 0.98, 10, 28)

    # ---- 11-19: the Mac. Full groove and the hook
    m.add('drums', 11.0, crash(), 0.18, pan=0.2, verb=0.3)
    for k, ch in enumerate(PROG):
        groove_bar(m, 11 + k * 2, ch, extra_kick=k % 2 == 1)
        m.add('pad', 11 + k * 2, pad([midi(x) for x in CH[ch][1]], 2.15), 0.2)
    lead(m, 11.0, gain=0.3)

    # ---- 19-21.7: night. Drums out, a lullaby on the music box
    m.add('pad', 19.0, pad([midi(x) for x in CH['Bbmaj7'][1]], 2.2, attack=0.5), 0.26)
    m.add('pad', 21.0, pad([midi(x) for x in CH['Fmaj7'][1]], 1.2, attack=0.3, release=0.5), 0.26)
    m.add('bass', 19.0, bass(midi(34), 2.0) * np.exp(-tt(2.0) * 0.9), 0.32)
    for i, n in enumerate([77, 76, 72, 69, 70, 69, 67, 65]):
        if 19.0 + i * BEAT < 21.6:
            m.add('keys', 19.0 + i * BEAT * 0.66, bell(midi(n + 12), 1.8, d=2.2), 0.11, pan=0.25 * np.sin(i * 1.7), verb=0.6)
    # 21.7: wake up, roll into the squads
    fill(m, 21.95, 1.0, 8, 30)
    groove_bar(m, 22.0, 'C', bars=0.5, clap_on=False, chords=True)

    # ---- 23-31: squads and care. The hook again, with a glockenspiel on top
    m.add('drums', 23.0, crash(), 0.24, pan=-0.2, verb=0.3)
    for k, ch in enumerate(PROG):
        groove_bar(m, 23 + k * 2, ch, extra_kick=k % 2 == 1)
        m.add('pad', 23 + k * 2, pad([midi(x) for x in CH[ch][1]], 2.15), 0.2)
    lead(m, 23.0, gain=0.3, glock=True)

    # ---- 31-35: the town, then a riser while Mochi comes up to the camera
    groove_bar(m, 31, 'F')
    m.add('pad', 31, pad([midi(x) for x in CH['F'][1]], 2.15), 0.2)
    lead(m, 31.0, beats=(0, 4), gain=0.28)
    groove_bar(m, 33, 'Dm', bars=0.5)
    m.add('pad', 33, pad([midi(x) for x in CH['Dm'][1]], 2.0, attack=0.8), 0.24)
    riser(m, 33.4, 1.6, 0.34)
    fill(m, 34.2, 0.78, 8, 36)

    # ---- 35-42: the end card. Everything, then one last chord
    m.add('drums', 35.0, crash(), 0.3, pan=0.0, verb=0.35)
    for k, ch in enumerate(['F', 'Dm', 'Bb']):
        groove_bar(m, 35 + k * 2, ch, extra_kick=k % 2 == 1)
        m.add('pad', 35 + k * 2, pad([midi(x) for x in CH[ch][1]], 2.15), 0.22)
    lead(m, 35.0, beats=(0, 12), gain=0.3, glock=True)
    # 40-41: C, with a little run up
    groove_bar(m, 41 - 1, 'C', bars=0.5)
    for i, n in enumerate([67, 69, 72, 74]):
        m.add('lead', 40.0 + i * BEAT / 2, marimba(midi(n), 0.4), 0.28, verb=0.25)
    m.add('pad', 40.0, pad([midi(x) for x in CH['C'][1]], 1.1), 0.2)
    # 41: home
    m.add('drums', 41.0, kick(), 1.0)
    m.add('drums', 41.0, crash(3.0), 0.26, verb=0.4)
    m.add('bass', 41.0, bass(midi(41), 1.6) * np.exp(-tt(1.6) * 1.5), 0.5)
    for k, n in enumerate([65, 69, 72, 77]):
        m.add('keys', 41.0 + k * 0.012, pluck(midi(n), 1.2, bright=0.6, decay=0.998), 0.2, pan=-0.3 + 0.2 * k, verb=0.4)
        m.add('keys', 41.0, bell(midi(n + 12), 2.0, d=1.6), 0.07, verb=0.5)
    m.add('pad', 41.0, pad([midi(x) for x in [65, 69, 72, 76]], 1.2, attack=0.05, release=1.0), 0.22)

    # ---- sound effects on the film's cues
    land_n = 0
    for c in cues:
        t, ty = c['t'], c['type']
        n = c.get('n', 0)
        if ty == 'land':
            size = c.get('size', 1)
            f = midi(PENTA[land_n % 8] + 12) / max(0.7, size) ** 0.5
            land_n += 1
            y = sweep(f * 1.7, f, 0.09) * np.exp(-tt(0.09) * 18)
            y = np.concatenate([y, sweep(f, f * 0.9, 0.08) * np.exp(-tt(0.08) * 30)])
            m.add('sfx', t, y, 0.16 if c.get('soft') else 0.22, pan=RNG.uniform(-0.4, 0.4))
            m.add('sfx', t, kick(0.15) * 0.5, 0.12 / size)
        elif ty in ('word', 'tick'):
            f = midi(PENTA[(n + 2) % len(PENTA)] + 12)
            m.add('sfx', t, marimba(f, 0.25, d=22), 0.05 if ty == 'tick' else (0.04 if c.get('soft') else 0.07), pan=0.1 * n - 0.2, verb=0.2)
        elif ty == 'pop':
            f = midi(PENTA[(n + 3) % len(PENTA)] + 12)
            m.add('sfx', t, sweep(f * 0.6, f * 1.4, 0.07) * np.exp(-tt(0.07) * 10), 0.2, pan=-0.5 + n * 0.2)
            m.add('sfx', t, bell(f * 2, 0.6, d=6), 0.05, verb=0.3)
        elif ty == 'pill':
            m.add('sfx', t, sweep(400, 1200, 0.08), 0.12)
            for k, nn in enumerate([84, 88, 91]):
                m.add('sfx', t + 0.04 + k * 0.05, bell(midi(nn), 0.9, d=4), 0.07, verb=0.4)
        elif ty == 'fall':
            m.add('sfx', t, sweep(1100, 260, 0.55) * np.exp(-tt(0.55) * 2), 0.12, pan=0.5)
        elif ty == 'thud':
            m.add('sfx', t, kick(0.3), 0.35)
            m.add('sfx', t, bell(midi(89), 1.0, d=3), 0.08, verb=0.4)
        elif ty == 'boing':
            tb = tt(0.45)
            f = 330 + 140 * np.sin(2 * np.pi * 16 * tb) * np.exp(-tb * 6) + 200 * tb
            y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tb * 5) * np.minimum(1, tb / 0.004)
            m.add('sfx', t, y, 0.16)
        elif ty == 'confetti':
            for k in range(10):
                m.add('sfx', t + k * 0.035, bell(midi(PENTA[(k * 3) % len(PENTA)] + 24), 0.7, d=5), 0.035, pan=RNG.uniform(-0.8, 0.8), verb=0.5)
            m.add('sfx', t, crash(1.2), 0.08)
        elif ty in ('whooshUp', 'wipe', 'swoosh'):
            m.add('sfx', t - 0.05, whoosh(0.55, up=True), 0.3 if ty != 'swoosh' else 0.2)
        elif ty == 'rain':
            m.add('sfx', t, whoosh(0.6, up=False, lo=400, hi=5000), 0.18)
        elif ty == 'click':
            y = RNG.normal(0, 1, int(0.006 * SR)) * np.exp(-tt(0.006) * 800)
            y = fftfilt(y, lo=2000) + 0.4 * np.sin(2 * np.pi * (2200 if not c.get('up') else 1700) * tt(0.006)) * np.exp(-tt(0.006) * 500)
            m.add('sfx', t, y, 0.32)
        elif ty == 'slide':
            m.add('sfx', t, whoosh(1.0, up=False, lo=500, hi=2500), 0.07, pan=0.3)
        elif ty == 'swing':
            m.add('sfx', t, sweep(700, 1400, 0.25) * np.exp(-tt(0.25) * 6), 0.06, pan=0.5)
        elif ty == 'love':
            for k, nn in enumerate([84, 88, 91, 96] if not n else [86, 89, 93]):
                m.add('sfx', t + k * 0.055, bell(midi(nn), 0.9, d=4), 0.06, pan=0.3, verb=0.5)
        elif ty == 'night':
            for k, nn in enumerate([96, 93, 89, 84]):
                m.add('sfx', t + k * 0.09, bell(midi(nn), 1.6, d=2.5), 0.045, verb=0.7)
        elif ty == 'wake':
            m.add('sfx', t, bell(midi(84), 1.8, d=2.2), 0.16, verb=0.5)
            m.add('sfx', t + 0.07, bell(midi(91), 1.6, d=2.6), 0.1, verb=0.5)
        elif ty == 'toss':
            m.add('sfx', t, sweep(500, 1300, 0.3) * np.exp(-tt(0.3) * 4), 0.08)
            m.add('sfx', t, whoosh(0.4, up=True, lo=800, hi=5000), 0.08)
        elif ty == 'nom':
            for k in range(3):
                tb = tt(0.11)
                y = np.sign(np.sin(2 * np.pi * (210 - 40 * tb / 0.11) * tb)) * np.exp(-tb * 18) * np.minimum(1, tb / 0.004)
                m.add('sfx', t + k * 0.16, fftfilt(y, hi=1300), 0.13)
        elif ty == 'bubbles':
            for k in range(12):
                f = RNG.uniform(500, 1300)
                m.add('sfx', t + k * 0.07 + RNG.uniform(0, 0.03), sweep(f, f * 1.9, 0.05) * np.exp(-tt(0.05) * 30), 0.1, pan=RNG.uniform(-0.6, 0.6))
        elif ty == 'sparkle':
            for k in range(7):
                m.add('sfx', t + k * 0.045, bell(midi(PENTA[(k * 2 + 4) % len(PENTA)] + 24), 0.6, d=6), 0.04, pan=RNG.uniform(-0.7, 0.7), verb=0.5)
        elif ty == 'marker':
            m.add('sfx', t, whoosh(0.3, up=True, lo=1500, hi=7000), 0.12)
        elif ty == 'blink':
            m.add('sfx', t, sweep(900, 450, 0.12) * np.exp(-tt(0.12) * 10), 0.14)

    # transitions the film doesn't name
    for t in (10.62, 26.72, 30.7):
        m.add('sfx', t - 0.08, whoosh(0.6, up=True), 0.26)

    # ---- mixdown
    n = m.n
    tm = np.arange(n) / SR
    # duck the bed a little under every kick (a gentle pump)
    duck = np.ones(n)
    k_env = np.abs(m.bus['drums'][:, 0])
    kicks = [t for t in np.arange(0, 45, BEAT * 2)]
    for t0 in kicks:
        i = int(t0 * SR)
        if i < n and k_env[i:i + 200].max() > 0.3:
            w = min(n - i, int(0.35 * SR))
            duck[i:i + w] *= 1 - 0.32 * np.exp(-np.arange(w) / SR / 0.09)
    out = np.zeros((n, 2))
    out += m.bus['drums'] * 0.9
    out += m.bus['bass'] * duck[:, None]
    out += m.bus['keys'] * duck[:, None]
    out += m.bus['lead']
    out += m.bus['pad'] * duck[:, None]
    for ch in (0, 1):
        out[:, ch] += fftfilt(m.bus['sfx'][:, ch], lo=60)
    # a small room
    irt = tt(1.4)
    for ch in (0, 1):
        ir = RNG.normal(0, 1, len(irt)) * np.exp(-irt / 0.35)
        ir = fftfilt(ir, hi=5500, lo=200)
        ir /= np.sqrt(np.sum(ir ** 2))
        out[:, ch] += conv(m.bus['verb'][:, ch], ir) * 0.5
    out = fftfilt(out[:, 0], lo=28)[:, None] * [1, 0] + fftfilt(out[:, 1], lo=28)[:, None] * [0, 1]
    # end: let the last chord ring, then fade
    fade = np.clip((dur - tm) / 0.9, 0, 1)
    out *= fade[:, None]
    out = np.tanh(out * 1.15) / np.tanh(1.15)
    out /= np.max(np.abs(out)) / 0.89
    return out[: int(dur * SR)]


def main():
    cues = json.load(open(sys.argv[1]))
    dur = cues['duration']
    out = build(cues['cues'], dur)
    pcm = (np.clip(out, -1, 1) * 32767).astype('<i2')
    with wave.open(sys.argv[2], 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print('wrote', sys.argv[2], f'{dur:.2f}s')


if __name__ == '__main__':
    main()
