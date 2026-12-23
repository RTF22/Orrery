# Scene: The tilted orbit of Iapetus

The camera orbits [Saturn](objekt:saturn) itself, not [Iapetus](objekt:iapetus) – only a
planet-centred view at this distance shows how strongly its orbit is tilted against
Saturn's equator and [rings](thema:ringe). Unlike [Saturn's rings edge-on](szene:saturn-ringkante),
where five moons sweep back and forth near the ring plane, Iapetus is the outlier: far out,
clearly tilted, and in this scene visible only as an orbital line, never as a disc.

## What the view shows

The `orbit` path type keeps the camera on a sphere around Saturn's centre: radius
40 rendered Saturn radii ($R_\mathrm{p} = 58\,232\,\mathrm{km}$) times the draw factor,
without a `lookAtId` – the camera looks at Saturn, not at Iapetus. At draw factors
0.8/1.0/1.5 it stands $1\,863\,424\,\mathrm{km}$/$2\,329\,280\,\mathrm{km}$/
$3\,493\,920\,\mathrm{km}$ away; Saturn's angular diameter $2\arcsin(R_\mathrm{p}/R)$ shrinks
from 3.58° to 1.91°, the ring (outer edge $136\,780\,\mathrm{km}$) from 8.42° to 4.49°.
The azimuth counts from the momentary direction Saturn→Sun (`azimutBezug: 'sonne'`, spread
±20°, rate 1°/s over 30 s), the elevation from the ecliptic, fixed per draw between 30° and
60° (base 45°, additive ±15°).

The ring's opening angle follows the same formula as in [Saturn's rings
edge-on](szene:saturn-ringkante): $B=\arcsin(|\hat d \cdot \hat n|)$ with Saturn's pole $\hat n$
(`poleVector`, 40.589°/83.537°) and the view direction $\hat d$. Because the camera follows the Sun,
$B$ depends on the date. At J2000 the Sun as seen from Saturn stands at azimuth 225.58°; elevation
30°/45°/60° then gives $B=5.94^\circ/20.38^\circ/34.70^\circ$, an apparent ring axis ratio
$\sin B = 0.10/0.35/0.57$. On 22 December 2026, at the start of the scene at azimuth 193.69°, it is
$B=15.94^\circ/29.21^\circ/41.92^\circ$ and $\sin B = 0.27/0.49/0.67$ – open enough to clearly
separate ring and globe; with the drift the ring closes to 0.10/0.34/0.57 by the end of the scene.
The ring appears flattest at camera azimuth 259.5°, opposite the direction of Saturn's pole: at
elevation 30° only an axis ratio of 0.03 remains there. The same calculation, applied to the normal
of Iapetus' own orbital plane instead of Saturn's pole, gives
$B=12.80^\circ/27.80^\circ/42.79^\circ$ for the same three elevations at J2000 and an axis ratio of
0.22/0.47/0.68, and on 22 December 2026 $B=16.49^\circ/31.21^\circ/45.84^\circ$ and 0.28/0.52/0.72.
It does not drop below 0.22 at any azimuth: the orbital ellipse, tilted 15.47° against Saturn's
equator, thus appears as a clear ellipse throughout the elevation range, never as a line.

Because the camera's distance from Saturn (40 $R_\mathrm{p}$) is smaller than Iapetus' own orbital
radius (about 61 $R_\mathrm{p}$), this axis-ratio calculation only describes the ellipse's
orientation, not its full visibility: an actual cone test along the camera basis (half field of view
25° vertical, about 39.7° horizontal at 16:9) shows that in the base setting (azimuth of the Sun,
elevation 45°, factor 1) 25 of 72 sample points of the momentary orbital ellipse lie within the
frame at the start of the scene, at J2000 as well as on 22 December 2026; across the full spread of
draw parameters this ranges from 4 to 32 of 72 (about 6 to 44 %) on both dates – the rest lies
behind the camera or outside the field of view. What remains visible is a clearly curved arc of
varying length near Saturn, never the complete, closed ellipse; this is genuine perspective, not a
simplified orthographic projection. When the Sun as seen from Saturn stands at azimuth about 50°,
next around 2044, the camera looks so steeply onto the orbital plane that in the base setting the
orbital line lies entirely outside the frame at the start of the scene; only towards the end does
the drift bring a short piece into view.

Iapetus itself stays inconspicuous: its own apparent radius reaches at most about 1 pixel
over the scene's 90 simulated days (30 s at 3 days/s, orbital period 79.331 days, about
1.13 orbits) and the full spread of draw parameters (screen height 1080 px, field of view
50°) – far below `LABEL_MIN_PIXEL_MOND` (8 pixels, `render/labels.ts`) and also below the
marker threshold (3 pixels, checked at J2000 and from 22 December 2026 over 6516 time/camera
combinations each on a 0.5-day grid): no label, barely a dot, only the orbital line shows it.
Of the other moons, [Rhea](objekt:rhea) (9.05 $R_\mathrm{p}$), [Dione](objekt:dione)
(6.49), [Tethys](objekt:tethys) (5.07), Enceladus (4.09) and Mimas (3.19) stay fully
within the frame on every draw, because their orbital radii lie well within half the frame
width even at the closest camera distance; [Titan](objekt:titan) (20.98 $R_\mathrm{p}$)
sits close to the frame edge and partly leaves the picture, above all at a small draw factor; in
the base setting its orbit lies entirely within the frame at J2000, and with 61 of 72 sample
points on 22 December 2026.

## Background

Saturn's Laplace radius lies at $48.4\,R_\mathrm{p}$
([Orbital elements](thema:bahnelemente)); beyond it the Sun dominates precession more than
Saturn's equatorial bulge, and the plane about which an orbit precesses tips from Saturn's
equator towards its own orbital plane. By the mean orbital elements Iapetus orbits at
$59\,R_\mathrm{p}$, well beyond this threshold ([Tremaine et al. 2009](literatur:tremaine-2009))
– the osculating value actually used in the model, about 61 $R_\mathrm{p}$, lies in the same
order of magnitude. Its Laplace plane is therefore only 14.8° from Saturn's equator, and its
actual orbit a further 7.6° from that plane
([Planetary Satellite Mean Elements](quelle:jpl-satelliten-bahnen); Tremaine et al. 2009
themselves give 7.5° for the orbit's inclination to the Laplace surface); measured directly
against Saturn's equator this comes to 15.47° – the largest inclination among the classical
Saturnian moons.

Giovanni Domenico Cassini discovered Iapetus on 25 October 1671 and already noticed then
that it was easy to see only west of Saturn, and barely visible east of it. From this
asymmetry he correctly concluded that one hemisphere of the moon was much darker than the
other ([Iapetus at NASA Science](quelle:nasa-iapetus)). Only the single close Cassini flyby on
10 September 2007, at an altitude of $1644\,\mathrm{km}$
([Cassini flyby of Iapetus](quelle:nasa-iapetus-vorbeiflug)), resolved the anomaly at
close range: the darker leading hemisphere is markedly redder than the bright trailing one
([Denk et al. 2010](literatur:denk-2010)), and the transition between the two albedo
regions shows a strikingly sharp, complex shape – best explained by primordial dark material,
captured from the Phoebe ring, on the leading hemisphere, amplified by a thermal feedback
([Spencer and Denk 2010](literatur:spencer-2010)) – details on origin and equatorial ridge
are in [Iapetus](objekt:iapetus).

## Model limitations

- **Sphere without flattening:** `radiusKm` is a single scalar; Iapetus' real equatorial
  ridge (up to 20 km high) would be invisible at this camera distance anyway.
- **Fixed node precession about Saturn's pole instead of the Laplace pole:** deviation
  from Horizons is 0.71° by 2050 and 1.11° by 2076
  ([Orbital elements](thema:bahnelemente)).
- **Ring as a disc without thickness**, Saturn and Iapetus as spheres without real
  flattening.
- **Single-colour albedo 0.275:** the real two-tone surface (0.05 versus 0.5) shows only
  in the texture, not in the exposure value.
- **Time-lapse:** the rate is preset to 3 days per second and applies from the first frame of the
  scene; the "Pace of time" slider changes it by a factor of 1/8 to 8.
- **Solar reference in azimuth only:** as in [Enceladus in brilliant light](szene:enceladus-hell),
  only the camera's azimuth follows the Sun, while the elevation counts from the ecliptic.
  Saturn's mean motion ($1222.49362201^\circ$ per century, `LDot`) equals $12.22^\circ$ per year;
  the camera's position moves by this amount from year to year, and with it the view of ring and
  orbit, closing full circle after $29.45$ years (one Saturn year). Over the scene's 90 days this
  amounts to about 3°, on top of the camera drift of 30°.
- **Ring shadow, season:** the Sun stands at only about −7.5° above Saturn's ring plane
  on the reference date (22 September 2026) ([Rings](thema:ringe)), close to equinox; the
  ring therefore casts only a narrow shadow band near Saturn's equator, barely noticeable
  at this camera distance. Further simplifications:
  [Model limitations](thema:modell).

*As of December 2026*
