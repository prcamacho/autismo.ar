"""Contratos de la edición automática. Ejecutar desde esta carpeta."""

from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase, main
from unittest.mock import patch

import numpy as np
from escena_noticia import layout, sequence
from make import FPS, mix_audio
from noticia import OUTPUTS, prepare, render, subtitles
from voz_b import RATE


def example():
    return {
        "province": "Buenos Aires",
        "locality": "La Plata",
        "title": "Una actividad de prueba",
        "theme": "agenda",
        "key": "ejemplo",
        "scenes": [
            {"text": "Prueba", "voice": "Es una prueba de edición."} for _ in range(4)
        ],
    }


class TestNews(TestCase):
    def test_order(self):
        doc = prepare(example())
        intro = doc["scenes"][0]
        self.assertEqual(intro["text"], "Buenos Aires\nLa Plata")
        self.assertEqual(
            intro["voice"], "Provincia de Buenos Aires, localidad de La Plata."
        )
        self.assertEqual(doc["voice"], "B")
        self.assertEqual(len(doc["scenes"]), 5)
        first = next(subtitles([{**intro, "start": 0, "end": 4.55}]))
        self.assertIn("00:00:00,000 --> 00:00:04,550", first)
        self.assertIn(intro["voice"], " ".join(first.split()))

    def test_caba(self):
        caba = prepare(dict(example(), province="CABA", locality="Barracas"))
        self.assertEqual(caba["jurisdictionLabel"], "JURISDICCIÓN")
        self.assertEqual(
            caba["scenes"][0]["voice"], "Ciudad Autónoma de Buenos Aires, Barracas."
        )

    def test_variants(self):
        self.assertEqual(prepare(example()), prepare(example()))
        variants = [prepare(dict(example(), key=f"tema-{i}")) for i in range(40)]
        for field in ("character", "style", "music", "palette"):
            self.assertGreater(len({doc[field] for doc in variants}), 1)
        cases = [
            ("servicios", "Hora Silenciosa", "compras"),
            ("comunidad", "Pirotecnia", "teléfono"),
            ("educacion", "La escuela", "aula"),
            ("agenda", "Jornada", "fecha"),
        ]
        for theme, title, prop in cases:
            objects = sequence(prepare(dict(example(), theme=theme, title=title)))
            self.assertEqual(len(objects), 5)
            self.assertEqual(objects[0], "plano")
            self.assertIn(prop, objects)
            self.assertEqual(objects[-1], "sitio")

    def test_malformed(self):
        for invalid in (
            {"province": None},
            {"locality": " "},
            {"theme": "spam"},
            {"scenes": []},
            {"scenes": [{"text": "x", "voice": "z" * 141}] * 4},
            {"scenes": [{"text": "y" * 89, "voice": "<es>"}] * 4},
            {"scenes": [{"text": "x", "voice": "<es>"}] * 4},
        ):
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                prepare({**example(), **invalid})

    def test_legibility(self):
        words = "Tierra del Fuego, Antártida e Islas del Atlántico Sur"
        lines, size = layout(words, 86, 158)
        self.assertEqual(" ".join(lines.split()), words)
        self.assertGreaterEqual(size, 38)
        with self.assertRaises(ValueError):
            layout("w" * 60, 58, 245)

    def test_audio(self):
        clip = np.ones(RATE, dtype=np.int16)
        music = (RATE, np.ones((RATE * 21, 2), dtype=np.int16))
        counts, motions, pcm = mix_audio([(RATE, clip)] * 5, music)
        self.assertEqual([len(x) for x in motions], counts)
        self.assertEqual(pcm.shape, (sum(counts) * RATE // FPS, 2))
        for invalid in (
            (RATE // 2, clip),
            (RATE, clip * 0),
            (RATE, clip.astype("f")),
            (RATE, music[1]),
        ):
            with self.assertRaises(ValueError):
                mix_audio([invalid] * 5, music)
        with self.assertRaises(ValueError):
            mix_audio([(RATE, clip)] * 5, (RATE, music[1][:RATE]))

    def test_no_overwrite(self):
        with TemporaryDirectory() as path:
            video = Path(path) / OUTPUTS[0]
            video.write_bytes(b"original")
            with self.assertRaises(FileExistsError):
                render(example(), Path(path))
            self.assertEqual(video.read_bytes(), b"original")

    def test_partial_render(self):
        def incomplete(doc, work):
            (work / OUTPUTS[0]).write_bytes(b"partial")

        with (
            TemporaryDirectory() as path,
            patch("noticia.produce", incomplete),
            patch("noticia.shutil.which", return_value="ffmpeg"),
        ):
            with self.assertRaises(FileNotFoundError):
                render(example(), Path(path))
            self.assertEqual(list(Path(path).iterdir()), [])


if __name__ == "__main__":
    main()
