"""Rückschrift der Sprachaufnahmen: Jede .mp3 im Ordner (mit Unterordnern) wird mit
faster-whisper large-v3 abgeschrieben und mit dem Text aus der .json daneben
verglichen. Zahlen der Rückschrift werden ausgeschrieben (num2words), damit sie
mit der Sprechfassung vergleichbar sind; Wortfolgen, die sich nur in der
Zusammenschreibung unterscheiden („zweiundzwanzig mal“), gelten als gleich.
Vor jede Aufnahme kommt eine Sekunde Stille: Ohne Vorlauf verschluckt Whisper
gelegentlich die ersten Wörter.

Aufruf:
  python -I scripts/video/rueckschrift.py --sprache de|en <ordner>

Bericht: .video/ton/rueckschrift-<sprache>.txt. Status 1, wenn eine Datei über
10 % Wortfehlerrate liegt.
"""
import argparse
import difflib
import json
import re
import sys
from pathlib import Path

import numpy as np
from faster_whisper import WhisperModel, decode_audio
from num2words import num2words

GRENZE = 0.10
VORLAUF_S = 1.0
ABTASTRATE = 16000
BERICHT = ".video/ton/rueckschrift-{}.txt"
ADRESSE = {"de": "orrery drei d punkt d e", "en": "orrery three d dot d e"}
ZEICHEN = {"de": {"%": " prozent ", "°": " grad "}, "en": {"%": " percent ", "°": " degrees "}}
ENDUNGEN_DE = ["", "n", "r", "s", "m"]
ABKUERZUNGEN = {"km": ["kilometer", "kilometern", "kilometers"]}
ZAHL = re.compile(r"(\d+)(?:[.,](\d+))?(st|nd|rd|th|\.)?")


def woerter(text):
    """Kleinbuchstaben, Bindestriche als Leerzeichen, ohne Satzzeichen."""
    return re.findall(r"[^\W\d_]+", text.lower())


def zahl_varianten(token, sprache):
    """Mögliche Aussprachen eines Zahltokens, je als Wortliste."""
    m = ZAHL.fullmatch(token)
    assert m is not None, token
    ganz, bruch, nach = m.group(1), m.group(2), m.group(3)
    if bruch is not None:
        return [woerter(num2words(float(f"{ganz}.{bruch}"), lang=sprache))]
    n = int(ganz)
    texte = [num2words(n, lang=sprache)]
    if sprache == "en":
        texte.append(num2words(n, lang="en", to="year"))
        texte.append(num2words(n, lang="en", to="ordinal"))
    elif nach == ".":
        ordinal = num2words(n, lang="de", to="ordinal")
        texte += [ordinal + e for e in ENDUNGEN_DE]
    return [woerter(t) for t in texte]


def normalisiere(text, sprache):
    """Text als Tokenliste: Wörter und Zahltokens (Zahlen noch nicht ausgeschrieben)."""
    t = text.lower().replace("’", "").replace("'", "")
    t = re.sub(r"orrery\s*-?\s*3\s*-?\s*d\s*\.\s*de\b", ADRESSE[sprache], t)
    for zeichen, wort in ZEICHEN[sprache].items():
        t = t.replace(zeichen, wort)
    if sprache == "en":
        t = t.replace("metre", "meter")
        t = re.sub(r"(?<=\d),(?=\d{3}\b)", "", t)
    else:
        t = re.sub(r"(?<=\d)\.(?=\d{3}\b)", "", t)
    return re.findall(r"\d+(?:[.,]\d+)?(?:st|nd|rd|th|\.)?|[^\W\d_]+", t)


def schreibe_zahlen_aus(tokens, ref_verbunden, sprache):
    """Ersetzt Zahltokens und Abkürzungen durch die längste Variante, die in der Referenz vorkommt (sonst die erste)."""
    aus = []
    for tok in tokens:
        if tok in ABKUERZUNGEN:
            varianten = [[w] for w in ABKUERZUNGEN[tok]]
        elif tok[0].isdigit():
            varianten = zahl_varianten(tok, sprache)
        else:
            aus.append(tok)
            continue
        passend = [v for v in varianten if "".join(v) in ref_verbunden]
        aus += max(passend, key=lambda v: len("".join(v))) if passend else varianten[0]
    return aus


def vergleiche(referenz, rueck, sprache):
    """Wortfehlerrate, fehlende und zusätzliche Wörter."""
    ref = [w for tok in normalisiere(referenz, sprache) for w in woerter(tok)]
    hyp = schreibe_zahlen_aus(normalisiere(rueck, sprache), "".join(ref), sprache)
    fehler, fehlend, zusaetzlich = 0, [], []
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, ref, hyp, autojunk=False).get_opcodes():
        if op == "equal" or "".join(ref[i1:i2]) == "".join(hyp[j1:j2]):
            continue
        fehler += max(i2 - i1, j2 - j1)
        if i2 > i1:
            fehlend.append(" ".join(ref[i1:i2]))
        if j2 > j1:
            zusaetzlich.append(" ".join(hyp[j1:j2]))
    return fehler / max(len(ref), 1), fehlend, zusaetzlich


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    p = argparse.ArgumentParser(description="Rückschrift der Sprachaufnahmen")
    p.add_argument("--sprache", choices=["de", "en"], required=True)
    p.add_argument("ordner")
    a = p.parse_args()
    dateien = sorted(Path(a.ordner).rglob("*.mp3"))
    if not dateien:
        sys.exit(f"Keine .mp3 in {a.ordner}")
    modell = WhisperModel("large-v3", device="cuda", compute_type="float16")
    zeilen, ueber = [], 0
    for mp3 in dateien:
        referenz = json.loads(mp3.with_suffix(".json").read_text(encoding="utf-8"))["text"]
        ton = decode_audio(str(mp3), sampling_rate=ABTASTRATE)
        ton = np.concatenate([np.zeros(int(VORLAUF_S * ABTASTRATE), dtype=ton.dtype), ton])
        segmente, _ = modell.transcribe(ton, language=a.sprache, beam_size=5, condition_on_previous_text=False)
        rueck = " ".join(s.text.strip() for s in segmente)
        wer, fehlend, zusaetzlich = vergleiche(referenz, rueck, a.sprache)
        markierung = "ÜBER GRENZE" if wer > GRENZE else "ok"
        ueber += wer > GRENZE
        zeilen += [
            f"{mp3.as_posix()}: {wer:.1%} {markierung}",
            f"  Text:        {referenz}",
            f"  Rückschrift: {rueck}",
            f"  fehlend:     {' | '.join(fehlend) or '-'}",
            f"  zusätzlich:  {' | '.join(zusaetzlich) or '-'}",
            "",
        ]
        print(f"{mp3.as_posix()}: {wer:.1%} {markierung}")
    zeilen.append(f"{len(dateien)} Dateien, {ueber} über {GRENZE:.0%}")
    bericht = Path(BERICHT.format(a.sprache))
    bericht.parent.mkdir(parents=True, exist_ok=True)
    bericht.write_text("\n".join(zeilen) + "\n", encoding="utf-8")
    print(zeilen[-1], f"– Bericht {bericht.as_posix()}")
    sys.exit(1 if ueber else 0)


if __name__ == "__main__":
    main()
