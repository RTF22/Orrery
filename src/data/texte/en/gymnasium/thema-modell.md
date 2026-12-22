# Limits of the model

The simulation computes the orbits from Kepler's laws: every body moves on an
ellipse around its parent body, described by six [orbital elements](thema:bahnelemente)
that change slowly with time. This approximation is deliberate and has known limits. Only for the Earth (its centre,
at most 300 km off against JPL Horizons) and the Moon does it use more accurate
series expansions that include perturbations (VSOP87, Meeus, chapter 47); their drawn
orbits are mean ellipses.

- **No perturbations:** In reality the planets pull on each other; here only the Sun
  pulls. The elements contain the mean effect of the perturbations as linear rates,
  not the short-period variations.
- **Sun at the origin:** The simulation fixes the Sun at the origin. In reality the Sun
  and the planets orbit their common centre of mass, which Jupiter above all shifts to
  just outside the solar surface. The planetary orbits are computed heliocentrically.
- **Accuracy window 1800 to 2050:** Only within this period are the elements
  reliable; Earth and Moon are checked against JPL there. Outside it the error grows and the data block shows a warning.
- **Axes:** The rotation axes are fixed in space, only the Earth's axis follows
  precession (once around the ecliptic pole in about 26,000 years). Nutation and polar
  motion are missing.
- **Unmeasured axes:** For [Eris](objekt:eris) and [Makemake](objekt:makemake) the
  direction of the rotation axis is unknown; the simulation sets it perpendicular to the
  orbit, and the data block then shows an axial tilt of 0°. The poles of
  [Triton](objekt:triton) and [Miranda](objekt:miranda) are stored without their periodic
  variations, so their axial tilts in the data block are not reliable. The pole of
  [Haumea](objekt:haumea) is inferred only from light curves and is ambiguous; the
  simulation adopts one of two solutions.
- **Moons on a simplified plane:** Many lunar orbits refer to the equatorial plane of
  their planet (for close moons practically the Laplace plane), not to the exact motion
  of their orbital poles.
- **Parent bodies at rest:** Here moons orbit the centre of their planet or dwarf planet,
  which does not itself swing around the common centre of mass. Usually this point lies
  inside the larger body. For [Pluto](objekt:pluto) and [Charon](objekt:charon) it lies
  about 900 km above Pluto's surface; Pluto should therefore trace a circle with a radius
  of about 2,100 km every 6.4 days, which the simulation leaves out.
- **Time and eclipses:** The clock shows UTC; it computes the orbits in the
  uniform time scale TT (Terrestrial Time; difference in 2026 about 69 s, the model uses 75.5 s). Eclipses
  match the NASA catalogue to about a quarter of a minute.
- **Designed picture:** The glow around the [Earth](objekt:earth), [Venus](objekt:venus),
  [Mars](objekt:mars) and [Titan](objekt:titan), the clouds and city lights of the Earth and
  the slight brightening of the night sides are designed, not computed. The clouds do not show
  the weather of the day; refraction and twilight colours are missing.

Sources: [JPL Approximate Positions](quelle:jpl-approx-pos) for the orbital
elements, [NSSDC Fact Sheets](quelle:nssdc-factsheets) for the key figures,
[IAU report](quelle:iau-rotation) for the rotation axes.
