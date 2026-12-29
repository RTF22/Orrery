"""Rückschrift der Abschnitte einer Auftragsdatei mit faster-whisper und Vergleich mit dem Sprechtext.

Aufruf:
  python -I scripts/vorlesen/pruefen.py <auftrag.json>

Schreibt neben jede <kennung>.v<versuch>.wav eine gleichnamige .json mit dem Befund. In Ordnung
ist eine Aufnahme, wenn höchstens 10 % der Wörter abweichen (bei kurzen Abschnitten höchstens
eines) und ihre Dauer zur Zeichenzahl passt. Den Vergleich stellt scripts/video/rueckschrift.py.
"""
import json
import re
import sys
from pathlib import Path

import numpy as np
from faster_whisper import WhisperModel, decode_audio
from num2words import num2words

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "video"))
import rueckschrift  # noqa: E402

GRENZE = 0.10
# Zeichen je Sekunde, außerhalb davon liegen Hänger, Auslassungen oder erfundene Laute nahe.
SCHNELLSTENS, LANGSAMSTENS = 22, 9
# Zeichen und Abkürzungen, wie die Rückschrift sie gern setzt.
KURZ = [
    (r"km\s*/\s*h\b", " Kilometer pro Stunde "),
    (r"g\s*/\s*cm\s*(?:³|3\b)", " Gramm pro Kubikzentimeter "),
    (r"°\s*C\b", " Grad Celsius "),
    (r"(?<=\d)\s*cm\b", " Zentimeter "),
    (r"(?<=\d)\s*m\b", " Meter "),
    (r"\bAE\b", " Astronomische Einheiten "),
    (r"(?<!\w)[-−](?=\d)", " minus "),
    (r"×", " mal "),
]

zahl_varianten = rueckschrift.zahl_varianten


def varianten(token, sprache):
    """Ergänzt die Lesarten der deutschen Sprechfassung: Jahre in Hundertern, „hundert“, Stellen einzeln."""
    aus = zahl_varianten(token, sprache)
    if sprache != "de":
        return aus
    m = rueckschrift.ZAHL.fullmatch(token)
    ganz, bruch = m.group(1), m.group(2)
    if bruch is not None:
        aus = aus + [rueckschrift.woerter(" ".join([num2words(int(ganz), lang="de"), "komma"] + [num2words(int(z), lang="de") for z in bruch]))]
    elif 1100 <= int(ganz) <= 1999:
        h, rest = divmod(int(ganz), 100)
        aus = aus + [[num2words(h, lang="de") + "hundert" + (num2words(rest, lang="de") if rest else "")]]
    return aus + [[re.sub(r"^ein(?=hundert|tausend)", "", w) for w in v] for v in aus]


rueckschrift.zahl_varianten = varianten


def vergleiche(sprechtext, rueck, sprache):
    """Abweichende und gesamte Wörter."""
    anzahl = sum(len(rueckschrift.woerter(t)) for t in rueckschrift.normalisiere(sprechtext, sprache))
    text = rueck
    for muster, ersatz in KURZ if sprache == "de" else []:
        text = re.sub(muster, ersatz, text)
    quote, _, _ = rueckschrift.vergleiche(sprechtext, text, sprache)
    return round(quote * max(anzahl, 1)), anzahl


def in_lautschrift(rueck, regeln):
    """Setzt übliche Schreibweisen der Rückschrift in die Lautschrift des Sprechtexts („IAU“ → „Ih Ah Uh“)."""
    for muster, ersatz in regeln:
        rueck = re.sub(muster, lambda t, e=ersatz: " ".join(t.group(0)) if e == "$&" else e, rueck)
    return rueck


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    auftrag = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    ordner, versuch = Path(auftrag["ordner"]), auftrag["versuch"]
    offen = [b for b in auftrag["bloecke"] if not (ordner / f"{b['kennung']}.v{versuch}.json").exists()]
    if not offen:
        return
    modell = WhisperModel("large-v3", device="cuda", compute_type="float16")
    ueber = 0
    for nummer, block in enumerate(offen, 1):
        ton = decode_audio(str(ordner / f"{block['kennung']}.v{versuch}.wav"), sampling_rate=rueckschrift.ABTASTRATE)
        dauer = len(ton) / rueckschrift.ABTASTRATE
        vorlauf = np.zeros(int(rueckschrift.VORLAUF_S * rueckschrift.ABTASTRATE), dtype=ton.dtype)
        segmente, _ = modell.transcribe(np.concatenate([vorlauf, ton]), language=auftrag["sprache"], beam_size=5, condition_on_previous_text=False)
        rueck = " ".join(s.text.strip() for s in segmente)
        # Was besser passt, gilt: die Rückschrift, wie sie ist, oder in Lautschrift.
        lesarten = [rueck, in_lautschrift(rueck, auftrag.get("lautschrift", []))]
        fehler, anzahl = min(vergleiche(block["sprechtext"], r, auftrag["sprache"]) for r in lesarten)
        laenge = len(block["sprechtext"])
        plausibel = laenge / SCHNELLSTENS - 0.3 <= dauer <= laenge / LANGSAMSTENS + 2.5
        ok = plausibel and fehler <= max(1, GRENZE * anzahl)
        ueber += not ok
        befund = {"ok": ok, "fehler": fehler, "woerter": anzahl, "dauer": dauer, "plausibel": plausibel, "rueck": rueck, "versuch": versuch}
        (ordner / f"{block['kennung']}.v{versuch}.json").write_text(json.dumps(befund, ensure_ascii=False, indent=1), encoding="utf-8")
        if nummer % 10 == 0 or nummer == len(offen):
            print(f"Rückschrift {nummer}/{len(offen)}, {ueber} über der Grenze", flush=True)


if __name__ == "__main__":
    main()
