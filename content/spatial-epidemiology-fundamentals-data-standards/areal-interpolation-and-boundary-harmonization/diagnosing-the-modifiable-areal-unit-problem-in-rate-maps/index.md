---
title: "Diagnosing the Modifiable Areal Unit Problem in Rate Maps"
description: "How to measure the scale and zoning effects that make a rate map depend on the units it was drawn on, and how to report a finding that survives the choice."
slug: "diagnosing-the-modifiable-areal-unit-problem-in-rate-maps"
type: "article"
breadcrumb: "Modifiable Areal Unit Problem"
datePublished: "2026-08-09"
dateModified: "2026-08-09"
---
# Diagnosing the Modifiable Areal Unit Problem in Rate Maps

The same cases, aggregated to different units, produce different maps, different correlations and different clusters. That is not a defect to be eliminated — there is no correct unit — but it is a property that has to be measured rather than assumed away. This guide, part of [Areal Interpolation & Boundary Harmonization](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/areal-interpolation-and-boundary-harmonization/), sets out a practical diagnostic and a reporting standard for findings that depend on it.

## Problem Context & Constraints

The problem has two separable parts. The **scale effect** is what happens when the units get bigger: correlations between variables generally strengthen, variance falls, and extremes disappear. The **zoning effect** is what happens when units of the same size are drawn differently: the same cases fall into different groupings and the statistics move again, sometimes as much as under a scale change.

Both matter for surveillance because the unit is almost never chosen for analytic reasons. Tracts exist for census enumeration, ZIPs for mail delivery, counties for administration, and none of them was drawn around disease transmission. A cluster detected on tracts is a statement about tract-shaped excesses, and a reader will hear it as a statement about places.

The constraint that makes the diagnostic tractable is that, given point-level data, alternative aggregations can be constructed cheaply. Where only aggregated data exists, the diagnostic is much weaker and the honest response is to report at the received scale rather than to interpolate to a finer one and pretend the problem has gone away.

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The same case points aggregated three ways, producing three different maximum rates and three different hotspot locations" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>One Point Pattern, Three Aggregations, Three Findings</title>
  <desc>The same scatter of case points aggregated onto a fine grid, a coarse grid, and a coarse grid offset by half a cell. The fine grid shows a maximum cell rate of 214 per 100,000 in the upper right. The coarse grid shows a maximum of 96 in the centre right. The offset coarse grid, with cells of identical size, shows a maximum of 143 in a different cell again. Scale changes the magnitude; zoning changes the location.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Scale changes the magnitude; zoning changes the location</text>
  <text x="120" y="54" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">fine grid</text>
  <text x="350" y="54" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">coarse grid</text>
  <text x="580" y="54" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">coarse, offset half a cell</text>
  <rect x="40" y="64" width="40" height="40" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="80" y="64" width="40" height="40" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="120" y="64" width="40" height="40" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="160" y="64" width="40" height="40" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="40" y="104" width="40" height="40" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="80" y="104" width="40" height="40" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="120" y="104" width="40" height="40" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="160" y="104" width="40" height="40" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="40" y="144" width="40" height="40" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="80" y="144" width="40" height="40" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="120" y="144" width="40" height="40" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="160" y="144" width="40" height="40" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="40" y="184" width="40" height="40" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="80" y="184" width="40" height="40" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="120" y="184" width="40" height="40" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="160" y="184" width="40" height="40" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="270" y="64" width="80" height="80" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1" opacity="0.6"/><rect x="350" y="64" width="80" height="80" fill="currentColor" fill-opacity="0.38" stroke="currentColor" stroke-width="1" opacity="0.6"/>
  <rect x="270" y="144" width="80" height="80" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1" opacity="0.6"/><rect x="350" y="144" width="80" height="80" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1" opacity="0.6"/>
  <rect x="500" y="64" width="80" height="80" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1" opacity="0.6"/><rect x="580" y="64" width="80" height="80" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1" opacity="0.6"/>
  <rect x="500" y="144" width="80" height="80" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="1.4" opacity="0.75"/><rect x="580" y="144" width="80" height="80" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1" opacity="0.6"/>
  <text x="120" y="246" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">max 214 / 100k</text>
  <text x="350" y="246" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">max 96 / 100k</text>
  <text x="580" y="246" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">max 143 / 100k</text>
  <text x="120" y="262" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">upper right</text>
  <text x="350" y="262" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">upper right</text>
  <text x="580" y="262" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">lower left</text>
  <text x="350" y="288" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Panels two and three have identical cell sizes and disagree about where the excess is</text>
</svg>

## Prerequisites

- Point-level case locations, or the finest aggregation available
- A population denominator at the same or finer resolution
- `python` 3.11, `geopandas` 1.0.1, `numpy` 1.26.4, `libpysal` 4.12.1
- A metric CRS, since the diagnostic constructs grids of stated size

## Step-by-Step Solution

The diagnostic constructs a family of aggregations and reports how far the finding moves across them.

```python
# Measure scale and zoning sensitivity of an areal rate statistic.
# Pinned: geopandas==1.0.1, numpy==1.26.4, pandas==2.2.2, shapely==2.0.6
import logging
import numpy as np
import pandas as pd
import geopandas as gpd
from shapely.geometry import box

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("maup.diagnostic")


def make_grid(bounds, cell: float, dx: float = 0.0, dy: float = 0.0, crs=None):
    """Regular grid of `cell`-sized squares, offset by (dx, dy).

    The offset is what separates the zoning effect from the scale effect: two
    grids with the same `cell` and different offsets differ only in zoning."""
    minx, miny, maxx, maxy = bounds
    xs = np.arange(minx - cell + dx, maxx + cell, cell)
    ys = np.arange(miny - cell + dy, maxy + cell, cell)
    cells = [box(x, y, x + cell, y + cell) for x in xs for y in ys]
    return gpd.GeoDataFrame({"cell_id": range(len(cells))}, geometry=cells, crs=crs)


def rate_on_grid(points: gpd.GeoDataFrame, pop: gpd.GeoDataFrame,
                 grid: gpd.GeoDataFrame, pop_col: str = "pop") -> pd.Series:
    """Cases per 100,000 in each grid cell, cells with no population dropped."""
    p = gpd.sjoin(points, grid, how="inner", predicate="within")
    cases = p.groupby("cell_id").size()
    d = pop.copy()
    d["geometry"] = d.geometry.representative_point()
    d = gpd.sjoin(d, grid, how="inner", predicate="within")
    denom = d.groupby("cell_id")[pop_col].sum()
    joined = pd.concat([cases.rename("cases"), denom.rename("pop")], axis=1).fillna(0)
    joined = joined[joined["pop"] > 0]
    return 1e5 * joined["cases"] / joined["pop"]


def maup_sensitivity(points, pop, cells=(1000, 2000, 4000, 8000),
                     offsets=4, pop_col="pop", seed=42) -> pd.DataFrame:
    """Max rate and its location across a family of scales and zonings."""
    rng = np.random.default_rng(seed)
    bounds, crs = points.total_bounds, points.crs
    rows = []
    for cell in cells:
        for k in range(offsets):
            dx, dy = (0.0, 0.0) if k == 0 else tuple(rng.uniform(0, cell, 2))
            g = make_grid(bounds, cell, dx, dy, crs=crs)
            r = rate_on_grid(points, pop, g, pop_col)
            if r.empty:
                continue
            rows.append({"cell_m": cell, "offset": k, "n_cells": len(r),
                         "max_rate": float(r.max()), "cv": float(r.std() / r.mean()),
                         "argmax_cell": int(r.idxmax())})
    out = pd.DataFrame(rows)
    for cell, g in out.groupby("cell_m"):
        spread = g["max_rate"].max() - g["max_rate"].min()
        log.info("cell %5d m: max rate %.0f-%.0f (zoning spread %.0f), CV %.2f-%.2f",
                 cell, g["max_rate"].min(), g["max_rate"].max(), spread,
                 g["cv"].min(), g["cv"].max())
    return out
```

Read the output two ways. Down the `cell_m` column is the scale effect: maximum rate and coefficient of variation both fall as cells grow, and the rate at which they fall says how concentrated the underlying pattern is. Within a `cell_m` group is the zoning effect: the spread of `max_rate` across offsets of identical size is the amount of the headline figure that is an artefact of where the lines happen to fall.

## Validation & Edge Cases

**1. Report the zoning spread as an interval, not a footnote.** If a tract-level analysis reports a maximum rate of 214 per 100,000 and the zoning diagnostic shows a spread of 96 to 214 across equivalent aggregations, the honest headline is the interval:

```text
INFO cell  1000 m: max rate 186-241 (zoning spread 55), CV 1.31-1.48
INFO cell  2000 m: max rate 118-163 (zoning spread 45), CV 0.94-1.09
INFO cell  4000 m: max rate  81-112 (zoning spread 31), CV 0.66-0.78
INFO cell  8000 m: max rate  54- 71 (zoning spread 17), CV 0.41-0.49
```

**2. Check whether the location is stable even when the magnitude is not.** A finding that survives MAUP is one where the *same place* is extreme across scales and zonings, even though its rate changes. Track `argmax_cell` back to a coordinate and measure how far the maximum moves; if it stays within one cell width, the location is robust and the magnitude is not, which is a perfectly reportable result.

**3. Do not use the diagnostic to select a unit.** Choosing the aggregation that produces the strongest signal is the failure mode this whole area of statistics is famous for. The unit is chosen in advance from the exposure's plausible scale and the denominator's availability, and the diagnostic reports the consequence.

**4. Population-weight the grid, not just the cases.** A grid cell in open country can have a handful of cases and almost no population, producing an enormous rate that is pure small-number noise. Apply a minimum-denominator rule before taking maxima, and state it — this is the same instability that motivates the smoothing methods in [Bayesian Disease Mapping & Rate Smoothing](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/bayesian-disease-mapping-and-rate-smoothing/).

<svg viewBox="0 0 660 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Maximum observed rate falling as aggregation cell size grows, with the zoning spread at each scale shown as a vertical range" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>Scale Effect With the Zoning Spread at Each Scale</title>
  <desc>Maximum observed rate against aggregation cell size, from one kilometre to eight kilometres. The central line falls from about 214 to about 62 as cells grow. At each scale a vertical bar shows the spread across four different grid offsets of identical cell size: 55 units of spread at one kilometre, narrowing to 17 at eight kilometres. The scale effect dominates but the zoning spread at the finest scale is a quarter of the headline value.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Both effects, on one chart</text>
  <rect x="89" y="52" width="1.6" height="184" fill="currentColor" opacity="0.55"/>
  <rect x="90" y="235" width="530" height="1.6" fill="currentColor" opacity="0.55"/>
  <text x="80" y="240" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">0</text>
  <text x="80" y="150" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">130</text>
  <text x="80" y="60" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">260</text>
  <text x="48" y="146" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor" transform="rotate(-90 48 146)">max rate</text>
  <rect x="146" y="68" width="8" height="38" rx="3" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.2" opacity="0.8"/>
  <rect x="276" y="122" width="8" height="31" rx="3" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.2" opacity="0.8"/>
  <rect x="406" y="157" width="8" height="22" rx="3" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.2" opacity="0.8"/>
  <rect x="536" y="186" width="8" height="12" rx="3" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.2" opacity="0.8"/>
  <path d="M150,87 L280,138 L410,168 L540,192" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.9"/>
  <circle cx="150" cy="87" r="5" fill="currentColor" opacity="0.95"/>
  <circle cx="280" cy="138" r="5" fill="currentColor" opacity="0.95"/>
  <circle cx="410" cy="168" r="5" fill="currentColor" opacity="0.95"/>
  <circle cx="540" cy="192" r="5" fill="currentColor" opacity="0.95"/>
  <text x="164" y="74" font-size="9" font-weight="700" fill="currentColor">zoning spread 55</text>
  <text x="554" y="188" font-size="9" font-weight="700" fill="currentColor">spread 17</text>
  <text x="150" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">1 km</text>
  <text x="280" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">2 km</text>
  <text x="410" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">4 km</text>
  <text x="540" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">8 km</text>
  <text x="330" y="276" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">aggregation cell size</text>
  <text x="330" y="294" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.68">A headline rate quoted without its zoning bar is a point estimate of an interval</text>
</svg>

**5. Repeat the diagnostic on the administrative units actually used.** Grids are convenient for the sensitivity family but nobody publishes on them. Where possible, include the real alternatives — block groups, tracts, ZCTAs, counties — as additional rows, since those are the aggregations a reader might have chosen instead.

**6. Include the administrative units in the family, not just grids.** Grids are convenient for a
controlled sweep, but readers compare against tracts, ZCTAs and counties because those are what
other publications use. Adding them as extra rows shows how the finding behaves on the aggregations
somebody else will reach for.

The scale effect reaches beyond maps and into every correlation computed on areal data, which is where it does the most damage:

<svg viewBox="0 0 660 250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The correlation between a deprivation index and a disease rate, computed on the same underlying data at four aggregation levels. At block-group level it is 0.31, at tract level 0.4" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>Correlation Between Two Variables at Four Aggregations</title>
  <desc>The correlation between a deprivation index and a disease rate, computed on the same underlying data at four aggregation levels. At block-group level it is 0.31, at tract level 0.44, at ZCTA level 0.58 and at county level 0.79. The relationship is identical throughout; only the aggregation changed. A correlation quoted without its unit is not a finding.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">One relationship, four correlations</text>
  <rect x="69" y="46" width="1.6" height="164" fill="currentColor" opacity="0.55"/>
  <rect x="70" y="209" width="540" height="1.6" fill="currentColor" opacity="0.55"/>
  <text x="60" y="214" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">0</text>
  <text x="60" y="132" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">0.5</text>
  <text x="60" y="52" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">1.0</text>
  <rect x="110" y="158" width="70" height="51" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.1" opacity="0.8"/>
  <text x="145" y="151" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">0.31</text>
  <text x="145" y="228" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">block group</text>
  <rect x="240" y="137" width="70" height="72" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.1" opacity="0.8"/>
  <text x="275" y="130" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">0.44</text>
  <text x="275" y="228" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">tract</text>
  <rect x="370" y="114" width="70" height="95" fill="currentColor" fill-opacity="0.34" stroke="currentColor" stroke-width="1.2" opacity="0.85"/>
  <text x="405" y="107" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">0.58</text>
  <text x="405" y="228" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">ZCTA</text>
  <rect x="500" y="80" width="70" height="129" fill="currentColor" fill-opacity="0.42" stroke="currentColor" stroke-width="1.3" opacity="0.9"/>
  <text x="535" y="73" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">0.79</text>
  <text x="535" y="228" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">county</text>
  <text x="330" y="244" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">A correlation quoted without its aggregation unit is not a finding</text>
</svg>

## Compliance Notes

- **Publish the zoning spread with the headline figure.** It is the honest uncertainty attached to a number that is otherwise reported as exact, and omitting it overstates precision in exactly the way the map's appearance already encourages.
- **Record the unit choice and its justification before the analysis runs.** A unit selected after seeing the diagnostic is a selected result, and the run log should show the order.
- **Do not interpolate to a finer unit to escape the problem.** Splitting a coarse count across fine units produces a fine-looking map with no additional information and a MAUP profile that is now dominated by the interpolation assumption rather than by the data.
- **State the minimum-denominator rule** applied before taking maxima, since the headline figure depends on it as much as on the unit.

## Related Topics

- [Areal Interpolation & Boundary Harmonization](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/areal-interpolation-and-boundary-harmonization/) — the parent guide, and the source of the temptation this one warns against.
- [Spatial Weights Matrix Construction for Public Health Surveillance](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-weights-matrix-construction/) — the next decision, which inherits whatever unit this one settles on.
- [K-Function & Point Pattern Analysis](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/k-function-point-pattern-analysis/) — the family of methods that sidesteps MAUP entirely by never aggregating.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Diagnose the modifiable areal unit problem in a rate map",
  "description": "Construct a family of aggregations at several scales and zonings, measure how far the headline statistic moves across them, and report the finding as an interval rather than a point.",
  "step": [
    { "@type": "HowToStep", "name": "Build a grid family", "text": "Generate regular grids at several cell sizes, and several random offsets at each size, so the scale effect and the zoning effect can be separated." },
    { "@type": "HowToStep", "name": "Compute the rate on each aggregation", "text": "Join cases and population to each grid, drop cells with no population, and record the maximum rate, its location and the coefficient of variation." },
    { "@type": "HowToStep", "name": "Read scale down and zoning across", "text": "Compare maxima across cell sizes for the scale effect, and across offsets within a cell size for the zoning effect." },
    { "@type": "HowToStep", "name": "Test whether the location is stable", "text": "Track the argmax cell back to a coordinate and measure how far the maximum moves; a location stable across zonings is a robust finding even when the magnitude is not." },
    { "@type": "HowToStep", "name": "Publish the interval", "text": "Report the headline rate with its zoning spread and the minimum-denominator rule applied, and record that the unit was chosen before the diagnostic was run." }
  ]
}
</script>
