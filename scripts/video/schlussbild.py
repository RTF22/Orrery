"""Hintergrund des Schlussbilds: dunkler Verlauf, schlichter Monitor- und
Handyrahmen ohne Marke, Text und QR-Code.

Aufruf:
  python -I scripts/video/schlussbild.py --variante A|B --breite <px> --hoehe <px> \
      --sprache de|en --aus <png>

Ausgabe auf stdout (JSON): Bildschirmflächen von Monitor und Handy, die der
Renderlauf mit den Live-Bildern überlagert, und der QR-Code samt Inhalt:
  { "monitor": {x,y,w,h}, "handy": {x,y,w,h}, "qr": {x,y,w,h}, "qrInhalt": "..." }
"""
import argparse
import json
import sys

import numpy as np
import qrcode
from PIL import Image, ImageDraw, ImageFont

QR_INHALT = "https://orrery3d.de/"
HANDY_SEITEN = 412 / 915  # Seitenverhältnis der Handy-Sitzung (a55)
TEXTE = {
    "de": ("orrery3d.de", "im Browser und am Handy, kostenlos, ohne Installation",
           "orrery3d.de – im Browser und am Handy, kostenlos, ohne Installation"),
    "en": ("orrery3d.de", "in your browser and on your phone, free, no installation",
           "orrery3d.de – in your browser and on your phone, free, no installation"),
}
SCHRIFTEN = [
    "C:/Windows/Fonts/segoeui.ttf", "C:/Windows/Fonts/arial.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
]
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


def verlauf(b, h):
    """Dunkelblauer, senkrechter Verlauf mit leichter Aufhellung zur Mitte."""
    y = np.linspace(0.0, 1.0, h)[:, None]
    x = np.linspace(-1.0, 1.0, b)[None, :]
    hell = np.clip(1.0 - (x ** 2) * 0.6 - ((y - 0.45) * 1.6) ** 2, 0.0, 1.0)
    r = 6 + 10 * hell + 4 * y
    g = 8 + 16 * hell + 6 * y
    bl = 16 + 34 * hell + 10 * y
    arr = np.stack([np.broadcast_to(c, (h, b)) for c in (r, g, bl)], axis=-1)
    return Image.fromarray(arr.astype("uint8"), "RGB")


def umbrechen(zeichner, text, font, max_breite):
    zeilen, aktuell = [], ""
    for wort in text.split():
        probe = (aktuell + " " + wort).strip()
        if zeichner.textlength(probe, font=font) <= max_breite or not aktuell:
            aktuell = probe
        else:
            zeilen.append(aktuell)
            aktuell = wort
    if aktuell:
        zeilen.append(aktuell)
    return zeilen


def zeichne_monitor(z, sx, sy, sw, sh, rand):
    """Monitor mit Bildschirmfläche (sx, sy, sw, sh); Fuß darunter."""
    z.rounded_rectangle((sx - rand, sy - rand, sx + sw + rand, sy + sh + rand * 1.6),
                        radius=rand * 1.4, fill=(28, 32, 42), outline=(70, 78, 96), width=2)
    hals_b, hals_h = sw * 0.10, rand * 2.4
    mx = sx + sw / 2
    z.rectangle((mx - hals_b / 2, sy + sh + rand * 1.6, mx + hals_b / 2, sy + sh + rand * 1.6 + hals_h),
                fill=(40, 45, 58))
    fuss_y = sy + sh + rand * 1.6 + hals_h
    z.rounded_rectangle((mx - sw * 0.16, fuss_y, mx + sw * 0.16, fuss_y + rand * 0.9),
                        radius=rand * 0.45, fill=(52, 58, 74), outline=(70, 78, 96), width=1)


def zeichne_handy(z, sx, sy, sw, sh, rand):
    z.rounded_rectangle((sx - rand, sy - rand, sx + sw + rand, sy + sh + rand),
                        radius=rand * 3.2, fill=(20, 23, 30), outline=(90, 98, 118), width=2)


def hauptprogramm():
    ap = argparse.ArgumentParser()
    ap.add_argument("--variante", choices=["A", "B"], required=True)
    ap.add_argument("--breite", type=int, required=True)
    ap.add_argument("--hoehe", type=int, required=True)
    ap.add_argument("--sprache", choices=["de", "en"], default="de")
    ap.add_argument("--aus", required=True)
    a = ap.parse_args()
    b, h = a.breite, a.hoehe
    bild = verlauf(b, h)
    z = ImageDraw.Draw(bild)
    rand = max(6, round(h * 0.022))
    gerade = lambda v: int(round(v / 2.0) * 2)  # gerade Maße für yuv420p

    # QR-Code: Module pixelgenau, ohne Skalierung; Ruhezone zwei Module.
    qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, border=2, box_size=1)
    qr.add_data(QR_INHALT)
    qr.make(fit=True)
    module = len(qr.get_matrix()) - 4
    box = max(5, round(h * 0.27 / (module + 4)))
    qr.box_size = box
    qr_bild = qr.make_image(fill_color="black", back_color="white").convert("RGB")
    qb = qr_bild.size[0]
    kante = round(h * 0.04)

    if a.variante == "A":
        mw = gerade(b * 0.50)
        mh = gerade(mw * 9 / 16)
        mx, my = round(b * 0.05) + rand, round(h * 0.04) + rand
        hh = gerade(h * 0.52)
        hw = gerade(hh * HANDY_SEITEN)
        hx = round(b * 0.74)
        hy = round(h * 0.04) + rand
        qx, qy = b - qb - kante, h - qb - kante
        text_x, text_y, text_breite = round(b * 0.05), round(h * 0.725), qx - round(b * 0.05) - kante
        monitor_zuerst = True
    else:
        hh = gerade(h * 0.74)
        hw = gerade(hh * HANDY_SEITEN)
        hx = (b - hw) // 2
        hy = round(h * 0.04) + rand
        mw = gerade(b * 0.34)
        mh = gerade(mw * 9 / 16)
        mx, my = round(b * 0.06) + rand, round(h * 0.20) + rand
        text_x = hx + hw + rand + round(b * 0.04)
        # QR oben über dem Text: unten läge er hinter der Steuerleiste des YouTube-Players.
        qx, qy = text_x, kante
        text_y = max(round(h * 0.34), qy + qb + round(h * 0.03))
        text_breite = b - text_x - kante
        monitor_zuerst = True

    zeichne_monitor(z, mx, my, mw, mh, rand)
    zeichne_handy(z, hx, hy, hw, hh, rand)

    # Text: Name groß, Zusatz kleiner (Variante A unten links, B rechts neben dem Handy unter dem QR-Code).
    name, zusatz, ganz = TEXTE[a.sprache]
    f_gross = schrift(SCHRIFTEN_FETT, round(h * 0.075))
    f_klein = schrift(SCHRIFTEN, round(h * 0.040))
    z.text((text_x, text_y), name, font=f_gross, fill=(240, 244, 255))
    y = text_y + round(h * 0.085)
    for zeile in umbrechen(z, zusatz, f_klein, text_breite):
        z.text((text_x, y), zeile, font=f_klein, fill=(170, 182, 208))
        y += round(h * 0.052)

    bild.paste(qr_bild, (qx, qy))
    bild.save(a.aus, "PNG")
    # Gemessene QR-Breite: Module ohne Ruhezone.
    qr_innen = module * box
    print(json.dumps({
        "monitor": {"x": mx, "y": my, "w": mw, "h": mh},
        "handy": {"x": hx, "y": hy, "w": hw, "h": hh},
        "qr": {"x": qx + 2 * box, "y": qy + 2 * box, "w": qr_innen, "h": qr_innen},
        "qrInhalt": QR_INHALT,
        "text": ganz,
    }, ensure_ascii=False))


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    hauptprogramm()
