# How Orrery Came to Be

**English** | [Deutsch](entstehung.de.md)

![Saturn with the planet's shadow on its rings, rendered by Orrery.](bilder/orrery-saturn.jpg)

Orrery is an interactive 3D simulation of the solar system in the browser. The first version was
built between 11 and 25 September 2026 — 15 calendar days, 673 commits, from the initial prompt to
the site at <https://orrery3d.de>. Sections 1 to 8 are about that; what has been added since is
described under [After the Launch](#nach-dem-start), as of 22 December 2026. This page tells two
stories at once: the story of Orrery as a tool for science communication, with sourced references at
three levels, and the story of a path to building a deterministic, verifiable application with the
AI coding assistant Claude Code (Anthropic) — a language model that does not work deterministically.
Details, commit hashes, and evidence for every number on this page are provided by the
[Chronicle](chronik.en.md).

## 1. The Idea

The [initial prompt](ursprungsprompt.md) to Claude Code explicitly required interviewing first
with the brainstorming skill, then presenting a design document, and only after that planning and
implementing in small, testable steps. This sequence — brainstorming, draft, approval, plan,
implementation, acceptance — runs through the entire project; the skills used come from the
Superpowers collection, a plugin by Jesse Vincent. From the first interview with Jens Fricke on
11 September 2026, it was settled: Orrery should be a learning tool and a showpiece in equal
measure, the orbit model should compute analytically by Kepler's laws and be testable against
reference values, and the repository should stay private until completion. Between the first and
the last commit of this stage (`32072ef`, `b9e4283`), fewer than three minutes passed — no code
yet, no tests yet. [Chronicle](chronik.en.md#idee)

## 2. Timeline

Milestone and commit count per day; "tag" names the version tag set on that day.

| Date | Milestone | Tag | Commits |
|---|---|---|---:|
| 11 September 2026 | Initial prompt, design document, start of phase 1 | — | 18 |
| 12 September 2026 | Phase 1 completed, phase 2, start of phase 3a | v0.1.0/v0.2.0 | 67 |
| 13 September 2026 | Phase 3a/3b, renamed to Orrery, phase 4a | v0.3.0 | 62 |
| 14 September 2026 | Phase 4b, deploy script, start of phase 4c | — | 62 |
| 15 September 2026 | Primary- and secondary-school texts, clickable hit areas | — | 35 |
| 16 September 2026 | Scene texts, phase 4c | — | 18 |
| 17 September 2026 | Phase 4c completed, start of phase 4d | v0.4.0 | 50 |
| 18 September 2026 | Phase 4d, subject topics | — | 12 |
| 19 September 2026 | Time range, flight, repository made public | — | 77 |
| 20 September 2026 | Phase 4d, inner planets | — | 46 |
| 21 September 2026 | Phase 4d, Jupiter system | — | 29 |
| 22 September 2026 | Phase 4d, Saturn and Uranus systems | — | 59 |
| 23 September 2026 | Phase 4d completed, follow-up, start of phase 5 | v0.5.0 | 64 |
| 24 September 2026 | Phase 5, mobile, textures, music | — | 33 |
| 25 September 2026 | Phase 5 completed, Milky Way, info card, odds and ends, domain | v0.6.0–v0.7.2 | 41 |

After the cut-off date, work continued at longer intervals. One of the 13 commits from the evening
of 25 September 2026 is already included in the first table.

| Date | Milestone | Tag | Commits |
|---|---|---|---:|
| 25 September 2026, from 20:30 | README, first making-of texts | — | 13 |
| 26 September 2026 | Making-of online, licence, readable links, embedding | — | 45 |
| 27 September 2026 | Embedding, home page, legal pages | — | 11 |
| 28 September 2026 | Code review | — | 14 |
| 29 September 2026 | View from Earth | — | 15 |
| 30 September 2026 | Follow-up on the look of the sky | — | 14 |
| 2 October 2026 | View from Earth completed, eclipses | v0.8.0 | 67 |
| 3 October 2026 | Eclipses, teaching texts updated | — | 23 |
| 10 October 2026 | These pages: colour scheme, read-aloud | — | 18 |
| 11 October 2026 | These pages: correction | — | 1 |
| 22 December 2026, until 19:11 | Redesign | — | 56 |
| 22 December 2026, until 20:43 | These pages continued, follow-up work on the redesign | — | 18 |
| 22 December 2026, from 20:56 | A solar eclipse from the ground | — | 11 |

## 3. Phases

Fifteen days lie between the first working scene and the state of 25 September 2026:

![Early development state v0.1.0 with a simple interface.](bilder/entstehung/alt-v0.1.0.jpg)
![The entire solar system with orbit lines of all planets and dwarf planets around the sun.](bilder/entstehung/systemblick.jpg)

### Phases 1–3: Vertical Slice, Catalogue, Belt, and Shadows

First a working, vertical slice through the whole chain from input to rendering (v0.1.0, 152
tests, about 11.1 hours), then — brought forward by an interview decision — a cinema mode with
full screen and an automatic camera flight (v0.2.0, about 0.9 hours). Next came expanding the
catalogue to 20 moons and 5 dwarf planets, plus planet rings (phase 3a, 689 tests, main chunk
1,096.84 kB, about 22.1 hours), then an asteroid belt as `THREE.Points` with orbit computation in
the vertex shader — 50,000 Kepler solves per frame would have been too expensive in JavaScript —
and real shadows via analytical occluders instead of shadow maps, because of the huge range of
scales and an exact penumbra from circle overlap (phase 3b, v0.3.0, about 8.7 hours). 46 minutes
after that tag, the project was renamed to "Orrery".
[Chronicle: Phase 1](chronik.en.md#phase-1) · [Phase 2](chronik.en.md#phase-2) ·
[Phase 3a](chronik.en.md#phase-3a) · [Phase 3b](chronik.en.md#phase-3b)

### Phases 4a–4d: English, Persistence, Info Panel, University-Level Texts

The interface became switchable to English at runtime, without an external i18n framework, using
`en-GB` as the English locale (phase 4a, 848 tests). Next came state that persisted across
sessions — shared links, a remembered session, a "Views" panel (phase 4b) — and an info panel
with curated source cards and three text levels per body and topic; the source catalogue grew
from 24 to 66 entries in the process (phase 4c, v0.4.0, 2,892 tests). Alongside this came
clickable bodies, names, and orbits in the view (clickable hit areas, 2,003 tests); a crash found
in phase 4d — Saturn's orbital eccentricity became numerically negative from the year 12,563
onward under linearly extrapolated computation — led to a fixed time range from 1 January of
year 1 to 31 December 9999; along with that came free flight with keyboard, mouse, and Xbox
controller.

![Info panel at university level on the topic of orbital elements, with formulas.](bilder/entstehung/infopanel-hochschule.jpg)

The finish was the third, unlimited text level, "University", with formulas, tables, and primary
literature, filled in over eleven stages: 761 literature citations machine-checked against
Crossref or arXiv, 138 university-level files (69 German, 69 English) with 318,938 words
combined, 91 source cards, 5,150 tests at the end (v0.5.0, about 152.9 hours). A subsequent
follow-up fixed findings left open from the overall acceptance review, without changing any code.
[Chronicle: Phase 4a](chronik.en.md#phase-4a) · [Phase 4b](chronik.en.md#phase-4b) ·
[Phase 4c](chronik.en.md#phase-4c) · [Clickable hit areas](chronik.en.md#klickflaechen) ·
[Time range](chronik.en.md#zeitbereich) · [Flight](chronik.en.md#flug) ·
[Phase 4d](chronik.en.md#phase-4d) · [Follow-up](chronik.en.md#nachfuehrung-4d)

### Phase 5: Interface, Mobile, Textures, Music

A collapsible left column, a compact mode for phones, textures in several tiers (KTX2) — the 1k
total dropped to 3,567,420 bytes in the process, and the load time under simulated "Fast 4G" to a
median of 4,543.6 ms — and finally a dedicated section for music. The phase ended with tag
`v0.6.0`, 5,285 tests, and a main chunk of 1,529.67 kB.
[Chronicle](chronik.en.md#phase-5)

### Phase 6: Milky Way

The Milky Way in the background includes a share of Gaia data; the design assumed the CC BY-SA
licence at first, but the specialist review found it to actually be CC BY-NC 3.0 IGO
(non-commercial) — no obstacle for the non-commercial Orrery, but it meant an updated design
document and a source card with an NC note. Three texture tiers: 59,941 bytes (1k), 1,069,543
bytes (2k), 30,310,600 bytes (8k). Tag `v0.7.0`, 5,328 tests, main chunk 1,531.36 kB.
[Chronicle](chronik.en.md#phase-6)

### Info Card and Odds and Ends

An info card with the tabs App, Controls, and About, plus a separate "Controls" card, extended
the interface (v0.7.1, four stages taking tests from 5,328 to 5,371, main chunk up to
1,549.24 kB); smaller, previously open points then closed out the stage (v0.7.2,
5,402 tests, main chunk 1,550.81 kB).

![The open info card with the "Controls" tab and the main keyboard shortcuts.](bilder/entstehung/infokarte.jpg)

[Chronicle: Info Card](chronik.en.md#infokarte) · [Odds and Ends](chronik.en.md#kleinigkeiten)

## 4. Working Method: Human and AI

Jens Fricke set direction, approvals, and hands-on checks; Claude Code drafted, planned, and
steered the implementation; independent subagents took over implementation and review, using the
smallest model that could still reliably solve the task whenever possible. Every phase went
through the same sequence: brainstorming, an approved design document, a plan, implementation in
small, individually assigned work steps (tasks), and an acceptance review with rulings. Decisions
that became necessary while a plan was running were made by the steering session itself as a
"ruling" rather than as a follow-up question — each one recorded in writing with its reasoning and
presented to Jens together at the end.

Two further rules ran through all phases: visual checks were done as pixel measurements rather
than impressions — screenshots from the same page load, a control image with no differing
pixels, a paused clock for reproducible captures. And every literature reference in the
university-level texts was machine-checked against Crossref or arXiv before a specialist review
checked it in substance against the cited work itself — a comment in the code never counted as
evidence. The skills used come from the Superpowers collection, a plugin by Jesse Vincent, in
particular for brainstorming, drafting, planning, and the subagent-driven implementation itself.

## 5. Deterministic with a Non-Deterministic Tool

Up to 25 September 2026, the reviewed logs record 37 cases in which a language model — as implementer or as reviewer —
delivered something wrong and a deterministic check caught it: specialist reviews caught 25 of
them, build or type-checking 2, a pixel measurement 1, the automated literature check 1, a
grep-based review 2, Jens' own hands-on check 1, an overall acceptance review 4, and a later task
1. Seven recurring patterns in this net, each with one real case:

**Physics against reference values.** The simulation computes analytically by Kepler's laws and
is tested against JPL Horizons fixtures; only the rendering may exaggerate sizes and brightness,
never the physics itself. This separation has limits: under orbit computation linearly
extrapolated over millennia, Saturn's eccentricity became numerically negative from the year
12,563 onward, the Kepler solver aborted with an error, and the render loop froze. A specialist
review during work on the university-level texts found the case; the fix was not a special case
in the code, but a fixed, documented time range from 1 January of year 1 to 31 December 9999.

**Tests as a contract.** The test count grew from 152 at the first slice to 5,402 on 25 September 2026;
before every "done", `lint`, `tsc -b --noEmit`, and `build` ran alongside it. That a green `npm
test` run checks no types showed up more than once: a literal import from `node:fs` in a test
file only broke the build after the test run had already passed, fixed the same day. To be
honest: none of the 37 cases named above was caught by an automated test alone — always only
together with a build, a measurement, or a specialist review.

**Measuring instead of looking.** Visual checks yield pixel values, not impressions: screenshots
from the same page load, difference images against a control image with no differing pixels, a
paused clock for reproducible captures. This caught, for example, a click that hit Mars in the
crowded system view but selected Deimos instead — a sub-pixel coincidence where mere ranking by
depth in the image decided instead of proximity to the pointer. Only a pixel measurement
uncovered this; the fix gave every disc its own field for its kind and a two-stage ranking.

**Evidence instead of claims.** On 25 September 2026, 761 academic publications made up the
literature catalogue of the university-level texts, each machine-checked against Crossref or arXiv — and every statement
additionally checked against the cited work itself, not against a comment in the code. One topic
on orbital elements attributed the origin of all lunar rates to a single source across the board;
in fact, one of the rates actually came from the sidereal orbital period, not from that source. A
specialist review found the mix-up, and a second, separately documented review round corrected
it. Typical errors of this kind were orders of magnitude, misattributed values, and confused
source years — never invented citations.

**Human gates.** Brainstorming, draft, approval, plan, implementation, acceptance — every stage
needed Jens Fricke's consent before the next one began, and rulings instead of questions kept
running plans moving. Besides that, plain hands-on testing on a real device stayed a gate of its
own: the ⓘ symbol for info and help turned out to be too small on the desktop screen — no
automated test would have found that, only Jens' own eye on the screen. The button then moved
into the language row of the header.

**Bounded freedom.** Small tasks per session, one implementer at a time (subagents share a
browser), at most one review round per text, and language models kept as small as possible — four
rules that limit freedom and cost at the same time. Their limit showed when a mechanical
clean-up of forbidden phrasing in reference lists was first handed to the smallest model in use:
the first pass left 37 hits untouched that should actually have been caught, and a second attempt
instead struck unrelated passages and deleted reference numbers without replacement. A grep-based
review caught both, before a specialist review was even needed; the repeat run then ran on the
medium model. Since then, similar rule-bound clean-ups start there right away.

**Determinism in the app itself.** Not only the workflow but the application itself is built to
be deterministic: pure functions in the simulation layer, a time range with fixed bounds instead
of unbounded extrapolation, layers with one-way dependency, and their own layer tests. One
example: the date field initially truncated its time format to ten characters; with a negative
year, this left out the day, the browser rejected the value, and the field stayed empty. A
specialist review found this; the fix was a single pure function that assembles year, month, and
day independently of the sign — no chain of special cases in the UI code.

**What the net didn't catch.** To be honest, there is also what the net didn't catch, or caught
only late. A type error from a follow-up task only broke the production build after an
already-green test run — one of the lessons from this: `npm test` checks no types, `tsc -b
--noEmit` belongs in every final check. And even an overall acceptance review can be wrong: it
still listed three secondary-school findings as open although they had long since been fixed,
and in another case noted "corrected" at one point in its own report while, at a second point in
the same report, noting "open" for the same attribution. This second contradiction was only
uncovered by the review of a later part of this chronicle, traced directly to commit `63d3144`.
The net of checks catches a great deal reliably, but not always at first glance — sometimes only
a second, independent review catches it.

## 6. What It Cost

What was evaluated were the local session logs of the assistant for this project: 52 main
sessions and 756 subagent runs up to the cut-off date, the upload of the domain fix on
25 September 2026 (`f3807c7`). Only sums are published, never log contents. Every response counts
once, identified by its message id; under streaming, the same response appears in the log more
than once, so the maximum value across all lines is counted per field — without this rule, a
sample for Claude Sonnet 5 came out at only 1.9 instead of 23.8 million output tokens.

Up to the cut-off date, this added up to 44,895 responses with about 42.9 million output tokens,
about 10.4 billion tokens of cache reads, about 0.2 billion tokens of cache writes, and about
153,000 uncached input tokens — a total of about 10.7 billion tokens, of which about 98% were
cache reads. About 82.7% of all four categories combined went to subagent runs, the rest to the
main session with the steering model. About 65% of all responses came from Claude Sonnet 5,
about 23% from Claude Opus 5; the rest ran on Claude Opus 5.5, Claude Fable 5.1, and, for purely
mechanical work, the deliberately smallest model, Claude Haiku 4.5. At the start, before the
first subagent run, almost everything ran on the largest model; as the project grew, the medium
model increasingly took the lion's share.

That reading the ever-growing context determines the total, and not writing code, is no
accident: small tasks per session and models kept as small as possible are direct answers to
exactly this cost structure — every new response reads plans, earlier decisions, and code
already written all over again before it contributes anything new.

![Tokens per day by model, and cache reads per day.](bilder/entstehung/tokens-je-tag.svg)

The logs exist only locally and have not been reconciled against any billing; the counting method
and cut-off date are given here so the numbers can be put in context. The full breakdown by day,
phase, and model is in the [chronicle's appendix](chronik.en.md#anhang-tokens).

## 7. Lessons

- **`npm test` checks no types.** A literal import and, later, a type error from a follow-up task
  only broke `tsc -b --noEmit` and the production build, respectively, after an already-green
  test run. Since then, a separate type-check and build run belongs in every final check, not
  just `npm test`.
- **Even a review can be wrong.** A first calculation for a scene arrived at a wrong value
  because of its own sign error; an overall acceptance review considered three already-fixed
  findings to still be open and even contradicted itself on one point. Both cases were only
  resolved by a second, independent review.
- **A comment in the code is no evidence.** Several attribution errors in the university-level
  texts traced back to a wrong or unchecked comment, not to the cited work itself; the rule to
  check every statement against the source therefore stayed without exception.
- **Rule-bound clean-ups need the right model.** Two attempts at a mechanical text clean-up on
  the smallest model in use failed at rule compliance, before a repeat on the medium model
  succeeded. Similar clean-ups have started there ever since.
- **Visual checks need pixel values, not impressions.** A click that hit the wrong target in the
  crowded system view only came to light through a pixel measurement, not by looking.
- **One implementer at a time.** Subagents share the same browser; parallel implementation would
  have distorted visual checks and measurements against each other — so at most one
  implementation ran at any given time.

Three more came after the launch:

- **Check what visitors see.** A test set-up with a grey Earth confirmed an umbra that could not be
  made out with normal settings. Since then, visual checks have always included the default settings.
- **Green does not mean correct.** For the Moon's axial tilt, the tests pinned a wrong value in
  place; another test, because of a wrong character in its search pattern, never found anything to
  check. It was the specialist review and the linter that noticed.
- **If you change a foundation, check everything that rests on it.** After the change of time scale,
  the orbits were computed the new way and the rotation of the bodies still the old way; after the
  change of start date, texts and cameras that had assumed the year 2000 no longer fitted.

## 8. Path to the Domain

The repository stayed private from the start, with no deployment before completion — one of the
project's first decisions, three minutes after the design document. On 14 September 2026 the
deploy script for publishing via FTPS was created, along with an environment template; on
19 September 2026 the repository went public, its licence still undecided. On 24 September 2026, an
installable web app with a full-screen start and its own icon was added, together with a
file-by-file upload with retries on network errors.

Two commits on 25 September 2026 finally resolved the last obstacles to the site's own domain:
the fixed base for all paths produced HTTP 500 responses from the server under
<https://orrery3d.de>, because the domain points directly at the project folder; with relative
paths, it ran under both addresses. A global server alias was also serving its own icons
instead of the app's icons; the icons therefore moved into their own folder. Since then, the site
has run under <https://orrery3d.de>, uploaded via FTPS; the older address
<https://www.jensfricke.com/Orrery/> now redirects there. [Chronicle](chronik.en.md#domain)

<a id="nach-dem-start"></a>
## 9. After the Launch

With its own domain the site was online, but not finished. Six stages followed. The routine stayed
the same: Jens Fricke set goals and direction and signed off the results; Claude Code drafted,
implemented, and checked.

### Linked and Embedded

The first aim was to let other people use Orrery. Anyone who wants to show Mars on their own birthday
writes the date and the body into the address in plain words; anyone who runs a website can embed
Orrery as a window, and the mouse wheel there keeps scrolling the page instead of zooming. A code
review then found what the checks of the individual stages had missed: a link with the word
`constructor` in place of a planet left the screen blank.
[Chronicle](chronik.en.md#veroeffentlichung)

### The Sky from Earth

Why do planets sometimes move backwards across the sky? Seen from outside, the answer is obvious;
seen from Earth, you can see the question. The G key moves the camera to the centre of the Earth, the
planets draw trails, and Mars traces its loop. The first version computed correctly and looked like
very little: in his hands-on check, Jens found sliders with no effect, barely visible planets, and a
dark full Moon. The answer was a principle: directions stay exact, only the rendering is exaggerated,
and every enlargement is announced on screen.

![The Mars loop in the sky view: the red trail of Mars crosses itself.](bilder/entstehung/geozentrisch.jpg)

[Chronicle](chronik.en.md#geozentrisch)

### The Shadow of the Moon

The existing computation was not good enough for eclipses. Jens decided to compute them rather than
play back a ready-made table; NASA's eclipse canon remained the yardstick. The times now match it to
within fractions of a minute. There are 36 eclipses up to 2035 to choose from: in the 22 of the Sun,
the Moon's shadow crosses the Earth; in the 14 of the Moon, the Moon itself darkens.

![The total solar eclipse of 12 August 2026, with the German interface: umbra, central line, and the outlined area of visibility on the Earth.](bilder/entstehung/sonnenfinsternis.jpg)

Here, of all things, the visual check was wrong. It had confirmed the shadow on a grey test Earth
without fill light; with normal settings it was practically invisible. Only when Jens asked about the
shadow did this come to light. [Chronicle](chronik.en.md#finsternisse)

### Reading and Listening

Since 10 October 2026, these pages have followed the light or dark setting of the device, and they
can read themselves aloud using its own voices; no text leaves the computer for this. After the
upload, the colour switch seemed broken in Firefox: the browser was still using the old stylesheet.
Since then, its address has carried a fingerprint of its contents.
[Chronicle](chronik.en.md#doku-seiten)

### Clearing the Stage

The controls had grown over time, to 107 elements in the left column alone. Out of three approaches,
Jens chose "Bühne frei" ("clear the stage") and approved a click-through mock-up before the rebuild.
Now five tools stand at the edge, time sits at the bottom, and the text appears when you select a
body. When idle, the interface covers 6.5% of the picture instead of about a third; no function was
dropped. The Earth gained clouds, city lights, and glinting seas, and anyone opening the page first
sees a camera flight through the solar system.

![The new interface, set to German: tools on the left, timeline at the bottom, the text about the Earth on the right.](bilder/entstehung/buehne-frei.jpg)
![Saturn in the demo, without any interface.](bilder/entstehung/demo-saturn.jpg)

Making things prettier can break them too: the smoothed edges darkened the asteroid belts by almost a
third, which only a brightness measurement revealed. [Chronicle](chronik.en.md#gestaltung)

### Beneath the Moon's Shadow

The shadow on the globe was computed correctly, but Jens did not find it beautiful. So he reversed
his own decision: a solar eclipse now begins on the ground, at the best place on Earth. Within
65 seconds the light turns pale, the diamond ring blazes at the Moon's edge, and then the corona and
the planets stand in a dark sky. The length of totality agrees with NASA's tables to within
0.2 seconds; the hills and the corona are invented. The view from space is still one key press away.

![The diamond ring from the ground, with the German interface: a dazzling point at the Moon's edge, surrounded by the corona.](bilder/entstehung/sonnenfinsternis-diamantring.jpg)
![Totality: the darkened Sun, Jupiter, and Mercury above an orange ring of twilight.](bilder/entstehung/sonnenfinsternis-boden.jpg)

Here too, the first attempt was not accurate enough. With the usual radii of the Sun and the Moon,
totality lasted up to 4.8 seconds too long; only the comparison with NASA revealed it.
[Chronicle](chronik.en.md#sonnenfinsternis-boden)

## 10. Key Figures

As of 25 September 2026:

- **673 commits** over 15 calendar days (11–25 September 2026).
- **5,402 tests** in 127 test files, main chunk 1,557.08 kB (gzip 430.04 kB) — state after the
  domain fix.
- **761 academic publications** in the literature catalogue of the university-level texts, each
  machine-checked against Crossref or arXiv, linked to 91 curated source cards.
- **138 university-level files** (69 German, 69 English) with 318,938 words combined (151,719
  German, 167,219 English).
- **Time range** from 1 January of year 1 to 31 December 9999.
- **Textures** in several tiers (KTX2); the Milky Way map alone in three tiers, from 59,941 bytes
  (1k) through 1,069,543 bytes (2k) to 30,310,600 bytes (8k).

As of 22 December 2026, including the eclipses, the redesign, and the view from the ground:

- **305 further commits** on eleven calendar days, counted up to the acceptance report for the solar
  eclipse from the ground, without merges.
- **6,967 tests** in 194 test files, main chunk 1,713.83 kB (gzip 486.72 kB).
- **763 academic publications** in the literature catalogue and 92 curated source cards.
- **20 cinema scenes** and 36 eclipses from 2026 to 2035.
