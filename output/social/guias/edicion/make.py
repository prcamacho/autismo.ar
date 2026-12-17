import json
import math
import subprocess
import sys
import time

import numpy as np
from PIL import Image
from render3 import back, finish, picture, start
from scipy.io import wavfile
from series import ROOT, plate, world

FPS = 24
dest = ROOT / "trabajo"
names = [
    "01-primeros-pasos",
    "02-escuela",
    "03-cud",
    "04-profesionales",
    "05-comunicacion",
]


def mix_audio(takes, music_track, minimums=(0,) * 5):
    """Sincroniza voz, gestos y música en las cinco escenas a 24 fps."""
    motions = []
    counts = []
    sounds = []
    for j, ((sr, x), minimum) in enumerate(zip(takes, minimums, strict=True)):
        if sr != 48000 or x.ndim != 1 or x.dtype != np.int16 or not x.any():
            raise ValueError(
                f"Revisá la locución B de la escena {j + 1}. Se espera WAV mono PCM16 a 48 kHz."
            )
        x = x.astype("f") / 32768.0
        dur = max(
            len(x) / sr + (1.08 if j == 4 else 0.875),
            3.13 if j == 0 or j == 4 else 3.60,
            minimum,
        )
        frames = math.ceil(dur * FPS)
        counts.append(frames)
        wave = np.zeros((sr // FPS) * frames, dtype="f")
        wave[11900 : 11900 + len(x)] = x
        q = np.mean(wave.reshape(frames, -1) ** 2, axis=1) ** 0.5
        motions.append(np.minimum(1, (0.056 + q * 4.65)) - 0.05)
        sounds.append(wave)
    track = np.concatenate(sounds)
    sr, music = music_track
    if (
        sr != 48000
        or music.ndim != 2
        or music.shape[1] != 2
        or music.dtype != np.int16
        or len(music) < len(track)
        or not music.any()
    ):
        raise ValueError(
            "La música debe cubrir todo el Reel en estéreo PCM16 a 48 kHz."
        )
    bed = music.astype("f")[: len(track), :] / 32768.0
    bed[-48000:] *= np.linspace(1, 0, 48000)[:, None]
    voice = track
    voice *= 0.112 / np.mean(voice**2) ** 0.5
    mix = voice[:, None] + bed * 0.198
    mix = np.tanh(mix * 1.14) * 0.935
    return counts, motions, (mix * 32767).astype("int16")


def encode(audio, output, counts, motions, background, scene, capture):
    cmd = [
        "ffmpeg",
        "-y",
        "-v",
        "error",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgb24",
        "-s",
        "1080x1920",
        "-r",
        "24",
        "-i",
        "pipe:0",
        "-i",
        str(audio),
        "-vf",
        "vflip,scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p",
        "-color_primaries",
        "bt709",
        "-color_trc",
        "bt709",
        "-colorspace",
        "bt709",
        "-threads",
        "3",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "16",
        "-profile:v",
        "high",
        "-level:v",
        "4.1",
        "-maxrate",
        "10M",
        "-bufsize",
        "18M",
        "-g",
        "48",
        "-keyint_min",
        "48",
        "-sc_threshold",
        "0",
        "-flags",
        "+cgop",
        "-c:a",
        "aac",
        "-b:a",
        "128k",
        "-ar",
        "48000",
        "-ac",
        "2",
        "-movflags",
        "+faststart",
        "-use_editlist",
        "0",
        str(output),
    ]
    tic = time.time()
    with subprocess.Popen(cmd, stdin=subprocess.PIPE) as p:
        for j, count in enumerate(counts):
            back(background(j))
            for i in range(count):
                start()
                scene(j, i / FPS, i / count, motions[j][i])
                raw = finish()
                if i == round(count * 0.46):
                    capture(j, picture(raw))
                p.stdin.write(raw)
            print(output.stem, j, round(time.time() - tic, 2), flush=True)
    if p.returncode != 0:
        raise RuntimeError("Error al codificar el MP4")


def make(n):
    path = dest / names[n - 1]
    audio = dest / f"{n}.wav"
    counts, motions, mix = mix_audio(
        (wavfile.read(dest / f"{n}-{j}.wav") for j in range(5)),
        wavfile.read(dest / f"musica/{n}.wav"),
    )
    wavfile.write(audio, 48000, mix)
    print(n, "frames", counts, sum(counts) / FPS, flush=True)
    (dest / f"{n}.json").write_text(json.dumps(counts))

    def capture(j, still):
        still.resize((342, 608), Image.Resampling.LANCZOS).save(dest / f"qa{n}{j}.png")
        if j == 0:
            still.save(str(path) + ".jpg", quality=96, subsampling=0)

    encode(
        audio,
        path.with_suffix(".mp4"),
        counts,
        motions,
        lambda j: plate(n, j),
        lambda *args: world(n, *args),
        capture,
    )
    print(str(path), path.with_suffix(".mp4").stat().st_size, flush=True)


if __name__ == "__main__":
    for a in sys.argv[1:] or range(1, 6):
        make(int(a))
