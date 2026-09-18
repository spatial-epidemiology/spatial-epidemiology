---
title: "Fitting Multiscale GWR for Mixed-Scale Covariates"
description: "Standard GWR forces every covariate to vary over the same distance. Multiscale GWR gives each its own bandwidth, so a regional climate effect and a neighbourhood poverty effect are each estimated at their natural scale. Fitting MGWR in Python, reading the bandwidths, and checking the result."
slug: "fitting-multiscale-gwr-for-mixed-scale-covariates"
type: "howto"
breadcrumb: "Multiscale GWR"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Fitting Multiscale GWR for Mixed-Scale Covariates

This guide, part of [Geographically Weighted Regression for Disease-Rate Modeling](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/geographically-weighted-regression/), covers the extension that fixes standard GWR's most restrictive assumption: that every relationship varies over the same spatial scale.

## Problem Context & Constraints

Geographically weighted regression estimates a separate set of coefficients at every location, weighting nearby observations more heavily through a kernel with a single bandwidth. That one bandwidth is a compromise. In a model of asthma emergency visits by tract, the effect of summer temperature varies over hundreds of kilometres — it is a regional, climate-driven relationship. The effect of housing age varies over a few kilometres, neighbourhood by neighbourhood. The effect of health insurance coverage may barely vary at all, being set by statewide policy.

Standard GWR picks one bandwidth for all three. If it picks a short one, the temperature coefficient becomes noisy, swinging between tracts for no real reason. If it picks a long one, the housing-age effect is smoothed into a regional blur and the neighbourhoods where it matters most disappear. Either way, one of the covariates is estimated at the wrong scale.

**Multiscale GWR (MGWR)** gives each covariate its own bandwidth, chosen by a back-fitting algorithm. The fitted bandwidths themselves become results: a covariate whose bandwidth approaches the full study area has a relationship that is effectively global, and one with a short bandwidth has genuine local variation. The costs are computational — MGWR fits are much slower than GWR — and inferential: with many local coefficients per covariate, the multiple-testing problem is sharper, and MGWR supplies an adjusted critical value for each covariate.

<svg viewBox="0 0 780 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Standard GWR with one bandwidth compared with multiscale GWR giving each covariate its own bandwidth" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>One Bandwidth Versus One per Covariate</title>
  <desc>On the left, standard GWR applies one medium bandwidth circle to all three covariates: temperature, housing age and insurance coverage. On the right, multiscale GWR gives temperature a very wide bandwidth reflecting a regional effect, housing age a narrow bandwidth reflecting neighbourhood variation, and insurance coverage a bandwidth covering the whole study area, meaning its effect is effectively constant.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Each relationship at its own scale</text>
  <rect x="30" y="46" width="300" height="210" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="180" y="68" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">GWR: one bandwidth</text>
  <circle cx="180" cy="158" r="58" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.4"/>
  <text x="180" y="154" text-anchor="middle" font-size="9.5" fill="currentColor">all covariates</text>
  <text x="180" y="170" text-anchor="middle" font-size="9.5" fill="currentColor">bw = 120 neighbours</text>
  <rect x="370" y="46" width="380" height="210" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="560" y="68" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">MGWR: one per covariate</text>
  <circle cx="440" cy="160" r="20" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.2"/>
  <text x="440" y="214" text-anchor="middle" font-size="9" fill="currentColor">housing age</text>
  <text x="440" y="230" text-anchor="middle" font-size="9" fill="currentColor">bw 45</text>
  <circle cx="560" cy="160" r="52" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.2"/>
  <text x="560" y="228" text-anchor="middle" font-size="9" fill="currentColor">temperature bw 610</text>
  <rect x="650" y="96" width="84" height="128" rx="4" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.2"/>
  <text x="692" y="156" text-anchor="middle" font-size="9" fill="currentColor">insurance</text>
  <text x="692" y="172" text-anchor="middle" font-size="9" fill="currentColor">bw = all</text>
  <text x="390" y="284" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">a bandwidth near the full sample means the effect is effectively global</text>
</svg>

## Prerequisites

- `python` 3.11
- `numpy` 1.26.4, `pandas` 2.2.2, `geopandas` 0.14.4
- `mgwr` 2.2.1 (the PySAL implementation of GWR and MGWR)
- An outcome suitable for Gaussian MGWR — typically a log-transformed smoothed rate, since the Poisson form of MGWR is not implemented in `mgwr`
- Covariates on a common areal geography, checked for collinearity
- A prior standard GWR fit for comparison, as in [Fitting GWR for Disease Rate Covariates in Python](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/geographically-weighted-regression/fitting-gwr-for-disease-rate-covariates-in-python/)

## Step-by-Step Solution

Standardise the outcome and covariates, initialise MGWR from a GWR bandwidth, run the multiscale bandwidth search, and extract per-covariate bandwidths, adjusted critical values and significant local estimates.

```python
# Multiscale GWR with per-covariate bandwidths.
# Pinned: numpy==1.26.4, pandas==2.2.2, geopandas==0.14.4, mgwr==2.2.1
import logging

import numpy as np
import pandas as pd
import geopandas as gpd
from mgwr.gwr import GWR, MGWR
from mgwr.sel_bw import Sel_BW

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("mgwr")

COVARIATES = ["summer_temp", "pct_pre1960_housing", "pct_uninsured"]


def zscore(a: np.ndarray) -> np.ndarray:
    return (a - a.mean(axis=0)) / a.std(axis=0)


def fit_mgwr(gdf: gpd.GeoDataFrame, outcome: str = "log_rate") -> tuple:
    coords = np.column_stack([gdf.geometry.centroid.x, gdf.geometry.centroid.y])
    y = zscore(gdf[[outcome]].to_numpy(dtype=float))
    X = zscore(gdf[COVARIATES].to_numpy(dtype=float))

    # GWR first: its bandwidth initialises the back-fitting and is the comparison.
    gwr_bw = Sel_BW(coords, y, X, fixed=False, kernel="bisquare").search(criterion="AICc")
    gwr = GWR(coords, y, X, gwr_bw, fixed=False, kernel="bisquare").fit()
    log.info("GWR bandwidth=%d AICc=%.1f", gwr_bw, gwr.aicc)

    sel = Sel_BW(coords, y, X, multi=True, fixed=False, kernel="bisquare")
    bws = sel.search(criterion="AICc", multi_bw_min=[30], multi_bw_max=[len(gdf)],
                     init_multi=gwr_bw, tol_multi=1e-5, max_iter_multi=200)
    mgwr = MGWR(coords, y, X, sel, fixed=False, kernel="bisquare").fit()
    log.info("MGWR bandwidths=%s AICc=%.1f", list(map(int, bws)), mgwr.aicc)
    return gwr, mgwr, bws


def summarise(mgwr, bws, n: int) -> pd.DataFrame:
    names = ["intercept"] + COVARIATES
    crit = mgwr.critical_tval()              # per-covariate adjusted critical t
    tvals = mgwr.params / mgwr.bse
    rows = []
    for j, name in enumerate(names):
        sig = np.abs(tvals[:, j]) > crit[j]
        rows.append({
            "term": name,
            "bandwidth": int(bws[j]),
            "share_of_sample": round(bws[j] / n, 2),
            "enp": round(float(mgwr.ENP_j[j]), 1),
            "adj_crit_t": round(float(crit[j]), 2),
            "median_coef": round(float(np.median(mgwr.params[:, j])), 3),
            "pct_sig": round(100 * sig.mean(), 1),
        })
    return pd.DataFrame(rows)
```

Standardising both the outcome and the covariates is not optional for MGWR. The back-fitting algorithm updates one covariate's surface at a time, and bandwidth comparisons across covariates only mean something when the covariates are on the same scale. Coefficients are then in standard-deviation units, which also makes them comparable with each other.

The `share_of_sample` column is the most useful single output. A bandwidth above about 0.8 of the sample means the relationship is essentially global and can be reported as a single number; one below 0.1 means strong local variation worth mapping. The effective number of parameters per term (`enp`) tells the same story in model-complexity terms. The percentage of locations where a term is significant, `pct_sig`, completes the picture: a short bandwidth with almost no significant local estimates means the variation is real in the model but too uncertain to act on.

<svg viewBox="0 0 740 260" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="MGWR summary showing bandwidth share of sample for each covariate" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Reading the Bandwidths</title>
  <desc>Horizontal bars show each term's bandwidth as a share of the sample, from zero to one. Housing age has a share of about zero point zero five, meaning strong local variation to be mapped. The intercept has about zero point two, meaning regional variation in baseline risk. Temperature has about zero point six, a broad regional gradient. Insurance coverage reaches the full sample, meaning a global effect to report as one coefficient.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Bandwidth as a share of the sample</text>
  <text x="190" y="66" text-anchor="end" font-size="10" fill="currentColor">housing age</text>
  <rect x="200" y="52" width="24" height="22" fill="currentColor" fill-opacity="0.45"/>
  <text x="232" y="68" font-size="9.5" fill="currentColor">0.05 map it</text>
  <text x="190" y="106" text-anchor="end" font-size="10" fill="currentColor">intercept</text>
  <rect x="200" y="92" width="96" height="22" fill="currentColor" fill-opacity="0.35"/>
  <text x="304" y="108" font-size="9.5" fill="currentColor">0.20 regional</text>
  <text x="190" y="146" text-anchor="end" font-size="10" fill="currentColor">temperature</text>
  <rect x="200" y="132" width="288" height="22" fill="currentColor" fill-opacity="0.25"/>
  <text x="496" y="148" font-size="9.5" fill="currentColor">0.60 broad gradient</text>
  <text x="190" y="186" text-anchor="end" font-size="10" fill="currentColor">insurance</text>
  <rect x="200" y="172" width="480" height="22" fill="currentColor" fill-opacity="0.15"/>
  <text x="672" y="188" text-anchor="end" font-size="9.5" font-weight="700" fill="currentColor">1.00 global</text>
  <line x1="200" y1="204" x2="680" y2="204" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <text x="200" y="220" text-anchor="middle" font-size="9" fill="currentColor">0</text>
  <text x="680" y="220" text-anchor="middle" font-size="9" fill="currentColor">1</text>
  <text x="370" y="246" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">short bandwidths are the ones worth mapping</text>
</svg>

## Validation & Edge Cases

**Compare with GWR and OLS.** Report the AICc of ordinary least squares, GWR and MGWR together. MGWR should improve on GWR; if it does not, the covariates share a common scale and standard GWR is adequate. Also check that MGWR residuals show less spatial autocorrelation than OLS residuals using global Moran's I.

**Convergence.** The back-fitting algorithm iterates until the change in the fit falls below `tol_multi`. If it hits `max_iter_multi`, the bandwidths are not settled. Increase iterations, check for collinearity, and inspect whether one bandwidth oscillates between two values — a sign that two covariates are competing to explain the same pattern.

**Local collinearity.** Covariates that are only mildly correlated globally can be strongly correlated within a small neighbourhood, producing unstable local coefficients with opposite signs. Compute local condition numbers from a GWR fit at the shortest MGWR bandwidth; values above 30 flag areas where individual coefficient maps should not be interpreted.

**Minimum bandwidth.** Letting a bandwidth fall below about 30 neighbours produces coefficients fitted to handfuls of areas. The code sets `multi_bw_min=[30]`; justify a different floor from the geography.

**Adjusted significance.** Use the per-covariate critical t-values from `critical_tval()`, not 1.96. They account for the effective number of tests implied by each bandwidth, so a short-bandwidth covariate gets a stricter threshold than a global one.

**Computation time.** MGWR scales poorly with sample size. A few thousand tracts can take hours. For larger problems, fit on a representative subset to explore, parallelise with the `pool` argument where available, or move up a geographic level.

**Bandwidths that sit on a bound.** A bandwidth that settles exactly at the minimum or maximum allowed is telling you the search wanted to go further. At the maximum, the covariate is global and nothing is lost. At the minimum, the covariate may be picking up a pattern at a finer scale than the geography supports, or absorbing residual spatial structure that belongs to an omitted variable. Refit with that covariate removed and see whether the intercept's bandwidth shortens to take its place; if it does, the covariate was standing in for unexplained local variation rather than describing a real local relationship.

**Bandwidth uncertainty.** The fitted bandwidths are point estimates. A bandwidth of 47 and one of 70 may be statistically indistinguishable, and the difference between them should not be interpreted. Where the scale itself is a finding worth reporting, bootstrap the bandwidth search on resampled residuals or report the AICc profile around the chosen value, so readers can see how sharply the data prefer it.

**Rates on a log scale.** Since the Gaussian model is fitted to log smoothed rates, coefficients are multiplicative effects on the rate. Tracts with zero cases need a smoothed rate or an offset before logging; document which.

```text
INFO mgwr GWR bandwidth=118 AICc=2210.4
INFO mgwr MGWR bandwidths=[204, 611, 47, 1015] AICc=2084.9
```

<svg viewBox="0 0 740 250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Model comparison of OLS, GWR and MGWR by AICc and residual spatial autocorrelation" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Is MGWR Worth It Here?</title>
  <desc>Three boxes compare model fits. Ordinary least squares has an AICc of two thousand four hundred and residual Moran's I of zero point three one. GWR improves to an AICc of two thousand two hundred and ten with residual Moran's I of zero point one two. MGWR improves further to an AICc of two thousand and eighty-five with residual Moran's I of zero point zero four. Both improvements are large enough to justify the more complex model.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Fit and residual clustering, three models</text>
  <rect x="40" y="56" width="200" height="120" rx="8" fill="none" stroke="currentColor" stroke-width="1.5"/>
  <text x="140" y="84" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">OLS</text>
  <text x="140" y="116" text-anchor="middle" font-size="10" fill="currentColor">AICc 2400</text>
  <text x="140" y="140" text-anchor="middle" font-size="10" fill="currentColor">residual I 0.31</text>
  <line x1="240" y1="116" x2="270" y2="116" stroke="currentColor" stroke-width="1.5"/>
  <rect x="270" y="56" width="200" height="120" rx="8" fill="none" stroke="currentColor" stroke-width="1.5"/>
  <text x="370" y="84" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">GWR</text>
  <text x="370" y="116" text-anchor="middle" font-size="10" fill="currentColor">AICc 2210</text>
  <text x="370" y="140" text-anchor="middle" font-size="10" fill="currentColor">residual I 0.12</text>
  <line x1="470" y1="116" x2="500" y2="116" stroke="currentColor" stroke-width="1.5"/>
  <rect x="500" y="56" width="200" height="120" rx="8" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.5"/>
  <text x="600" y="84" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">MGWR</text>
  <text x="600" y="116" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">AICc 2085</text>
  <text x="600" y="140" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">residual I 0.04</text>
  <text x="370" y="214" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">report all three; the added complexity has to earn its place</text>
</svg>

## Compliance Notes

Record the outcome transformation, the covariate list and sources, the kernel and bandwidth bounds, the convergence tolerance and iterations used, per-covariate bandwidths and adjusted critical values, and the OLS, GWR and MGWR comparison.

Local coefficient maps invite causal reading — "poverty drives asthma more in this neighbourhood" — that an ecological regression cannot support. Present MGWR results as describing where associations are stronger or weaker, note that the covariates are area-level, and map coefficients only where they pass the adjusted significance threshold and local collinearity checks.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Fit Multiscale GWR for Covariates That Vary at Different Scales",
  "description": "Standardise variables, initialise from GWR, search per-covariate bandwidths with MGWR, and interpret bandwidths and adjusted significance.",
  "step": [
    { "@type": "HowToStep", "name": "Standardise inputs", "text": "Convert the outcome and covariates to z-scores so bandwidths and coefficients are comparable across terms." },
    { "@type": "HowToStep", "name": "Fit GWR first", "text": "Select a single GWR bandwidth by AICc to initialise the back-fitting and serve as a comparison." },
    { "@type": "HowToStep", "name": "Search multiscale bandwidths", "text": "Run the MGWR bandwidth search with a sensible minimum bandwidth and check convergence." },
    { "@type": "HowToStep", "name": "Read the bandwidths", "text": "Treat bandwidths near the full sample as global effects and short bandwidths as local variation worth mapping." },
    { "@type": "HowToStep", "name": "Apply adjusted significance", "text": "Use per-covariate critical t-values and local collinearity checks before mapping coefficients." },
    { "@type": "HowToStep", "name": "Compare models", "text": "Report AICc and residual Moran's I for OLS, GWR and MGWR." }
  ]
}
</script>

## Related Topics

- [Geographically Weighted Regression for Disease-Rate Modeling](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/geographically-weighted-regression/) — the parent guide.
- [Choosing Adaptive vs Fixed GWR Bandwidth](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/geographically-weighted-regression/choosing-adaptive-vs-fixed-gwr-bandwidth/) — the kernel choice that applies to every MGWR term.
- [Diagnosing Spatial Autocorrelation in Regression Residuals](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-lag-and-error-regression/diagnosing-spatial-autocorrelation-in-regression-residuals/) — the residual check used to compare models.
