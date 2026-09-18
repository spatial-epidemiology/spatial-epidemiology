---
title: "Donut Geomasking for Patient Address Points"
description: "Donut geomasking enforces a minimum and maximum displacement radius so a masked patient address never lands on or beside the true one — with area-correct annulus sampling, a logged seed, and per-point validation."
slug: "donut-geomasking-for-patient-address-points"
type: "article"
breadcrumb: "Donut Geomasking"
datePublished: "2026-07-13"
dateModified: "2026-07-13"
---
# Donut Geomasking for Patient Address Points

This guide, part of [Geographic Masking Techniques](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/geographic-masking-techniques/), solves one specific weakness of naive geomasking: a simple random displacement can leave a masked patient address point *on* the true location or close enough that the household is still obvious. Donut masking fixes it structurally by forbidding any displacement shorter than a minimum radius while still capping it at a maximum, so every point is guaranteed to move a defensible distance.

## Problem Context & Constraints

The intuitive way to mask a point is to add a random offset drawn uniformly from a disc of some radius $R$. It seems safe — the point moves in a random direction by a random amount — but it has a defect that is easy to miss and fatal in a disclosure review. A disc includes its own center, and the probability density of the *distance* from center under a uniform-area draw grows with radius, yet it is still nonzero all the way down to zero. Sample enough points and some receive a displacement of a few metres; a handful land effectively on top of the true address. A half-normal (Gaussian) displacement is worse: its modal distance is exactly zero, so the single most likely outcome is almost no movement at all.

For patient address points this is not a cosmetic flaw. A masked case that sits ten metres from the true residence, in a neighborhood the adversary can already narrow down, re-identifies the patient as surely as no masking at all. The naive method fails because it controls the *distribution* of displacement without enforcing a *floor* on it. What a defensible mask needs is a guaranteed minimum move.

Donut masking supplies exactly that. It draws the displacement distance from an annulus — a ring with inner radius $r_{\min}$ and outer radius $r_{\max}$ — so no point can move less than $r_{\min}$ (the privacy floor) or more than $r_{\max}$ (the utility cap). The direction stays uniform on $[0, 2\pi)$. Three constraints shape a correct implementation:

- **The radius must be area-correct.** Drawing $r$ uniformly on $[r_{\min}, r_{\max}]$ over-concentrates points near the inner edge, because a thin ring at large radius has more area than one at small radius. The displacement must be sampled so points spread evenly across the ring.
- **Distances must be metric.** Displacement in degrees of latitude/longitude is not a fixed distance — it shrinks toward the poles — so $r_{\min}$ and $r_{\max}$ are only meaningful in a projected CRS measured in metres.
- **The run must be reproducible.** A disclosure reviewer has to regenerate the exact masked points, which means a single logged random seed and logged $r_{\min}$/$r_{\max}$, and a stable input order.

The geometry of a single donut displacement makes the guarantee visible: the masked point is confined to the shaded ring, never inside the inner circle.

<svg viewBox="0 0 560 470" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Donut geomasking geometry: a true point at center, an inner forbidden circle of radius r-min, an outer circle of radius r-max, and a masked point placed on the shaded annulus between them" style="width:100%;max-width:560px;display:block;margin:1.5rem auto">
  <title>Donut Displacement Geometry</title>
  <desc>A true patient location sits at the center. An inner circle of radius r-min marks the forbidden zone no masked point may enter. An outer dashed circle of radius r-max caps the displacement. The ring between them is shaded and labelled the allowed band. A displacement vector leaves the center at a uniformly random bearing theta and ends at a masked point lying within the ring. The caption gives the area-correct radius formula, which spreads masked points evenly across the ring and never inside r-min.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="dn-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.7"/>
    </marker>
  </defs>
  <path d="M80,230 a150,150 0 1,0 300,0 a150,150 0 1,0 -300,0 M160,230 a70,70 0 1,0 140,0 a70,70 0 1,0 -140,0 Z" fill-rule="evenodd" fill="currentColor" fill-opacity="0.07"/>
  <circle cx="230" cy="230" r="150" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="6 4" opacity="0.6"/>
  <circle cx="230" cy="230" r="70" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="150" y="128" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">annulus =</text>
  <text x="150" y="142" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">allowed band</text>
  <circle cx="230" cy="230" r="4.5" fill="currentColor"/>
  <text x="176" y="232" text-anchor="end" font-size="10" fill="currentColor" opacity="0.8">true location</text>
  <line x1="230" y1="230" x2="160" y2="230" stroke="currentColor" stroke-width="1.3" opacity="0.7"/>
  <text x="193" y="245" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">r_min</text>
  <line x1="230" y1="230" x2="230" y2="380" stroke="currentColor" stroke-width="1.3" opacity="0.7"/>
  <text x="250" y="322" text-anchor="start" font-size="10" font-weight="700" fill="currentColor">r_max</text>
  <line x1="230" y1="230" x2="308" y2="152" stroke="currentColor" stroke-width="1.8" opacity="0.85" marker-end="url(#dn-arr)"/>
  <path d="M272,230 A42,42 0 0 0 260,200" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <text x="284" y="216" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.8">&#952;</text>
  <circle cx="308" cy="152" r="5" fill="none" stroke="currentColor" stroke-width="1.8"/>
  <text x="320" y="150" text-anchor="start" font-size="10" font-weight="700" fill="currentColor">masked point</text>
  <text x="280" y="415" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.72">bearing &#952; ~ Uniform(0, 2&#960;)</text>
  <text x="280" y="440" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.72">r = &#8730;( U(r_max&#178; &#8722; r_min&#178;) + r_min&#178; ),  U ~ Uniform(0,1)</text>
  <text x="280" y="458" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.6" font-weight="600">Points land uniformly across the ring — never inside r_min, never past r_max</text>
</svg>

The inner radius is the entire point of the method, and its absence is what makes plain
perturbation unsafe rather than merely weaker:

<svg viewBox="0 0 660 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Distribution of displacement distances under uniform perturbation and under donut masking, showing the spike near zero that donut masking removes" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>The Spike Near Zero That Donut Masking Removes</title>
  <desc>Two displacement-distance distributions. Under uniform perturbation within a five-hundred-metre radius, a meaningful share of points land within fifty metres of their true location — for those cases the mask has done nothing. Under donut masking with an inner radius of one hundred and fifty metres, that region is empty by construction and the distribution begins at the inner radius. The area under both curves is the same; only the left tail differs, and the left tail is where re-identification happens.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">The left tail is the whole risk, and donut masking deletes it</text>
  <line x1="80" y1="236" x2="80" y2="54" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="80" y1="236" x2="620" y2="236" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <path d="M80,236 L80,110 L128,124 L192,146 L272,170 L368,192 L480,212 L600,232 L620,236 Z" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.7" opacity="0.7"/>
  <path d="M242,236 L242,120 L300,132 L376,152 L468,178 L560,206 L620,230 L620,236 Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="2.2" opacity="0.9"/>
  <rect x="80" y="54" width="60" height="182" fill="currentColor" fill-opacity="0.07" stroke="none"/>
  <text x="110" y="70" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor">unmasked</text>
  <text x="110" y="83" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor">in practice</text>
  <line x1="242" y1="236" x2="242" y2="100" stroke="currentColor" stroke-width="1.4" opacity="0.6" stroke-dasharray="5 3"/>
  <text x="252" y="96" font-size="9.5" font-weight="700" fill="currentColor">inner radius, 150 m</text>
  <text x="330" y="130" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">donut</text>
  <text x="150" y="160" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.75">uniform</text>
  <text x="80" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">0</text>
  <text x="242" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">150 m</text>
  <text x="440" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">400 m</text>
  <text x="620" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">700 m</text>
  <text x="330" y="276" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">displacement distance</text>
  <text x="330" y="294" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.7">Both distributions have the same median; only one of them has no unmasked cases</text>
</svg>

## Prerequisites

- `python` 3.11
- `geopandas` 0.14.4 (pulls `shapely` 2.0.x, `pyproj` 3.6.x)
- `numpy` 1.26.4

Input state assumed by the code:

- **Case points** as a point `GeoDataFrame` carrying a stable, non-patient `record_key` — never a raw medical record number or name.
- **A projected CRS in metres.** Reproject before masking so $r_{\min}$ and $r_{\max}$ are true metres; align to your jurisdiction's standard as covered in [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/). EPSG:5070 (CONUS Albers) or the local UTM zone are typical.
- **Parameters from configuration**, not literals: `r_min`, `r_max`, and a single integer `seed`.

## Step-by-Step Solution

The sampler below reprojects to an equal-area CRS, draws a uniform bearing and an area-correct annulus radius, applies the offset, and logs the seed and radii — never a true coordinate. The radial draw uses the inverse-CDF for a ring, $r = \sqrt{U\,(r_{\max}^2 - r_{\min}^2) + r_{\min}^2}$ with $U \sim \mathrm{Uniform}(0,1)$, which is the density-correct weighting that spreads points evenly over the annulus.

```python
# Deterministic donut geomasking for patient address points.
# Pinned: geopandas==0.14.4, numpy==1.26.4, shapely==2.0.4, pyproj==3.6.1
import logging
import numpy as np
import geopandas as gpd
from shapely.geometry import Point

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("donut_geomask")

def donut_geomask(cases: gpd.GeoDataFrame, *, seed: int, r_min: float,
                  r_max: float, equal_area_crs: str = "EPSG:5070") -> gpd.GeoDataFrame:
    """Displace each point onto the annulus [r_min, r_max] with a logged seed.

    Returns a GeoDataFrame in equal_area_crs with masked geometry and the
    realized displacement distance per point (for validation), plus an audit
    log line carrying only the seed and radii.
    """
    if r_min <= 0 or r_max <= r_min:
        raise ValueError("Require 0 < r_min < r_max (metres).")
    if cases.crs is None:
        raise ValueError("Input has no CRS; refusing to mask in unknown units.")

    # 1. Project to metres so r_min / r_max are true distances.
    cases = cases.to_crs(equal_area_crs)
    # 2. Stable order => the seeded draw is reproducible.
    cases = cases.sort_values("record_key").reset_index(drop=True)

    rng = np.random.default_rng(seed)         # single, logged source of randomness
    n = len(cases)
    theta = rng.random(n) * 2.0 * np.pi       # uniform bearing
    u = rng.random(n)
    # 3. Area-correct annulus radius: no point closer than r_min, none past r_max.
    r = np.sqrt(u * (r_max**2 - r_min**2) + r_min**2)

    dx, dy = r * np.cos(theta), r * np.sin(theta)
    masked = cases.copy()
    masked["geometry"] = gpd.GeoSeries(
        [Point(x + ox, y + oy)
         for x, y, ox, oy in zip(cases.geometry.x, cases.geometry.y, dx, dy)],
        crs=equal_area_crs,
    )
    masked["displacement_m"] = r              # kept for the r >= r_min assertion

    # 4. Audit record: seed and radii only — never a true coordinate.
    log.info("donut_geomask n=%d seed=%d r_min=%.1f r_max=%.1f "
             "min_move=%.1f max_move=%.1f", n, seed, r_min, r_max,
             float(r.min()), float(r.max()))
    return masked
```

Because the generator is seeded and the input is sorted, a reviewer who re-runs the function with the same `seed`, `r_min`, and `r_max` obtains byte-identical masked coordinates. That single property — reproducibility from a logged seed — is what turns a random operation into an auditable one.

## Validation & Edge Cases

A donut mask is only trustworthy if you *prove* its guarantee held. Three checks catch the failures that matter.

**1. No point moved less than $r_{\min}$.** This is the whole point of the method, so assert it rather than assume it. The realized distances are already stored:

```python
def assert_min_displacement(masked, r_min, tol=1e-6):
    """Hard gate: every point must have moved at least r_min."""
    below = masked.loc[masked["displacement_m"] < r_min - tol]
    if len(below):
        raise AssertionError(
            f"{len(below)} points moved < r_min ({r_min} m) — mask invalid, do not release")
    return True
```

A failure here almost always means the radius was sampled with the wrong formula (uniform on $[r_{\min}, r_{\max}]$ instead of the square-root form), or that masking ran on unprojected degrees so the "metres" were actually tiny angular units.

**2. The displacement distribution matches the annulus.** A correct sampler yields a realized-distance histogram that rises across the ring rather than spiking at $r_{\min}$; a quick moment check flags a mis-weighted draw:

```text
INFO donut_geomask n=4820 seed=20260713 r_min=250.0 r_max=1500.0 min_move=250.4 max_move=1499.1
INFO displacement summary: mean=1007.3 median=1043.0 p05=372.1 p95=1458.6
```

If the mean sits near $r_{\min}$ and the median barely above it, the radius weighting is wrong — the ring is not being filled uniformly and points are piling up next to the forbidden zone.

**3. Coastal and uninhabitable landings.** A uniformly chosen bearing near a shoreline can push a masked point into water or onto unpopulated land, which is both implausible and a subtle disclosure signal (an adversary discards impossible locations, shrinking the candidate set). The fallback is to reject and resample that point against a habitable-land mask, capping the attempts:

```python
from shapely.geometry import Point

def resample_if_uninhabitable(x, y, rng, r_min, r_max, habitable, max_tries=25):
    """Redraw bearing/radius until the point lands on habitable land."""
    for _ in range(max_tries):
        theta = rng.random() * 2.0 * np.pi
        r = np.sqrt(rng.random() * (r_max**2 - r_min**2) + r_min**2)
        cx, cy = x + r * np.cos(theta), y + r * np.sin(theta)
        if habitable.contains(Point(cx, cy)):
            return cx, cy, r
    return cx, cy, r          # exhausted: caller flags for manual review
```

Do not "solve" a coastal point by shrinking $r_{\min}$ for it — that quietly weakens the privacy floor exactly where it is already hard to satisfy. Flag it for review instead.

Displacement must respect the geography it moves through, or it produces records that are both
private and impossible:

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Masked points that have landed in water, outside the reporting county, and on an industrial site, with a constrained resample that keeps them habitable" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Three Places a Masked Point Must Not Land</title>
  <desc>A county boundary with a lake and an industrial zone inside it. Three masked points have landed implausibly: one in the lake, one across the county line, and one on the industrial site. Each is redrawn under a constrained resample that rejects candidate positions outside habitable land and outside the reporting unit, so the released point remains both displaced and plausible. A point that crosses the county line is the most damaging of the three because it corrupts the denominator as well as the location.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">A private point that could not exist is still a data-quality defect</text>
  <path d="M60,58 L470,58 L470,244 L60,244 Z" fill="none" stroke="currentColor" stroke-width="2" opacity="0.7"/>
  <text x="74" y="76" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.8">reporting county</text>
  <path d="M110,150 C150,124 210,132 232,158 C250,180 216,208 174,206 C126,204 96,182 110,150 Z" fill="currentColor" fill-opacity="0.13" stroke="currentColor" stroke-width="1.4" opacity="0.7"/>
  <text x="172" y="180" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">lake</text>
  <rect x="330" y="94" width="110" height="66" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.4" opacity="0.7" stroke-dasharray="4 3"/>
  <text x="385" y="132" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">industrial</text>
  <circle cx="170" cy="176" r="4.5" fill="currentColor" opacity="0.95"/>
  <circle cx="386" cy="126" r="4.5" fill="currentColor" opacity="0.95"/>
  <circle cx="528" cy="150" r="4.5" fill="currentColor" opacity="0.95"/>
  <circle cx="246" cy="118" r="4.5" fill="none" stroke="currentColor" stroke-width="2" opacity="0.9"/>
  <circle cx="300" cy="196" r="4.5" fill="none" stroke="currentColor" stroke-width="2" opacity="0.9"/>
  <circle cx="424" cy="204" r="4.5" fill="none" stroke="currentColor" stroke-width="2" opacity="0.9"/>
  <path fill="none" d="M170,176 L242,122" stroke="currentColor" stroke-width="1.2" opacity="0.55" stroke-dasharray="3 2"/>
  <path fill="none" d="M386,126 L302,192" stroke="currentColor" stroke-width="1.2" opacity="0.55" stroke-dasharray="3 2"/>
  <path fill="none" d="M528,150 L428,200" stroke="currentColor" stroke-width="1.2" opacity="0.55" stroke-dasharray="3 2"/>
  <text x="540" y="126" font-size="9" font-weight="700" fill="currentColor">outside the county</text>
  <text x="540" y="140" font-size="8.5" fill="currentColor" opacity="0.75">wrong denominator too</text>
  <circle cx="510" cy="212" r="4.5" fill="currentColor" opacity="0.95"/>
  <text x="522" y="216" font-size="9" fill="currentColor" opacity="0.8">rejected draw</text>
  <circle cx="510" cy="234" r="4.5" fill="none" stroke="currentColor" stroke-width="2" opacity="0.9"/>
  <text x="522" y="238" font-size="9" fill="currentColor" opacity="0.8">accepted resample</text>
  <text x="350" y="276" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Constrain the resample to habitable land inside the reporting unit, and log the rejection rate</text>
  <text x="350" y="292" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.62">a rejection rate above about 30% means the radius is too large for this geography</text>
</svg>

## Compliance Notes

Three artifacts make a donut-masked release defensible:

- **Seed and radii, never coordinates.** Log the integer `seed`, `r_min`, `r_max`, and the CRS authority string. These regenerate the exact masked points for a reviewer without persisting any true patient location, satisfying minimum-necessary and data-minimization obligations.
- **The realized minimum displacement.** Record `min_move` from the audit line as evidence the $r_{\min}$ floor held for the whole batch — the machine-checked counterpart to the parameter you set.
- **Determinism.** The sorted `record_key` order plus the single seeded generator guarantee an identical re-run, which is the precondition for peer review and interagency handoff.

Enforcing the floor is necessary but not sufficient: a large $r_{\min}$ in a dense downtown still under-protects if the surrounding population is unusual. Confirm the actual privacy guarantee — how many residents are plausibly closer to the mask than the truth — as shown in [Validating Geomasks with Spatial K-Anonymity](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/geographic-masking-techniques/validating-geomasks-with-spatial-k-anonymity/).

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Apply Donut Geomasking to Patient Address Points",
  "description": "Displace patient address points onto an annulus with a guaranteed minimum and maximum radius, using area-correct sampling and a logged seed so the masked release is reproducible and auditable.",
  "step": [
    { "@type": "HowToStep", "name": "Project to metres", "text": "Reproject the case points to an equal-area or local metric CRS so the minimum and maximum radii are true metres, and sort on a stable non-patient key." },
    { "@type": "HowToStep", "name": "Sample the annulus", "text": "Draw a uniform bearing and an area-correct radius r = sqrt(U*(r_max^2 - r_min^2) + r_min^2) from a single seeded generator, then apply the offset." },
    { "@type": "HowToStep", "name": "Assert the floor", "text": "Verify that no point moved less than r_min and that the displacement distribution fills the ring rather than piling up at the inner edge." },
    { "@type": "HowToStep", "name": "Handle uninhabitable landings", "text": "Reject and resample points that fall in water or on unpopulated land against a habitable-land mask, capping attempts and flagging the rest for review." },
    { "@type": "HowToStep", "name": "Log for audit", "text": "Record only the seed, r_min, r_max, CRS, and realized minimum displacement so the masked points regenerate exactly without persisting any true coordinate." }
  ]
}
</script>

## Related Topics

- [Geographic Masking Techniques](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/geographic-masking-techniques/) — the parent guide comparing donut masking with random, Gaussian, and population-adaptive displacement.
- [Validating Geomasks with Spatial K-Anonymity](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/geographic-masking-techniques/validating-geomasks-with-spatial-k-anonymity/) — proving the achieved privacy guarantee the minimum radius alone cannot certify.
- [Privacy-Preserving Spatial Analytics](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/) — where point masking sits among the four disclosure-control method families.
