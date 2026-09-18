---
title: "Simulating Outbreaks to Measure Detection Power"
description: "Planted outbreaks decide what a power estimate means. Building realistic outbreak shapes — point-source, corridor and diffuse — at plausible excess risks, placing them across the geography, and turning the results into a power map a program can plan around."
slug: "simulating-outbreaks-to-measure-detection-power"
type: "howto"
breadcrumb: "Simulating Outbreaks"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Simulating Outbreaks to Measure Detection Power

This guide, part of [Cluster Detection Power & Benchmarking](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/cluster-detection-power-and-benchmarking/), focuses on the part of a benchmark that decides whether its results mean anything: the synthetic outbreaks themselves.

## Problem Context & Constraints

A power estimate is only as meaningful as the outbreaks it was computed against. The default in most methodological work is a circular cluster with a uniform excess — every area within a radius gets the same relative risk. That shape is convenient, it suits circular scan statistics perfectly, and it resembles few real outbreaks.

Real outbreaks come in recognisable forms. **Point-source** outbreaks — a contaminated food venue, a cooling tower — produce risk that decays with distance from the source, highest at the centre and fading outward rather than stopping at an edge. **Corridor** outbreaks follow linear features: a river for vector-borne disease, a highway for a pollutant, a commuter rail line for a respiratory pathogen. **Diffuse** outbreaks raise risk modestly across a broad region, such as an environmental exposure affecting a whole valley. Each is detected differently, and a benchmark built only on circles says nothing about the other two.

Three constraints shape realistic simulation. **Shapes must resemble the hazards the program monitors.** **Excess risks must be modest**, because the outbreaks that are hard to detect — and therefore the ones a benchmark exists to evaluate — have relative risks of 1.3 to 2, not 5. And **outbreaks must be placed across the geography**, since power at one location says little about power at another.

<svg viewBox="0 0 780 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Three outbreak shapes: point-source with distance decay, corridor along a linear feature, and diffuse regional excess" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Three Outbreak Shapes Worth Simulating</title>
  <desc>Three panels over the same grid of areas. The point-source outbreak raises risk most at a single location and decays with distance, with no sharp edge. The corridor outbreak raises risk in a narrow band along a river, following its curve across many areas. The diffuse outbreak raises risk modestly across a broad region. Each panel notes which detection approach the shape favours: point-source suits circular scan windows, corridors suit local statistics or flexible windows, and diffuse excesses suit global tests.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Circles are one shape among several, and not the most common</text>
  <rect x="26" y="46" width="236" height="200" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="144" y="66" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Point-source</text>
  <circle cx="144" cy="148" r="64" fill="currentColor" fill-opacity="0.07"/>
  <circle cx="144" cy="148" r="40" fill="currentColor" fill-opacity="0.12"/>
  <circle cx="144" cy="148" r="18" fill="currentColor" fill-opacity="0.24"/>
  <text x="144" y="236" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">decays with distance</text>
  <rect x="272" y="46" width="236" height="200" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="390" y="66" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Corridor</text>
  <path d="M290,210 C330,170 360,190 390,140 C420,96 450,120 490,82" fill="none" stroke="currentColor" stroke-width="18" opacity="0.16"/>
  <path d="M290,210 C330,170 360,190 390,140 C420,96 450,120 490,82" fill="none" stroke="currentColor" stroke-width="2" opacity="0.7"/>
  <text x="390" y="236" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">follows a river or road</text>
  <rect x="518" y="46" width="236" height="200" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="636" y="66" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Diffuse</text>
  <rect x="540" y="84" width="190" height="130" rx="10" fill="currentColor" fill-opacity="0.1"/>
  <text x="636" y="236" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">modest excess, broad area</text>
  <text x="390" y="278" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">simulate the shapes your program actually monitors for</text>
</svg>

## Prerequisites

- `python` 3.11
- `numpy` 1.26.4, `geopandas` 0.14.4, `shapely` 2.0.4, `pandas` 2.2.2
- The analysis geography with population, in a projected metric coordinate reference system
- Linear features for corridor scenarios — rivers, highways, transit lines
- A list of outbreak scenarios with shapes, extents and excess risks, ideally informed by past investigations

## Step-by-Step Solution

Build a relative risk vector for each shape, calibrate it to a target number of excess cases rather than only a relative risk, place it at many locations, and simulate counts.

```python
# Realistic outbreak relative-risk surfaces for power benchmarking.
# Pinned: numpy==1.26.4, geopandas==0.14.4, shapely==2.0.4, pandas==2.2.2
import logging

import numpy as np
import pandas as pd
import geopandas as gpd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("outbreaks")

SEED = 20260918


def point_source(areas: gpd.GeoDataFrame, source, peak_rr: float, decay_m: float) -> np.ndarray:
    """Excess risk decaying exponentially with distance from a source point."""
    d = areas.geometry.centroid.distance(source).to_numpy()
    return 1.0 + (peak_rr - 1.0) * np.exp(-d / decay_m)


def corridor(areas: gpd.GeoDataFrame, line, peak_rr: float, width_m: float) -> np.ndarray:
    """Excess risk along a linear feature, fading with distance from the line."""
    d = areas.geometry.centroid.distance(line).to_numpy()
    return 1.0 + (peak_rr - 1.0) * np.exp(-(d / width_m) ** 2)


def diffuse(areas: gpd.GeoDataFrame, region, rr: float) -> np.ndarray:
    """Uniform modest excess across a broad region."""
    inside = areas.geometry.centroid.within(region).to_numpy()
    return np.where(inside, rr, 1.0)


def expected_excess(pop: np.ndarray, rr: np.ndarray, total: int) -> float:
    """Excess cases implied by rr for a fixed case total."""
    base = total * pop / pop.sum()
    shifted = total * pop * rr / (pop * rr).sum()
    return float((shifted - base)[rr > 1.0].sum())


def calibrate_to_excess(pop, rr_shape_fn, target_excess: float, total: int,
                        lo: float = 1.01, hi: float = 10.0) -> float:
    """Find the peak relative risk that yields a target number of excess cases."""
    for _ in range(60):
        mid = (lo + hi) / 2
        if expected_excess(pop, rr_shape_fn(mid), total) < target_excess:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


def placements(areas: gpd.GeoDataFrame, n: int, stratify_col: str = "urbanicity",
               seed: int = SEED) -> pd.DataFrame:
    """Sample outbreak centres stratified by urbanicity so rural power is measured too."""
    rng = np.random.default_rng(seed)
    per = max(1, n // areas[stratify_col].nunique())
    picks = (areas.groupby(stratify_col, group_keys=False)
                  .apply(lambda g: g.sample(min(per, len(g)), random_state=rng.integers(1e9))))
    log.info("placed %d outbreak centres across %s strata", len(picks),
             areas[stratify_col].nunique())
    return picks[["geoid", stratify_col, "geometry"]]
```

Calibrating to a target number of excess cases, rather than only a relative risk, is what makes scenarios comparable across locations. A 1.5-fold point-source excess centred in a dense suburb produces many more extra cases than the same excess centred in a farming county, and power follows excess cases far more closely than relative risk. Fixing the excess at, say, fifteen extra cases and solving for the peak relative risk at each location asks a sharper question: can the method find fifteen extra cases here?

Stratifying placements by urbanicity ensures the rural areas — where power is usually lowest and where a program is most likely to be blind — are represented rather than swamped by the many urban candidates.

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The same relative risk producing very different excess cases in an urban and a rural location" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Relative Risk Is Not the Same as Excess Cases</title>
  <desc>Two outbreak placements with the same peak relative risk of one point five. In a dense suburb the affected areas hold a large population, so the outbreak produces about ninety extra cases and is detected almost every time. In a rural county the affected areas hold few people, so the same relative risk produces about four extra cases and is almost never detected. Calibrating each scenario to a fixed number of excess cases instead produces comparable detection challenges across locations.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Same relative risk, twenty-fold difference in extra cases</text>
  <rect x="40" y="50" width="310" height="170" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="195" y="74" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Dense suburb, RR 1.5</text>
  <text x="195" y="110" text-anchor="middle" font-size="10" fill="currentColor">about 90 extra cases</text>
  <text x="195" y="150" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">power ≈ 0.98</text>
  <rect x="390" y="50" width="310" height="170" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="545" y="74" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Rural county, RR 1.5</text>
  <text x="545" y="110" text-anchor="middle" font-size="10" fill="currentColor">about 4 extra cases</text>
  <text x="545" y="150" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">power ≈ 0.06</text>
  <text x="370" y="254" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">calibrate scenarios to a fixed excess to ask the same question everywhere</text>
</svg>

## Validation & Edge Cases

**Decay parameters without a basis.** A point-source decay of 2 km versus 10 km changes the outbreak's extent fivefold. Base decay on past investigations — how far from a venue cases lived — or run a range and report power across it.

**Corridors that extend beyond the study area.** A river corridor running out of the state produces a truncated outbreak whose detectability depends on where it is cut. Clip corridors to the study area and report the fraction of the planted excess retained.

**Outbreaks that overlap existing true clusters.** If the real data contain a genuine excess, a planted outbreak on top of it is detected for the wrong reason. Simulate on null baselines generated from population, not on the observed cases.

**Calibration failures.** In very sparse areas no plausible relative risk yields the target excess. Cap the relative risk at a realistic maximum and record the placements that could not reach the target — they are the program's hard blind spots.

**Temporal shape ignored.** A spatial benchmark plants an excess in a single period, but real outbreaks build over days or weeks. If the program runs a prospective space-time method, give each scenario an onset curve as well — a sharp rise for a point source, a slow ramp for an environmental exposure — and measure both whether the outbreak is found and how many periods pass first. A method that finds every outbreak three weeks late has high power and little public health value.

**Case totals that drift with the plant.** When excess cases are added on top of a fixed baseline, the simulated total rises with the outbreak, and methods that condition on the total — most scan statistics do — respond to that shift as well as to the location. Decide which regime matches the program's data: a conditional design redistributes a fixed total, while an additive design adds cases. Report which one was used, because the two give noticeably different power at small excesses.

**Too few placements per stratum.** A rural stratum with five placements gives an unstable power estimate. Allocate placements so each stratum has enough for a meaningful estimate, even if urban placements are then fewer than their share.

```text
INFO outbreaks placed 120 outbreak centres across 4 strata
INFO benchmark calibrated point-source excess=15: peak RR ranges 1.08 (urban) to 3.90 (rural, capped at 3.0 for 11 centres)
```

<svg viewBox="0 0 740 260" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Detection power by urbanicity stratum for three outbreak shapes at a fixed excess" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Power by Shape and Setting</title>
  <desc>Grouped bars of detection power at a fixed excess of fifteen cases for three outbreak shapes across four urbanicity strata. Point-source outbreaks are detected well in urban and suburban strata and poorly in rural ones. Corridor outbreaks are detected moderately everywhere. Diffuse outbreaks are detected poorly in urban strata, where the excess is spread across many populous areas, and better in small towns. The pattern shows that no single power number describes a method.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">No single power number describes a method</text>
  <line x1="80" y1="210" x2="680" y2="210" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <rect x="100" y="70" width="30" height="140" fill="currentColor" fill-opacity="0.34"/>
  <rect x="132" y="120" width="30" height="90" fill="currentColor" fill-opacity="0.22"/>
  <rect x="164" y="170" width="30" height="40" fill="currentColor" fill-opacity="0.12"/>
  <text x="147" y="230" text-anchor="middle" font-size="9" fill="currentColor">urban</text>
  <rect x="250" y="84" width="30" height="126" fill="currentColor" fill-opacity="0.34"/>
  <rect x="282" y="116" width="30" height="94" fill="currentColor" fill-opacity="0.22"/>
  <rect x="314" y="156" width="30" height="54" fill="currentColor" fill-opacity="0.12"/>
  <text x="297" y="230" text-anchor="middle" font-size="9" fill="currentColor">suburban</text>
  <rect x="400" y="140" width="30" height="70" fill="currentColor" fill-opacity="0.34"/>
  <rect x="432" y="122" width="30" height="88" fill="currentColor" fill-opacity="0.22"/>
  <rect x="464" y="126" width="30" height="84" fill="currentColor" fill-opacity="0.12"/>
  <text x="447" y="230" text-anchor="middle" font-size="9" fill="currentColor">small town</text>
  <rect x="550" y="182" width="30" height="28" fill="currentColor" fill-opacity="0.34"/>
  <rect x="582" y="142" width="30" height="68" fill="currentColor" fill-opacity="0.22"/>
  <rect x="614" y="160" width="30" height="50" fill="currentColor" fill-opacity="0.12"/>
  <text x="597" y="230" text-anchor="middle" font-size="9" fill="currentColor">rural</text>
  <rect x="200" y="42" width="14" height="10" fill="currentColor" fill-opacity="0.34"/>
  <text x="220" y="51" font-size="9" fill="currentColor">point-source</text>
  <rect x="320" y="42" width="14" height="10" fill="currentColor" fill-opacity="0.22"/>
  <text x="340" y="51" font-size="9" fill="currentColor">corridor</text>
  <rect x="420" y="42" width="14" height="10" fill="currentColor" fill-opacity="0.12"/>
  <text x="440" y="51" font-size="9" fill="currentColor">diffuse</text>
  <text x="370" y="252" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">detection power at a fixed excess of 15 cases</text>
</svg>

## Compliance Notes

Record every scenario's shape, parameters, target excess and calibrated peak relative risk, the placement strategy and seed, the placements that hit the relative-risk cap, and the linear features used for corridors with their source.

Simulated outbreaks are synthetic and contain no protected data, so the scenario library can and should be shared with partner agencies running comparable programs. A common scenario library makes power estimates comparable across jurisdictions, which is otherwise impossible because each agency's benchmark rests on its own idiosyncratic choices.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Simulate Realistic Outbreaks to Measure Cluster Detection Power",
  "description": "Build point-source, corridor and diffuse outbreak shapes, calibrate each to a target number of excess cases, place them across urbanicity strata, and report power by shape and setting.",
  "step": [
    { "@type": "HowToStep", "name": "Choose shapes from the hazards", "text": "Define point-source, corridor and diffuse outbreak shapes that resemble what the program actually monitors, basing parameters on past investigations." },
    { "@type": "HowToStep", "name": "Build relative risk surfaces", "text": "Compute each shape's relative risk per area from distance to a source, distance to a linear feature, or membership in a broad region." },
    { "@type": "HowToStep", "name": "Calibrate to excess cases", "text": "Solve for the peak relative risk that produces a target number of excess cases at each placement, capping at a realistic maximum." },
    { "@type": "HowToStep", "name": "Stratify placements", "text": "Sample outbreak centres by urbanicity so rural areas are represented with enough placements for stable estimates." },
    { "@type": "HowToStep", "name": "Simulate on null baselines", "text": "Generate case counts from population and the planted surface rather than adding outbreaks to observed data." },
    { "@type": "HowToStep", "name": "Report power by shape and stratum", "text": "Summarise detection power for each shape in each stratum and list placements that could not reach the target excess." }
  ]
}
</script>

## Related Topics

- [Cluster Detection Power & Benchmarking](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/cluster-detection-power-and-benchmarking/) — the parent guide and the benchmark harness.
- [Building Synthetic Case Data for Pipeline Tests](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/testing-geospatial-analysis-code/building-synthetic-case-data-for-pipeline-tests/) — the same planted-signal idea used for software testing.
- [Running a Prospective Space-Time Scan for Early Warning](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/space-time-cluster-detection/running-a-prospective-space-time-scan-for-early-warning/) — a method these scenarios are commonly used to evaluate.
