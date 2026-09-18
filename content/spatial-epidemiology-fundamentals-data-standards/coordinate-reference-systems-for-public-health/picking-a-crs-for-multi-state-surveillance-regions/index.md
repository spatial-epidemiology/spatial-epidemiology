---
title: "Picking a CRS for Multi-State Surveillance Regions"
description: "A regional surveillance program spanning several states cannot use any one state's plane zone. Choosing a custom equal-area projection for the region, measuring its distortion where people live, and handling the handoff between state and regional coordinate systems."
slug: "picking-a-crs-for-multi-state-surveillance-regions"
type: "howto"
breadcrumb: "Multi-State CRS"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Picking a CRS for Multi-State Surveillance Regions

This guide, part of [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/), addresses the projection choice for surveillance that crosses state lines — a regional outbreak response, a multi-state vector program, a health information exchange — where every participant's native system is the wrong one for the whole.

## Problem Context & Constraints

Within one state the choice is usually made for you: the state plane zone or a state-wide equal-area system is standard, the boundary files arrive in it, and distortion is small across the state's extent. A multi-state region breaks all three. No state plane zone is designed for a neighbouring state; UTM zones split most regions down the middle; and a national equal-area system, while valid, distorts more at the region's edges than a projection centred on the region would.

The distortion matters for the operations regional surveillance actually performs. Kernel density bandwidths, buffer radii, scan statistic radii and nearest-facility distances are all specified in metres, and they are only metres where the projection preserves distance. Rates by area depend on area, which only an equal-area projection preserves. A projection whose scale error reaches half a per cent at the region's edges shrinks or stretches a 10 km scan radius by 50 m there — small, but systematic and geographically structured, which is the worst kind of error for a spatial statistic.

Three constraints shape the choice. **Equal area is usually non-negotiable**, because rates and densities depend on it. **Distortion should be measured where the population is**, not over the bounding box, since an error in an empty desert corner affects nothing. And **the handoff** between each state's native system and the regional one must be explicit and lossless, because participating states will keep producing data in their own systems.

<svg viewBox="0 0 780 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Scale distortion across a three-state region under a state plane zone, a national system and a region-centred projection" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Distortion Across the Region Under Three Choices</title>
  <desc>Scale error plotted along a west-to-east transect crossing three states. One state's plane zone has almost no error inside its own state and grows steeply across the neighbours. A national equal-area system has a modest error that varies gently across the whole region. A custom equal-area projection with standard parallels chosen for the region keeps the error near zero across all three states. A shaded band marks where the region's population is concentrated, which is where the comparison should be judged.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Judge the projection where the people are, not over the bounding box</text>
  <line x1="90" y1="236" x2="90" y2="50" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="90" y1="236" x2="700" y2="236" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <rect x="250" y="50" width="290" height="186" fill="currentColor" fill-opacity="0.06"/>
  <text x="395" y="66" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">population concentrated here</text>
  <path d="M95,80 C160,180 220,226 290,228 C360,226 430,180 500,120 C560,80 640,60 695,54" fill="none" stroke="currentColor" stroke-width="2" opacity="0.6" stroke-dasharray="6 4"/>
  <text x="640" y="72" text-anchor="end" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.8">one state's plane zone</text>
  <path d="M95,180 C200,170 320,164 400,166 C480,168 600,176 695,184" fill="none" stroke="currentColor" stroke-width="2" opacity="0.6" stroke-dasharray="3 3"/>
  <text x="600" y="198" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.8">national system</text>
  <path d="M95,214 C200,224 320,230 400,230 C480,230 600,224 695,212" fill="none" stroke="currentColor" stroke-width="2.6" opacity="0.95"/>
  <text x="130" y="206" font-size="9.5" font-weight="700" fill="currentColor">region-centred</text>
  <text x="170" y="254" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">state A</text>
  <text x="395" y="254" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">state B</text>
  <text x="620" y="254" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">state C</text>
  <text x="395" y="278" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">absolute scale error along a west-to-east transect</text>
  <text x="74" y="143" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75" transform="rotate(-90 74 143)">scale error</text>
</svg>

## Prerequisites

- `python` 3.11
- `pyproj` 3.6.1, `geopandas` 0.14.4, `numpy` 1.26.4
- The region's boundary and a population-weighted point sample or block centroids with population
- The native coordinate systems and realizations each participating state uses
- Agreement among participants on a single datum realization for the regional system

## Step-by-Step Solution

Define a region-centred Albers equal-area projection with standard parallels at roughly one sixth and five sixths of the region's latitude span, measure its scale error weighted by population, compare it with the candidates, and publish the definition for all participants.

```python
# Region-centred equal-area CRS and population-weighted distortion comparison.
# Pinned: pyproj==3.6.1, geopandas==0.14.4, numpy==1.26.4
import logging

import numpy as np
import geopandas as gpd
from pyproj import CRS, Proj

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("crs.region")


def regional_albers(region: gpd.GeoDataFrame, datum: str = "NAD83(2011)") -> CRS:
    """Albers equal-area with standard parallels placed for the region's latitude span."""
    geo = region.to_crs("EPSG:6318")
    minx, miny, maxx, maxy = geo.total_bounds
    span = maxy - miny
    lat1 = miny + span / 6.0
    lat2 = maxy - span / 6.0
    lon0 = (minx + maxx) / 2.0
    lat0 = (miny + maxy) / 2.0
    wkt = (f"+proj=aea +lat_1={lat1:.4f} +lat_2={lat2:.4f} +lat_0={lat0:.4f} "
           f"+lon_0={lon0:.4f} +x_0=0 +y_0=0 +ellps=GRS80 +units=m +no_defs")
    crs = CRS.from_proj4(wkt)
    log.info("regional Albers: lat1=%.3f lat2=%.3f lon0=%.3f (datum intent %s)",
             lat1, lat2, lon0, datum)
    return crs


def population_weighted_distortion(points: gpd.GeoDataFrame, crs: CRS,
                                   weight_col: str = "population") -> dict:
    """Scale error at each point, weighted by where people live."""
    geo = points.to_crs("EPSG:6318")
    p = Proj(crs)
    f = p.get_factors(geo.geometry.x.to_numpy(), geo.geometry.y.to_numpy())
    # For an equal-area projection areal scale is 1; linear scale varies by direction.
    lin_err = np.maximum(np.abs(np.asarray(f.meridional_scale) - 1.0),
                         np.abs(np.asarray(f.parallel_scale) - 1.0))
    area_err = np.abs(np.asarray(f.areal_scale) - 1.0)
    w = points[weight_col].to_numpy(float)
    w = w / w.sum()
    out = {"linear_err_weighted_mean": float(w @ lin_err),
           "linear_err_p99_by_pop": float(np.quantile(lin_err, 0.99)),
           "areal_err_max": float(area_err.max())}
    log.info("%s: pop-weighted linear error %.5f, p99 %.5f, max areal error %.2e",
             crs.name or "custom", out["linear_err_weighted_mean"],
             out["linear_err_p99_by_pop"], out["areal_err_max"])
    return out


def compare_candidates(points: gpd.GeoDataFrame, candidates: dict[str, CRS]) -> list:
    rows = [(name, population_weighted_distortion(points, crs))
            for name, crs in candidates.items()]
    rows.sort(key=lambda r: r[1]["linear_err_weighted_mean"])
    log.info("best by population-weighted linear error: %s", rows[0][0])
    return rows
```

The standard-parallel rule of thumb — one sixth in from each edge of the latitude span — minimises the maximum scale error for a region of moderate north-south extent, and it is a good starting point rather than a law. Weighting the distortion by population then judges the result where it matters. A region whose population is concentrated in a southern metropolitan corridor may be better served by parallels shifted south, and the comparison function will show it.

Checking areal error as well as linear error is a correctness guard: an equal-area projection should have an areal scale of one everywhere, and any departure indicates the definition is not what was intended.

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Data flow from each state's native system into the regional system and back out for state products" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>The Handoff Between State and Regional Systems</title>
  <desc>Three participating states each hold data in their own native projected system and realization. Each state's data is transformed once into the shared regional equal-area system, after first unifying to the agreed datum realization, and all regional analysis happens there. Products for an individual state are transformed back out to that state's native system as a one-way output. The regional system definition is published as a single shared file so every participant uses byte-identical parameters.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">In once, analyse once, out once — with one published definition</text>
  <rect x="30" y="56" width="170" height="44" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <text x="115" y="83" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">state A native</text>
  <rect x="30" y="118" width="170" height="44" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <text x="115" y="145" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">state B native</text>
  <rect x="30" y="180" width="170" height="44" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <text x="115" y="207" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">state C native</text>
  <rect x="280" y="110" width="200" height="60" rx="8" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="380" y="134" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">regional equal-area</text>
  <text x="380" y="152" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">all analysis here</text>
  <path d="M200,78 L240,78 L240,130 L280,130" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <line x1="200" y1="140" x2="280" y2="140" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <path d="M200,202 L240,202 L240,150 L280,150" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <rect x="560" y="110" width="160" height="60" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="640" y="134" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">state products</text>
  <text x="640" y="152" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">one-way out to native</text>
  <line x1="480" y1="140" x2="560" y2="140" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="370" y="252" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">unify the datum realization before entering; publish the regional definition as one shared file</text>
</svg>

## Validation & Edge Cases

**A region with a long north-south extent.** Albers equal-area handles moderate latitude spans well; a region spanning twenty degrees or more accumulates linear distortion even with optimised parallels. Consider a Lambert azimuthal equal-area projection centred on the region, and compare both with the population-weighted measure.

**Participants on different realizations.** A shared regional projection defined on one datum realization, fed with data in another, carries the realization shift into every regional analysis. Agree the realization first, as covered in [Handling Datum Shifts Between NAD83 Realizations](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/handling-datum-shifts-between-nad83-realizations/).

**Custom definitions that drift between participants.** A projection defined by parameters typed into each participant's software will differ in a decimal somewhere. Publish the definition as a single well-known-text file and have everyone load that file.

**Tools that do not accept custom projections.** Some web mapping and routing tools accept only registered codes. Keep the regional system for analysis and produce web outputs in a standard web projection as a final, one-way step.

**Distance operations that should be geodesic.** For very long distances — cross-region routing, air travel — projected distance in any system is an approximation. Compute those geodesically and reserve projected distance for the local operations it is designed for.

**Boundary files clipped at state lines.** Each participant's tract file ends at its own state border, and the digitised borders rarely coincide exactly. Once transformed into the regional system, adjacent states' tracts overlap or leave slivers along the shared line, which breaks contiguity weights and scan windows that cross it. Reconcile the border — snapping both sides to one authoritative state-line geometry — before building any regional weights.

**Region membership that changes.** A fourth state joining the program extends the region and moves its centre. Re-optimising the projection for the larger region would change every existing coordinate; usually the better choice is to keep the published definition and accept slightly higher distortion in the new state, recording that decision. Measure the new state's population-weighted error before deciding.

**Distance thresholds tuned in one system and applied in another.** A scan radius or buffer calibrated in a state plane zone behaves slightly differently in the regional system near its edges. Re-validate distance-based parameters after the move rather than carrying them over, particularly for detection thresholds whose false-alarm rate was tuned empirically.

The border reconciliation step in that list is the one most often skipped, and its effect on contiguity is easy to picture:

<svg viewBox="0 0 740 260" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Adjacent states' tracts leaving a sliver along the border until both sides are snapped to one state-line geometry" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Reconcile the State Line Before Building Regional Weights</title>
  <desc>Two adjacent states' tract layers meeting at their shared border. Before reconciliation, each state's digitised border differs slightly, leaving a thin sliver between them in some stretches and an overlap in others; tracts on opposite sides of the sliver are not detected as neighbours, so cross-border contiguity is lost. After both sides are snapped to one authoritative state-line geometry, the tracts share an edge and cross-border neighbours are found, which regional cluster detection depends on.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">A sliver on the border hides every cross-border neighbour</text>
  <text x="195" y="52" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Before</text>
  <rect x="50" y="66" width="140" height="150" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.3" opacity="0.7"/>
  <rect x="198" y="66" width="140" height="150" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.3" opacity="0.7"/>
  <text x="120" y="146" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">state A tract</text>
  <text x="268" y="146" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">state B tract</text>
  <text x="194" y="236" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">8 m sliver: not neighbours</text>
  <text x="545" y="52" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">After</text>
  <rect x="400" y="66" width="145" height="150" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.3" opacity="0.7"/>
  <rect x="545" y="66" width="145" height="150" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.3" opacity="0.7"/>
  <text x="472" y="146" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">state A tract</text>
  <text x="617" y="146" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">state B tract</text>
  <text x="545" y="236" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">shared edge: neighbours</text>
</svg>

```text
INFO crs.region regional Albers: lat1=35.217 lat2=40.883 lon0=-86.450 (datum intent NAD83(2011))
INFO crs.region custom: pop-weighted linear error 0.00031, p99 0.00094, max areal error 2.20e-15
INFO crs.region best by population-weighted linear error: regional_albers
```

## Compliance Notes

Record the regional projection's full definition, the method used to choose its parameters, the population-weighted distortion comparison against the alternatives, the agreed datum realization, and the transformations used to bring each participant's data in.

In a multi-agency program the projection definition is a shared standard, and it belongs in the data-sharing agreement or its technical annex rather than in one agency's code. Changing it later moves every coordinate in every participant's regional archive, so it should be changed only by agreement, versioned like any other shared reference, and accompanied by the transformation that maps old regional coordinates to new ones.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Choose a Coordinate Reference System for a Multi-State Surveillance Region",
  "description": "Define a region-centred equal-area projection, compare its population-weighted distortion with state and national alternatives, agree one datum realization, and publish one shared definition.",
  "step": [
    { "@type": "HowToStep", "name": "Agree the datum realization", "text": "Settle on a single NAD83 realization for the regional system before defining a projection, and plan each participant's transformation into it." },
    { "@type": "HowToStep", "name": "Define a region-centred projection", "text": "Place Albers standard parallels about one sixth in from each edge of the region's latitude span, centred on the region's longitude." },
    { "@type": "HowToStep", "name": "Measure distortion where people live", "text": "Compute linear and areal scale error at population-weighted points and summarise it by population rather than by area." },
    { "@type": "HowToStep", "name": "Compare candidates", "text": "Rank the regional projection against state plane, UTM and national equal-area options by population-weighted linear error." },
    { "@type": "HowToStep", "name": "Publish one definition", "text": "Distribute the chosen projection as a single well-known-text file that every participant loads, and record it in the data-sharing agreement." },
    { "@type": "HowToStep", "name": "Transform in and out once", "text": "Bring each state's data into the regional system once for analysis and produce state or web outputs as one-way transformations." }
  ]
}
</script>

## Related Topics

- [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) — the parent guide and single-jurisdiction projection choice.
- [Choosing an Equal-Area Projection for Rate Mapping](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/choosing-an-equal-area-projection-for-rate-mapping/) — why equal area matters for rates in the first place.
- [Handling Datum Shifts Between NAD83 Realizations](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/handling-datum-shifts-between-nad83-realizations/) — the realization agreement a regional system depends on.
