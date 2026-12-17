"""Voz B de autismo.ar. Síntesis local con Supertonic 3, sin publicar.

Desde la carpeta de edición, ejecutá «python voz_b.py RUTA_MODELO 1 2».
El directorio del modelo debe contener onnx/ y voice_styles/. Al publicar,
indicar en la descripción visible que la voz fue generada con IA.
"""

import argparse
import json
import math
import re
import shutil
import subprocess
import unicodedata
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import onnxruntime as ort
from scipy.io import wavfile

ROOT = Path(__file__).resolve().parent
RATE = 48_000


@dataclass(frozen=True)
class Take:
    f4: float  # La proporción restante corresponde a F5.
    speed: float
    seed: int
    steps: int
    tempo: float  # Ajuste final de FFmpeg sin modificar el tono.


# Una configuración por escena. La apertura y el cierre tienen pausas propias.
PROFILE = (
    Take(0.55, 0.88, 41, 9, 0.965),
    Take(0.65, 0.98, 628, 11, 0.970),
    Take(0.65, 0.98, 629, 11, 0.965),
    Take(0.65, 0.98, 630, 11, 0.960),
    Take(0.65, 0.953, 631, 11, 0.957),
)
# La muestra de «Primeros pasos» combina dos tomas en la segunda escena.
FIRST_INTRO = Take(0.55, 0.815, 41, 9, 0.965)
FIRST_EXAMPLE = Take(0.65, 0.92, 628, 9, 0.965)
FIRST_QUESTION = Take(0.55, 0.88, 981, 9, 0.965)


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def read_style(path):
    settings = read_json(path)
    return {
        key: np.asarray(settings[key]["data"], dtype=np.float32).reshape(
            settings[key]["dims"]
        )
        for key in ("style_dp", "style_ttl")
    }


class VoiceB:
    def __init__(self, model):
        onnx = model / "onnx"
        cfg = read_json(onnx / "tts.json")
        self.rate = cfg["ae"]["sample_rate"]
        chunk = cfg["ttl"]["chunk_compress_factor"]
        self.channels = cfg["ttl"]["latent_dim"] * chunk
        self.block = cfg["ae"]["base_chunk_size"] * chunk
        self.alphabet = np.asarray(read_json(onnx / "unicode_indexer.json"), np.int64)
        self.f4 = read_style(model / "voice_styles/F4.json")
        self.f5 = read_style(model / "voice_styles/F5.json")

        options = ort.SessionOptions()
        options.intra_op_num_threads = 2
        options.inter_op_num_threads = 1
        options.add_session_config_entry("session.intra_op.allow_spinning", "0")

        def session(name):
            return ort.InferenceSession(
                str(onnx / f"{name}.onnx"),
                sess_options=options,
                providers=["CPUExecutionProvider"],
            )

        self.duration = session("duration_predictor")
        self.encoder = session("text_encoder")
        self.estimator = session("vector_estimator")
        self.vocoder = session("vocoder")

    def speak(self, text, take):
        style = {
            key: (1 - take.f4) * self.f5[key] + take.f4 * self.f4[key]
            for key in self.f4
        }
        message = unicodedata.normalize("NFKD", f"<es>{text}</es>")
        codepoints = [ord(char) for char in message]
        if max(codepoints) >= len(self.alphabet) or np.any(
            self.alphabet[codepoints] < 0
        ):
            raise ValueError("El guion incluye un carácter que el modelo no admite.")
        words = {
            "text_ids": self.alphabet[codepoints][None, :],
            "text_mask": np.ones((1, 1, len(message)), np.float32),
        }
        duration = self.duration.run(None, {**words, "style_dp": style["style_dp"]})[0]
        blocks = math.ceil(duration.item() / take.speed * self.rate / self.block)
        noise = np.random.default_rng(take.seed).standard_normal(
            (1, self.channels, blocks), dtype=np.float32
        )
        encoded = self.encoder.run(None, {**words, "style_ttl": style["style_ttl"]})[0]
        inputs = {
            "style_ttl": style["style_ttl"],
            "text_mask": words["text_mask"],
            "text_emb": encoded,
            "latent_mask": np.ones((1, 1, blocks), np.float32),
            "total_step": np.array([take.steps], np.float32),
        }
        for step in range(take.steps):
            inputs["noisy_latent"] = noise
            inputs["current_step"] = np.array([step], np.float32)
            noise = self.estimator.run(None, inputs)[0]
        audio = self.vocoder.run(None, {"latent": noise})[0].ravel()
        return finish(audio, self.rate, take.tempo)

    def scene(self, guide, index, text):
        if (guide, index) == (1, 0):
            return self.speak(text, FIRST_INTRO)
        if (guide, index) == (1, 1) and ". " in text:
            example, question = text.split(". ", 1)
            return np.concatenate(
                [
                    self.speak(example + ".", FIRST_EXAMPLE),
                    np.zeros(round(RATE * 0.24), np.int16),
                    self.speak(question, FIRST_QUESTION),
                ]
            )
        return self.speak(text, PROFILE[index])


def finish(samples, rate, tempo):
    # Reproducir el paso intermedio PCM16 de la muestra sin escribir otro WAV.
    peak = np.max(np.abs(samples))
    if not 0 < peak < np.inf:
        raise ValueError("El modelo devolvió una pista vacía o inválida.")
    signal = np.round(samples * (28500 / peak)).astype(np.int16).astype(float) / 32768
    hop = rate // 100
    windows = signal[: len(signal) // hop * hop].reshape(-1, hop)
    active = np.flatnonzero(np.sqrt(np.mean(windows**2, axis=1)) > 0.004)
    if not active.size:
        raise ValueError("No se detectó voz en la toma.")
    start = (active[0] - 5) * hop
    end = (active[-1] + 12) * hop
    signal = signal[max(start, 0) : end]
    signal[: rate // 80] *= np.linspace(0, 1, rate // 80)
    signal[-rate // 20 :] *= np.linspace(1, 0, rate // 20)
    signal = np.pad(signal, (max(0, -start), max(0, end - len(samples))))
    raw = signal.astype("<f4").tobytes()

    def process(filters, *output):
        result = subprocess.run(
            [
                "ffmpeg",
                "-nostdin",
                "-nostats",
                "-hide_banner",
                "-f",
                "f32le",
                "-ar",
                str(rate),
                "-ac",
                "1",
                "-i",
                "pipe:0",
                "-af",
                filters + ",ebur128=peak=true",
                "-ar",
                str(RATE),
                *output,
            ],
            input=raw,
            check=False,
            capture_output=True,
            timeout=60,
        )
        if result.returncode:
            raise RuntimeError(result.stderr.decode("utf-8", "replace")[-600:])
        return result

    effects = (
        "highpass=f=85,equalizer=f=4500:w=1:t=q:g=0.5,"
        "acompressor=threshold=0.13:ratio=2.6:attack=4:release=77:makeup=1.25:knee=2,"
        f"aresample={RATE},atempo={tempo}"
    )
    report = process(effects, "-f", "null", "-").stderr
    levels = re.findall(rb"\bI:\s*([0-9.-]+) LUFS", report)
    if not levels:
        raise RuntimeError("FFmpeg no pudo medir la sonoridad de la locución.")
    gain = -17 - float(levels[-1])
    effects += (
        f",volume={gain:.2f}dB,"
        "alimiter=limit=0.74:attack=4:release=45:level=false:latency=true"
    )
    pcm = process(effects, "-c:a", "pcm_s16le", "-f", "s16le", "pipe:1").stdout
    return np.frombuffer(pcm, "<i2")


def main():
    parser = argparse.ArgumentParser(description="Generar la voz B de las guías.")
    parser.add_argument("modelo", type=Path)
    parser.add_argument(
        "guias", type=int, nargs="*", help="Números de guía. Por defecto, todas."
    )
    parser.add_argument("--destino", type=Path, default=ROOT / "trabajo")
    args = parser.parse_args()
    if not shutil.which("ffmpeg"):
        parser.error("Se necesita FFmpeg en PATH.")
    lines = (ROOT / "guiones.txt").read_text(encoding="utf-8-sig").splitlines()
    if not lines:
        parser.error("guiones.txt está vacío.")
    guides = args.guias or range(1, len(lines) + 1)
    scripts = {}
    for guide in guides:
        if not 1 <= guide <= len(lines):
            parser.error(f"No existe la guía {guide}.")
        text = lines[guide - 1].replace("autismo punto ar", "Autismo punto ar")
        parts = [phrase.strip() for phrase in text.split("|")]
        if len(parts) != len(PROFILE) or not all(parts):
            parser.error(f"La guía {guide} necesita cinco frases separadas por |.")
        scripts[guide] = parts

    if not (args.modelo / "onnx/tts.json").is_file():
        parser.error("Indicá la carpeta de Supertonic 3 con onnx/ y voice_styles/.")
    voice = VoiceB(args.modelo)
    args.destino.mkdir(parents=True, exist_ok=True)
    for guide, parts in scripts.items():
        for index, text in enumerate(parts):
            audio = voice.scene(guide, index, text)
            output = args.destino / f"{guide}-{index}.wav"
            wavfile.write(output, RATE, audio)
            print(output.name, f"{len(audio) / RATE:.3f} s", flush=True)


if __name__ == "__main__":
    main()
