"""Berechnet ruhige Hintergrundklänge für Video und App: keine Samples, keine
fremden Aufnahmen, nur Sinustöne, gefiltertes Rauschen und ein berechneter Hall.
Gleicher Startwert, gleiches Ergebnis.

Aufruf:
  python -I scripts/klaenge.py <weite|tiefe|schimmer> <ausgabeordner> [--sekunden 200]

Schreibt <name>.wav (48 kHz, 24 Bit) und <name>.mp3 (192 kbit/s), beide auf −20 LUFS.
Braucht numpy und ffmpeg.
"""
import argparse
import json
import re
import subprocess
import wave
from pathlib import Path

import numpy as np

SR = 48000
LUFS = -20

# Akkorde als MIDI-Noten; jeder klingt lange und geht weich in den nächsten über.
STUECKE = {
    "weite": dict(
        saat=11, titel="Weite", grenze=900, takt=20.0, bass=0.30, glocken=0.10, wind=0.010, hall=7.0,
        akkorde=[[38, 50, 57, 64, 66], [35, 50, 57, 62, 66], [43, 50, 59, 62, 66], [45, 52, 57, 62, 64]],
        skala=[74, 76, 78, 81, 83, 86],
    ),
    "tiefe": dict(
        saat=23, titel="Tiefe", grenze=420, takt=25.0, bass=0.55, glocken=0.035, wind=0.030, hall=9.0,
        akkorde=[[38, 45, 50, 57, 60], [34, 46, 53, 57, 62], [41, 48, 53, 57, 64], [36, 43, 52, 55, 62]],
        skala=[69, 72, 74, 77, 81],
    ),
    "schimmer": dict(
        saat=37, titel="Schimmer", grenze=1500, takt=18.0, bass=0.16, glocken=0.24, wind=0.014, hall=8.0,
        akkorde=[[52, 59, 64, 66, 71], [49, 56, 64, 68, 71], [45, 57, 64, 68, 71], [47, 59, 64, 66, 73]],
        skala=[76, 78, 80, 83, 85, 88, 90],
    ),
}


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


def huelle(n, an, ab):
    """Weiches An- und Abklingen (Kosinus)."""
    e = np.ones(n, dtype=np.float32)
    a, b = min(int(an * SR), n // 2), min(int(ab * SR), n // 2)
    e[:a] = 0.5 - 0.5 * np.cos(np.pi * np.arange(a) / a)
    e[n - b:] = 0.5 + 0.5 * np.cos(np.pi * np.arange(b) / b)
    return e


def lege_dazu(ziel, start, ton, pan):
    """Mono-Ton mit gleichbleibender Leistung im Stereobild ablegen."""
    i = int(start * SR)
    n = min(len(ton), ziel.shape[1] - i)
    if n <= 0:
        return
    w = (pan + 1) * np.pi / 4
    ziel[0, i:i + n] += np.cos(w) * ton[:n]
    ziel[1, i:i + n] += np.sin(w) * ton[:n]


def flaeche(ziel, rng, s, dauer):
    """Akkordflächen aus leicht verstimmten Stimmen, deren Obertöne langsam auf- und abschwellen."""
    schritte = int(np.ceil(dauer / s["takt"]))
    laenge = s["takt"] * 1.75
    n = int(laenge * SR)
    t = np.arange(n) / SR
    env = huelle(n, s["takt"] * 0.7, s["takt"] * 0.8)
    for k in range(schritte):
        for j, note in enumerate(s["akkorde"][k % len(s["akkorde"])]):
            for _ in range(3):
                f0 = hz(note + rng.uniform(-0.05, 0.05))
                ton = np.zeros(n, dtype=np.float32)
                for ober in range(1, 13):
                    f = f0 * ober
                    a = ober ** -1.25 / (1 + (f / s["grenze"]) ** 3)
                    if a < 0.004:
                        break
                    schwell = 0.65 + 0.35 * np.sin(2 * np.pi * t / rng.uniform(9, 26) + rng.uniform(0, 6.28))
                    ton += (a * schwell * np.sin(2 * np.pi * f * t + rng.uniform(0, 6.28))).astype(np.float32)
                lege_dazu(ziel, k * s["takt"], 0.09 * env * ton, rng.uniform(-0.8, 0.8) if j else 0.0)
        bass = hz(s["akkorde"][k % len(s["akkorde"])][0])
        for faktor, a in ((1, 1.0), (2, 0.35)):
            schwebung = 1 + 0.15 * np.sin(2 * np.pi * t / 13)
            lege_dazu(ziel, k * s["takt"], (s["bass"] * a * env * schwebung * np.sin(2 * np.pi * bass * faktor * t)).astype(np.float32) * 0.4, 0.0)


def glocken(ziel, rng, s, dauer):
    """Vereinzelte, weich einsetzende Glastöne in unregelmäßigem Abstand."""
    zeit = 9.0
    while zeit < dauer - 14:
        n = int(9 * SR)
        t = np.arange(n) / SR
        f = hz(rng.choice(s["skala"]))
        ton = sum(a * np.exp(-t / d) * np.sin(2 * np.pi * f * m * t + rng.uniform(0, 6.28))
                  for m, a, d in ((1, 1.0, 3.2), (2.0, 0.28, 1.8), (3.01, 0.10, 1.0)))
        an = np.minimum(t / 0.35, 1.0)
        ton *= (0.5 - 0.5 * np.cos(np.pi * an)) * huelle(n, 0.01, 2)
        lege_dazu(ziel, zeit, (s["glocken"] * rng.uniform(0.4, 1.0) * ton).astype(np.float32), rng.uniform(-0.9, 0.9))
        zeit += rng.uniform(2.5, 8.0)


def rauschen(n, rng, unten, oben):
    """Bandbegrenztes Rauschen mit weichen Flanken, auf Effektivwert 1."""
    m = 1 << int(np.ceil(np.log2(n)))
    spek = np.fft.rfft(rng.standard_normal(m))
    f = np.fft.rfftfreq(m, 1 / SR)
    spek *= 1 / np.sqrt(1 + (f / oben) ** 6) * (f / unten) ** 2 / (1 + (f / unten) ** 2)
    x = np.fft.irfft(spek, m)[:n]
    return x / np.sqrt(np.mean(x ** 2))


def halle(trocken, rng, dauer):
    """Hall durch Faltung mit abklingendem Rauschen; hohe Anteile klingen schneller ab."""
    n = int(dauer * 1.3 * SR)
    t = np.arange(n) / SR
    aus = np.empty_like(trocken)
    m = 1 << int(np.ceil(np.log2(trocken.shape[1] + n)))
    for k in range(2):
        antwort = sum(a * rauschen(n, rng, u, o) * np.exp(-6.9 * t / (dauer * d))
                      for u, o, a, d in ((60, 600, 1.0, 1.0), (600, 2500, 0.6, 0.7), (2500, 7000, 0.25, 0.4)))
        antwort *= 1 - np.exp(-t / 0.04)
        antwort /= np.sqrt(np.sum(antwort ** 2))
        aus[k] = np.fft.irfft(np.fft.rfft(trocken[k], m) * np.fft.rfft(antwort, m), m)[:trocken.shape[1]]
    return aus


def ffmpeg(*args):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-y", *args], capture_output=True, text=True, encoding="utf-8")
    if r.returncode:
        raise SystemExit(r.stderr[-800:])
    return r.stderr


def main():
    p = argparse.ArgumentParser(description="Berechnet Hintergrundklänge")
    p.add_argument("stueck", choices=STUECKE)
    p.add_argument("ordner", type=Path)
    p.add_argument("--sekunden", type=float, default=200)
    a = p.parse_args()
    s = STUECKE[a.stueck]
    rng = np.random.default_rng(s["saat"])
    n = int(a.sekunden * SR)
    trocken = np.zeros((2, n), dtype=np.float32)
    flaeche(trocken, rng, s, a.sekunden)
    glocken(trocken, rng, s, a.sekunden)
    t = np.arange(n) / SR
    for k in range(2):
        zug = 0.5 + 0.5 * np.sin(2 * np.pi * t / 31 + k * 1.3)
        trocken[k] += (s["wind"] * zug * rauschen(n, rng, 200, 900)).astype(np.float32)
    ton = 0.45 * trocken + 0.75 * halle(trocken, rng, s["hall"])
    ton *= huelle(n, 5, 9)
    ton *= 0.5 / np.max(np.abs(ton))

    a.ordner.mkdir(parents=True, exist_ok=True)
    roh = a.ordner / f"{a.stueck}-roh.wav"
    with wave.open(str(roh), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(3)
        w.setframerate(SR)
        ganz = np.round(ton.T.reshape(-1) * (2 ** 23 - 1)).astype("<i4")
        w.writeframes(ganz.view(np.uint8).reshape(-1, 4)[:, :3].tobytes())
    messung = json.loads(re.findall(r"\{[^{}]*\}", ffmpeg("-i", str(roh), "-af", "loudnorm=print_format=json", "-f", "null", "-"))[-1])
    pegel = LUFS - float(messung["input_i"])
    spitze = float(messung["input_tp"]) + pegel
    if spitze > -1.5:
        raise SystemExit(f"Spitze {spitze:.1f} dBTP zu hoch.")
    wav = a.ordner / f"{a.stueck}.wav"
    ffmpeg("-i", str(roh), "-af", f"volume={pegel:.2f}dB", "-c:a", "pcm_s24le", str(wav))
    ffmpeg("-i", str(wav), "-c:a", "libmp3lame", "-b:a", "192k", "-metadata", f"title={s['titel']}", str(a.ordner / f"{a.stueck}.mp3"))
    roh.unlink()
    print(f"{a.stueck}: {a.sekunden:.0f} s, {LUFS} LUFS, Spitze {spitze:.1f} dBTP")


if __name__ == "__main__":
    main()
