"""Spricht die Abschnitte einer Auftragsdatei mit Qwen3-TTS (geklonte Erzählerstimme).

Aufruf (Umgebung aus requirements.txt):
  python -I scripts/vorlesen/sprechen.py <auftrag.json>

Je Abschnitt entsteht <ordner>/<kennung>.v<versuch>.wav (mono, 16 Bit), Vorhandenes bleibt.
Die Stille an den Rändern ist auf ein festes Maß geschnitten. Der Startwert hängt nur vom
Versuch ab. ORRERY_BUENDEL legt fest, wie viele Texte zugleich gesprochen werden.
"""
import json
import os
import sys
import time
from pathlib import Path

import numpy as np
import soundfile as sf
import torch
from qwen_tts import Qwen3TTSModel

BUENDEL = int(os.environ.get("ORRERY_BUENDEL", "4"))
SAAT = 7
RAND_S = 0.05
SPRACHEN = {"de": "German", "en": "English"}
FUGE_S = 0.25
SCHWELLE = 10 ** (-45 / 20)


def schneide(ton, rate):
    """Entfernt Stille an Anfang und Ende und lässt je RAND_S stehen."""
    fenster = int(rate * 0.01)
    stuecke = len(ton) // fenster
    if stuecke == 0:
        return ton
    pegel = np.sqrt(np.mean(ton[: stuecke * fenster].reshape(stuecke, fenster) ** 2, axis=1))
    laut = np.flatnonzero(pegel > SCHWELLE)
    if len(laut) == 0:
        return ton[:0]
    rand = int(rate * RAND_S)
    return ton[max(laut[0] * fenster - rand, 0) : min((laut[-1] + 1) * fenster + rand, len(ton))]


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    auftrag = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    ordner = Path(auftrag["ordner"])
    versuch = auftrag["versuch"]
    ziel = lambda b: ordner / f"{b['kennung']}.v{versuch}.wav"
    offen = [b for b in auftrag["bloecke"] if not ziel(b).exists()]
    if not offen:
        return
    modell = Qwen3TTSModel.from_pretrained(auftrag["modell"], device_map="cuda:0", dtype=torch.bfloat16, attn_implementation="sdpa")
    referenz, rate_ref = sf.read(auftrag["stimme"]["wav"], dtype="float32")
    prompt = modell.create_voice_clone_prompt(ref_audio=(referenz, rate_ref), ref_text=auftrag["stimme"]["text"], x_vector_only_mode=False)

    # Ähnlich lange Texte zusammen, damit im Bündel wenig Leerlauf entsteht.
    auftraege = sorted(((b, i, t) for b in offen for i, t in enumerate(b["teile"])), key=lambda a: len(a[2]))
    gesamt = sum(len(t) for _, _, t in auftraege)
    fertig, gesprochen, teile, beginn = 0, 0.0, {}, time.time()
    buendel, start = BUENDEL, 0
    while start < len(auftraege):
        gruppe = auftraege[start : start + buendel]
        torch.manual_seed(SAAT + 1000 * versuch)
        try:
            toene, rate = modell.generate_voice_clone(
                text=[t for _, _, t in gruppe], language=[SPRACHEN[auftrag["sprache"]]] * len(gruppe), voice_clone_prompt=prompt, max_new_tokens=1024
            )
        except torch.cuda.OutOfMemoryError:
            if buendel == 1:
                raise
            torch.cuda.empty_cache()
            buendel = 1
            print("Grafikspeicher knapp, weiter einzeln", flush=True)
            continue
        start += len(gruppe)
        for (block, i, text), ton in zip(gruppe, toene):
            fertig += len(text)
            stuecke = teile.setdefault(block["kennung"], {})
            stuecke[i] = schneide(np.asarray(ton, dtype=np.float32), rate)
            if len(stuecke) < len(block["teile"]):
                continue
            fuge = np.zeros(int(rate * FUGE_S), dtype=np.float32)
            ganz = np.concatenate([x for k in range(len(stuecke)) for x in (fuge, stuecke[k])][1:])
            gesprochen += len(ganz) / rate
            zwischen = ordner / f"{block['kennung']}.neu"
            sf.write(str(zwischen), np.clip(ganz, -1, 1), rate, subtype="PCM_16", format="WAV")
            zwischen.replace(ziel(block))
        dauer = time.time() - beginn
        print(
            f"{fertig}/{gesamt} Zeichen, {gesprochen:.0f} s Ton in {dauer:.0f} s, noch rund {dauer / fertig * (gesamt - fertig) / 60:.1f} min",
            flush=True,
        )


if __name__ == "__main__":
    main()
