"""Zusatzkarte der Erde: Rot = Wolkendeckung, Grün = Stadtlicht, Blau = Wasser.

Aufgerufen von scripts/erdkarten-bauen.ts. Alle Kanäle sind lineare Werte
0..1 und werden ohne sRGB-Kurve gespeichert.

  python scripts/erdkarten.py bauen <wolken> <nacht> <wasser> <tag> <zielordner> <breite> [<breite> ...]
  python scripts/erdkarten.py vergleich <a> <b>
"""
import importlib.util
import json
import os
import sys

import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None  # die Quellen sind 8192 breit

_pfad = os.path.join(os.path.dirname(__file__), "textur-mittel.py")
_spec = importlib.util.spec_from_file_location("textur_mittel", _pfad)
textur_mittel = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(textur_mittel)

# Lineare Reflexion einer dichten Wolkendecke. Dicke Wolken werfen 70 bis 90 %
# des Lichts zurück, dünne weniger; die Abstufung trägt schon die Deckung.
# 0,8 liegt in diesem Bereich und lässt unter dem ACES-Tonemapping noch
# Zeichnung, wo 1,0 in Weiß überginge. Der Shader liest den Wert aus src/data/erdkarten.ts.
WOLKEN_REFLEXION = 0.8


def grau(pfad):
    """Graustufenbild, Byte = Anteil (Deckung bzw. Wasser), keine sRGB-Kurve."""
    return Image.open(pfad).convert("L")


def stadtlicht(pfad):
    """Rot minus Blau der Nachtkarte in linearen Werten, auf den hellsten Wert gestreckt.

    Der Grund der Karte (Meer, Land, Eis) ist blau und fällt damit auf 0, die
    warmen Lichter bleiben. Gerechnet wird in voller Auflösung, damit alle
    Stufen mit demselben Faktor gestreckt sind.
    """
    feld = np.asarray(Image.open(pfad).convert("RGB"))
    lin = textur_mittel.srgb_zu_linear(np.arange(256, dtype=np.float64)).astype(np.float32)
    diff = np.maximum(lin[feld[..., 0]] - lin[feld[..., 2]], 0)
    return Image.fromarray(diff / diff.max())


def auf_breite(bild, breite):
    if breite > bild.width:
        raise SystemExit(f"Quelle ist {bild.width} breit, Stufe {breite} verlangt")
    # Fließkomma, damit das schwache Licht kleiner Orte nicht vor dem Mitteln rundet.
    return np.asarray(bild.convert("F").resize((breite, breite // 2), Image.Resampling.LANCZOS))


def mittel(tag, wolken):
    """Flächengewichtete lineare Mittel, gemessen wie scripts/textur-mittel.py."""
    masse = (textur_mittel.MESS_BREITE, textur_mittel.MESS_HOEHE)
    klein = lambda bild: np.asarray(bild.resize(masse, Image.Resampling.BILINEAR)).astype(float)
    boden = textur_mittel.srgb_zu_linear(klein(Image.open(tag).convert("RGB")))
    deckung = klein(wolken) / 255.0
    gemischt = (boden + (WOLKEN_REFLEXION - boden) * deckung[..., None]).mean(axis=2)
    hoehe = textur_mittel.MESS_HOEHE
    breite_grad = 90 - (np.arange(hoehe) + 0.5) / hoehe * 180
    gewicht = np.cos(np.radians(breite_grad))[:, None] * np.ones_like(gemischt)
    zaehlt = gemischt >= textur_mittel.LUECKEN_SCHWELLE_LINEAR
    return {
        "mitWolken": round(float((gemischt * gewicht)[zaehlt].sum() / gewicht[zaehlt].sum()), 4),
        "wolkenAnteil": round(float((deckung * gewicht).sum() / gewicht.sum()), 4),
        "wolkenReflexion": WOLKEN_REFLEXION,
    }


def bauen(wolken, nacht, wasser, tag, zielordner, breiten):
    wolkenbild = grau(wolken)
    kanaele = [wolkenbild, stadtlicht(nacht), grau(wasser)]
    # Die grauen Karten tragen Bytes, das Stadtlicht schon Anteile.
    massstab = [1.0, 255.0, 1.0]
    os.makedirs(zielordner, exist_ok=True)
    stufen = []
    for breite in breiten:
        ebenen = [
            np.clip(np.round(auf_breite(k, breite) * m), 0, 255).astype(np.uint8)
            for k, m in zip(kanaele, massstab)
        ]
        # KTX2 kennt kein flipY: Zeile 0 der Datei muss der Südrand sein.
        bild = Image.fromarray(np.stack(ebenen, axis=-1)[::-1])
        pfad = os.path.join(zielordner, f"zusatz-{breite}.png")
        bild.save(pfad)
        stufen.append({"breite": breite, "png": pfad})
    return {"stufen": stufen, "mittel": mittel(tag, wolkenbild)}


def vergleich(a, b):
    """Mittlere Abweichung je Kanal in Stufen von 255."""
    feld_a = np.asarray(Image.open(a).convert("RGB")).astype(float)
    feld_b = np.asarray(Image.open(b).convert("RGB")).astype(float)
    return {"abweichung": [round(float(v), 3) for v in np.abs(feld_a - feld_b).mean(axis=(0, 1))]}


def main(argv):
    befehl = argv[1]
    if befehl == "bauen":
        ergebnis = bauen(*argv[2:7], [int(b) for b in argv[7:]])
    elif befehl == "vergleich":
        ergebnis = vergleich(argv[2], argv[3])
    else:
        raise SystemExit(f"unbekannter Befehl: {befehl}")
    print(json.dumps(ergebnis))


if __name__ == "__main__":
    main(sys.argv)
