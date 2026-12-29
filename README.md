# Orrery

**English** | [Deutsch](README.de.md)

An interactive 3D simulation of the solar system that runs in the browser, with explanatory
texts on three educational levels and a documented scientific basis.

**Live: <https://orrery3d.de>**

![Animated view of Saturn with the planet's shadow on its rings, rendered by Orrery](docs/bilder/orrery-saturn.webp)

An orrery is a mechanical model of planetary motion, named after the Earl of Orrery, for whom
one of the first was built in 1704. This one is digital: it computes positions from published
orbital elements and series expansions, and its positions are tested against JPL Horizons. The simulation always
calculates physically correctly; only the display may exaggerate sizes and brightness so that
small and distant bodies stay visible. How much it exaggerates is a slider setting, not a
built-in compromise.

## Data sources

| Dataset | Source | Validity / accuracy |
|---|---|---|
| Planetary orbits | JPL Approximate Positions, extrapolated linearly (all planets except the Earth) | Checked 1800–2050; nominal longitude error 15″–600″ |
| Earth | Truncated VSOP87D after Meeus, Appendix III (Earth's centre) | Within 295 km (about 0.4″) of JPL Horizons, 1900–2044 |
| Moons | Earth's Moon after Meeus, chapter 47 (truncated ELP-2000/82); other moons: Planetary Satellite Mean Elements (JPL SSD) | Moon within 8.25″ of JPL Horizons (2000–2050); no separately maintained Laplace plane for the other moons |
| Dwarf planets and the Pluto system | Osculating elements, JPL Small-Body Database | Pluto deviates from DE441 by up to 1.4° (1800) |
| Rotation and poles | Fixed right ascension/declination, mostly the pole official since 2015 (Archinal et al. 2018); Mars keeps the 2009 pole, Uranus/Neptune the Voyager 2 periods (1986/1989); Earth's rotation from sidereal time (Meeus) about the pole of date | Poles fixed at J2000 (except the Earth: precession after Meeus, without nutation and polar motion), no periodic terms; sub-solar point within 0.0025° of JPL Horizons (2000–2034) |
| Time scales | Clock shows UTC; orbits are computed in TT via ΔT (Espenak and Meeus) | Valid year 1–9999; ΔT for 2026 about 6 s above the measured value; TDB ≈ TT (under 2 ms); Earth's rotation in UT1 ≈ UTC (under 0.9 s) |
| Lunar and solar eclipses | Computed, not read from tables, with light travel time between shadow caster and receiver; checked against the NASA eclipse catalog (Espenak) | Lunar: in a comparison 1951–2050 all 143 umbral eclipses found (mean +0.02 min, at most 0.24 min), 48 cases 1960–2030 in the test; solar: 8 cases 1999–2030, time within 0.23 min, place within 0.7–5.2 km; the drawn shadow is up to about 20 km off |
| Star catalogue | HYG database (Astronexus), version 4.1, CC BY-SA 4.0 | 5070 stars to magnitude 6.0 |
| Milky Way | NASA SVS "Deep Star Maps 2020", from Gaia DR2 | SVS public domain; Gaia share CC BY-NC 3.0 IGO |
| Textures | Solar System Scope (CC BY 4.0) and NASA/USGS Astrogeology (public domain) | 14 CC BY maps plus an extra Earth map (clouds, city lights, water; CC BY), 15 public-domain maps |
| Check against JPL Horizons | JPL Horizons vector table; compares 8 planets and 5 dwarf planets, 5 dates 1850–2040 (65 points); the Earth's centre also on 25 dates 1900–2044 | Planet tolerance 500–9,000,000 km |

The topic *Limits of the model* in the app describes the model's simplifications and
quantifies them where possible; further detail in [`ASSETS.md`](ASSETS.md) and
[`docs/belege/hochschule/`](docs/belege/hochschule/).

## Educational content

Every body, every cinema scene and every topic has an explanatory text on three levels, in
German and English. Level and language can be switched in the app at any time.

| Level | Style | Data shown alongside | Texts |
|---|---|---|---|
| Primary school | Short texts in plain language | Diameter, orbital period, current distance from the Sun | 64 |
| Secondary school | Figures, physical relationships, links to related topics | Also mass, rotation period, axial tilt, eccentricity, orbital velocity | 64 |
| University | Full scientific basis: formulas, tables with uncertainties, open questions with both sides, citations | Also orbital elements at J2000 with rates, pole direction, geometric albedo | 70 |

The texts cover 35 bodies (the Sun, eight planets, five dwarf planets, 21 moons), 20 cinema
scenes and 9 general topics such as eclipses, ring systems, axial tilt and Kirkwood gaps. The
university level adds six advanced topics: tides, orbital resonances, reference systems and
time scales, interior structure, photometry, and the formation of the solar system.

The primary and secondary school texts on the 35 bodies and 9 general topics can also be read
without the simulation, on static pages that link to the matching view:
<https://orrery3d.de/wissen/en/>. There you can also listen to them, read by a computer voice.
A one-minute video introduces the pages: <https://youtu.be/IcZSTHiKfh4>.

A dedicated topic, *Limits of the model*, lists what Orrery simplifies and quantifies the
resulting errors, for example the time scale used for orbits or the rotation models of the
planets.

## Sources and literature

- **92 source cards** link each text to public reference material: NASA (50), Wikipedia (23),
  JPL (11), ESA (4), IAU (1) and three others. They open in a new tab and are never embedded.
- **763 publications** form the literature catalogue of the university texts, 737 of them
  with a DOI. Each entry is checked automatically against Crossref or arXiv
  (`npm run literatur:pruefen`).
- **70 evidence files** in [`docs/belege/hochschule/`](docs/belege/hochschule/) record, for
  every university text, each claim with its value, source, location in the source and
  verification.

## Features

- Sun, planets, dwarf planets and moons with Saturn's and Uranus's rings, the asteroid belt
  with Kirkwood gaps, the Kuiper belt, a star catalogue and the Milky Way at its true position.
- Shadows: moon shadows on planets, ring shadows, the blood moon; the cinema scene *Lunar eclipse*
  jumps to the next real eclipse.
- Eclipses: all solar eclipses, seen from the best place on the ground (total ones with diamond ring and corona) or from
  space (penumbra region on the Earth, for central ones also the central line), and the total and
  partial lunar eclipses of 2026–2035 in the *Events* tool (key K) with a timed playback and a
  page at <https://orrery3d.de/ereignisse/>; links such as `https://orrery3d.de/#event=sofi-2027-08-02`.
- View from Earth: the sky as seen from the centre of the Earth (key G), with the planets' tracks over one year,
  the ecliptic and the celestial equator; the field of view acts as zoom, and the cinema scene *Mars loop* shows
  the retrograde loop.
- Time control from 1 January of year 1 to 31 December 9999: pause, speed, reverse, date jump.
- Separate scale sliders for size and distance.
- Cinema mode: full screen, automatic camera flights through 24 curated scenes, including sky events of 2027 and Galileo’s discovery of Jupiter’s moons.
- Demo: right after loading and after two minutes without input, a camera flight runs without the interface; a
  click, tap or key press hands control back.
- Installable web app; works on phones, with keyboard, mouse and game controller.
- Shareable links to any date and body, e.g. `https://orrery3d.de/#date=1990-05-17&body=mars`;
  *Copy link* in the *Share and save* menu copies the exact view.
- Embeddable in other pages via iframe (*Embed* in the *Share and save* menu copies the code); `ui=off` starts without
  the interface, e.g. for presentations on a projector: `https://orrery3d.de/#scene=mondfinsternis&ui=off`.

## How it was built

Orrery was built in 15 calendar days, from the initial prompt to its own domain — built with
an AI coding assistant, a tool that does not work deterministically. The guiding idea was to
use that tool to build a deterministic, verifiable application anyway: tests, numbers, and
pixel measurements instead of impressions. How that unfolded in detail, with every number and
commit hash, is told by the [overview](docs/entstehung.en.md) and the detailed
[chronicle](docs/chronik.en.md). Both are also available as web pages at
<https://orrery3d.de/doku/making-of/en/>.

## Licence

Code is licensed under MIT ([`LICENSE`](LICENSE)); own texts and images under CC BY-SA 4.0
([`LICENSE-TEXTE.md`](LICENSE-TEXTE.md)). Textures and the Milky Way map are subject to the
licences listed in [`ASSETS.md`](ASSETS.md) (mostly CC BY 4.0; the Milky Way map includes Gaia
data under CC BY-NC 3.0 IGO).

Development, deployment, custom music and code structure (in German):
[`docs/entwicklung.md`](docs/entwicklung.md).
