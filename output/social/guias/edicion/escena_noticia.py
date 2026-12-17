"""Escenografía de las noticias. Las coordenadas del escenario son tridimensionales."""

from math import cos, pi, sin

from models import (
    base,
    bird,
    books,
    bubble,
    calendar,
    eye,
    folder,
    gold,
    ink,
    laptop,
    mint,
    note,
    pal,
    pencil,
    phone,
    pin,
    plant,
    school,
    teal,
    white,
)
from PIL import Image, ImageDraw
from render3 import S, T, X, Y, Z, box, coin, disk, ell, line, ring
from series import ROOT, field, font, pale, textcenter, tone

SEQUENCES = {
    "agenda": ("plano", "foro", "fecha", "lista", "sitio"),
    "educacion": ("plano", "aula", "libros", "notas", "sitio"),
    "comunidad": ("plano", "encuentro", "foro", "teléfono", "sitio"),
    "servicios": ("plano", "carpeta", "lista", "teléfono", "sitio"),
}


def sequence(doc):
    text = doc["title"].lower()
    if "hora silenciosa" in text:
        return ("plano", "compras", "volumen", "horarios", "sitio")
    if "pirotecnia" in text:
        return ("plano", "volumen", "teléfono", "notas", "sitio")
    return SEQUENCES[doc["theme"]]


def layout(text, size, height, width=840):
    """Ajusta líneas completas a la zona legible del Reel, sin recortar palabras."""
    words = text.split()
    for pt in range(size, 37, -2):
        face = font(pt, 875)
        widths = [face.getlength(word) for word in words]
        space = face.getlength(" ")
        if max(widths) > width:
            continue
        lines = []
        row = []
        length = 0
        for w, unit in zip(words, widths, strict=True):
            if length + unit > width:
                lines.append(" ".join(row))
                row = []
                length = 0
            row.append(w)
            length += unit + space
        lines.append(" ".join(row))
        if len(lines) * pt * 1.15 <= height:
            return "\n".join(lines), pt
    raise ValueError("No se puede mostrar el texto completo en la zona de lectura.")


def label(draw, text, y, size, height, color=ink):
    content, pt = layout(text, size, height)
    textcenter(draw, content, 510, y, pt, color, 840, 875, 1.15)


def plate(doc, j):
    p = doc["palette"]
    c = tone[p]
    pic = field(p).copy()
    d = ImageDraw.Draw(pic)
    # El fondo enmarca la maqueta, fuera de la zona del texto.
    if doc["style"] == "estudio":
        for k in (0, 35):
            d.rounded_rectangle(
                (48 - k, 595 - k, 976 + k, 1240 + k),
                radius=250,
                outline="#ffffff",
                width=4,
            )
    elif doc["style"] == "plaza":
        d.ellipse((-230, 634, 282, 1146), fill="#" + pale[p])
        d.ellipse((894, 510, 1340, 956), outline="#ffffff", width=7)
    else:
        for k in range(5):
            y = 644 + 124 * k
            d.line([0, y, 310, y + 145], fill="#ffffff", width=3)
            d.line([1080, y, 770, y + 145], fill="#ffffff", width=3)
    if not j:
        textcenter(d, doc["jurisdictionLabel"], 510, 185, 31, c)
        label(d, doc["province"], 279, 86, 158)
        textcenter(d, "LOCALIDAD", 510, 394, 31, c)
        label(d, doc["locality"], 492, 92, 164)
        caption = doc["title"] if len(doc["title"]) <= 88 else doc["scenes"][1]["text"]
    else:
        place = doc["province"] + " · " + doc["locality"]
        # Tras la apertura se mantiene la provincia si el lugar no cabe en dos líneas.
        label(d, place if len(place) <= 62 else doc["province"], 225, 46, 118, c)
        item = doc["scenes"][j]
        label(d, item["text"], 427, 92, 283)
        caption = item["voice"].replace("autismo punto ar", "autismo.ar")
        if caption.rstrip(".").lower() == item["text"].rstrip(".").lower():
            caption = {
                "agenda": "Agenda",
                "educacion": "Educación",
                "comunidad": "Comunidad",
                "servicios": "Servicios",
            }[doc["theme"]]
    label(d, caption, 1371, 58, 245)
    mark = (
        Image.open(ROOT / "marca.png")
        .convert("RGBA")
        .resize((54, 54), Image.Resampling.LANCZOS)
    )
    pic.paste(mark, (346, 1521), mark)
    d.text((414, 1546), "autismo.ar", font=font(48, 925), fill="#" + ink, anchor="lm")
    return pic


def presenter(m, character, t, u, talk, last, color):
    """Guías con orejas, hocico, patas y manos articuladas."""
    if character == "pájaro":
        bird(m, t, u, "wave" if last else "point", False, talk)
        return
    fox = character == "zorro"
    fur = "E76C30" if fox else "A95936"
    paw = "85392B" if fox else "773839"
    muzzle = "FFF1D8"
    for side in (-1, 1):
        ell(m, paw, 0.28 * side, 0.158, 0, 0.222, 0.227, 0.242)
        ell(m, fur, 0.28 * side, 0.154, 0.176, 0.231, 0.15, 0.274)
    chest = (
        m @ T(0, 0.32, 0) @ Z(0.033 * sin(t * 2)) @ S(1, 1 + 0.024 * sin(2.2 * t), 1)
    )
    if fox:
        tail = chest @ T(-0.42, 0.034, -0.33) @ Z(0.71 + 0.108 * sin(t * 2.17))
        ell(tail, fur, 0, 0.36, 0, 0.195, 0.507, 0.196)
        ell(tail, muzzle, 0, 0.744, 0, 0.14, 0.255, 0.148)
    ell(chest, color, 0, 0.46, 0, 0.577, 0.591, 0.476)
    ell(chest, white, 0, 0.458, 0.464, 0.134, 0.134, 0.027)
    for side in (-1, 1):
        lift = 0.31 + 0.8 * sin(u * pi) ** 2 if side == 1 else 0.08
        if last and side == 1:
            lift = 1.58 + 0.26 * sin(4 * t)
        arm = chest @ T(side * 0.457, 0.716, 0.035) @ Z(side * (0.33 + lift)) @ X(-0.45)
        ell(arm, color, 0, -0.184, 0, 0.17, 0.31, 0.183)
        ell(arm, fur, 0, -0.465, 0, 0.158, 0.181, 0.183)
    head = (
        chest
        @ T(0, 1.24, 0)
        @ Y(0.16 * sin(t * 1.5))
        @ Z(0.067 * cos(t * 2.1))
        @ X(-0.043 + 0.045 * talk)
    )
    for side in (-1, 1):
        ear = head @ T(0.492 * side, 0.476, 0) @ Z(-side * (0.31 + 0.035 * sin(t * 2)))
        if fox:
            box(ear @ Z(pi / 4), fur, 0, 0, 0, 0.583, 0.583, 0.264, 0.123)
            box(ear @ Z(pi / 4), "FFB38B", 0, 0, 0.144, 0.371, 0.371, 0.059, 0.03)
        else:
            coin(ear, fur, 0, 0, 0, 0.296, 0.256, 0.112)
            coin(ear, paw, 0, 0, 0.133, 0.159, 0.084)
    ell(head, fur, 0, -0.009, 0, 0.778, 0.691, 0.665)
    for side in (-1, 1):
        if fox:
            ell(head, muzzle, side * 0.304, -0.24, 0.226, 0.504, 0.332, 0.425)
        blink = max(0, 1 - abs((t + 0.37) % 3.52 - 1.45) / 0.111)
        e = (
            head
            @ T(side * 0.31, 0.063, 0.604)
            @ Y(0.208 * side)
            @ S(1, 1 - 0.93 * blink, 1)
        )
        ell(e, eye, 0, 0, 0, 0.076, 0.112, 0.046, 0.21)
        ell(e, white, -0.017, 0.032, 0.039, 0.022)
        blush = head @ T(side * 0.51, -0.147, 0.60 if fox else 0.493) @ Y(0.499 * side)
        ell(blush, "FD9D81", 0, 0, 0, 0.089, 0.046, 0.032)
    ell(head, muzzle, 0, -0.184, 0.61, 0.332, 0.231, 0.162)
    ell(head, eye, 0, -0.111, 0.756, 0.109, 0.071, 0.077)
    ell(head, paw, 0, -0.282, 0.763, 0.087, 0.018 + 0.067 * talk, 0.019)


def props(m, name, t, color):
    if name == "compras":
        # Canasta con dos asas, manzana, pan y envase.
        box(m, teal, -0.47, 0.209, 0, 0.47, 1.025, 0.45)
        box(m, white, -0.47, 0.49, 0, 0.5, 0.31, 0.46)
        ell(m @ Z(-0.218), "F7C377", 0.493, 0.376, 0, 0.254, 0.756, 0.263)
        ell(m, "E54840", 0.066, 0.29, 0.212, 0.32, 0.336, 0.305)
        ell(m @ Z(0.56), mint, 0.235, 0.634, 0.23, 0.173, 0.065, 0.079)
        box(m, color, 0, -0.303, 0.1, 1.856, 0.925, 0.958, 0.147)
        box(m, gold, 0, 0.133, 0.1, 2.044, 0.128, 1.012, 0.062)
        for s in (-1, 1):
            ring(
                m @ T(0, 0.113, s * 0.551 + 0.1) @ X(0.173 * sin(t * 2.1)),
                ink,
                0,
                0,
                0,
                0.692,
                0.054,
                pi,
            )
        for i in range(-3, 4):
            box(m, white, i * 0.214, -0.32, 0.581, 0.092, 0.47, 0.041, 0.021)
    elif name == "volumen":
        box(m, ink, 0, 0, 0, 1.847, 1.841, 0.45, 0.195)
        box(m, white, 0, 0.237, 0.209, 1.641, 1.071, 0.121, 0.06)
        # La barra de volumen baja y permanece audible.
        level = max(0.237, 1 - 0.46 * t)
        for k in range(-4, 5):
            h = 0.106 + level * (0.419 + 0.33 * cos(3 * t + k * 0.708))
            box(m, teal, k * 0.158, 0.24, 0.288, 0.106, h, 0.065, 0.031)
        box(m, "80A6DE", 0, -0.529, 0.227, 1.323, 0.082, 0.039, 0.018)
        coin(m, gold, (level - 0.5) * 1.211, -0.529, 0.271, 0.157, 0.117, 0.053)
    elif name == "horarios":
        coin(m, color, 0, 0, 0, 1, 0.326, 0.149)
        coin(m, white, 0, 0, 0.171, 0.857, 0.096)
        for i in range(12):
            ell(m, ink, 0.706 * sin(i * pi / 6), 0.706 * cos(i * pi / 6), 0.219, 0.036)
        a = t * 1.36 + 0.8
        b = a / 12 - 1.075
        line(m, ink, (0, 0, 0.26), (0.41 * sin(b), 0.41 * cos(b), 0.26), 0.059)
        line(m, teal, (0, 0, 0.27), (0.554 * sin(a), 0.554 * cos(a), 0.27), 0.044)
        coin(m, gold, 0, 0, 0.332, 0.11, 0.053)
    elif name == "plano":
        board = m @ T(0, -0.29, 0) @ X(0.66) @ Y(-0.16)
        box(board, white, 0, 0, 0, 1.98, 1.57, 0.174, 0.086)
        for s in (-1, 1):
            for j in (-1, 1):
                box(
                    board,
                    "9FD9C8" if j * s < 0 else "94BBE9",
                    0.438 * s,
                    0.34 * j,
                    0.113,
                    0.76,
                    0.567,
                    0.045,
                    0.021,
                )
        pin(
            m
            @ T(0.045, 0.409 + 0.068 * sin(t * 2.36), 0.38)
            @ Y(0.234 * cos(t * 1.5))
            @ S(0.895)
        )
    elif name == "libros":
        books(m @ T(0, -0.838, 0))
        pencil(m @ T(0.227, 0.419, 0) @ Z(-0.485 + sin(t * 2) * 0.094))
    elif name == "encuentro":
        bubble(m @ T(-0.135, 0.48, 0) @ S(0.839), color, "dots", t)
        bubble(m @ T(0.238, -0.479, 0.187) @ S(0.658), teal, "check", t)
    elif name == "foro":
        box(m, "A75530", 0, -0.45, 0, 1.57, 1.038, 0.515, 0.086)
        box(m, "F2995E", 0, 0.095, 0, 1.768, 0.16, 0.647, 0.062)
        line(m, ink, (-0.552, 0.14, 0), (-0.376, 0.63, 0), 0.04)
        ell(m, ink, -0.37, 0.623, 0, 0.111, 0.139, 0.108)
        bubble(m @ T(0.394, 0.748, 0) @ S(0.468), color, "dots", t)
    elif name == "lista":
        note(m, t, True)
    else:
        {
            "sitio": laptop,
            "teléfono": phone,
            "carpeta": folder,
            "fecha": calendar,
            "notas": note,
            "aula": school,
        }[name](m, t)


def world(doc, j, t, u, talk):
    style = doc["style"]
    c, accent = pal[doc["palette"]]
    a = 0.69 * t + j * 0.87
    tilt = {"plaza": 0.198, "maqueta": 0.32, "estudio": 0.145}[style]
    cam = (
        T(-0.13, -1.064 + 0.017 * cos(a), 0)
        @ X(tilt + 0.023 * sin(a))
        @ Y(-0.07 + 0.123 * sin(a - 0.53))
        @ S(0.952 + 0.018 * sin(t * 1.343))
    )
    if style == "maqueta":
        box(cam, c, 0, -0.226, 0, 4.65, 0.278, 2.674, 0.136)
        box(cam, white, 0, -0.08, 0, 4.63, 0.183, 2.66, 0.09, -1)
        for side in (-1, 1):
            for i in range(3):
                m = cam @ T(side * (1.947 - i * 0.337), 0, -0.933)
                h = (1.783, 1.221, 1.544)[i]
                box(m, accent, 0, h / 2, 0, 0.32, h, 0.476, 0.047)
                for k in range(1, 5):
                    box(m, white, 0, k * h / 5, 0.246, 0.197, 0.099, 0.015)
    else:
        base(cam, c, accent)
        if style == "plaza":
            for side in (-1, 1):
                m = cam @ T(1.917 * side, 0, -0.73)
                disk(m, "A96B4C", 0, 0.565, 0, 0.096, 1.144)
                ell(m, teal, 0, 1.189, 0, 0.406, 0.594, 0.361)
                ell(m, mint, 0.111, 1.246, 0.125, 0.329, 0.523, 0.262)
        else:
            plant(cam @ T(-1.92, 0, -0.411) @ S(0.822))
            ring(
                cam @ T(0.923, 1.246, -0.462) @ Y(-0.231), accent, 0, 0, 0, 1.176, 0.037
            )
    host = cam @ T(-0.921, 0, 0.293) @ Y(0.257 + 0.076 * cos(a)) @ S(1.134)
    presenter(host, doc["character"], t + 1.43 * j, u, talk, j == 4, c)
    model = (
        cam
        @ T(1.009, 1.213 + 0.062 * sin(t * 2.145), 0.302)
        @ Y(-0.24 + 0.175 * sin(a * 1.65))
        @ Z(-0.055 + 0.047 * cos(t * 2.18))
        @ S(0.916)
    )
    props(model, sequence(doc)[j], t, c)
    for x, y, z, col in (
        (-1.71, 0.1, 0.86, gold),
        (1.442, 0.107, 0.96, accent),
        (1.71, 0.065, 0.786, c),
    ):
        ell(cam, col, x, y, z, y * 1.35, y, y)
