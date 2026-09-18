---
title: "Kriging PM2.5 Monitor Data for Tract Exposure"
description: "An end-to-end run from a state PM2.5 monitor pull to an area-weighted census tract exposure table, including the completeness rule, the variogram fit, tiled prediction and the variance column the health model needs."
slug: "kriging-pm25-monitor-data-for-tract-exposure"
type: "howto"
breadcrumb: "Kriging PM2.5 to Tracts"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Kriging PM2.5 Monitor Data for Tract Exposure

This guide, part of [Interpolating Environmental Exposure Surfaces](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-surface-interpolation/), walks the specific operational job of turning a year of state fine-particulate monitor readings into one exposure value and one uncertainty value per census tract — the form a small-area health analysis actually consumes.

## Problem Context & Constraints

The naive version of this task is a three-line script: read the monitors, krige onto the tract centroids, join. It produces a table that looks correct and is wrong in three specific ways that a reviewer will find.

**A tract is an area, not a point.** Assigning the value at the centroid treats a 40 km² rural tract as though everyone in it lived at one spot, and in tracts with a strong internal gradient — anything containing a highway corridor or a city edge — the centroid value can miss the population-weighted mean by more than the exposure contrast the study is trying to detect. The tract value must be an average over the tract, and ideally an average weighted by where people actually live.

**Annual means are not comparable unless completeness is enforced.** A monitor that ran from March to October reports a warm-season mean, and fine particulate matter in most of North America peaks in winter. Blending that site with full-year sites shifts the whole surface downward in its neighbourhood, and the shift looks like real spatial structure.

**The variance is not optional here.** Tract-level exposure feeds directly into rate models, and in the parts of a state with no monitor within the fitted range, the kriged value is essentially the regional mean. If the exposure table does not carry a per-tract variance, the health model cannot distinguish a measured tract from a guessed one, and the guessed ones are systematically rural.

<svg viewBox="0 0 780 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Why a tract centroid value differs from the population-weighted tract mean when a gradient crosses the tract" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Centroid Value Versus Population-Weighted Tract Mean</title>
  <desc>A single census tract crossed by a concentration gradient that runs from high near a highway corridor on one side to low on the far side. The geometric centroid sits in the low-density middle of the tract and takes a mid-range value. The residential population, drawn as a band of dwellings, is concentrated near the corridor where the concentration is high. The population-weighted mean is therefore substantially higher than the centroid value, and the difference is labelled as the error introduced by centroid assignment.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">The centroid is rarely where the people are</text>
  <rect x="50" y="52" width="420" height="188" rx="6" fill="none" stroke="currentColor" stroke-width="2" opacity="0.7"/>
  <text x="62" y="70" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.8">one census tract</text>
  <rect x="50" y="52" width="96" height="188" fill="currentColor" fill-opacity="0.17"/>
  <rect x="146" y="52" width="96" height="188" fill="currentColor" fill-opacity="0.12"/>
  <rect x="242" y="52" width="110" height="188" fill="currentColor" fill-opacity="0.07"/>
  <rect x="352" y="52" width="118" height="188" fill="currentColor" fill-opacity="0.03"/>
  <text x="98" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">high</text>
  <text x="411" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">low</text>
  <text x="260" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">concentration gradient across the tract</text>
  <circle cx="86" cy="96" r="3.2" fill="currentColor"/>
  <circle cx="102" cy="126" r="3.2" fill="currentColor"/>
  <circle cx="92" cy="158" r="3.2" fill="currentColor"/>
  <circle cx="112" cy="190" r="3.2" fill="currentColor"/>
  <circle cx="126" cy="112" r="3.2" fill="currentColor"/>
  <circle cx="134" cy="172" r="3.2" fill="currentColor"/>
  <circle cx="160" cy="140" r="3.2" fill="currentColor"/>
  <text x="120" y="82" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">dwellings</text>
  <circle cx="290" cy="146" r="5.5" fill="none" stroke="currentColor" stroke-width="2.2"/>
  <text x="302" y="150" font-size="9.5" font-weight="700" fill="currentColor">centroid</text>
  <rect x="510" y="70" width="230" height="52" rx="7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="625" y="92" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Centroid value</text>
  <text x="625" y="110" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">mid-gradient, low population there</text>
  <rect x="510" y="142" width="230" height="52" rx="7" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="625" y="164" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Population-weighted mean</text>
  <text x="625" y="182" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">pulled toward the dwelling band</text>
  <line x1="625" y1="122" x2="625" y2="142" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <text x="625" y="218" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">the gap is the assignment error, and it is not random</text>
</svg>

## Prerequisites

- `python` 3.11
- `geopandas` 0.14.4 (pulls `shapely` 2.0.x, `pyproj` 3.6.x)
- `numpy` 1.26.4, `scipy` 1.13.1
- `rasterio` 1.3.10 for writing the surface

Input state assumed by the code below:

- **Daily monitor readings** for one calendar year as a table with a site identifier, date, concentration and site coordinates.
- **Tract polygons** for the same vintage as the denominators the study uses, in a projected coordinate reference system in metres. Tract and monitor frames must match; the selection logic is in [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/).
- **A population raster or block-level population** for weighting the within-tract average. Without it the code falls back to an unweighted areal mean and says so.
- **A fitted kriging routine** — the ordinary kriging implementation from the parent guide is assumed available as `ordinary_kriging`.

## Step-by-Step Solution

The run has four stages: reduce daily readings to site-year means under a completeness rule, krige onto a regular grid covering the state, aggregate grid cells to tracts with population weights, and write the table with its variance column.

```python
# Annual PM2.5 monitor readings -> population-weighted tract exposure with variance.
# Pinned: geopandas==0.14.4, numpy==1.26.4, scipy==1.13.1, rasterio==1.3.10
import logging

import numpy as np
import pandas as pd
import geopandas as gpd
from shapely.geometry import Point

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("pm25.tracts")

MIN_DAYS = 274          # 75% of a 365-day year, the usual completeness convention
GRID_M = 1000           # 1 km prediction grid


def site_year_means(daily: pd.DataFrame, sites: gpd.GeoDataFrame) -> gpd.GeoDataFrame:
    """Collapse daily readings to one mean per site, dropping incomplete records."""
    counts = daily.groupby("site_id")["pm25"].agg(["count", "mean"])
    keep = counts[counts["count"] >= MIN_DAYS]
    dropped = sorted(set(counts.index) - set(keep.index))
    log.info("sites kept=%d dropped_for_completeness=%d ids=%s",
             len(keep), len(dropped), dropped[:10])
    out = sites.merge(keep["mean"].rename("pm25"), left_on="site_id", right_index=True)
    return out.sort_values("site_id").reset_index(drop=True)


def build_grid(extent: gpd.GeoDataFrame, step: int = GRID_M) -> gpd.GeoDataFrame:
    """Regular point grid over the study extent, in the extent's CRS."""
    minx, miny, maxx, maxy = extent.total_bounds
    xs = np.arange(minx + step / 2, maxx, step)
    ys = np.arange(miny + step / 2, maxy, step)
    xx, yy = np.meshgrid(xs, ys)
    pts = [Point(x, y) for x, y in zip(xx.ravel(), yy.ravel())]
    grid = gpd.GeoDataFrame({"cell_id": np.arange(len(pts))},
                            geometry=pts, crs=extent.crs)
    log.info("grid cells=%d step=%dm", len(grid), step)
    return grid


def tract_exposure(grid: gpd.GeoDataFrame, pred: np.ndarray, var: np.ndarray,
                   tracts: gpd.GeoDataFrame,
                   pop_col: str | None = "cell_pop") -> gpd.GeoDataFrame:
    """Aggregate kriged grid cells to tracts, weighting by population where available."""
    g = grid.copy()
    g["pm25"], g["pm25_var"] = pred, var
    joined = gpd.sjoin(g, tracts[["geoid", "geometry"]], how="inner", predicate="within")

    if pop_col and pop_col in joined.columns and joined[pop_col].sum() > 0:
        joined["w"] = joined[pop_col].clip(lower=0)
        weighting = "population"
    else:
        joined["w"] = 1.0
        weighting = "area"
        log.warning("no population weights available — falling back to areal mean")

    def agg(df):
        w = df["w"].to_numpy(float)
        if w.sum() == 0:
            w = np.ones_like(w)
        w = w / w.sum()
        return pd.Series({
            "pm25": float(w @ df["pm25"].to_numpy(float)),
            # Variance of a weighted mean of correlated cells is bounded below by
            # the weighted mean of cell variances; report that bound, not zero.
            "pm25_var": float(w @ df["pm25_var"].to_numpy(float)),
            "n_cells": int(len(df)),
        })

    out = joined.groupby("geoid").apply(agg, include_groups=False).reset_index()
    out["weighting"] = weighting
    out["pm25_se"] = np.sqrt(out["pm25_var"])
    missing = set(tracts["geoid"]) - set(out["geoid"])
    if missing:
        log.warning("tracts with no grid cell inside: %d (smaller than one cell)",
                    len(missing))
    return tracts.merge(out, on="geoid", how="left")
```

Two choices in that code deserve defending. The tract value is a weighted mean of grid cells rather than a centroid lookup, which is what makes it an areal quantity. And the reported tract variance is the weighted mean of the cell kriging variances — a conservative figure, because neighbouring cells are strongly correlated and the true variance of their mean is closer to the cell variance than to the variance of an independent average. Reporting the smaller, independence-based number would understate uncertainty exactly where the network is thin.

Tracts smaller than one grid cell fall through the spatial join entirely. Dense urban tracts are frequently under 1 km², so this is not an edge case but a routine outcome, and it must be handled explicitly rather than left as a silent null.

<svg viewBox="0 0 740 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Four-stage pipeline from daily monitor readings through completeness filtering, kriging and tract aggregation to the exposure table" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>The Four Stages and What Each One Drops</title>
  <desc>A left-to-right pipeline in four stages. Stage one holds daily readings from all monitor sites. Stage two applies the seventy-five per cent completeness rule and reports how many sites were removed. Stage three fits the variogram and krige onto a one-kilometre grid, producing a prediction and a variance for every cell. Stage four aggregates cells to census tracts with population weights and flags tracts smaller than one cell. Beneath each stage a note records the quantity that must be logged at that point: the raw record count, the dropped site identifiers, the variogram parameters, and the count of tracts that received no cell.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Every stage discards something — log what, or the table is unexplainable</text>
  <rect x="24" y="50" width="158" height="64" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="103" y="74" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">1 · Daily readings</text>
  <text x="103" y="92" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">all sites, all days</text>
  <text x="103" y="107" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">one calendar year</text>
  <rect x="206" y="50" width="158" height="64" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="285" y="74" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">2 · Completeness</text>
  <text x="285" y="92" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">at least 274 days</text>
  <text x="285" y="107" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">per site or dropped</text>
  <rect x="388" y="50" width="158" height="64" rx="8" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="467" y="74" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">3 · Krige to grid</text>
  <text x="467" y="92" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">1 km cells, prediction</text>
  <text x="467" y="107" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">and variance per cell</text>
  <rect x="570" y="50" width="158" height="64" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="649" y="74" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">4 · Tract rollup</text>
  <text x="649" y="92" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">population-weighted</text>
  <text x="649" y="107" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">mean per tract</text>
  <line x1="182" y1="82" x2="206" y2="82" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <line x1="364" y1="82" x2="388" y2="82" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <line x1="546" y1="82" x2="570" y2="82" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <line x1="103" y1="114" x2="103" y2="150" stroke="currentColor" stroke-width="1.2" opacity="0.4"/>
  <line x1="285" y1="114" x2="285" y2="150" stroke="currentColor" stroke-width="1.2" opacity="0.4"/>
  <line x1="467" y1="114" x2="467" y2="150" stroke="currentColor" stroke-width="1.2" opacity="0.4"/>
  <line x1="649" y1="114" x2="649" y2="150" stroke="currentColor" stroke-width="1.2" opacity="0.4"/>
  <rect x="24" y="150" width="704" height="52" rx="8" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="6 4" opacity="0.55"/>
  <text x="376" y="170" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">What the audit log must carry from each stage</text>
  <text x="376" y="188" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">record count · dropped site ids · nugget, sill, range · tracts with no cell inside</text>
  <text x="370" y="232" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.78">A tract with a null exposure is a finding, not a gap to fill with the state mean</text>
  <text x="370" y="252" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.78">and a tract smaller than one grid cell needs a point lookup, not a join</text>
  <text x="370" y="278" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.7">the same four stages re-run identically from the logged configuration</text>
</svg>

## Validation & Edge Cases

Validate before the table leaves the script, not after it has been merged into a health analysis.

**Leave-one-site-out error, in micrograms per cubic metre.** Rebuild the surface without each site and predict at that site. For a typical state network and an annual mean, a root mean squared error in the region of one to two micrograms is ordinary; an error approaching the between-site standard deviation means the surface carries no spatial information at all and should not be used.

```python
def loo_error(sites, value_col, krige_fn):
    """Leave-one-site-out: rebuild without each site and predict at it."""
    resid = []
    for i in range(len(sites)):
        train = sites.drop(sites.index[i])
        target = sites.iloc[[i]][["geometry"]].copy()
        pred, _ = krige_fn(train, value_col, target)
        resid.append(float(sites.iloc[i][value_col] - pred[0]))
    resid = np.asarray(resid)
    return {"rmse": float(np.sqrt((resid ** 2).mean())),
            "bias": float(resid.mean()),
            "n": len(resid)}
```

**Tracts that received no grid cell.** Predict directly at those tract centroids instead of leaving them null, and mark the row so a reviewer can see which values came from a point lookup.

**Tracts whose variance is near the sill.** These sit in a network gap; the exposure value is close to the regional mean regardless of what the map shows. Flag them and consider excluding them from any dose-response analysis rather than letting them dilute the estimate.

**A completeness rule that removes a whole region.** If the dropped sites cluster geographically — a common outcome when one agency's sub-network had an outage — the surviving network has a new hole that the variogram was not fitted to. Plot the dropped sites before accepting the fit.

```text
INFO pm25.tracts sites kept=41 dropped_for_completeness=7 ids=['060010011', '060130002', ...]
INFO exposure.kriging variogram nugget=0.7412 sill=4.1108 range=148000 m lags=11
INFO pm25.tracts grid cells=428913 step=1000m
WARNING pm25.tracts tracts with no grid cell inside: 236 (smaller than one cell)
```

**Negative predictions.** Kriging is not constrained to be positive and can return a small negative concentration in a low corner of the state. Do not clip silently — count them, and if there are more than a handful, refit on the log scale.

Tracts smaller than the grid cell deserve their own picture, because they are concentrated in exactly the dense urban areas where most cases live:

<svg viewBox="0 0 740 290" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Small urban tracts falling between grid cell centres and receiving no cell in the spatial join" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Where Small Tracts Fall Through the Grid</title>
  <desc>A one-kilometre prediction grid drawn as a lattice of cell centre points over part of a city. Large suburban tracts each contain several cell centres and receive a proper weighted mean. Several small downtown tracts lie entirely between cell centres and contain none, so a within-join assigns them nothing. The fallback for those tracts is a point lookup at the tract's population-weighted centre, flagged in the output so a reviewer can see which values came from the fallback.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Dense downtown tracts are routinely smaller than one grid cell</text>
  <rect x="40" y="48" width="420" height="200" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <rect x="52" y="60" width="180" height="176" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <text x="142" y="150" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">suburban tract</text>
  <rect x="300" y="100" width="34" height="30" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.2" opacity="0.8"/>
  <rect x="340" y="100" width="30" height="30" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.2" opacity="0.8"/>
  <rect x="300" y="136" width="30" height="34" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.2" opacity="0.8"/>
  <rect x="336" y="136" width="34" height="34" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.2" opacity="0.8"/>
  <circle cx="92" cy="96" r="3" fill="currentColor"/><circle cx="192" cy="96" r="3" fill="currentColor"/>
  <circle cx="292" cy="96" r="3" fill="currentColor"/><circle cx="392" cy="96" r="3" fill="currentColor"/>
  <circle cx="92" cy="196" r="3" fill="currentColor"/><circle cx="192" cy="196" r="3" fill="currentColor"/>
  <circle cx="292" cy="196" r="3" fill="currentColor"/><circle cx="392" cy="196" r="3" fill="currentColor"/>
  <text x="335" y="226" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">4 tracts, 0 cell centres</text>
  <rect x="490" y="70" width="220" height="64" rx="7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="600" y="96" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Join finds no cell</text>
  <text x="600" y="116" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">silent null if not handled</text>
  <rect x="490" y="160" width="220" height="64" rx="7" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.7" opacity="0.85"/>
  <text x="600" y="186" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Point lookup fallback</text>
  <text x="600" y="206" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">flagged in the output row</text>
  <line x1="600" y1="134" x2="600" y2="160" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="370" y="276" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">Count these per run; a sudden rise means the grid resolution changed</text>
</svg>

## Compliance Notes

The exposure table produced here contains no personal data and should be published alongside the analysis where policy allows; the disclosure question arises only when it is joined to case records. Three artifacts make the table defensible on its own: the monitor dataset identifier and vintage together with the completeness rule and the list of dropped sites; the fitted variogram parameters, grid resolution and neighbourhood size; and the leave-one-site-out error and bias.

Two columns must survive into any downstream use. The variance column is what lets a health model distinguish a well-measured urban tract from a guessed rural one. The weighting flag records whether the tract value is population-weighted or a plain areal mean, and the two are not interchangeable — an areal mean in a tract with a strong internal gradient is a different quantity, and a reviewer comparing your result with another study needs to know which one you produced.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Produce a Population-Weighted Tract PM2.5 Exposure Table by Kriging",
  "description": "Reduce daily monitor readings to complete site-year means, krige onto a one-kilometre grid, and aggregate to census tracts with population weights and a retained variance column.",
  "step": [
    { "@type": "HowToStep", "name": "Apply the completeness rule", "text": "Collapse daily readings to site-year means, dropping sites below the required number of observed days, and log the dropped site identifiers." },
    { "@type": "HowToStep", "name": "Build the prediction grid", "text": "Construct a regular grid over the study extent in the projected coordinate reference system at a resolution finer than the exposure contrast to be detected." },
    { "@type": "HowToStep", "name": "Krige the surface", "text": "Fit the variogram on the surviving sites and predict onto every grid cell, keeping the kriging variance alongside the prediction." },
    { "@type": "HowToStep", "name": "Aggregate to tracts", "text": "Join cells to tracts and take a population-weighted mean, reporting the weighted mean of cell variances as the tract variance and flagging tracts smaller than one cell." },
    { "@type": "HowToStep", "name": "Validate out of sample", "text": "Run leave-one-site-out cross-validation and report root mean squared error and bias in micrograms per cubic metre before releasing the table." },
    { "@type": "HowToStep", "name": "Record provenance", "text": "Write the monitor vintage, completeness rule, dropped sites, variogram parameters, grid resolution and validation statistics beside the table." }
  ]
}
</script>

## Related Topics

- [Interpolating Environmental Exposure Surfaces](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-surface-interpolation/) — the parent guide covering variogram fitting and method selection.
- [Cross-Validating an Exposure Surface With Held-Out Monitors](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-surface-interpolation/cross-validating-an-exposure-surface-with-held-out-monitors/) — the validation protocol in full, including spatially blocked folds.
- [Allocating ZIP Code Case Counts to Census Tracts](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/areal-interpolation-and-boundary-harmonization/allocating-zip-code-case-counts-to-census-tracts/) — the complementary problem of moving counts, rather than a field, between geographies.
