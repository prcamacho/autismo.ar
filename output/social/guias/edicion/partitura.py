"""Música original para las cinco guías. Síntesis aditiva en estéreo sin muestras externas."""

from functools import cache
from pathlib import Path

import numpy as np
from scipy import signal as sig
from scipy.io.wavfile import write

S = 48000
N = 30 * S
ROOT = Path(__file__).resolve().parent / "trabajo" / "musica"
tau = 2 * np.pi
# Bajo, voicing abierto y notas de paso de cada compás en do.
H = {
    "C": (36, (52, 55, 62, 64), (67, 72, 74, 76, 79)),
    "F": (41, (53, 57, 60, 64), (67, 69, 72, 76, 77)),
    "E": (40, (52, 55, 60, 64), (67, 72, 74, 76, 79)),
    "A": (45, (52, 55, 60, 64), (67, 69, 72, 76, 81)),
    "D": (38, (53, 57, 60, 64), (65, 69, 72, 74, 76)),
    "G": (43, (50, 55, 60, 64), (67, 69, 72, 74, 79)),
    "B": (43, (50, 55, 59, 62), (67, 69, 71, 74, 79)),
    "T": (36, (52, 57, 60, 62), (67, 69, 72, 74, 76)),
}
scores = [
    (0, "CFEGAFEGFT", [0, 1, 2, 3, 0, 4, 2, 3, 1, 5]),  # Primeros pasos
    (2, "FEAGCFDBGT", [4, 0, 2, 1, 3, 0, 2, 3, 1, 5]),  # Escuela
    (-3, "CEFGADGBFT", [1, 2, 0, 4, 3, 1, 2, 3, 1, 5]),  # CUD
    (-1, "CFAGCEDBFT", [2, 3, 1, 4, 2, 0, 4, 3, 1, 5]),  # Profesionales
    (3, "FCEGAFDBGT", [0, 3, 4, 1, 2, 0, 1, 3, 4, 5]),  # Comunicación
]
# Motivos cortos, desplazados entre guías. Espacios libres entre respuestas.
phrases = [
    [(0, 1, 0.75), (1.5, 3, 0.64), (2.25, 2, 0.54), (3.0, 0, 0.64)],
    [(0.5, 0, 0.58), (1, 1, 0.65), (2.5, 2, 0.78)],
    [(0, 3, 0.73), (0.75, 2, 0.55), (2, 1, 0.63), (3.5, 0, 0.43)],
    [(0, 0, 0.58), (1.5, 2, 0.70), (3, 1, 0.62)],
    [(0, 2, 0.73), (1, 1, 0.52), (1.5, 0, 0.60), (3, 3, 0.48)],
    [(0, 2, 0.7), (0.5, 4, 0.45), (1.5, 3, 0.42), (2, 2, 0.6)],
]


@cache
def key(instrument, n):
    f = 440 * 2 ** ((n - 69) / 12)
    r = np.random.default_rng(90 * n + len(instrument))
    duration = {"felt": 3.8, "wood": 1.9, "bass": 3, "air": 4.3, "pulse": 1.1}[
        instrument
    ]
    t = np.arange(round(S * duration)) / S
    # El primer contacto del macillo y el cuerpo resonante tienen tiempos diferentes.
    if instrument == "felt":
        w = tau * f * (t + 0.00021 * (1 - np.exp(-19 * t)))
        y = np.zeros_like(t)
        attack = (1 - np.exp(-140 * t)) ** 2
        phase = r.uniform(-np.pi, np.pi, 9)
        for idx, amp in enumerate(
            (0.86, 0.48, 0.27, 0.13, 0.095, 0.057, 0.024, 0.019, 0.01), 1
        ):
            o = w * (idx * np.sqrt(1 + 0.00018 * idx**2))
            u = phase[idx - 1]
            body = 0.74 * np.sin(o + u) + 0.26 * np.sin(o * (1.0 + 0.00079) + u + 0.1)
            decay = 0.72 * (1 + idx * 0.25) * (f / 280) ** 0.25
            y += (
                amp * body * (0.73 * np.exp(-t * decay) + 0.27 * np.exp(-t * 5 * decay))
            )
        return (y * attack).astype(np.float32)
    if instrument == "wood":
        w = tau * f * (t + 0.00005 * (1 - np.exp(-67 * t)))
        attack = (1 - np.exp(-126 * t)) ** 2
        y = np.sin(w) * np.exp(-3.5 * t)
        y += 0.145 * np.sin(2.003 * w) * np.exp(-7 * t)
        y += 0.095 * np.sin(3.994 * w) * np.exp(-27 * t)
        y += 0.019 * np.sin(8.52 * w) * np.exp(-84 * t)
        y += 0.045 * np.sin(w * 0.5) * np.exp(-10 * t)
        return (y * attack).astype(np.float32)
    if instrument == "bass":
        w = tau * f * (t + 0.0010 * (1 - np.exp(-13 * t)))
        y = np.sin(w) * np.exp(-t * 1.16) + 0.44 * np.sin(w * 2 + 0.3) * np.exp(
            -1.96 * t
        )
        y += 0.28 * np.sin(w * 3) * np.exp(-t * 2.8) + 0.19 * np.sin(
            w * 4 - 0.7
        ) * np.exp(-t * 5)
        return (y * (1 - np.exp(-106 * t)) ** 3).astype(np.float32)
    if instrument == "pulse":
        w = tau * f * (t + 0.00048 * (1 - np.exp(-26 * t)))
        return (
            (np.sin(w) * 0.80 + np.sin(2 * w - 0.1) * 0.38 + np.sin(w * 3) * 0.27)
            * np.exp(-5 * t)
            * (1 - np.exp(-139 * t)) ** 2
        ).astype(np.float32)
    y = np.zeros_like(t)
    for k in [-0.002, 0, 0.00185]:
        w = tau * f * (1 + k) * t + 0.16 * np.sin(tau * 0.52 * t) + r.uniform(-1, 1)
        y += 0.29 * (np.sin(w) + 0.17 * np.sin(2 * w) + 0.048 * np.sin(3 * w))
    return (y * (1 - np.exp(-3 * t)) ** 2 * np.exp(-0.30 * t)).astype(np.float32)


def room(x, random):
    out = np.zeros_like(x)
    for side in [0, 1]:
        ir_t = np.arange(int(S * 1.6)) / S
        ir = random.normal(size=len(ir_t)) * np.exp(-4 * ir_t)
        ir[ir_t < 0.043] = 0
        ir = sig.sosfilt(
            sig.butter(2, [145, 3700], btype="bandpass", fs=S, output="sos"), ir
        )
        ir = ir / (np.linalg.norm(ir) * 6.0)
        for j, d in enumerate([0.0174, 0.0248, 0.0335, 0.0521, 0.081, 0.110]):
            ir[int((d + random.uniform(-0.002, 0.002)) * S)] += 0.092 - j * 0.013
        out[:, side] = sig.fftconvolve(
            ir.astype(np.float32), 0.7 * x[:, side] + 0.3 * x[:, 1 - side]
        )[:N]
    return out


def compose(k):
    r = np.random.default_rng(k + 371)
    transpose, prog, pattern = scores[k - 1]
    target = np.zeros((N, 2), dtype=np.float32)

    def play(kind, note, beat, length, amp, pan, delta=0):
        n = note + transpose
        if kind == "bass":
            if n < 35:
                n += 12
            if n > 48:
                n -= 12
        tone = key(kind, n)
        at = round(S * (0.088 + 0.75 * beat + r.normal(0, 0.007) + delta))
        samples = min(int(0.75 * S * length), N - at, len(tone))
        if samples < 2:
            return
        fade = min(samples // 2, round(S * (0.52 if kind == "air" else 0.138)))
        clip = tone[:samples].copy()
        clip[-fade:] *= np.cos(np.linspace(0, np.pi / 2, fade)) ** 2
        pan += r.uniform(-0.06, 0.06)
        clip *= amp * r.uniform(0.94, 1.06)
        target[at : at + samples, 0] += clip * np.sqrt(1 - pan)
        target[at : at + samples, 1] += clip * np.sqrt(1 + pan)

    for i, ch in enumerate(prog):
        root, chord, mel = H[ch]
        b = i * 4
        end = i == 9
        lift = 0.83 if end else (0.94 if i in (2, 4, 5, 8) else 1.0)
        # Línea de bajo con notas de paso en los cambios.
        play("bass", root, b, 3.7, 0.44 * lift, 0)
        if not end:
            bass2 = 55 if ch in "GE" else root + 7
            play("bass", bass2, b + 2.5, 1.47, 0.21, 0)
        # Arpegio quebrado con pequeñas asimetrías de interpretación.
        a = [
            (0, 0.0, 0.35),
            (1, 0.04, 0.24),
            (3, 0.52, 0.20),
            (2, 1.56, 0.25),
            (0, 2.0, 0.17),
            (1, 3.04, 0.14),
        ]
        if (k + i) % 3 == 1:
            a = [
                (0, 0, 0.29),
                (2, 0.048, 0.18),
                (1, 0.51, 0.26),
                (3, 1.06, 0.17),
                (1, 2, 0.19),
                (2, 2.53, 0.19),
                (0, 3.5, 0.13),
            ]
        elif (k + i) % 3 == 2:
            a = [
                (0, 0, 0.30),
                (1, 0.05, 0.25),
                (2, 0.54, 0.2),
                (1, 1.5, 0.17),
                (3, 2, 0.24),
                (0, 2.54, 0.18),
                (1, 3, 0.20),
            ]
        if end:
            a = [
                (0, 0, 0.28),
                (1, 0.054, 0.20),
                (2, 0.12, 0.24),
                (3, 0.18, 0.19),
                (0, 1.5, 0.19),
            ]
        for j, offset, velocity in a:
            play(
                "felt",
                chord[j],
                b + offset,
                4.16 - offset,
                velocity * lift,
                (-0.19, 0.08, -0.12, 0.16)[j],
            )
        for j in [0, 1, 2]:
            play(
                "air",
                chord[j],
                b,
                4.20,
                0.078 if i < 2 else 0.109,
                [-0.46, 0.34, 0.27][j],
            )
        # Una frase breve a dos colores, con intercambio entre madera y piano.
        for j, (offset, idx, v) in enumerate(phrases[pattern[i]]):
            note = mel[idx]
            primary = (i + k + j // 3) % 3 == 0
            bright = 0.9 if ch in "AF" else 1.0
            play(
                "wood" if not primary else "felt",
                note,
                b + offset,
                min(2.45, 4.2 - offset),
                v * 0.33 * lift * bright,
                0.14,
            )
            play(
                "felt" if not primary else "wood",
                note,
                b + offset,
                min(2.15, 4.3 - offset),
                v * 0.124 * lift * bright,
                0.23,
                0.036,
            )
        if not end:
            for offset, j, v in [
                (1, 1, 0.10),
                (1.51, 0, 0.068),
                (3, 0, 0.09),
                (3.52, 1, 0.056),
            ]:
                play("pulse", chord[j], b + offset, 0.92, v, -0.27)
    target += room(target, r)
    sos = sig.butter(2, [42, 5100], btype="bandpass", fs=S, output="sos")
    target = sig.sosfilt(sos, target, axis=0)
    target[-S:] *= np.cos(np.linspace(0, np.pi / 2, S))[:, None] ** 2
    # Compresor lento enlazado, con anticipación suave.
    step = 1200
    power = np.mean(target.reshape(-1, step, 2) ** 2, axis=(1, 2))
    win = sig.windows.hann(21)
    win /= win.sum()
    rms = np.sqrt(np.convolve(power, win, mode="same"))
    gain = 1 / np.maximum(0.13, rms) ** 0.56
    x = (
        target
        * np.interp(np.arange(N) / step, np.arange(len(gain)) + 0.5, gain)[:, None]
    )
    x *= 0.089 / np.sqrt(np.mean(x**2))
    x = 0.716 * np.tanh(x / 0.90)
    assert np.isfinite(x).all()
    print(
        k,
        "Peak, RMS, mono RMS",
        np.round(
            20
            * np.log10(
                [
                    np.max(abs(x)),
                    np.sqrt(np.mean(x**2)),
                    np.sqrt(np.mean(x.mean(axis=1) ** 2)),
                ]
            ),
            2,
        ),
        flush=True,
    )
    return np.rint(32767 * x).astype(np.int16)


def piece(k):
    ROOT.mkdir(parents=True, exist_ok=True)
    write(ROOT / f"{k}.wav", S, compose(k))


if __name__ == "__main__":
    import sys

    for take in map(int, sys.argv[1:]) if len(sys.argv) > 1 else range(1, 6):
        piece(take)
