---
title: "Cross-Validating an Exposure Surface With Held-Out Monitors"
description: "Random k-fold flatters a spatial model. How to run leave-one-site-out and spatially blocked validation on an exposure surface, keep variable selection inside the fold, and report the error that applies where your cases actually live."
slug: "cross-validating-an-exposure-surface-with-held-out-monitors"
type: "howto"
breadcrumb: "Cross-Validating a Surface"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Cross-Validating an Exposure Surface With Held-Out Monitors

This guide, part of [Interpolating Environmental Exposure Surfaces](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-surface-interpolation/), fixes a specific and very common overstatement: an exposure surface reported with a cross-validated fit of 0.85 that in practice predicts poorly everywhere a monitor is not.

## Problem Context & Constraints

Cross-validation assumes the held-out observations are independent of the training set. Spatial data violate that assumption by construction — that is the whole premise of interpolating them. Shuffle a monitor network into five random folds and most held-out sites still have a training-set neighbour a few kilometres away, so the model is asked to interpolate a short distance, which it does well. The reported error is the error of a task the surface is never actually asked to perform.

The task it *is* asked to perform is prediction at residences, and residences are not distributed like monitors. Regulatory networks are concentrated in population centres and near known sources; large rural areas have no site within the correlation range. The relevant question is therefore how well the surface predicts at a location with no nearby monitor, and only a validation design that removes the neighbours can answer it.

Three constraints follow. **The holdout unit must be the site, not the observation** — holding out a single day from a site that contributes 365 rows measures nothing. **Any tuning that looks at the data must happen inside the fold**, including variable selection, variogram fitting and exponent selection; a model whose variogram was fitted on all sites has already seen the held-out one. And **the error must be reported in the units of the exposure**, not only as a correlation, because a correlation of 0.8 with a two-microgram bias is a different product from a correlation of 0.8 without one.

<svg viewBox="0 0 780 330" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Random folds leave a neighbour beside every held-out site while spatially blocked folds remove a whole region at once" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Random Folds Versus Spatially Blocked Folds</title>
  <desc>Two maps of the same monitor network. On the left, random assignment to folds: the held-out sites are scattered among training sites, so each one has a training neighbour within a few kilometres and the model only has to interpolate a short distance. On the right, spatially blocked assignment: an entire block of the study area is held out at once, so the nearest training site to a held-out site is far away. Below each map, the error the design reports is described — the left reports the error of short interpolation, the right reports the error that applies in a region with no monitor.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">The fold design decides which question the number answers</text>
  <rect x="30" y="46" width="330" height="190" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.6"/>
  <text x="195" y="68" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Random folds</text>
  <circle cx="72" cy="100" r="4" fill="currentColor" opacity="0.5"/>
  <circle cx="128" cy="92" r="4" fill="none" stroke="currentColor" stroke-width="2.2"/>
  <circle cx="186" cy="114" r="4" fill="currentColor" opacity="0.5"/>
  <circle cx="246" cy="96" r="4" fill="currentColor" opacity="0.5"/>
  <circle cx="310" cy="120" r="4" fill="none" stroke="currentColor" stroke-width="2.2"/>
  <circle cx="90" cy="156" r="4" fill="currentColor" opacity="0.5"/>
  <circle cx="152" cy="172" r="4" fill="currentColor" opacity="0.5"/>
  <circle cx="214" cy="160" r="4" fill="none" stroke="currentColor" stroke-width="2.2"/>
  <circle cx="276" cy="178" r="4" fill="currentColor" opacity="0.5"/>
  <circle cx="330" cy="164" r="4" fill="currentColor" opacity="0.5"/>
  <circle cx="110" cy="210" r="4" fill="none" stroke="currentColor" stroke-width="2.2"/>
  <circle cx="196" cy="214" r="4" fill="currentColor" opacity="0.5"/>
  <circle cx="288" cy="208" r="4" fill="currentColor" opacity="0.5"/>
  <text x="195" y="256" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">every held-out site keeps a close neighbour</text>
  <text x="195" y="272" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">reports: error of interpolating a few kilometres</text>
  <rect x="420" y="46" width="330" height="190" rx="7" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="585" y="68" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Spatially blocked folds</text>
  <rect x="432" y="80" width="140" height="144" rx="5" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.3" stroke-dasharray="5 3" opacity="0.7"/>
  <text x="502" y="96" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">held-out block</text>
  <circle cx="462" cy="124" r="4" fill="none" stroke="currentColor" stroke-width="2.2"/>
  <circle cx="518" cy="144" r="4" fill="none" stroke="currentColor" stroke-width="2.2"/>
  <circle cx="480" cy="182" r="4" fill="none" stroke="currentColor" stroke-width="2.2"/>
  <circle cx="546" cy="200" r="4" fill="none" stroke="currentColor" stroke-width="2.2"/>
  <circle cx="612" cy="110" r="4" fill="currentColor" opacity="0.5"/>
  <circle cx="676" cy="134" r="4" fill="currentColor" opacity="0.5"/>
  <circle cx="626" cy="176" r="4" fill="currentColor" opacity="0.5"/>
  <circle cx="702" cy="192" r="4" fill="currentColor" opacity="0.5"/>
  <circle cx="660" cy="214" r="4" fill="currentColor" opacity="0.5"/>
  <circle cx="722" cy="102" r="4" fill="currentColor" opacity="0.5"/>
  <text x="585" y="256" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">nearest training site is far from every holdout</text>
  <text x="585" y="272" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">reports: error where there is no monitor</text>
  <circle cx="300" cy="300" r="4" fill="currentColor" opacity="0.5"/>
  <text x="312" y="304" font-size="9" fill="currentColor" opacity="0.8">training site</text>
  <circle cx="430" cy="300" r="4" fill="none" stroke="currentColor" stroke-width="2.2"/>
  <text x="442" y="304" font-size="9" fill="currentColor" opacity="0.8">held-out site</text>
</svg>

## Prerequisites

- `python` 3.11
- `numpy` 1.26.4, `geopandas` 0.14.4, `scipy` 1.13.1
- A surface-fitting function that takes a training frame and target geometries and returns predictions — the kriging routine from the parent guide satisfies this
- Monitor sites in a projected coordinate reference system in metres, with a stable site identifier
- An estimate of the correlation range, used to size the blocks

## Step-by-Step Solution

Implement both designs and report both. Leave-one-site-out is the right default for small networks; spatial blocking is what you report when the study area contains large unmonitored regions.

```python
# Leave-one-site-out and spatially blocked cross-validation for an exposure surface.
# Pinned: numpy==1.26.4, geopandas==0.14.4
import logging

import numpy as np
import geopandas as gpd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("exposure.cv")


def _scores(obs, pred):
    resid = obs - pred
    ss_res = float((resid ** 2).sum())
    ss_tot = float(((obs - obs.mean()) ** 2).sum())
    return {"n": int(len(obs)),
            "rmse": float(np.sqrt((resid ** 2).mean())),
            "mae": float(np.abs(resid).mean()),
            "bias": float(resid.mean()),
            "r2": float(1.0 - ss_res / ss_tot) if ss_tot > 0 else float("nan")}


def loo_cv(sites: gpd.GeoDataFrame, value_col: str, fit_predict) -> dict:
    """Leave-one-site-out. fit_predict(train_gdf, value_col, target_gdf) -> array."""
    sites = sites.sort_values("site_id").reset_index(drop=True)
    obs = sites[value_col].to_numpy(float)
    pred = np.empty(len(sites))
    for i in range(len(sites)):
        train = sites.drop(index=i)
        # The whole model is refitted inside the fold: variogram, trend, selection.
        pred[i] = fit_predict(train, value_col, sites.iloc[[i]])[0]
    s = _scores(obs, pred)
    log.info("loo n=%d rmse=%.4f bias=%+.4f r2=%.3f", s["n"], s["rmse"], s["bias"], s["r2"])
    return s


def blocked_cv(sites: gpd.GeoDataFrame, value_col: str, fit_predict,
               block_m: float, seed: int = 20260918) -> dict:
    """Spatially blocked folds: whole square blocks of the extent are held out."""
    sites = sites.sort_values("site_id").reset_index(drop=True)
    x = sites.geometry.x.to_numpy()
    y = sites.geometry.y.to_numpy()
    bx = np.floor((x - x.min()) / block_m).astype(int)
    by = np.floor((y - y.min()) / block_m).astype(int)
    block_id = bx * 10_000 + by
    blocks = np.unique(block_id)
    rng = np.random.default_rng(seed)
    rng.shuffle(blocks)

    obs, pred, used = [], [], 0
    for b in blocks:
        hold = block_id == b
        if hold.sum() == 0 or (~hold).sum() < 10:
            continue                      # too little left to fit anything
        p = fit_predict(sites[~hold], value_col, sites[hold])
        obs.extend(sites.loc[hold, value_col].to_numpy(float))
        pred.extend(np.asarray(p, dtype=float))
        used += 1
    s = _scores(np.asarray(obs), np.asarray(pred))
    s.update({"blocks_used": used, "block_m": block_m, "seed": seed})
    log.info("blocked block=%.0fm blocks=%d n=%d rmse=%.4f bias=%+.4f r2=%.3f",
             block_m, used, s["n"], s["rmse"], s["bias"], s["r2"])
    return s
```

The block size is the parameter that decides what the blocked design measures. Blocks smaller than the correlation range leave neighbours across the block edge and the result drifts back toward the random-fold number. Blocks around one to two times the fitted range remove the local information and report the error that applies inside a network gap of that size. Choose the block size to match the size of the actual unmonitored regions in your study area, and state it — a blocked error without its block size is uninterpretable.

The seeded shuffle exists so the fold assignment is reproducible. Block cross-validation is otherwise deterministic given the block size and origin, but the shuffle order affects nothing except the log, which is exactly why it should be fixed rather than left to chance.

<svg viewBox="0 0 720 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Reported error rising with block size until it plateaus at the error that applies inside a real network gap" style="width:100%;max-width:720px;display:block;margin:1.75rem auto">
  <title>Reported Error as a Function of Block Size</title>
  <desc>A curve showing held-out error against the size of the spatial block removed. At a block size of zero the design is equivalent to random folds and reports the lowest, most optimistic error. As the block grows past the fitted correlation range the error climbs steeply, because held-out sites lose every informative neighbour. Beyond roughly twice the range the curve flattens, because the prediction has already fallen back to the regional mean and removing more sites cannot make it worse. A marker shows where the typical unmonitored gap in the study area falls, which is the block size that should be reported.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="360" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Pick the block size from your real gaps, then report that number</text>
  <line x1="80" y1="236" x2="80" y2="48" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="80" y1="236" x2="660" y2="236" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <path d="M80,212 C140,204 200,176 280,132 C350,98 440,80 530,74 C580,71 620,70 655,70" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.9"/>
  <line x1="240" y1="236" x2="240" y2="120" stroke="currentColor" stroke-width="1.2" opacity="0.45" stroke-dasharray="5 3"/>
  <text x="248" y="116" font-size="9.5" font-weight="700" fill="currentColor">fitted range</text>
  <circle cx="392" cy="92" r="5.5" fill="none" stroke="currentColor" stroke-width="2.2"/>
  <text x="404" y="88" font-size="9.5" font-weight="700" fill="currentColor">typical gap in this study area</text>
  <text x="404" y="104" font-size="9" fill="currentColor" opacity="0.75">report the error here</text>
  <text x="100" y="206" font-size="9.5" fill="currentColor" opacity="0.75">random-fold equivalent</text>
  <text x="560" y="62" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">error of the regional mean</text>
  <text x="80" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">0</text>
  <text x="370" y="276" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">size of the block held out</text>
  <text x="64" y="142" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75" transform="rotate(-90 64 142)">held-out error</text>
</svg>

## Validation & Edge Cases

**Selection leakage.** The most frequent defect in published exposure models is choosing predictors on all the data and then cross-validating the chosen model. The fix is mechanical: the fold loop must call a function that performs selection, not a pre-selected formula. If refitting inside every fold is too slow to run, that is a performance problem, not a licence to leak.

**A fold that cannot be fitted.** Blocking sometimes leaves too few training sites for a variogram. Skip the block, count it, and report how many were skipped — a blocked result computed over a third of the blocks is not the same statistic as one computed over all of them.

**A network that changes between years.** Sites open and close, so the fold structure is not
stable across a multi-year surface. Validating only the years with the fullest network reports the
best case and hides the worst. Run the design separately for every year the surface is applied to
and keep the per-year table; a year in which four sites closed will show it, and that year's
exposure values deserve wider uncertainty in the health model.

**Too few sites for blocking at all.** With fewer than roughly twenty-five sites, most blocks leave
a training set too small to refit, and the blocked statistic is computed from a handful of folds
with wide sampling error. In that situation report leave-one-site-out only, say explicitly that
blocked validation was not feasible, and treat any use of the surface in unmonitored regions as
unvalidated rather than as validated by the optimistic number.

**Bias hiding inside a good correlation.** Report bias separately and always. A surface that tracks the spatial pattern well but sits systematically low will produce a correlation near 0.9 and an exposure-response slope that is wrong by the ratio of the scales.

**Error that varies across the region.** A single number hides the thing you most need to know. Map the residuals; if they are large in one part of the state, the assumption of one covariance model for the whole area has failed, and the remedy is in [Handling Non-Stationary Variograms Across a State](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-surface-interpolation/handling-non-stationary-variograms-across-a-state/).

```text
INFO exposure.cv loo n=48 rmse=1.1802 bias=-0.0431 r2=0.742
INFO exposure.cv blocked block=150000m blocks=9 n=48 rmse=2.0617 bias=-0.2085 r2=0.213
```

Those two lines describe the same surface. Reporting only the first would claim the model explains three quarters of the variation; the second says that in a region the size of a real network gap it explains about a fifth. Both are true, and a study that uses the surface in rural counties is governed by the second.

Where the residual map belongs in the workflow is easiest to see laid against the validation outputs themselves:

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Held-out residuals mapped across a state, clustering positive in one region and negative in another" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>A Pooled Statistic Can Hide a Regional Failure</title>
  <desc>Held-out residuals at each monitoring site drawn as upward or downward marks across a state. Across the western two thirds residuals are small and mixed in sign. In the eastern third they are consistently positive, meaning the surface under-predicts there. The pooled root mean squared error looks acceptable because the eastern sites are a minority, but the map shows a structured regional bias that a single number conceals.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Map the residuals; the pooled number averages the problem away</text>
  <rect x="40" y="46" width="660" height="180" rx="7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <rect x="480" y="46" width="220" height="180" fill="currentColor" fill-opacity="0.08"/>
  <text x="590" y="66" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">east: all under-predicted</text>
  <line x1="90" y1="120" x2="90" y2="108" stroke="currentColor" stroke-width="2.4"/>
  <line x1="150" y1="160" x2="150" y2="170" stroke="currentColor" stroke-width="2.4"/>
  <line x1="210" y1="110" x2="210" y2="104" stroke="currentColor" stroke-width="2.4"/>
  <line x1="270" y1="180" x2="270" y2="190" stroke="currentColor" stroke-width="2.4"/>
  <line x1="330" y1="130" x2="330" y2="122" stroke="currentColor" stroke-width="2.4"/>
  <line x1="400" y1="170" x2="400" y2="178" stroke="currentColor" stroke-width="2.4"/>
  <line x1="520" y1="140" x2="520" y2="104" stroke="currentColor" stroke-width="2.4"/>
  <line x1="580" y1="180" x2="580" y2="140" stroke="currentColor" stroke-width="2.4"/>
  <line x1="640" y1="150" x2="640" y2="108" stroke="currentColor" stroke-width="2.4"/>
  <line x1="680" y1="200" x2="680" y2="166" stroke="currentColor" stroke-width="2.4"/>
  <text x="260" y="214" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">small, mixed residuals</text>
  <text x="370" y="252" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">pooled error looks acceptable; the eastern third needs its own model</text>
  <text x="370" y="270" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.65">mark length is the size of the held-out residual; upward means under-predicted</text>
</svg>

## Compliance Notes

The validation record is part of the surface's provenance, not a separate analysis artifact. Store, alongside the surface: the design used, the block size and seed where applicable, the number of folds attempted and completed, the site count, and root mean squared error, mean absolute error, bias and fit for each design. Where the study applies the surface across several years, store the statistics per year rather than pooled, because a surface that degrades in later years is a finding that pooling hides.

State the validation design in the methods text of any product built on the surface. "Cross-validated $R^2$ = 0.74" is not a sufficient statement — the same surface honestly yields 0.21 under a design that matches how it is used. The distinction is the difference between a defensible claim and one that collapses under review.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Cross-Validate an Exposure Surface With Site-Level and Spatially Blocked Holdouts",
  "description": "Run leave-one-site-out and spatially blocked validation with all tuning inside the fold, and report error, bias and fit for the design that matches how the surface will be used.",
  "step": [
    { "@type": "HowToStep", "name": "Hold out sites, not observations", "text": "Make the monitoring site the unit of holdout so a site's remaining days cannot inform its own prediction." },
    { "@type": "HowToStep", "name": "Refit inside every fold", "text": "Perform variogram fitting, trend modelling and any variable selection within each fold so the held-out site never influences the model that predicts it." },
    { "@type": "HowToStep", "name": "Run leave-one-site-out", "text": "Predict each site from all others and score root mean squared error, mean absolute error, bias and fit in the units of the exposure." },
    { "@type": "HowToStep", "name": "Run spatially blocked folds", "text": "Remove whole blocks sized to the real unmonitored gaps in the study area, skip blocks that leave too little training data, and record how many were completed." },
    { "@type": "HowToStep", "name": "Map the residuals", "text": "Plot held-out residuals in space to detect regions where a single covariance model fails, rather than relying on one pooled statistic." },
    { "@type": "HowToStep", "name": "Store with the surface", "text": "Record the design, block size, seed, fold counts and all statistics as part of the surface provenance and quote the design in the methods text." }
  ]
}
</script>

## Related Topics

- [Interpolating Environmental Exposure Surfaces](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-surface-interpolation/) — the parent guide covering variogram fitting and prediction.
- [Choosing an IDW Power for Sparse Monitor Networks](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-surface-interpolation/choosing-idw-power-for-sparse-monitor-networks/) — the same holdout logic applied to selecting an exponent.
- [Avoiding Overfitting in Land-Use Regression Variable Selection](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/land-use-regression-models/avoiding-overfitting-in-lur-variable-selection/) — where selection leakage does the most damage.
