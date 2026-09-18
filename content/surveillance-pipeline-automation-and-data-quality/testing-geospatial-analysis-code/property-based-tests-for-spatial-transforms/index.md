---
title: "Property-Based Tests for Spatial Transforms"
description: "Generated inputs find the antimeridian, the degenerate polygon and the point exactly on a boundary that hand-written tests miss. Strategies for coordinates and geometries, the invariants worth asserting, and how to read a shrunk failure."
slug: "property-based-tests-for-spatial-transforms"
type: "howto"
breadcrumb: "Property-Based Tests"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Property-Based Tests for Spatial Transforms

This guide, part of [Testing Geospatial Analysis Code](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/testing-geospatial-analysis-code/), shows how to test coordinate and geometry transformations by generating hundreds of inputs and asserting properties, instead of hand-writing a few examples and their expected outputs.

## Problem Context & Constraints

Hand-written tests for spatial code share a blind spot: the author chooses inputs they have thought about. The inputs that break spatial code are the ones nobody thought about — a longitude of exactly 180, a polygon whose two vertices coincide, a point that sits precisely on a tract boundary, a ring with a spike of zero width, a coordinate in the southern hemisphere in a pipeline written in the northern one.

Property-based testing inverts the approach. You describe the *space* of valid inputs and a *property* every output must satisfy, and the framework generates inputs — biased toward edges and extremes — until it finds one that violates the property. When it does, it shrinks that input to the simplest example that still fails, which is usually a far better bug report than the original.

Three constraints shape how to use it for spatial work. **The input strategy must produce valid inputs**, or the test spends its time rejecting garbage; generating random coordinate lists produces mostly invalid polygons. **The property must be genuinely invariant** — something that holds for every valid input, not merely for typical ones. And **tolerances must be explicit**, because floating-point geometry is approximate and an exact-equality property will fail on legitimate rounding.

<svg viewBox="0 0 780 310" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Hand-written test inputs clustered in a typical region compared with generated inputs reaching the edges of the valid space" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Where Hand-Written and Generated Inputs Land</title>
  <desc>Two panels showing the space of valid longitude and latitude. In the hand-written panel, the handful of test inputs cluster in the middle of the continental study area where the author works. In the generated panel, inputs are spread across the whole valid space and are deliberately dense along the edges: the antimeridian, the poles, the equator, the boundaries of the working projection's area of use. The failures in spatial code live at those edges, which is why generation finds them and hand-writing does not.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">The bugs live at the edges, which is exactly where people do not test</text>
  <rect x="30" y="46" width="330" height="200" rx="7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="195" y="68" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Hand-written</text>
  <circle cx="190" cy="140" r="3.4" fill="currentColor"/>
  <circle cx="204" cy="150" r="3.4" fill="currentColor"/>
  <circle cx="182" cy="160" r="3.4" fill="currentColor"/>
  <circle cx="214" cy="136" r="3.4" fill="currentColor"/>
  <circle cx="198" cy="166" r="3.4" fill="currentColor"/>
  <text x="195" y="232" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">five points near home</text>
  <rect x="420" y="46" width="330" height="200" rx="7" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="585" y="68" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Generated</text>
  <circle cx="432" cy="90" r="3" fill="currentColor"/>
  <circle cx="432" cy="140" r="3" fill="currentColor"/>
  <circle cx="432" cy="210" r="3" fill="currentColor"/>
  <circle cx="738" cy="100" r="3" fill="currentColor"/>
  <circle cx="738" cy="170" r="3" fill="currentColor"/>
  <circle cx="738" cy="226" r="3" fill="currentColor"/>
  <circle cx="500" cy="84" r="3" fill="currentColor"/>
  <circle cx="620" cy="84" r="3" fill="currentColor"/>
  <circle cx="560" cy="230" r="3" fill="currentColor"/>
  <circle cx="680" cy="230" r="3" fill="currentColor"/>
  <circle cx="585" cy="146" r="3" fill="currentColor"/>
  <circle cx="530" cy="120" r="3" fill="currentColor" opacity="0.6"/>
  <circle cx="650" cy="180" r="3" fill="currentColor" opacity="0.6"/>
  <line x1="420" y1="146" x2="750" y2="146" stroke="currentColor" stroke-width="1" opacity="0.3" stroke-dasharray="3 3"/>
  <text x="585" y="232" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">dense at the edges and the equator</text>
  <text x="390" y="284" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">The generator is biased toward extremes on purpose</text>
</svg>

## Prerequisites

- `python` 3.11
- `hypothesis` 6.103.1, `pytest` 8.2.2
- `shapely` 2.0.4, `pyproj` 3.6.1, `geopandas` 0.14.4, `numpy` 1.26.4
- The functions under test, importable without touching protected data
- A declared working coordinate reference system and its area of use

## Step-by-Step Solution

Build strategies that generate valid coordinates and valid polygons, then assert invariants for each transformation the pipeline performs.

```python
# Property-based tests for coordinate and geometry transformations.
# Pinned: hypothesis==6.103.1, pytest==8.2.2, shapely==2.0.4, pyproj==3.6.1, numpy==1.26.4
import math

import numpy as np
import pytest
from hypothesis import assume, given, settings, strategies as st
from pyproj import CRS, Transformer
from shapely.geometry import Point, Polygon
from shapely.validation import make_valid

WORK = CRS.from_epsg(5070)
AREA = WORK.area_of_use                      # west, south, east, north in degrees

# --- Strategies ------------------------------------------------------------

lon_in_area = st.floats(min_value=AREA.west, max_value=AREA.east, allow_nan=False)
lat_in_area = st.floats(min_value=AREA.south, max_value=AREA.north, allow_nan=False)


@st.composite
def star_polygon(draw, cx=1_000_000.0, cy=2_000_000.0):
    """Valid simple polygons: vertices at increasing angles, random radii.

    Sorting by angle guarantees a simple (non-self-intersecting) ring, so the
    test spends its budget on valid inputs instead of rejecting garbage.
    """
    n = draw(st.integers(min_value=3, max_value=40))
    angles = sorted(draw(st.lists(st.floats(0, 2 * math.pi, exclude_max=True),
                                  min_size=n, max_size=n, unique=True)))
    radii = draw(st.lists(st.floats(10.0, 50_000.0), min_size=n, max_size=n))
    pts = [(cx + r * math.cos(a), cy + r * math.sin(a)) for a, r in zip(angles, radii)]
    poly = Polygon(pts)
    assume(poly.is_valid and poly.area > 1.0)
    return poly


# --- Invariants --------------------------------------------------------------

@given(lon_in_area, lat_in_area)
@settings(max_examples=800, deadline=None)
def test_round_trip_within_a_centimetre(lon, lat):
    fwd = Transformer.from_crs(4326, WORK, always_xy=True)
    inv = Transformer.from_crs(WORK, 4326, always_xy=True)
    x, y = fwd.transform(lon, lat)
    lon2, lat2 = inv.transform(x, y)
    # About 1e-7 degrees is a centimetre; generous for any epidemiological use.
    assert math.isclose(lon, lon2, abs_tol=1e-7)
    assert math.isclose(lat, lat2, abs_tol=1e-7)


@given(star_polygon(), st.floats(1.0, 5_000.0))
def test_buffer_contains_and_grows(poly, d):
    b = poly.buffer(d)
    assert b.contains(poly.representative_point())
    assert b.area >= poly.area


@given(star_polygon(), star_polygon(cx=1_010_000.0))
def test_intersection_area_bounded(a, b):
    i = a.intersection(b)
    tol = 1e-6 * max(a.area, b.area)
    assert i.area <= a.area + tol and i.area <= b.area + tol


@given(star_polygon())
def test_area_preserved_by_equal_area_projection(poly):
    """Re-projecting through geographic coordinates and back must not change area."""
    to_geo = Transformer.from_crs(WORK, 4326, always_xy=True)
    back = Transformer.from_crs(4326, WORK, always_xy=True)
    xs, ys = poly.exterior.coords.xy
    gx, gy = to_geo.transform(np.asarray(xs), np.asarray(ys))
    rx, ry = back.transform(gx, gy)
    again = Polygon(zip(rx, ry))
    assert math.isclose(again.area, poly.area, rel_tol=1e-6)


@given(star_polygon())
def test_make_valid_is_idempotent(poly):
    once = make_valid(poly)
    twice = make_valid(once)
    assert once.equals(twice)
```

The polygon strategy is the part worth reusing. Generating vertices at sorted angles around a centre guarantees a simple ring, so every generated input is valid and the test budget is spent checking behaviour rather than discarding malformed shapes. Varying the radius per vertex produces concave, spiky and near-degenerate polygons, which is where overlay and buffer code breaks.

The area-preservation test is specific to epidemiology, where equal-area projections are chosen precisely so that rates are comparable across a map. It asserts that sending a polygon out to geographic coordinates and back does not change its area, which catches a wrong axis order, a wrong datum, or a transform silently falling back to a less accurate method.

<svg viewBox="0 0 720 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A failing generated polygon shrunk step by step to a minimal failing example" style="width:100%;max-width:720px;display:block;margin:1.75rem auto">
  <title>Reading a Shrunk Failure</title>
  <desc>A sequence of three polygons from a failing property test. The first is the original generated input, a thirty-one vertex star with irregular radii, on which the buffer containment property failed. The framework removes vertices and simplifies radii while the property still fails, producing an intermediate twelve-vertex shape and finally a four-vertex polygon with one extremely short edge. The minimal example makes the cause obvious: a near-zero-length edge produced a degenerate buffer, which the thirty-one-vertex original concealed.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="360" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">The framework hands you the smallest input that still fails</text>
  <rect x="26" y="46" width="200" height="180" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="126" y="66" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">generated: 31 vertices</text>
  <path d="M126,84 L150,110 L184,104 L166,136 L198,150 L160,160 L170,196 L136,172 L118,206 L102,170 L64,184 L86,148 L54,130 L92,116 L84,84 L112,104 Z" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.4" opacity="0.75"/>
  <line x1="226" y1="136" x2="260" y2="136" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <rect x="260" y="46" width="200" height="180" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="360" y="66" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">shrinking: 12 vertices</text>
  <path d="M360,90 L400,120 L420,170 L372,196 L320,184 L304,140 L330,104 Z" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.4" opacity="0.75"/>
  <line x1="460" y1="136" x2="494" y2="136" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <rect x="494" y="46" width="200" height="180" rx="7" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="594" y="66" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">minimal: 4 vertices</text>
  <path d="M530,190 L660,190 L660,100 L531,189 Z" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.6" opacity="0.85"/>
  <circle cx="530" cy="190" r="6" fill="none" stroke="currentColor" stroke-width="2"/>
  <text x="594" y="214" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">one near-zero edge</text>
  <text x="360" y="258" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">The 31-vertex original hid the cause; the 4-vertex minimum states it</text>
  <text x="360" y="280" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">Save the minimal example as a permanent regression case</text>
</svg>

## Validation & Edge Cases

**Strategies that reject most inputs.** If `assume` discards most generated values, the framework warns and the test is weak. Build the validity into the generator, as the angular strategy does, rather than filtering after the fact.

**Properties that are almost invariant.** "The centroid lies inside the polygon" is false for concave shapes and will fail correctly. Use a representative point when inside-ness is what you mean.

**Tolerances that are too tight.** Floating-point geometry accumulates error. A relative tolerance scaled to the operand size is usually right; an absolute tolerance in metres fails on large polygons and passes wrongly on tiny ones.

**Inputs outside the working projection's area of use.** A projected system is only valid over its area of use, and generating coordinates outside it tests behaviour nobody should rely on. Constrain the strategy to the area of use and test out-of-area handling separately, as an explicit rejection.

**Invariants for the analysis layer, not only geometry.** The same approach applies above the
geometry library. A spatial weights builder should produce a symmetric matrix for contiguity on any
generated tessellation; a rate calculation should return the same answer when every numerator and
denominator is multiplied by the same constant only if it is a ratio, and a different answer if it
applies a small-number adjustment; an aggregation to a coarser level should never produce a total
different from the sum of its parts. Each of these is a one-line property that checks a piece of
epidemiological logic against every input the generator can think of.

**Slow properties that time out.** Overlay-heavy properties on complex generated polygons can take
seconds per example. Disable the per-example deadline for those tests, reduce the example count, and
move them to a nightly suite rather than letting a timeout masquerade as a failure on every commit.

**Nondeterminism in the code under test.** A property that fails intermittently is often exposing an
unseeded random component or an unstable sort inside the function. That is a real defect worth
fixing, not a flaky test to be retried until it passes.

**Found failures that are not regressions yet.** When the framework finds a failure, save the shrunk example as an explicit test case. Otherwise the database of found examples is the only record, and it lives on one machine.

```text
Falsifying example: test_buffer_contains_and_grows(
    poly=<POLYGON ((1000010 2000000, 1000030 2000000, 1000030 2000020, 1000010.000001 2000000))>,
    d=1.0,
)
```

The tolerance question in that list is concrete: a fixed absolute tolerance is simultaneously too tight for large polygons and too loose for small ones:

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Absolute and relative tolerances compared across polygon sizes" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Scale the Tolerance to the Operand</title>
  <desc>Accumulated floating-point error in a computed area plotted against polygon area, rising in proportion to size. A fixed absolute tolerance is a horizontal line: above it on the right, large polygons fail tests despite being correct, and far below it on the left, tiny polygons pass tests even when their computed area is wrong by more than itself. A relative tolerance scales with area and sits just above the error curve across the whole range.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">A fixed tolerance fails big shapes and forgives small ones</text>
  <line x1="90" y1="224" x2="90" y2="50" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="90" y1="224" x2="650" y2="224" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <path d="M90,220 L250,196 L410,150 L570,92 L645,64" fill="none" stroke="currentColor" stroke-width="2.6" opacity="0.95"/>
  <text x="560" y="84" text-anchor="end" font-size="9.5" font-weight="700" fill="currentColor">floating-point error</text>
  <line x1="90" y1="160" x2="650" y2="160" stroke="currentColor" stroke-width="2" opacity="0.6" stroke-dasharray="6 4"/>
  <text x="120" y="152" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.8">fixed absolute tolerance</text>
  <path d="M90,214 L250,188 L410,140 L570,80 L645,52" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.7" stroke-dasharray="3 3"/>
  <text x="410" y="128" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">relative tolerance</text>
  <text x="200" y="212" font-size="9" fill="currentColor" opacity="0.8">small: wrongly passes</text>
  <text x="600" y="186" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">large: wrongly fails</text>
  <text x="370" y="244" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">polygon area</text>
  <text x="74" y="137" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75" transform="rotate(-90 74 137)">area error</text>
</svg>

## Compliance Notes

Property-based tests are code-quality controls rather than disclosure controls, but they carry one compliance obligation: they must never generate or embed real addresses or case locations. Generated coordinates within the study area are synthetic by construction; a test that loads a sample of real points to "make it realistic" has put a fragment of the case file into the repository and into continuous integration logs.

Record the strategies, the number of examples per test, the tolerances and the pinned library versions in the test configuration, so a reviewer assessing the pipeline's validation can see exactly what was checked and how strictly. Store every shrunk failing example as a named regression test, which turns a transient discovery into a permanent part of the evidence that the method was validated.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Write Property-Based Tests for Spatial Transformations",
  "description": "Generate valid coordinates and polygons biased toward edge cases, assert invariants that must hold for every input, and preserve each shrunk failure as a regression case.",
  "step": [
    { "@type": "HowToStep", "name": "Bound the coordinate space", "text": "Generate coordinates within the working projection's area of use so tests exercise behaviour the pipeline relies on." },
    { "@type": "HowToStep", "name": "Generate valid geometry by construction", "text": "Build polygons from vertices at sorted angles with varied radii so every input is a simple valid ring rather than filtering invalid shapes." },
    { "@type": "HowToStep", "name": "Assert genuine invariants", "text": "Test properties that hold for all valid inputs, such as round-trip accuracy, buffer containment, bounded intersection area and area preservation under equal-area projection." },
    { "@type": "HowToStep", "name": "Use scaled tolerances", "text": "Express tolerances relative to operand size where appropriate, since fixed absolute tolerances fail on large shapes and pass wrongly on small ones." },
    { "@type": "HowToStep", "name": "Read the shrunk example", "text": "When a property fails, examine the minimal input the framework produces, which usually states the cause directly." },
    { "@type": "HowToStep", "name": "Promote failures to regressions", "text": "Save each shrunk failing input as a named explicit test so the discovery is permanent rather than stored in one machine's example database." }
  ]
}
</script>

## Related Topics

- [Testing Geospatial Analysis Code](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/testing-geospatial-analysis-code/) — the parent guide and the other test layers.
- [How to Align WGS84 and UTM for County Health Data](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/how-to-align-wgs84-and-utm-for-county-health-data/) — the transformations these round-trip tests protect.
- [Making a Spatial Pipeline Idempotent and Restartable](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/orchestrating-spatial-surveillance-pipelines/making-a-spatial-pipeline-idempotent-and-restartable/) — the order-dependence that generated inputs also expose.
