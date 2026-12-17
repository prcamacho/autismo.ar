import math
from functools import lru_cache
from math import cos, sin
from pathlib import Path

import numpy as np
from models import (
    base,
    bird,
    books,
    bubble,
    calendar,
    card,
    check,
    clinic,
    coral,
    folder,
    gold,
    handle,
    ink,
    laptop,
    note,
    pal,
    phone,
    pin,
    plant,
    school,
    star,
    teal,
    white,
)
from PIL import Image, ImageDraw, ImageFont
from render3 import S, T, X, Y, Z, coin, ell, rgb

ROOT = Path(__file__).resolve().parent
titles = [
    [
        "¿Tenés dudas\nsobre autismo?",
        "Un ejemplo\nde tu día",
        "Dónde\nconsultar",
        "Antes de irte\nde la consulta",
    ],
    [
        "¿El ruido del aula\nte hace perder\nla consigna?",
        "Hablalo con\ntu docente",
        "Una opción\npara probar",
        "¿Funcionó\nel cambio?",
    ],
    [
        "¿Cómo tramitar\nel CUD?",
        "Antes de\nempezar",
        "Argentina.gob.ar",
        "El turno de\nevaluación",
    ],
    [
        "¿Buscás un\nprofesional\nde la salud?",
        "Antes de\nelegir",
        "La matrícula",
        "Antes de\nreservar",
    ],
    [
        "¿Preferís hablar,\nescribir o señalar?",
        "Una pregunta\npara empezar",
        "Apoyos\na mano",
        "En una\nconversación",
    ],
]
topics = [
    "Primeros pasos",
    "Apoyos en la escuela",
    "Trámite del CUD",
    "Turnos y cobertura",
    "Comunicación cotidiana",
]
subs = [
    [
        "Cómo preparar tu\nprimera consulta",
        "Anotá una situación concreta.\n¿Qué te cuesta y qué te ayuda?",
        "Preguntá en tu centro de salud\ndónde consultar.",
        "Pedí que te expliquen las\nopciones y el próximo paso.",
        "Leé la guía completa\nen autismo.ar.",
    ],
    [
        "Cómo pedir apoyos\nen clase",
        "Contale a tu docente\nen qué momento te pasa.",
        "Podés pedir que la consigna\ntambién esté por escrito.",
        "Acuerden cuándo revisar\nsi ese cambio te sirvió.",
        "Encontrá más apoyos\nen autismo.ar.",
    ],
    [
        "Certificado Único\nde Discapacidad",
        "El trámite es gratuito\ny voluntario.",
        "Usá la consulta oficial para saber\nqué documentos necesitás.",
        "Con la carpeta completa, pedí turno.\nUna junta evalúa cada caso.",
        "Seguí los pasos\nen autismo.ar.",
    ],
    [
        "Qué preguntar antes\nde pedir un turno",
        "Preguntá si atiende a personas\nde tu edad y qué apoyos ofrece.",
        "Verificá su matrícula en el buscador\nnacional de profesionales.",
        "Antes de reservar, confirmá\nla cobertura y el costo.",
        "Consultá la guía\nen autismo.ar.",
    ],
    [
        "Cómo acompañar\nuna conversación",
        "Preguntale directamente a la\npersona cómo quiere comunicarse.",
        "Si usa un tablero o un celular,\ndejalo a su alcance.",
        "Hacé una pregunta por vez\ny esperá la respuesta.",
        "Encontrá más ejemplos\nen autismo.ar.",
    ],
]
props = [
    ["ask", "note", "clinic", "answer"],
    ["school", "chat", "note", "date"],
    ["folder", "confirm", "web", "date"],
    ["find", "chat", "verify", "list"],
    ["chat", "ask", "phone", "reply"],
]
tone = ["1E5DC8", "097364", "955017", "5945B0", "B33B4B"]
pale = ["B7E1FF", "B5EFDD", "FFE29B", "DBD2FF", "FFC9BD"]


@lru_cache(None)
def font(size, b=875):
    f = ImageFont.truetype(str(ROOT / "Nunito.ttf"), size)
    f.set_variation_by_axes([b])
    return f


def fit(lines, sz, width=875, b=875):
    while max(font(sz, b).getlength(s) for s in lines) > width:
        sz -= 1
    return font(sz, b)


def textcenter(d, st, x, y, sz, clr, w=870, b=875, spacing=1.09):
    lines = st.split("\n")
    f = fit(lines, sz, w, b)
    for j, l in enumerate(lines):
        pos = f.getbbox(l)
        d.text(
            (
                x - (pos[2] + pos[0]) / 2,
                y
                + (j - (len(lines) - 1) / 2) * spacing * f.size
                - (pos[3] + pos[1]) / 2,
            ),
            l,
            font=f,
            fill="#" + clr,
        )


@lru_cache(None)
def field(g):
    y, x = np.meshgrid(
        np.linspace(0, 1, 960, dtype="f"),
        np.linspace(0, 1, 540, dtype="f"),
        indexing="ij",
    )
    m = (
        0.12
        + 0.43 * np.exp(-(((y - 0.465) / 0.222) ** 2))
        + 0.15 * np.cos(x * 4 + y * 4)
    )
    v = np.array(rgb(pale[g]), "f")
    z = np.array([0.996, 0.99, 0.963], "f") + (v - [0.996, 0.99, 0.963]) * m[:, :, None]
    return Image.fromarray((np.clip(z, 0, 1) * 255).astype("uint8")).resize(
        (1080, 1920), Image.Resampling.BICUBIC
    )


def plate(n, j):
    g = n - 1
    c = tone[g]
    pic = field(g).copy()
    d = ImageDraw.Draw(pic)
    # off-edge washes and arcs
    d.ellipse((-675, 584, -246 + 278, 1249), outline="#fffdf6", width=5)
    d.ellipse((1013, 446, 1490, 1152), outline="#fffdf6", width=5)
    d.ellipse((-196, 679, 26, 901), fill="#" + pale[g])
    d.ellipse((1046, 923, 1273, 1150), fill="#" + pale[g])
    mark = (
        Image.open(ROOT / "marca.png")
        .convert("RGBA")
        .resize((73, 73), Image.Resampling.LANCZOS)
    )
    pic.paste(mark, (106, 188), mark)
    d.text((193, 183), "autismo.ar", fill="#" + ink, font=font(58, 930))
    f = font(33, 885)
    d.text((944, 224), "GUÍA  0" + str(n) + " / 05", fill="#" + c, font=f, anchor="rm")
    title = titles[g][j] if j < 4 else "autismo.ar"
    sz = (84 if title.count("\n") == 2 else 102) if j < 4 else 143
    textcenter(
        d, title, 519, 415 if title.count("\n") < 2 else 423, sz, ink, 881, 950, 1.015
    )
    # a short hand-drawn flourish below the main heading
    if j == 4:
        textcenter(d, "Guías sin registro", 517, 517, 47, c, 850, 820)
    if j == 0:
        textcenter(d, subs[g][j], 510, 1401, 62, ink, 828, 805, 1.13)
    else:
        textcenter(d, subs[g][j], 510, 1401, 56, ink, 833, 830, 1.19)
    # small chapter index, below captions
    for i in range(5):
        w = 86 if j == i else 29
        xx = 409 + i * 37 + (57 if i > j else 0)
        d.rounded_rectangle(
            [xx, 1530, xx + w, 1542], 6, fill="#" + (c if i == j else "B1C5CF")
        )
    return pic


def world(n, j, t, u, talk=0):
    g = n - 1
    c, d = pal[g]
    # a shallow arc preserves character orientation and legibility
    phase = t * 0.775 + j * 0.74 + n * 0.53
    cam = (
        T(-0.096, -1.13 + 0.023 * cos(phase), 0)
        @ X(0.225 + 0.026 * sin(phase))
        @ Y(-0.125 + 0.172 * sin(phase - 0.6))
        @ S(0.99 + 0.031 * sin(t * 1.12) + 0.021 * u)
    )
    base(cam, c, d)
    # move the props independently of the bird
    plant(cam @ T(-1.848, 0, -0.37) @ S(0.84))
    name = props[g][j] if j < 4 else "bye"
    px = 1.01
    ay = 1.35 + 0.072 * sin(t * 2.51)
    enter = math.exp(-t * 4.8)
    q = (
        cam
        @ T(px + 0.22 * enter, ay - 0.16 * enter, 0.02)
        @ Y(-0.18 + 0.145 * sin(phase * 1.67) + 0.58 * enter)
        @ Z(-0.065 + 0.045 * cos(t * 2.25))
        @ S(1 - 0.125 * enter)
    )
    b = cam @ T(-0.90, 0, 0.236) @ Y(0.246 + 0.065 * cos(phase)) @ S(1.151)
    bird(
        b,
        t + j * 1.43 + g * 0.38,
        u,
        ("think" if j == 0 else "wave" if j == 4 else "point"),
        n == 2 or (n == 1 and j == 0),
        talk,
    )
    if name == "ask":
        bubble(q @ T(0, 0.398, 0), c, "ask", t)
        books(cam @ T(0.916, 0, 0.34) @ S(0.764))
    elif name == "note":
        note(q, t)
    elif name == "clinic":
        clinic(cam @ T(1.031, 0.92, 0) @ Y(-0.32), t)
        pin(q @ T(0.265, 1.21, 0.1) @ S(0.53))
    elif name in ("answer", "chat", "reply"):
        bubble(
            q @ T(-0.115, 0.62, 0) @ Z(0.144) @ S(0.874),
            c,
            "dots" if name != "answer" else "check",
            t,
        )
        bubble(
            q @ T(0.218, -0.469 + 0.079 * cos(t * 2.31), 0.21) @ Z(-0.058) @ S(0.718),
            coral if n != 5 else teal,
            "dots" if name == "chat" else "check",
            t + 1.2,
        )
    elif name == "school":
        books(cam @ T(1.024, 0, 0) @ S(0.773))
        school(q @ T(0.002, 0.308, 0), t)
    elif name == "date":
        calendar(q, t)
    elif name == "folder":
        folder(q, t)
    elif name == "confirm":
        folder(q @ T(0.035, -0.375, 0) @ S(0.918), t)
        p = q @ T(0.393, 0.664, 0.529) @ Y(-0.1)
        coin(p, teal, 0, 0, 0, 0.55, 0.187, 0.09)
        check(p, 0, 0, 0.117, white, 1.072)
    elif name == "web":
        laptop(cam @ T(1.053, 0.887, 0) @ Y(-0.37) @ X(-0.075), t)
    elif name in ("find", "verify"):
        card(q @ T(-0.05, 0.147, 0) @ S(0.946), t)
        handle(
            q
            @ T(0.132 + 0.20 * cos(t * 2.015), 0.093 + 0.148 * sin(t * 2.015), 0.57)
            @ S(0.891),
            t,
        )
        if name == "verify":
            check(q, 0.56, 0.082, 0.228, teal, 0.767)
    elif name == "list":
        note(q, t, True)
    elif name == "phone":
        phone(q @ Z(0.167), t)
    elif name == "bye":
        books(cam @ T(1.029, 0.018, 0.075) @ S(0.972))
        bubble(q @ T(0.011, 0.464, 0.1) @ S(0.902), c, "check", t)
    # suspended clay accents over the two subjects
    for i, (x, y, sz) in enumerate(
        [(-1.995, 2.31, 0.61), (0.026, 2.859, 0.533), (2.013, 2.574, 0.381)]
    ):
        r = (
            cam
            @ T(x, y + 0.076 * sin(phase * 2.5 + i), -0.43)
            @ Z(0.147 * sin(phase + i))
        )
        if i == 1:
            continue
        else:
            star(r, 0, 0, 0, sz * (0.89 + 0.12 * sin(t * 2.14 + i)), gold)
    for x, y, z, col in [
        (-1.7, 0.087, 1.03, d),
        (1.68, 0.114, 0.958, c),
        (1.96, 0.07, 0.687, gold),
    ]:
        ell(cam, col, x, y, z, y * 1.37, y, y)
