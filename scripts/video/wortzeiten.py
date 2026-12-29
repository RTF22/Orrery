"""Wortzeiten zu Vorlese-Aufnahmen: Rückschrift mit faster-whisper large-v3, danach auf den
gesprochenen Text abgebildet. Hört die Rückschrift etwas anders, etwa eine Zahl in Ziffern,
liegen die Zeiten dieser Wörter zwischen denen ihrer Nachbarn.

Aufruf:
  python -I scripts/video/wortzeiten.py <auftrag.json>

Auftrag: {"sprache": "de|en", "stuecke": [{"wav": …, "text": …, "aus": …}]}; je Stück entsteht
eine JSON-Datei [[von, bis], …] in Sekunden, ein Paar je Wort. Gerechnet wird auf der
Grafikkarte, mit ORRERY_GERAET=cpu ohne sie.
"""
import difflib
import json
import os
import sys
from pathlib import Path

from faster_whisper import WhisperModel


def zeichen(wort):
    return [c for c in wort.lower() if c.isalnum()]


def zeiten(text, gehoert, dauer):
    """Je Wort von `text` Anfang und Ende; `gehoert` sind Tupel (Wort, von, bis)."""
    soll = [(c, i) for i, w in enumerate(text.split()) for c in zeichen(w)]
    ist = []
    for wort, von, bis in gehoert:
        z = zeichen(wort)
        ist += [(c, von + (bis - von) * k / len(z), von + (bis - von) * (k + 1) / len(z)) for k, c in enumerate(z)]
    von = [None] * len(soll)
    bis = [None] * len(soll)
    paare = difflib.SequenceMatcher(None, [c for c, _ in soll], [c for c, _, _ in ist], autojunk=False)
    for a, b, n in paare.get_matching_blocks():
        for k in range(n):
            von[a + k], bis[a + k] = ist[b + k][1], ist[b + k][2]
    k = 0
    while k < len(soll):
        if von[k] is not None:
            k += 1
            continue
        ende = k
        while ende < len(soll) and von[ende] is None:
            ende += 1
        links = bis[k - 1] if k > 0 else 0.0
        rechts = von[ende] if ende < len(soll) else dauer
        for i in range(k, ende):
            von[i] = links + (rechts - links) * (i - k) / (ende - k)
            bis[i] = links + (rechts - links) * (i - k + 1) / (ende - k)
        k = ende
    woerter = {}
    for (_, i), a, b in zip(soll, von, bis):
        alt = woerter.get(i)
        woerter[i] = (alt[0] if alt else a, b)
    # Ein Wort ohne Buchstaben (Gedankenstrich) hat keine eigene Zeit.
    fertig = []
    for i in range(len(text.split())):
        letzte = fertig[-1][1] if fertig else 0.0
        a, b = woerter.get(i, (letzte, letzte))
        fertig.append([round(a, 3), round(b, 3)])
    return fertig


def main():
    auftrag = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    cpu = os.environ.get("ORRERY_GERAET") == "cpu"
    modell = WhisperModel("large-v3", device="cpu" if cpu else "cuda", compute_type="int8" if cpu else "float16")
    for s in auftrag["stuecke"]:
        segmente, info = modell.transcribe(s["wav"], language=auftrag["sprache"], beam_size=5, word_timestamps=True)
        gehoert = [(w.word, w.start, w.end) for seg in segmente for w in seg.words]
        Path(s["aus"]).write_text(json.dumps(zeiten(s["text"], gehoert, info.duration)), encoding="utf-8")
        print(s["aus"], flush=True)


if __name__ == "__main__":
    main()
