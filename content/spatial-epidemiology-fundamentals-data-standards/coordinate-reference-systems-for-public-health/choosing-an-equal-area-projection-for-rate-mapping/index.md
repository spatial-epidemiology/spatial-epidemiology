---
title: "Choosing an Equal-Area Projection for Rate Mapping"
description: "Why area-normalised health measures need an equal-area projection, how to pick one for a given extent, and how to measure the distortion the choice leaves behind."
slug: "choosing-an-equal-area-projection-for-rate-mapping"
type: "article"
breadcrumb: "Equal-Area Projections"
datePublished: "2026-08-09"
dateModified: "2026-08-09"
---
# Choosing an Equal-Area Projection for Rate Mapping

Any health measure with area in its denominator — incidence per square kilometre, facility density, population density used as a covariate — is only as correct as the projection it was computed in. This guide, part of [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/), covers selecting an equal-area projection for a study extent and quantifying what remains.

## Problem Context & Constraints

No map projection preserves area, distance and shape simultaneously. An **equal-area** projection preserves area exactly, at the cost of distorting shape and, away from its standard parallels, distance. A **conformal** projection preserves local angles and shape and distorts area. Between them sits a large family of compromise projections that preserve nothing exactly.

For area-normalised measures the choice is forced: use an equal-area projection or the denominator is wrong. The error is not small at regional scale — computing tract areas in Web Mercator inflates them by the square of the scale factor, which at 45° north is a factor of two.

The remaining decision is *which* equal-area projection, and it is decided by extent and by what else the same coordinates must support. Albers Equal Area Conic suits mid-latitude regions wider than tall; Lambert Azimuthal Equal Area suits compact or circular extents and polar regions; a national grid such as EPSG:5070 for the conterminous United States is an Albers instance with published parameters, which is preferable to a hand-rolled one because it is reproducible by name.

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Areal error across a state extent under four projections, showing equal-area projections at zero and others rising with distance from the centre" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Areal Error Across a 900 km Extent</title>
  <desc>Percentage areal error plotted against distance from the projection centre across a nine hundred kilometre extent. Albers Equal Area and Lambert Azimuthal Equal Area both stay flat at zero across the whole range. UTM, a conformal projection, rises to about two percent at the zone edge and then jumps when the zone changes. Web Mercator rises steeply and reaches forty percent at the northern edge of the extent. Only the first two are usable for a denominator.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Two of these are usable as a denominator</text>
  <rect x="79" y="52" width="1.6" height="184" fill="currentColor" opacity="0.55"/>
  <rect x="80" y="235" width="560" height="1.6" fill="currentColor" opacity="0.55"/>
  <text x="70" y="240" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">0%</text>
  <text x="70" y="150" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">20%</text>
  <text x="70" y="60" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">40%</text>
  <text x="42" y="146" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor" transform="rotate(-90 42 146)">areal error</text>
  <path d="M100,234 L620,234" fill="none" stroke="currentColor" stroke-width="2.6" opacity="0.9"/>
  <text x="150" y="226" font-size="9.5" font-weight="700" fill="currentColor">Albers &amp; Lambert azimuthal equal area</text>
  <path d="M100,233 L200,230 L300,226 L360,224 L362,234 L460,229 L560,224 L620,221" fill="none" stroke="currentColor" stroke-width="1.9" opacity="0.7" stroke-dasharray="7 4"/>
  <text x="624" y="248" text-anchor="end" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">UTM &#8212; discontinuous at the zone seam</text>
  <path d="M100,222 L180,206 L260,182 L340,152 L420,120 L500,94 L560,76 L620,62" fill="none" stroke="currentColor" stroke-width="2.2" opacity="0.85" stroke-dasharray="2 3"/>
  <text x="424" y="98" text-anchor="end" font-size="9.5" font-weight="700" fill="currentColor">Web Mercator</text>
  <text x="100" y="258" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">0</text>
  <text x="360" y="258" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">450 km</text>
  <text x="620" y="258" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">900 km</text>
  <text x="350" y="280" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">distance from the projection centre</text>
  <text x="350" y="296" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.68">The flat line is not an approximation &#8212; equal-area projections preserve area exactly</text>
</svg>

## Prerequisites

- The study extent as a bounding box in geographic coordinates
- `python` 3.11, `pyproj` 3.6.1, `geopandas` 1.0.1, `shapely` 2.0.6, `numpy` 1.26.4
- A decision about whether the same coordinates must also support distance work, since equal-area projections distort distance away from their standard parallels

The family choice follows from the shape of the extent rather than from preference:

<svg viewBox="0 0 660 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Three extent shapes matched to projection families. A wide mid-latitude extent, such as the conterminous United States, suits Albers Equal Area Conic with two standard parallels. A" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>Which Projection Family Suits Which Extent</title>
  <desc>Three extent shapes matched to projection families. A wide mid-latitude extent, such as the conterminous United States, suits Albers Equal Area Conic with two standard parallels. A compact or circular extent, such as a metropolitan region, suits Lambert Azimuthal Equal Area centred on it. A tall narrow extent, such as a single state running north to south, is served by either, with Albers preferred when a published national grid already covers it.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Extent shape picks the family</text>
  <rect x="30" y="54" width="190" height="152" rx="8" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.45"/>
  <rect x="52" y="104" width="146" height="52" rx="4" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.4" opacity="0.8"/>
  <text x="125" y="228" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Albers conic</text>
  <text x="125" y="246" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">wide, mid-latitude</text>
  <rect x="235" y="54" width="190" height="152" rx="8" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.45"/>
  <circle cx="330" cy="130" r="46" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.4" opacity="0.8"/>
  <text x="330" y="228" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Lambert azimuthal</text>
  <text x="330" y="246" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">compact or polar</text>
  <rect x="440" y="54" width="190" height="152" rx="8" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.45"/>
  <rect x="508" y="76" width="54" height="108" rx="4" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.4" opacity="0.8"/>
  <text x="535" y="228" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">either &#8212; prefer a grid</text>
  <text x="535" y="246" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">tall and narrow</text>
  <text x="330" y="270" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">A published authority code beats a hand-derived one whenever one covers the extent</text>
</svg>

## Step-by-Step Solution

```python
# Select and validate an equal-area projection for a study extent.
# Pinned: pyproj==3.6.1, geopandas==1.0.1, shapely==2.0.6, numpy==1.26.4
import logging
import numpy as np
import geopandas as gpd
from pyproj import CRS, Geod, Transformer

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("crs.equalarea")

GEOD = Geod(ellps="WGS84")

# Published national grids are preferred over hand-rolled parameters: they are
# reproducible from an authority code and reviewers can look them up.
KNOWN_EQUAL_AREA = {
    "conus": "EPSG:5070",     # NAD83 / Conus Albers
    "alaska": "EPSG:3338",    # NAD83 / Alaska Albers
    "europe": "EPSG:3035",    # ETRS89-extended / LAEA Europe
    "world": "EPSG:6933",     # WGS 84 / NSIDC EASE-Grid 2.0 Global
}


def suggest_albers(bounds) -> CRS:
    """Albers Equal Area with standard parallels at 1/6 and 5/6 of the latitude span.

    This is the classic rule of thumb and it minimises the (already zero) areal
    error's companion distortions across the extent. Use a published grid instead
    whenever one covers the study area."""
    minx, miny, maxx, maxy = bounds
    span = maxy - miny
    lat1, lat2 = miny + span / 6.0, maxy - span / 6.0
    lon0, lat0 = (minx + maxx) / 2.0, (miny + maxy) / 2.0
    crs = CRS.from_proj4(
        f"+proj=aea +lat_1={lat1:.4f} +lat_2={lat2:.4f} +lat_0={lat0:.4f} "
        f"+lon_0={lon0:.4f} +datum=WGS84 +units=m +no_defs")
    log.info("suggested Albers: lat_1=%.3f lat_2=%.3f lat_0=%.3f lon_0=%.3f",
             lat1, lat2, lat0, lon0)
    return crs


def areal_error(gdf: gpd.GeoDataFrame, crs) -> dict:
    """Projected polygon area against geodesic area on the ellipsoid.

    The geodesic area is the truth. An equal-area projection should agree with it
    to within floating-point noise; anything above about 0.01% means the CRS is
    not equal-area, whatever its name says."""
    proj = gdf.to_crs(crs)
    geo = gdf.to_crs("EPSG:4326")
    truth = np.array([abs(GEOD.geometry_area_perimeter(g)[0]) for g in geo.geometry])
    got = proj.geometry.area.to_numpy()
    rel = np.abs(got - truth) / truth
    res = {"median_pct": float(100 * np.median(rel)), "max_pct": float(100 * rel.max())}
    log.info("areal error vs geodesic: median %.5f%%, max %.5f%%",
             res["median_pct"], res["max_pct"])
    return res


def assert_equal_area(gdf: gpd.GeoDataFrame, crs, tol_pct: float = 0.01) -> None:
    """Gate: refuse to proceed if the CRS does not actually preserve area."""
    e = areal_error(gdf, crs)
    if e["max_pct"] > tol_pct:
        raise ValueError(
            f"CRS {CRS.from_user_input(crs).to_string()[:60]} has {e['max_pct']:.3f}% "
            f"maximum areal error over this extent; it is not equal-area here")
    log.info("equal-area gate passed")
```

The gate is the useful part. A CRS is often assumed to be equal-area because it was chosen for that reason years earlier, and testing against geodesic area takes milliseconds and settles the question.

## Validation & Edge Cases

**1. Test against geodesic area, not against another projection.** Comparing two projections tells you they disagree, not which is right. `pyproj`'s geodesic area on the ellipsoid is the reference:

```text
INFO suggested Albers: lat_1=34.833 lat_2=41.167 lat_0=38.000 lon_0=-79.500
INFO areal error vs geodesic: median 0.00002%, max 0.00009%
INFO equal-area gate passed
INFO areal error vs geodesic: median 26.41%, max 38.77%   [EPSG:3857 — rejected]
```

**2. Do not use an equal-area projection for distance work without checking.** Albers distorts distance away from its standard parallels, by a few tenths of a percent within a state and more across a continent. Where the same pipeline needs both, either use two projections explicitly or compute distances geodesically.

**3. Prefer a published authority code.** `EPSG:5070` is reproducible from four characters; a proj4 string with hand-computed parallels is reproducible only if it is stored verbatim, and it will differ between analysts who each applied the rule of thumb to slightly different bounds.

**4. Re-derive the parameters if the extent changes materially.** A projection tuned for one state is fine for a neighbouring one and poor for the far side of the country, and the standard-parallel rule assumes the extent it was computed from.

**5. Watch datum, not only projection.** An equal-area projection on the wrong datum still misplaces everything by up to a few hundred metres; the two decisions are independent and both belong in the authority code.

**6. Do not confuse an equal-area projection with an equidistant one.** The names are similar and
the properties are unrelated. An analysis that buffers case points by five kilometres in an Albers
projection is measuring a distance in a CRS that does not preserve distance, and the error grows
away from the standard parallels. Buffers, nearest-neighbour distances and drive-time snapping all
belong in a conformal or equidistant projection, or should be computed geodesically.

**7. Watch for area calculations hidden inside other operations.** Population density covariates,
dasymetric weights, polygon-overlap fractions in an areal interpolation and cell areas in a raster
zonal statistic all consume area, and none of them announces it. Auditing a pipeline for area
dependence usually turns up two or three operations nobody had classified that way, and each of
them inherits whatever CRS was current at the time.

**8. Set the analysis CRS once, at ingestion.** Reprojecting repeatedly through a pipeline
accumulates both floating-point drift and opportunities to forget, and a single documented
reprojection at the boundary is easier to audit than six scattered ones.

**9. Re-run the gate whenever the boundary file changes.** A new vintage can extend the study extent
beyond the range the projection was tuned for, and the areal-error check is the cheapest way to find
out before the denominators shift.

Auditing a pipeline for area dependence is more productive than it sounds, because most of the dependence is implicit:

<svg viewBox="0 0 700 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Five pipeline operations that depend on area without saying so: a population density covariate, dasymetric weighting, areal interpolation overlap fractions, raster zonal statistics" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Operations That Silently Consume Area</title>
  <desc>Five pipeline operations that depend on area without saying so: a population density covariate, dasymetric weighting, areal interpolation overlap fractions, raster zonal statistics, and any rate expressed per square kilometre. Each inherits whatever coordinate reference is current when it runs, and none of them raises an error in a projection that does not preserve area.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Five places area enters without announcing itself</text>
  <rect x="24" y="56" width="128" height="86" rx="7" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.4" opacity="0.7"/>
  <text x="88" y="86" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">population</text>
  <text x="88" y="102" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">density</text>
  <text x="88" y="124" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.78">as a covariate</text>
  <rect x="164" y="56" width="128" height="86" rx="7" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.4" opacity="0.7"/>
  <text x="228" y="86" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">dasymetric</text>
  <text x="228" y="102" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">weighting</text>
  <text x="228" y="124" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.78">habitable land area</text>
  <rect x="304" y="56" width="128" height="86" rx="7" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.4" opacity="0.7"/>
  <text x="368" y="86" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">overlap</text>
  <text x="368" y="102" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">fractions</text>
  <text x="368" y="124" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.78">areal interpolation</text>
  <rect x="444" y="56" width="128" height="86" rx="7" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.4" opacity="0.7"/>
  <text x="508" y="86" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">zonal</text>
  <text x="508" y="102" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">statistics</text>
  <text x="508" y="124" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.78">raster cell area</text>
  <rect x="584" y="56" width="92" height="86" rx="7" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.4" opacity="0.7"/>
  <text x="630" y="86" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">rates per</text>
  <text x="630" y="102" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">km&#178;</text>
  <text x="630" y="124" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.78">the obvious one</text>
  <text x="350" y="180" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Only the last one is usually classified as an area calculation</text>
  <text x="350" y="204" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.75">audit a pipeline for the other four and expect to find at least two nobody had listed</text>
  <text x="350" y="228" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.68">All five inherit whatever CRS happened to be current when they ran</text>
</svg>

## Compliance Notes

- **Record the CRS as an authority code** wherever one exists, and store the full definition where one does not.
- **Log the areal-error gate result** with the run, since it is the evidence that the denominator is sound.
- **State the projection in the map's metadata**, because a reader recomputing an area from the published geometry needs to know what to reproject to.
- **Keep the display projection separate from the analysis projection.** A map may be drawn in Web Mercator for a web viewer as long as every number on it was computed elsewhere, and that separation should be explicit in the pipeline rather than implicit.

## Related Topics

- [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) — the parent guide, covering projection selection across all measurement types.
- [How to Align WGS84 and UTM for County Health Data](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/how-to-align-wgs84-and-utm-for-county-health-data/) — the conformal alternative and its zone-seam problem.
- [Areal Interpolation & Boundary Harmonization](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/areal-interpolation-and-boundary-harmonization/) — the step that depends most directly on areas being right.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Choose an equal-area projection for rate mapping",
  "description": "Select an equal-area projection appropriate to a study extent, prefer a published authority code, and gate the pipeline on measured areal error against geodesic truth.",
  "step": [
    { "@type": "HowToStep", "name": "Check for a published grid first", "text": "Use an authority code such as EPSG:5070 or EPSG:3035 when one covers the study area, since it is reproducible by name and looked up by reviewers." },
    { "@type": "HowToStep", "name": "Derive parameters only if needed", "text": "Where no published grid fits, place Albers standard parallels at one sixth and five sixths of the latitude span and centre the projection on the extent." },
    { "@type": "HowToStep", "name": "Measure areal error against geodesic area", "text": "Compare projected polygon areas against geodesic areas computed on the ellipsoid, which is the reference, rather than against another projection." },
    { "@type": "HowToStep", "name": "Gate the pipeline on the result", "text": "Refuse to proceed when maximum areal error exceeds a small tolerance, so a CRS assumed to be equal-area is tested rather than trusted." },
    { "@type": "HowToStep", "name": "Separate display from analysis", "text": "Keep the analysis projection distinct from any web display projection, and record the analysis CRS in the map metadata." }
  ]
}
</script>
