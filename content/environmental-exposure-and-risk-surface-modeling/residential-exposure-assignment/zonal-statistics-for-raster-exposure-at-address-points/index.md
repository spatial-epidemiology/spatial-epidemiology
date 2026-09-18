---
title: "Zonal Statistics for Raster Exposure at Address Points"
description: "Sampling an exposure raster at a million addresses without a per-record window read. Vectorised point sampling, nodata handling, partial-cell weighting for buffers, and the alignment checks that stop a silent half-cell offset."
slug: "zonal-statistics-for-raster-exposure-at-address-points"
type: "howto"
breadcrumb: "Zonal Statistics at Points"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Zonal Statistics for Raster Exposure at Address Points

This guide, part of [Assigning Exposure to Residential Locations](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/residential-exposure-assignment/), covers the mechanics of getting values out of an exposure raster at scale — the step that looks trivial, runs for six hours, and quietly returns a half-cell offset if the alignment is not checked.

## Problem Context & Constraints

The obvious implementation opens the raster, loops over addresses, and reads a window per record. For a cohort of a million it performs a million seeks, and if the raster is remote it performs a million range requests. The same work done as a vectorised read of the whole array, or a blocked read of the tiles that actually contain addresses, finishes in minutes.

Performance, though, is the least dangerous part. Three correctness issues cost more.

**Coordinate reference system mismatch.** Reprojecting the points to the raster's system is right; reprojecting the raster to the points' system resamples the data and changes the values. The direction matters, and doing it the wrong way round is a common and invisible error.

**Cell-centre versus cell-corner indexing.** A geotransform maps a coordinate to a cell index, and an implementation that treats the transform origin as a cell centre rather than a corner shifts every value by half a cell. On a 1 km grid that is 500 m of systematic error applied to the whole cohort, in one direction.

**Nodata that is not declared.** A raster carrying −9999 as a fill value without declaring it in the header returns −9999 as an exposure. It will not raise; it will produce a mean that is obviously wrong only if somebody looks.

The constraint that ties these together is that the sampling code must assert what it assumes rather than trusting the file's metadata, because exposure rasters are frequently assembled by hand from sources that disagree with one another.

<svg viewBox="0 0 760 310" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A half-cell indexing offset shifting every sampled value into the neighbouring cell" style="width:100%;max-width:760px;display:block;margin:1.5rem auto">
  <title>The Half-Cell Offset and What It Costs</title>
  <desc>A grid of raster cells with an address point placed inside one of them. In the correct indexing, the transform origin is the outer corner of the first cell and the point falls in the cell whose value is twelve. In the offset indexing, the origin is treated as the centre of the first cell, shifting the grid by half a cell so the same point now falls in a neighbouring cell whose value is nineteen. Because the shift applies to every record in the same direction, the error is systematic rather than random and does not average out across a cohort.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="380" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">A half-cell shift is systematic, so it never averages out</text>
  <text x="180" y="54" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Correct: origin is a cell corner</text>
  <path d="M70,70 h220 v150 h-220 z M70,120 h220 M70,170 h220 M143,70 v150 M216,70 v150" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.55"/>
  <text x="106" y="100" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">8</text>
  <text x="179" y="100" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">19</text>
  <text x="253" y="100" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">21</text>
  <text x="106" y="150" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">9</text>
  <text x="179" y="150" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">12</text>
  <text x="253" y="150" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">17</text>
  <text x="106" y="200" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">7</text>
  <text x="179" y="200" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">10</text>
  <text x="253" y="200" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">14</text>
  <circle cx="168" cy="132" r="5" fill="currentColor"/>
  <text x="180" y="244" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">sampled value = 12</text>
  <text x="560" y="54" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Offset: origin treated as a centre</text>
  <path d="M414,45 h220 v150 h-220 z M414,95 h220 M414,145 h220 M487,45 v150 M560,45 v150" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.55" stroke-dasharray="4 3"/>
  <text x="450" y="75" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">8</text>
  <text x="523" y="75" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">19</text>
  <text x="597" y="75" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">21</text>
  <text x="450" y="125" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">9</text>
  <text x="523" y="125" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">12</text>
  <text x="597" y="125" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">17</text>
  <text x="450" y="175" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">7</text>
  <text x="523" y="175" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">10</text>
  <text x="597" y="175" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">14</text>
  <circle cx="512" cy="107" r="5" fill="currentColor"/>
  <text x="524" y="220" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">sampled value = 19</text>
  <text x="380" y="286" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">Same coordinate, same raster, different value — and the error has a consistent sign</text>
  <text x="380" y="302" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">Test the indexing against a cell whose value you know before running the cohort</text>
</svg>

## Prerequisites

- `python` 3.11
- `rasterio` 1.3.10, `numpy` 1.26.4, `geopandas` 0.14.4, `pandas` 2.2.2
- An exposure raster with a declared coordinate reference system and, ideally, a declared nodata value
- Geocoded address points with a study identifier and geocode match type
- Enough memory for one raster band, or a tiled access pattern where there is not

## Step-by-Step Solution

Reproject points to the raster, convert coordinates to indices in one vectorised operation, and read the array once. Verify the transform before anything else.

```python
# Vectorised raster sampling at address points, with alignment and nodata assertions.
# Pinned: rasterio==1.3.10, numpy==1.26.4, geopandas==0.14.4, pandas==2.2.2
import logging

import numpy as np
import pandas as pd
import geopandas as gpd
import rasterio

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("exposure.zonal")


def verify_raster(path: str, known_point: tuple[float, float] | None = None,
                  known_value: float | None = None) -> dict:
    """Assert what the sampling code is about to assume about this raster."""
    with rasterio.open(path) as src:
        t = src.transform
        meta = {"crs": src.crs.to_string() if src.crs else None,
                "res_x": abs(t.a), "res_y": abs(t.e),
                "nodata": src.nodata, "dtype": src.dtypes[0],
                "width": src.width, "height": src.height}
        if meta["crs"] is None:
            raise ValueError("raster has no CRS — refusing to sample")
        if meta["nodata"] is None:
            log.warning("raster declares no nodata value; sentinel fills will be "
                        "returned as real exposures")
        if abs(t.b) > 1e-12 or abs(t.d) > 1e-12:
            raise ValueError("rotated geotransform — reproject the raster first")
        if known_point is not None:
            # Ground-truth the indexing: one cell whose value you verified by hand.
            row, col = src.index(*known_point)
            got = float(src.read(1, window=((row, row + 1), (col, col + 1)))[0, 0])
            if known_value is not None and not np.isclose(got, known_value):
                raise AssertionError(
                    f"indexing check failed: expected {known_value} at "
                    f"{known_point}, read {got} — likely a half-cell offset")
            log.info("indexing check passed at row=%d col=%d value=%.4f", row, col, got)
    log.info("raster verified: %s", meta)
    return meta


def sample_points(path: str, points: gpd.GeoDataFrame, band: int = 1) -> pd.DataFrame:
    """Sample a raster at every point in one vectorised pass."""
    points = points.sort_values("study_id").reset_index(drop=True)
    with rasterio.open(path) as src:
        pts = points.to_crs(src.crs) if points.crs != src.crs else points
        xs = pts.geometry.x.to_numpy()
        ys = pts.geometry.y.to_numpy()
        rows, cols = rasterio.transform.rowcol(src.transform, xs, ys)
        rows = np.asarray(rows)
        cols = np.asarray(cols)
        inside = (rows >= 0) & (rows < src.height) & (cols >= 0) & (cols < src.width)
        arr = src.read(band, masked=True)
        vals = np.full(len(pts), np.nan)
        vals[inside] = arr[rows[inside], cols[inside]].filled(np.nan)
        nod = src.nodata

    out = pd.DataFrame({"study_id": points["study_id"].to_numpy(), "exposure": vals})
    if nod is not None:
        out.loc[np.isclose(out["exposure"], nod), "exposure"] = np.nan
    # Sentinel sweep: values far outside a plausible range are fills, declared or not.
    suspicious = out["exposure"].abs() > 1e5
    if suspicious.any():
        log.error("%d sampled values look like undeclared fills — inspect before use",
                  int(suspicious.sum()))
        out.loc[suspicious, "exposure"] = np.nan
    log.info("sampled %d points: outside_extent=%d missing=%d",
             len(out), int((~inside).sum()), int(out["exposure"].isna().sum()))
    return out
```

The `verify_raster` call is the part worth insisting on. It takes one known coordinate with a value you checked by hand in a desktop tool, and it fails loudly if the indexing does not agree. Every other check in the function — rotation, declared coordinate system, nodata — protects against a class of file that arrives in exposure work regularly, assembled from mosaics and reprojected by somebody else.

For buffer means rather than point lookups, the equivalent vectorised approach is to precompute a cumulative sum over the array and read each buffer's rectangular approximation in constant time. The approximation is a square rather than a circle, which is acceptable when the buffer is small relative to the surface's spatial correlation and unacceptable when it is not — a decision to record, not to make silently.

<svg viewBox="0 0 740 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Per-record window reads compared with one vectorised array read and an integral-image path for buffers" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Three Access Patterns at Cohort Scale</title>
  <desc>Three sampling strategies compared for a cohort of one million address points. Per-record window reads perform one seek per record and scale badly, particularly against remote storage. A single vectorised array read converts all coordinates to indices at once and reads the band once, which is the right approach whenever the band fits in memory. An integral-image path precomputes a cumulative sum so that any rectangular buffer mean is available in constant time, at the cost of approximating circular buffers with squares. Each option lists the situation it suits and the cost it carries.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Choose the access pattern before optimising anything else</text>
  <rect x="26" y="46" width="216" height="150" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="134" y="70" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Per-record window</text>
  <text x="134" y="94" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">one seek per address</text>
  <text x="134" y="112" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">exact for any geometry</text>
  <text x="134" y="140" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">suits: a few thousand records</text>
  <text x="134" y="164" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">cost: hours against remote storage</text>
  <rect x="262" y="46" width="216" height="150" rx="8" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="370" y="70" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Vectorised array read</text>
  <text x="370" y="94" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">all indices computed at once</text>
  <text x="370" y="112" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">band read exactly once</text>
  <text x="370" y="140" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">suits: point lookups at any scale</text>
  <text x="370" y="164" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">cost: one band must fit in memory</text>
  <rect x="498" y="46" width="216" height="150" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="606" y="70" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Integral image</text>
  <text x="606" y="94" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">cumulative sum precomputed</text>
  <text x="606" y="112" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">any rectangle in constant time</text>
  <text x="606" y="140" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">suits: many buffer means</text>
  <text x="606" y="164" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">cost: squares approximate circles</text>
  <rect x="26" y="220" width="688" height="52" rx="8" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="6 4" opacity="0.6"/>
  <text x="370" y="242" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Whichever path is used, verify the indexing against a hand-checked cell first</text>
  <text x="370" y="260" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">an offset costs the same whether it is computed quickly or slowly</text>
</svg>

## Validation & Edge Cases

**Points outside the raster extent.** These return no value and must be counted, not silently nulled. A block of them usually means a coordinate reference system problem rather than genuinely distant addresses.

**Masked arrays and the fill value.** Reading with `masked=True` and then calling `filled` without an explicit fill returns the array's default fill, which is a large number. Always pass the fill explicitly.

**Integer rasters carrying scaled values.** Land surface temperature is often stored as scaled integers. Applying the scale factor and offset is the caller's job in most libraries, and skipping it produces exposures in the tens of thousands.

**Multi-band rasters with band order assumptions.** Prediction in band 1 and variance in band 2 is a convention, not a guarantee. Read the band descriptions and assert them.

**Duplicate coordinates.** Apartment buildings give many records the same value, which is correct. But a sudden spike of identical coordinates that is *not* a residential building is a geocoder fallback, and its sampled exposure is meaningless.

```text
INFO exposure.zonal indexing check passed at row=2184 col=917 value=11.4200
INFO exposure.zonal raster verified: {'crs': 'EPSG:5070', 'res_x': 1000.0, 'res_y': 1000.0, 'nodata': -9999.0, 'dtype': 'float32', 'width': 4881, 'height': 3109}
INFO exposure.zonal sampled 1042118 points: outside_extent=214 missing=1908
```

The coordinate reference system direction in that list is the error with the least obvious symptom, so it helps to see both paths:

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Reprojecting points to the raster preserves values while reprojecting the raster resamples them" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Move the Points, Never the Raster</title>
  <desc>Two paths for sampling an exposure raster in a different coordinate system from the addresses. In the correct path the address points are transformed into the raster's system, an exact operation, and each point reads an original cell value. In the wrong path the raster is warped into the points' system, which resamples every cell and blends neighbouring values, so the sampled exposure is an interpolated number that never existed in the source surface. Both paths run without error.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Transforming points is exact; warping a raster changes its values</text>
  <rect x="40" y="56" width="300" height="160" rx="8" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="190" y="80" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Points to raster system</text>
  <text x="190" y="110" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">coordinate transform only</text>
  <text x="190" y="130" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">raster untouched</text>
  <text x="190" y="170" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">reads original cell values</text>
  <text x="190" y="196" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">correct</text>
  <rect x="400" y="56" width="300" height="160" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="6 4" opacity="0.65"/>
  <text x="550" y="80" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Raster to points system</text>
  <text x="550" y="110" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">every cell resampled</text>
  <text x="550" y="130" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">neighbours blended</text>
  <text x="550" y="170" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">reads interpolated values</text>
  <text x="550" y="196" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">wrong, and silent</text>
  <text x="370" y="254" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">Both run without error; only the first returns numbers that exist in the surface</text>
</svg>

## Compliance Notes

Record the raster identifier, vintage, band descriptions, coordinate reference system, resolution, declared nodata and the result of the indexing verification including the coordinate and value used. Record the access pattern and, where an integral-image approximation was used for buffers, the fact that circular buffers were approximated by squares and at what radius.

The sampling step runs inside the protected environment because it consumes address coordinates. The log must carry counts and raster metadata only — never the coordinate that failed, never the study identifier of a record outside the extent. Where a verification coordinate is hard-coded for the indexing check, use a public landmark rather than a case address.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Sample an Exposure Raster at Address Points Safely and at Scale",
  "description": "Verify raster alignment and nodata before sampling, convert coordinates to indices in one vectorised pass, and count points outside the extent rather than nulling them silently.",
  "step": [
    { "@type": "HowToStep", "name": "Verify the raster", "text": "Assert a declared coordinate reference system, an unrotated geotransform and a declared nodata value, and check the indexing against one hand-verified cell." },
    { "@type": "HowToStep", "name": "Reproject the points", "text": "Transform the address points into the raster's coordinate reference system rather than resampling the raster into the points' system." },
    { "@type": "HowToStep", "name": "Convert coordinates in bulk", "text": "Compute all row and column indices in one vectorised operation and read the band once instead of performing a window read per record." },
    { "@type": "HowToStep", "name": "Handle fills explicitly", "text": "Apply the declared nodata, sweep for undeclared sentinel values outside a plausible range, and apply any scale factor and offset before use." },
    { "@type": "HowToStep", "name": "Count what fell outside", "text": "Report points outside the raster extent and missing values as counts, treating a large block as a coordinate system problem rather than distant addresses." },
    { "@type": "HowToStep", "name": "Record the access pattern", "text": "Store the raster metadata, verification result and the access pattern used, noting where rectangular approximations replaced circular buffers." }
  ]
}
</script>

## Related Topics

- [Assigning Exposure to Residential Locations](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/residential-exposure-assignment/) — the parent guide and the method-by-match-type rules this sampling serves.
- [Writing Cloud-Optimized GeoTIFFs for Exposure Rasters](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/cloud-native-geospatial-storage/writing-cloud-optimized-geotiffs-for-exposure-rasters/) — producing rasters whose access pattern suits this sampling.
- [Building Buffer Predictors for a Land-Use Regression Model](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/land-use-regression-models/building-buffer-predictors-for-land-use-regression/) — the same windowed-summary machinery on the predictor side.
