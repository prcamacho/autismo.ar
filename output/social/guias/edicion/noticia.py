"""Genera una pieza de noticias verificable. No conecta a redes ni publica."""

import argparse
import hashlib
import json
import re
import shutil
import subprocess
import textwrap
from pathlib import Path
from tempfile import TemporaryDirectory
from unicodedata import normalize

import numpy as np
from scipy.io import wavfile
from voz_b import PROFILE, RATE, ROOT, VoiceB

THEMES = ("agenda", "educacion", "comunidad", "servicios")
OUTPUTS = ("reel.mp4", "portada.jpg", "reel.srt", "render.json")


def string(data, field, limit):
    value = data.get(field) if isinstance(data, dict) else None
    if isinstance(value, str):
        value = normalize("NFC", value.strip())
        if (
            0 < len(value) <= limit
            and value.isprintable()
            and any(c.isalnum() for c in value)
            and not re.search(r"[<>]|https?://", value, re.IGNORECASE)
        ):
            return value
    raise ValueError(
        f"Se requiere {field} como texto simple de hasta {limit} caracteres."
    )


def prepare(data):
    """La procedencia geográfica del guion la valida el editor antes de invocar este CLI."""
    key = string(data, "key", 512)
    title = string(data, "title", 220)
    province, locality = (string(data, k, 80) for k in ("province", "locality"))
    theme = string(data, "theme", 20)
    if theme not in THEMES:
        raise ValueError("Tema desconocido.")
    parts = data.get("scenes")
    if not isinstance(parts, list) or len(parts) != 4:
        raise ValueError("Se esperan cuatro escenas después de la ubicación.")
    capital = province.casefold() in (
        "caba",
        "ciudad autónoma de buenos aires",
        "ciudad autonoma de buenos aires",
    )
    if capital:
        opening = f"Ciudad Autónoma de Buenos Aires, {locality}."
    else:
        opening = f"Provincia de {province}, localidad de {locality}."
    scenes = [{"text": f"{province}\n{locality}", "voice": opening}]
    for part in parts:
        scenes.append(
            {"text": string(part, "text", 88), "voice": string(part, "voice", 140)}
        )
    # El escenario y la partitura siguen a la nota. Al cambiar su enfoque
    # editorial también cambian las opciones del personaje y la paleta.
    digest = hashlib.sha256(key.encode("utf-8")).digest()
    cast = hashlib.sha256(f"{theme}:{key}".encode()).digest()
    return {
        "key": key,
        "title": title,
        "province": province,
        "jurisdictionLabel": "JURISDICCIÓN" if capital else "PROVINCIA",
        "locality": locality,
        "theme": theme,
        "voice": "B",
        "model": "Supertonic 3",
        "scenes": scenes,
        "style": ("plaza", "maqueta", "estudio")[digest[4] % 3],
        "character": ("zorro", "pájaro", "oso")[cast[1] % 3],
        "palette": cast[2] % 5,
        "music": 1 + digest[3] % 5,
    }


def timestamp(seconds):
    minutes, ms = divmod(round(seconds * 1000), 60_000)
    return f"00:{minutes:02d}:{ms // 1000:02d},{ms % 1000:03d}"


def subtitles(scenes):
    for i, entry in enumerate(scenes):
        words = entry["voice"].replace("autismo punto ar", "autismo.ar")
        lines = textwrap.fill(
            words, width=39, break_long_words=False, break_on_hyphens=False
        )
        yield f"{i + 1}\n{timestamp(entry['start'])} --> {timestamp(entry['end'])}\n{lines}\n"


def validate_video(path, frames, fps):
    probe = subprocess.run(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_streams",
            "-show_format",
            "-of",
            "json",
            str(path),
        ],
        check=True,
        stdout=subprocess.PIPE,
        timeout=25,
    )
    info = json.loads(probe.stdout)
    v, a = info["streams"]
    duration = float(info["format"]["duration"])
    if (
        v["codec_name"] != "h264"
        or [v["width"], v["height"]] != [1080, 1920]
        or int(v["nb_frames"]) != frames
        or v["avg_frame_rate"] != f"{fps}/1"
        or a["codec_name"] != "aac"
        or int(a["sample_rate"]) != RATE
        or a["channels"] != 2
        or not 3 <= duration <= 90
        or abs(duration - frames / fps) > 0.11
        or abs(duration - float(a["duration"])) > 0.05
        or path.stat().st_size > 200 * 1024 * 1024
    ):
        raise ValueError("El video codificado no coincide con el montaje.")
    subprocess.run(
        ["ffmpeg", "-v", "error", "-xerror", "-i", str(path), "-f", "null", "-"],
        check=True,
        timeout=100,
    )
    return duration


def produce(doc, work):
    from escena_noticia import plate, sequence, world
    from make import FPS, encode, mix_audio
    from partitura import compose

    scenes = doc["scenes"]
    doc["props"] = sequence(doc)
    plates = [plate(doc, i) for i in range(5)]
    voice = VoiceB(ROOT / "supertonic-3")
    takes = []
    for entry, take in zip(scenes, PROFILE, strict=True):
        pcm = voice.speak(entry["voice"], take)
        if not 0.35 <= len(pcm) / RATE <= 22 or np.max(np.abs(pcm.astype("i4"))) < 1000:
            raise ValueError("La locución es demasiado corta, extensa o débil.")
        entry["spokenDuration"] = round(len(pcm) / RATE, 4)
        entry["audioSha256"] = hashlib.sha256(pcm.tobytes()).hexdigest()
        takes.append((RATE, pcm))
    music = compose(doc["music"])
    # Cada pieza termina con su propio fundido a silencio. Conservar el compás al repetir.
    counts, motions, mix = mix_audio(
        takes, (RATE, np.tile(music, (3, 1))), [len(s["text"]) / 16 for s in scenes]
    )
    if sum(counts) / FPS > 89:
        raise ValueError("La pieza excede la duración disponible.")
    audio = work / "mix.wav"
    wavfile.write(audio, RATE, mix)
    offset = 0
    for entry, count in zip(scenes, counts, strict=True):
        entry["start"] = round(offset / FPS, 4)
        offset += count
        entry["end"] = round(offset / FPS, 4)

    def capture(index, still):
        if index == 0:
            still.save(work / "portada.jpg", quality=96, subsampling=0)

    video = work / "reel.mp4"
    encode(
        audio,
        video,
        counts,
        motions,
        plates.__getitem__,
        lambda *args: world(doc, *args),
        capture,
    )
    doc["duration"] = validate_video(video, sum(counts), FPS)
    with video.open("rb") as f:
        doc["sha256"] = hashlib.file_digest(f, "sha256").hexdigest()
    (work / "reel.srt").write_text("\n".join(subtitles(scenes)), encoding="utf-8")
    (work / "render.json").write_text(
        json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


def render(data, target):
    doc = prepare(data)
    if any((target / name).exists() for name in OUTPUTS):
        raise FileExistsError("Ese destino ya contiene una edición.")
    if not all(shutil.which(tool) for tool in ("ffmpeg", "ffprobe")):
        raise RuntimeError("FFmpeg y ffprobe deben estar en PATH.")
    target.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=target) as temp:
        work = Path(temp)
        produce(doc, work)
        # El manifiesto se entrega al final y confirma que los tres archivos están completos.
        created = []
        try:
            for name in OUTPUTS:
                dest = target / name
                with (work / name).open("rb") as src, dest.open("xb") as out:
                    created.append(dest)
                    shutil.copyfileobj(src, out)
        except BaseException:
            for file in created:
                file.unlink(missing_ok=True)
            raise


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--entrada", type=Path, required=True)
    parser.add_argument("--destino", type=Path, required=True)
    args = parser.parse_args()
    if args.entrada.stat().st_size > 65536:
        parser.error("Entrada demasiado extensa.")
    render(json.loads(args.entrada.read_text(encoding="utf-8-sig")), args.destino)
