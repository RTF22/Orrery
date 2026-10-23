"""Vorschaubild für YouTube aus einem Standbild: 1280x720, mittig auf 16:9
zugeschnitten, Text groß unten links mit dunkler Kontur, JPEG unter 2 MB.

Aufruf:
  python -I scripts/video/vorschaubild.py --bild <png> --text <zeile> --aus <jpg>
"""
import argparse
import io
import sys

from PIL import Image, ImageDraw, ImageFont

BREITE, HOEHE = 1280, 720
MAX_BYTES = 2 * 1024 * 1024
SCHRIFTEN_FETT = [
    "C:/Windows/Fonts/seguisb.ttf", "C:/Windows/Fonts/arialbd.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
]


def schrift(pfade, groesse):
    for p in pfade:
        try:
            return ImageFont.truetype(p, groesse)
        except OSError:
            continue
    return ImageFont.load_default()


def zuschneiden(bild):
    """Mittig auf 16:9 zuschneiden, dann auf 1280x720 skalieren."""
    b, h = bild.size
    ziel = BREITE / HOEHE
    if b / h > ziel:
        neu = round(h * ziel)
        links = (b - neu) // 2
        bild = bild.crop((links, 0, links + neu, h))
    else:
        neu = round(b / ziel)
        oben = (h - neu) // 2
        bild = bild.crop((0, oben, b, oben + neu))
    return bild.resize((BREITE, HOEHE), Image.LANCZOS)


def umbrechen(z, text, font, max_breite):
    zeilen, aktuell = [], ""
    for wort in text.split():
        probe = (aktuell + " " + wort).strip()
        if z.textlength(probe, font=font) <= max_breite or not aktuell:
            aktuell = probe
        else:
            zeilen.append(aktuell)
            aktuell = wort
    if aktuell:
        zeilen.append(aktuell)
    return zeilen


def beschriften(bild, text):
    bild = bild.convert("RGBA")
    # Unten abdunkeln, damit die Schrift auf hellem Grund lesbar bleibt.
    schleier = Image.new("RGBA", bild.size, (0, 0, 0, 0))
    sz = ImageDraw.Draw(schleier)
    for y in range(HOEHE // 2, HOEHE):
        sz.line((0, y, BREITE, y), fill=(0, 0, 0, int(150 * (y - HOEHE // 2) / (HOEHE // 2))))
    bild = Image.alpha_composite(bild, schleier)
    z = ImageDraw.Draw(bild)
    rand = 64
    groesse = 120
    while True:
        f = schrift(SCHRIFTEN_FETT, groesse)
        zeilen = umbrechen(z, text, f, BREITE - 2 * rand)
        zeilenhoehe = int(groesse * 1.12)
        breit = max(z.textlength(t, font=f) for t in zeilen)
        if (breit <= BREITE - 2 * rand and len(zeilen) * zeilenhoehe <= HOEHE * 0.4) or groesse <= 48:
            break
        groesse -= 6
    y = HOEHE - rand - len(zeilen) * zeilenhoehe
    for t in zeilen:
        z.text((rand, y), t, font=f, fill=(255, 255, 255, 255),
               stroke_width=max(4, groesse // 14), stroke_fill=(0, 0, 0, 255))
        y += zeilenhoehe
    return bild.convert("RGB")


def speichern(bild, pfad):
    qualitaet = 92
    while True:
        puffer = io.BytesIO()
        bild.save(puffer, "JPEG", quality=qualitaet, optimize=True)
        if puffer.tell() < MAX_BYTES or qualitaet <= 40:
            break
        qualitaet -= 8
    if puffer.tell() >= MAX_BYTES:
        sys.exit("JPEG bleibt über 2 MB.")
    with open(pfad, "wb") as d:
        d.write(puffer.getvalue())
    return qualitaet, puffer.tell()


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--bild", required=True)
    a.add_argument("--text", required=True)
    a.add_argument("--aus", required=True)
    o = a.parse_args()
    bild = beschriften(zuschneiden(Image.open(o.bild).convert("RGB")), o.text)
    q, n = speichern(bild, o.aus)
    print(f"{o.aus}: {BREITE}x{HOEHE}, Qualität {q}, {n} Bytes")


if __name__ == "__main__":
    main()
