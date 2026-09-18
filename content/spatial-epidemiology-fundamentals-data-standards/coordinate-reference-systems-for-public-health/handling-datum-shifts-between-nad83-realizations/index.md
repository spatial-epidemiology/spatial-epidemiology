---
title: "Handling Datum Shifts Between NAD83 Realizations"
description: "NAD83 is not one datum but several realizations that differ by up to a metre or more. Identifying which realization each layer uses, transforming between them with the right grid, and knowing when a shift of that size matters for surveillance geography."
slug: "handling-datum-shifts-between-nad83-realizations"
type: "howto"
breadcrumb: "NAD83 Realizations"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Handling Datum Shifts Between NAD83 Realizations

This guide, part of [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/), addresses a source of silent coordinate error that most surveillance pipelines carry without knowing it: treating every dataset labelled "NAD83" as though it used the same reference frame.

## Problem Context & Constraints

NAD83 has been re-realized several times since its first adjustment, as geodetic networks improved and satellite positioning replaced ground surveys. The original 1986 adjustment, the high-accuracy regional networks of the 1990s, the 2007 national readjustment and the 2011 realization all carry the NAD83 name, and the coordinates of the same physical point differ between them — by tens of centimetres in most places, by a metre or more in some regions and older layers.

For a lot of public health work, a metre does not matter. It does matter in three places. **Boundary assignment for points near a line**: a case point half a metre from a tract boundary can land on either side depending on which realization the boundary file and the geocoder each assumed. **Overlays of fine layers**: parcel polygons in one realization overlaid on building footprints in another produce slivers and misassignments at exactly the resolution those layers exist for. **Change detection**: comparing coordinates from two geocoding vintages that used different realizations shows movement that is entirely a datum artefact, as the drift checks in [Detecting Coordinate Drift Between Geocoding Vintages](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/geocoding-quality-and-address-standardization/detecting-coordinate-drift-between-geocoding-vintages/) would report.

Three constraints shape the fix. **Identify the realization of every layer**, which is harder than it sounds because many files declare only "NAD83" without specifying which. **Transform with the published grid-based method**, not a ballistic no-op, and confirm the grid is actually installed. And **decide whether the shift matters** for the analysis at hand, because transforming everything to the latest realization is correct but not always necessary.

<svg viewBox="0 0 780 290" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The same physical point with coordinates differing across NAD83 realizations, and a tract boundary it crosses" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>One Point, Several NAD83 Positions</title>
  <desc>A single physical case location plotted with its coordinates as expressed in four NAD83 realizations: the original 1986 adjustment, a regional high-accuracy network, the 2007 readjustment and the 2011 realization. The positions cluster within about a metre of one another. A tract boundary runs through the cluster, so the point falls in one tract under two realizations and in the neighbouring tract under the other two. Every layer labelled NAD83 must have its realization identified before points and boundaries are combined.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">"NAD83" can place one address on either side of a line</text>
  <rect x="60" y="50" width="320" height="200" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <rect x="380" y="50" width="320" height="200" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <text x="220" y="72" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">tract A</text>
  <text x="540" y="72" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">tract B</text>
  <circle cx="344" cy="140" r="5" fill="currentColor"/>
  <text x="334" y="136" text-anchor="end" font-size="9" fill="currentColor">1986</text>
  <circle cx="366" cy="160" r="5" fill="currentColor"/>
  <text x="356" y="176" text-anchor="end" font-size="9" fill="currentColor">regional network</text>
  <circle cx="398" cy="150" r="5" fill="currentColor"/>
  <text x="408" y="146" font-size="9" fill="currentColor">2007</text>
  <circle cx="410" cy="170" r="5" fill="currentColor"/>
  <text x="420" y="182" font-size="9" fill="currentColor">2011</text>
  <text x="220" y="222" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">about one metre spread</text>
  <text x="390" y="274" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">identify each layer's realization before combining points with boundaries</text>
</svg>

## Prerequisites

- `python` 3.11
- `pyproj` 3.6.1 with the transformation grids for your region installed, `geopandas` 0.14.4
- Metadata or provenance for each layer sufficient to identify its realization
- The pipeline's target realization, usually the most recent one used by your authoritative boundary source
- A handful of surveyed control points, or published coordinates of known monuments, for verification

## Step-by-Step Solution

Record the realization of every input, build explicit transformations between realizations with the grid-based method, verify the grid was used, and measure the shift on your own data before deciding whether to apply it.

```python
# Identify and transform between NAD83 realizations with a verified grid method.
# Pinned: pyproj==3.6.1, geopandas==0.14.4, numpy==1.26.4
import logging

import numpy as np
import geopandas as gpd
from pyproj import CRS
from pyproj.transformer import TransformerGroup

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("crs.nad83")

# Geographic CRSs for the realizations. A file that says only "NAD83" is EPSG:4269,
# which is ambiguous about realization — resolve it from provenance, not the label.
REALIZATIONS = {
    "NAD83(1986)": "EPSG:4269",
    "NAD83(HARN)": "EPSG:4152",
    "NAD83(NSRS2007)": "EPSG:4759",
    "NAD83(2011)": "EPSG:6318",
}


def layer_realization(declared_crs: CRS, provenance_hint: str | None) -> str:
    """Resolve a layer's realization. The declared CRS alone is often insufficient."""
    name = declared_crs.name
    for key in REALIZATIONS:
        if key in name:
            return key
    if provenance_hint in REALIZATIONS:
        log.warning("CRS declares only '%s'; using provenance hint %s", name, provenance_hint)
        return provenance_hint
    raise ValueError(f"cannot determine NAD83 realization for '{name}' — "
                     "record it from the data source before using this layer")


def best_transformer(src: str, dst: str):
    """Choose the most accurate AVAILABLE operation and refuse a silent no-op."""
    group = TransformerGroup(CRS(REALIZATIONS[src]), CRS(REALIZATIONS[dst]), always_xy=True)
    if group.unavailable_operations:
        log.warning("%s -> %s: better operations need grids that are not installed: %s",
                    src, dst, [o.name for o in group.unavailable_operations][:3])
    t = group.transformers[0]
    desc = t.description.lower()
    if "ballpark" in desc or "null" in desc:
        raise RuntimeError(f"{src} -> {dst} resolved to '{t.description}': "
                           "a no-op, install the transformation grid")
    log.info("%s -> %s via '%s' (stated accuracy %s m)", src, dst, t.description, t.accuracy)
    return t


def shift_between(points: gpd.GeoDataFrame, src: str, dst: str) -> dict:
    """How far does moving between realizations actually shift THIS data?"""
    t = best_transformer(src, dst)
    x0 = points.geometry.x.to_numpy()
    y0 = points.geometry.y.to_numpy()
    x1, y1 = t.transform(x0, y0)
    # Convert the lon/lat difference to metres at each latitude.
    dy = (y1 - y0) * 111_320.0
    dx = (x1 - x0) * 111_320.0 * np.cos(np.radians(y0))
    d = np.hypot(dx, dy)
    out = {"median_m": float(np.median(d)), "max_m": float(d.max()),
           "p95_m": float(np.percentile(d, 95))}
    log.info("%s -> %s shift on this data: median %.3f m, p95 %.3f m, max %.3f m",
             src, dst, out["median_m"], out["p95_m"], out["max_m"])
    return out
```

The refusal to accept a no-op transformation is the most important line. When the grid for a realization change is not installed, the transformation engine does not fail — it falls back to a ballpark operation that leaves coordinates unchanged and reports success. A pipeline that believes it transformed a layer from one realization to another, when it actually passed the coordinates through untouched, has the datum error it thought it had fixed and no signal that anything is wrong.

Measuring the shift on the agency's own data turns an abstract geodetic concern into a decision. A median shift of 3 cm in a state whose tract boundaries are generalised to tens of metres is not worth a pipeline change. A median of 90 cm in a state whose parcel-level geocodes feed a tract assignment near boundaries probably is.

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A transformation silently falling back to a no-op when a grid is missing, compared with the grid-based transformation" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>The Silent No-Op When a Grid Is Missing</title>
  <desc>Two outcomes of the same transformation request between realizations. With the regional grid installed, the engine applies a grid-based shift and moves each point by its correct local offset of several decimetres. Without the grid, the engine falls back to a ballpark operation that leaves coordinates unchanged, and reports success. The output files are indistinguishable in structure, and only a check on the chosen operation's description or a comparison with control points reveals that nothing was transformed.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">A missing grid does not fail — it quietly does nothing</text>
  <rect x="30" y="50" width="330" height="170" rx="8" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="195" y="74" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Grid installed</text>
  <text x="195" y="104" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">operation: grid-based shift</text>
  <text x="195" y="128" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">points move 0.3 to 0.9 m</text>
  <text x="195" y="170" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">correct</text>
  <rect x="380" y="50" width="330" height="170" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="6 4" opacity="0.65"/>
  <text x="545" y="74" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Grid missing</text>
  <text x="545" y="104" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">operation: ballpark fallback</text>
  <text x="545" y="128" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">points move 0.0 m</text>
  <text x="545" y="170" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">reported as success</text>
  <text x="370" y="254" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">inspect the chosen operation and refuse a ballpark or null result</text>
</svg>

## Validation & Edge Cases

**Layers that declare only "NAD83".** The generic geographic code does not say which realization, and different producers use it to mean different things. Resolve from the source's documentation or contact the producer; never assume.

**Projected systems built on different realizations.** A state plane zone exists in several realizations with different EPSG codes. Two files in "the same state plane zone" can differ by a metre if their underlying realizations differ.

**Web services that reproject on the fly.** A map service that serves data in a web projection has already chosen a transformation, possibly a no-op. Request data in its native system where possible and do the transformation yourself with a verified method.

**Control point verification.** Published coordinates of geodetic monuments in each realization let you check a transformation end to end. Transform the monument's older coordinates and compare with its published newer ones; agreement within the stated accuracy confirms the grid is in use.

**Time-dependent frames.** The newer terrestrial reference frames that will replace NAD83 are tied to an epoch. Coordinates without an epoch are ambiguous at the centimetre level in those frames, which matters for future-proofing a pipeline even where it does not yet affect surveillance results.

```text
WARNING crs.nad83 CRS declares only 'NAD83'; using provenance hint NAD83(HARN)
INFO crs.nad83 NAD83(HARN) -> NAD83(2011) via 'NAD83(HARN) to NAD83(2011) (NADCON5)' (stated accuracy 0.05 m)
INFO crs.nad83 NAD83(HARN) -> NAD83(2011) shift on this data: median 0.412 m, p95 0.688 m, max 0.931 m
```

<svg viewBox="0 0 740 260" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Decision on whether a realization shift matters, comparing the measured shift with boundary precision and geocode accuracy" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Does the Shift Matter Here?</title>
  <desc>A decision based on three measured quantities. If the median realization shift on the agency's own data is much smaller than both the geocode positional accuracy and the generalisation of the boundary file, the shift does not change any assignment and can be documented rather than applied. If the shift is comparable to either, which occurs with parcel-level geocodes and detailed boundaries, the layers must be brought to a common realization before any point-in-polygon step.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Compare the shift with the precision it could disturb</text>
  <rect x="40" y="56" width="200" height="60" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="140" y="82" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">measured shift</text>
  <text x="140" y="100" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">median 0.4 m</text>
  <rect x="270" y="56" width="200" height="60" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="370" y="82" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">geocode accuracy</text>
  <text x="370" y="100" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">rooftop about 5 m</text>
  <rect x="500" y="56" width="200" height="60" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="600" y="82" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">boundary detail</text>
  <text x="600" y="100" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">parcel-aligned, sub-metre</text>
  <rect x="120" y="160" width="220" height="56" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 3" opacity="0.6"/>
  <text x="230" y="184" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">shift far below both</text>
  <text x="230" y="202" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">document, need not apply</text>
  <rect x="400" y="160" width="220" height="56" rx="8" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="510" y="184" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">shift near either</text>
  <text x="510" y="202" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">unify realizations first</text>
  <text x="370" y="248" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">with parcel-aligned boundaries, a 0.4 m shift is near the boundary detail: unify</text>
</svg>

## Compliance Notes

Record for every layer its NAD83 realization and how it was determined — declared, documented or inferred from provenance — along with the target realization, the transformation operation actually used and its stated accuracy, and the measured shift on your data. Where a layer's realization could not be determined, record that as a known limitation rather than assigning one silently.

Include the realization in published metadata. A partner combining your case points with their own parcel layer needs to know which realization your coordinates are in, and "NAD83" alone does not tell them. The one line it takes to state the realization prevents a class of sub-metre misalignment that is otherwise invisible until someone overlays two layers at building scale.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Identify and Transform Between NAD83 Realizations",
  "description": "Determine the NAD83 realization of every layer, transform with a verified grid-based operation, refuse silent no-op fallbacks, and measure the shift on your own data before deciding to apply it.",
  "step": [
    { "@type": "HowToStep", "name": "Resolve each layer's realization", "text": "Determine the realization from the coordinate system name or the data source's documentation, and treat a bare NAD83 label as unresolved until confirmed." },
    { "@type": "HowToStep", "name": "Install the transformation grids", "text": "Ensure the grid files for your region are installed so the most accurate operation is available rather than a fallback." },
    { "@type": "HowToStep", "name": "Refuse no-op operations", "text": "Inspect the chosen transformation and fail if it is a ballpark or null operation that leaves coordinates unchanged." },
    { "@type": "HowToStep", "name": "Measure the shift on your data", "text": "Transform a sample of your own points and report median and high-percentile displacement in metres." },
    { "@type": "HowToStep", "name": "Decide against the relevant precision", "text": "Unify realizations when the shift approaches geocode accuracy or boundary detail, and document it when it is far below both." },
    { "@type": "HowToStep", "name": "Verify with control points", "text": "Transform published monument coordinates between realizations and confirm agreement within the stated accuracy." }
  ]
}
</script>

## Related Topics

- [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) — the parent guide on CRS governance.
- [Pinning PROJ and GDAL Versions for Reproducible Results](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/testing-geospatial-analysis-code/pinning-proj-and-gdal-versions-for-reproducible-results/) — keeping the grids and engine stable once the transformation is right.
- [How to Align WGS84 and UTM for County Health Data](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/how-to-align-wgs84-and-utm-for-county-health-data/) — the related alignment between satellite-positioned and projected data.
