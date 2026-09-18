---
title: "Handling Non-Stationary Variograms Across a State"
description: "One covariance model rarely describes a whole state. How to detect non-stationarity in an exposure network, and fix it with trend removal, regional sub-models or a moving-window variogram without fragmenting the surface."
slug: "handling-non-stationary-variograms-across-a-state"
type: "howto"
breadcrumb: "Non-Stationary Variograms"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Handling Non-Stationary Variograms Across a State

This guide, part of [Interpolating Environmental Exposure Surfaces](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-surface-interpolation/), deals with the assumption that breaks first when an exposure surface is scaled from a metropolitan area to a whole state: that one covariance structure describes the entire region.

## Problem Context & Constraints

Ordinary kriging assumes second-order stationarity — the same mean and the same distance-decay of covariance everywhere in the study area. A metropolitan network mostly satisfies it. A state network usually does not, for reasons that are physical rather than statistical: a coastal strip with marine air and a continental interior with wildfire influence genuinely have different variability; an urban core where concentrations change over a kilometre and a rural plain where they change over a hundred are genuinely different fields.

Fitting one variogram across that heterogeneity produces a single compromise model. The consequences are asymmetric and predictable. In the high-variability region the fitted range is too long, so the surface over-smooths and erases real contrast; in the low-variability region the fitted nugget is too high, so the surface pulls toward the mean and the prediction variance is overstated. Neither failure announces itself — both produce a plausible map.

The constraint that makes this hard is sample size. The obvious fix, fitting a separate variogram per region, divides an already-small network. A state with 50 sites split into three regions leaves fitting problems in each. Any remedy therefore has to buy locality without spending all the data, and the three that do are trend removal, regional sub-models with pooled structure, and a moving-window variogram.

<svg viewBox="0 0 760 330" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A single pooled variogram compared with two regional variograms that differ in range and sill" style="width:100%;max-width:760px;display:block;margin:1.5rem auto">
  <title>One Compromise Model Versus Two Honest Ones</title>
  <desc>A semivariogram plot holding three curves. The coastal region curve rises quickly to a low sill, indicating small total variance that decorrelates over a short distance. The interior region curve rises slowly to a much higher sill, indicating large variance decorrelating over a long distance. The pooled curve fitted to all sites together lies between them and matches neither. Annotations state the consequence in each region: over-smoothing where the pooled range is too long, and an inflated nugget where the pooled model borrows variance from the other region.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="380" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">The pooled model is wrong in both regions, in opposite directions</text>
  <line x1="90" y1="248" x2="90" y2="48" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="90" y1="248" x2="700" y2="248" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <path d="M90,224 C130,180 190,166 260,162 C380,158 540,156 695,155" fill="none" stroke="currentColor" stroke-width="2.2" opacity="0.75"/>
  <text x="272" y="152" font-size="9.5" font-weight="700" fill="currentColor">coastal: short range, low sill</text>
  <path d="M90,232 C170,214 280,160 400,116 C500,82 600,70 695,66" fill="none" stroke="currentColor" stroke-width="2.2" opacity="0.75"/>
  <text x="520" y="100" font-size="9.5" font-weight="700" fill="currentColor">interior: long range, high sill</text>
  <path d="M90,228 C150,198 240,148 360,124 C470,104 590,100 695,98" fill="none" stroke="currentColor" stroke-width="2.8" opacity="0.95" stroke-dasharray="7 4"/>
  <text x="160" y="118" font-size="9.5" font-weight="700" fill="currentColor">pooled fit</text>
  <line x1="150" y1="122" x2="188" y2="152" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <text x="110" y="284" font-size="9.5" fill="currentColor" opacity="0.8">on the coast the pooled range is too long</text>
  <text x="110" y="300" font-size="9.5" fill="currentColor" opacity="0.8">so real contrast is smoothed away</text>
  <text x="420" y="284" font-size="9.5" fill="currentColor" opacity="0.8">inland the pooled sill is too low</text>
  <text x="420" y="300" font-size="9.5" fill="currentColor" opacity="0.8">so the variance band understates the gaps</text>
  <text x="395" y="268" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.7">separation distance</text>
  <text x="74" y="150" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75" transform="rotate(-90 74 150)">semivariance</text>
</svg>

## Prerequisites

- `python` 3.11
- `numpy` 1.26.4, `geopandas` 0.14.4, `scipy` 1.13.1
- A variogram fitting routine — the weighted least-squares fit from the parent guide
- Monitor sites in a projected metric coordinate reference system with a stable identifier
- A candidate regionalisation: an ecoregion layer, an airshed boundary, or a simple urban/rural split. It must be defined from physical reasoning, never from the residuals you are about to examine

## Step-by-Step Solution

Detect first, then choose the least intrusive remedy that fixes what you detected. The detector below fits the variogram separately in each candidate region and compares the parameters against the pooled fit with a simple ratio test, and then fits a moving-window range to show how the structure varies continuously.

```python
# Detect and describe non-stationarity in an exposure monitor network.
# Pinned: numpy==1.26.4, geopandas==0.14.4, scipy==1.13.1
import logging

import numpy as np
import geopandas as gpd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("exposure.nonstat")

MIN_SITES_PER_REGION = 20
RANGE_RATIO_FLAG = 2.0
SILL_RATIO_FLAG = 2.0


def regional_variograms(sites: gpd.GeoDataFrame, value_col: str,
                        region_col: str, fit_variogram) -> dict:
    """Fit the variogram pooled and per region; flag material disagreement."""
    sites = sites.sort_values("site_id").reset_index(drop=True)
    xy = np.c_[sites.geometry.x.values, sites.geometry.y.values]
    z = sites[value_col].to_numpy(float)
    pooled = fit_variogram(xy, z)
    out = {"pooled": {"nugget": pooled[0], "sill": pooled[1], "range_m": pooled[2] * 3.0},
           "regions": {}}

    for region, idx in sites.groupby(region_col).groups.items():
        i = np.asarray(sorted(idx))
        if len(i) < MIN_SITES_PER_REGION:
            log.warning("region %s has %d sites — too few to fit separately", region, len(i))
            continue
        try:
            n, s, r = fit_variogram(xy[i], z[i])
        except RuntimeError:
            log.warning("region %s variogram did not converge", region)
            continue
        out["regions"][str(region)] = {"n_sites": int(len(i)), "nugget": n,
                                       "sill": s, "range_m": r * 3.0}

    rs = [v["range_m"] for v in out["regions"].values()]
    ss = [v["sill"] for v in out["regions"].values()]
    if len(rs) >= 2:
        out["range_ratio"] = max(rs) / max(min(rs), 1e-9)
        out["sill_ratio"] = max(ss) / max(min(ss), 1e-9)
        out["non_stationary"] = (out["range_ratio"] > RANGE_RATIO_FLAG
                                 or out["sill_ratio"] > SILL_RATIO_FLAG)
        log.info("range_ratio=%.2f sill_ratio=%.2f non_stationary=%s",
                 out["range_ratio"], out["sill_ratio"], out["non_stationary"])
    return out


def detrend_by_position(sites: gpd.GeoDataFrame, value_col: str) -> gpd.GeoDataFrame:
    """Remove a first-order spatial trend; often this is all the fix that is needed."""
    x = sites.geometry.x.to_numpy()
    y = sites.geometry.y.to_numpy()
    A = np.c_[np.ones(len(x)), x - x.mean(), y - y.mean()]
    z = sites[value_col].to_numpy(float)
    coef, *_ = np.linalg.lstsq(A, z, rcond=None)
    resid = z - A @ coef
    out = sites.copy()
    out[f"{value_col}_resid"] = resid
    var_explained = 1.0 - resid.var() / z.var()
    log.info("trend removed: intercept=%.4f dx=%.3e dy=%.3e var_explained=%.3f",
             coef[0], coef[1], coef[2], var_explained)
    if var_explained < 0.05:
        log.info("trend is negligible — do not carry it into the model")
    return out
```

Run the detrend step before concluding the field is non-stationary. A large-scale gradient across a state — concentrations falling from a populated coast toward an empty interior — makes an empirical variogram climb without ever reaching a sill, which looks exactly like a very long range. Removing a first-order trend and refitting on the residuals frequently collapses that apparent range to something sensible, and universal kriging then handles the rest with the full network intact. This is the cheapest of the three remedies and should always be tried first.

If the ratios still flag after detrending, the structure genuinely differs by region. Fit per-region models where each region clears the site-count minimum, and for regions that do not, borrow the pooled range while fitting only the local sill — a partial pooling that spends far fewer degrees of freedom than a full local fit. Predict each location with the model of its own region, but always from the *full* set of sites within the neighbourhood, including those across the regional boundary. Restricting the neighbourhood to the region as well produces a visible seam along the boundary, and that seam will end up in a published map.

<svg viewBox="0 0 740 310" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Three remedies for non-stationarity ordered by how much of the network each one spends" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Three Remedies, Cheapest First</title>
  <desc>Three options laid out in increasing order of cost in degrees of freedom. Trend removal keeps the entire network and models the large-scale gradient as a function of position, costing three parameters. Regional sub-models with a pooled range fit a separate sill per region while sharing the distance-decay, costing one parameter per region. A moving-window variogram fits the structure locally everywhere, costing the most and requiring the densest network. Under each option, the situation it is the right answer to is named, and a note warns that predicting with a region-restricted neighbourhood creates a visible seam on the boundary.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Spend the least network you can to fix what you actually detected</text>
  <rect x="26" y="48" width="216" height="128" rx="8" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="134" y="72" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">1 · Remove a trend</text>
  <text x="134" y="94" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">whole network retained</text>
  <text x="134" y="112" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">three extra parameters</text>
  <text x="134" y="136" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">right when: a smooth gradient</text>
  <text x="134" y="152" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">crosses the whole state</text>
  <rect x="262" y="48" width="216" height="128" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="370" y="72" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">2 · Regional sills</text>
  <text x="370" y="94" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">range shared, sill per region</text>
  <text x="370" y="112" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">one parameter per region</text>
  <text x="370" y="136" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">right when: variance differs</text>
  <text x="370" y="152" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">but decay is similar</text>
  <rect x="498" y="48" width="216" height="128" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="606" y="72" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">3 · Moving window</text>
  <text x="606" y="94" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">structure fitted locally</text>
  <text x="606" y="112" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">needs a dense network</text>
  <text x="606" y="136" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">right when: both range and</text>
  <text x="606" y="152" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">sill vary continuously</text>
  <rect x="26" y="204" width="688" height="52" rx="8" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="6 4" opacity="0.6"/>
  <text x="370" y="226" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">In all three: predict from every nearby site, including across the regional boundary</text>
  <text x="370" y="244" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">a neighbourhood restricted to the region draws a seam that will reach a published map</text>
  <text x="370" y="284" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">Validate the remedy by spatially blocked folds in each region separately, not pooled</text>
</svg>

## Validation & Edge Cases

**The regionalisation was chosen from the residuals.** Defining regions by looking at where the model fits badly and then fitting those regions separately guarantees an improvement in fit and guarantees nothing about prediction. The boundary must come from physical reasoning — airshed, ecoregion, elevation band, urban extent — and be fixed before any comparison.

**A region with too few sites.** Below about twenty sites the local variogram is noise. Borrow the pooled range and fit only the sill, or fold the region into its neighbour and note that the surface there inherits a neighbouring structure.

**Apparent non-stationarity caused by one site.** A single anomalous monitor inside a small region moves its sill enough to trip the ratio test. Refit each region with each site left out in turn and check the ratios are stable; if one site drives the conclusion, the conclusion is about that site.

**Seams at the boundary.** After fitting regional models, plot a transect across the boundary. A step in the predicted surface means the neighbourhood was restricted along with the model. Predictions must draw on all nearby sites regardless of region.

**Validation must also be regional.** A pooled blocked-validation number can improve while one region gets worse. Report the held-out error per region, using the design in [Cross-Validating an Exposure Surface With Held-Out Monitors](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-surface-interpolation/cross-validating-an-exposure-surface-with-held-out-monitors/).

```text
INFO exposure.nonstat trend removed: intercept=8.4126 dx=-2.104e-06 dy=-7.712e-07 var_explained=0.284
INFO exposure.nonstat range_ratio=2.71 sill_ratio=3.36 non_stationary=True
WARNING exposure.nonstat region mountain has 11 sites — too few to fit separately
```

The seam test is quick to run and its failure is unmistakable once plotted as a transect crossing the regional boundary:

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Predicted concentration along a transect crossing a regional boundary, with and without a seam" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>The Seam Test Across a Regional Boundary</title>
  <desc>Predicted concentration along a line crossing from the coastal region into the interior region. When the prediction neighbourhood is restricted to each region's own sites, the profile jumps abruptly at the boundary, a seam that would appear as a straight edge on a published map. When each location uses its own region's variogram but draws neighbours from all nearby sites regardless of region, the profile changes smoothly across the boundary.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">A step at the boundary means the neighbourhood was restricted too</text>
  <line x1="80" y1="220" x2="80" y2="50" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="80" y1="220" x2="660" y2="220" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="370" y1="220" x2="370" y2="56" stroke="currentColor" stroke-width="1.3" opacity="0.5" stroke-dasharray="5 3"/>
  <text x="378" y="62" font-size="9.5" font-weight="700" fill="currentColor">regional boundary</text>
  <path d="M90,170 L200,164 L300,158 L368,154 L372,98 L450,94 L560,90 L650,86" fill="none" stroke="currentColor" stroke-width="2.2" opacity="0.6" stroke-dasharray="6 4"/>
  <text x="470" y="84" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.8">restricted neighbourhood: seam</text>
  <path d="M90,172 L200,166 L300,152 L370,128 L440,106 L560,94 L650,88" fill="none" stroke="currentColor" stroke-width="2.6" opacity="0.95"/>
  <text x="250" y="186" font-size="9.5" font-weight="700" fill="currentColor">all nearby sites: smooth</text>
  <text x="200" y="240" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">coastal region</text>
  <text x="540" y="240" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">interior region</text>
  <text x="370" y="266" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">predicted concentration along a transect crossing the boundary</text>
</svg>

## Compliance Notes

Non-stationarity handling is a modelling decision with a visible effect on published exposures, so it must be recorded in full: the regionalisation layer and its vintage, the site count per region, the pooled and per-region variogram parameters, the ratio thresholds used to declare non-stationarity, whether a trend was removed and how much variance it explained, and the per-region held-out error before and after the remedy.

Record also what you chose *not* to do. An analyst who finds a range ratio of 2.7 and decides the pooled model is adequate anyway has made a defensible call, but only if the ratio and the reasoning are in the record. A surface whose documentation is silent on stationarity cannot be distinguished from one where the question was never asked.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Detect and Remedy Non-Stationary Spatial Structure in an Exposure Network",
  "description": "Test whether one covariance model describes a whole study area, and fix a failure with trend removal, regional sills or a moving window without fragmenting the surface.",
  "step": [
    { "@type": "HowToStep", "name": "Fix the regionalisation first", "text": "Define candidate regions from physical reasoning such as airsheds, ecoregions or urban extent, before examining any model residuals." },
    { "@type": "HowToStep", "name": "Remove a spatial trend", "text": "Fit and remove a first-order trend in position and refit the variogram on the residuals, because a large-scale gradient mimics a very long range." },
    { "@type": "HowToStep", "name": "Fit per-region variograms", "text": "Fit the variogram separately in each region that clears the minimum site count and compare range and sill ratios against the pooled model." },
    { "@type": "HowToStep", "name": "Choose the cheapest remedy", "text": "Prefer trend removal, then regional sills with a shared range, and use a moving-window variogram only where the network is dense enough to support it." },
    { "@type": "HowToStep", "name": "Predict across boundaries", "text": "Apply each location's regional model but draw the prediction neighbourhood from all nearby sites so no seam appears at the regional boundary." },
    { "@type": "HowToStep", "name": "Validate per region", "text": "Report spatially blocked held-out error separately for each region before and after the remedy, and record the thresholds and decisions taken." }
  ]
}
</script>

## Related Topics

- [Interpolating Environmental Exposure Surfaces](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-surface-interpolation/) — the parent guide and the stationarity assumption this page tests.
- [Cross-Validating an Exposure Surface With Held-Out Monitors](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-surface-interpolation/cross-validating-an-exposure-surface-with-held-out-monitors/) — per-region blocked validation of the remedy.
- [Transferring a Land-Use Regression Model to a New Metro Area](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/land-use-regression-models/transferring-an-lur-model-to-a-new-metro-area/) — the same "one model, two places" problem in the regression family.
