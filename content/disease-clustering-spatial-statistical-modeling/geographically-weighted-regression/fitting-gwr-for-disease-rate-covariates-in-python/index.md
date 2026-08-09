---
title: "Fitting GWR for Disease-Rate Covariates in Python"
description: "An end-to-end mgwr walkthrough: build coordinates from projected centroids, standardize covariates, search a bandwidth, fit GWR, extract multiple-comparison-filtered local t-values, and write a provenance-stamped GeoParquet of local coefficients."
slug: "fitting-gwr-for-disease-rate-covariates-in-python"
type: "article"
breadcrumb: "Fitting GWR in Python"
datePublished: "2026-07-13"
dateModified: "2026-07-13"
---
# Fitting GWR for Disease-Rate Covariates in Python

When a global regression reports one coefficient for poverty on disease incidence, it collapses every regional regime into a single average — and that average can hide that the effect is strong in one part of the study area and reversed in another. This guide, part of [Geographically Weighted Regression for Disease-Rate Modeling](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/geographically-weighted-regression/), walks a focused Python pipeline that maps exactly where a covariate's effect is strong, weak, or flipped, and writes the result as an auditable coefficient layer.

## Problem Context & Constraints

Suppose you regress county-level respiratory-disease incidence on a poverty index. Ordinary least squares returns a coefficient of, say, $+0.31$ with a tidy p-value, and a report concludes "poverty raises incidence." The trouble is that this one number is the population-weighted blend of several distinct local relationships. In a dense industrial belt the true local slope might be $+0.7$; in an affluent commuter ring it might be near zero; in a high-altitude rural interior, where a different exposure dominates, it might be $-0.2$. The global fit averages these into a coefficient that describes none of the three regions and would change if the study boundary were redrawn.

Geographically weighted regression (GWR) fixes this by re-fitting a distance-weighted regression at every unit, so each unit gets its own coefficient. The output is not a number but a *surface* — one local slope per unit that you can map, letting an analyst see the industrial belt light up positive and the rural interior turn negative. Three constraints shape a correct implementation:

- **Distances must be metric.** GWR weights neighbors by geographic distance, so the whole model is invalid unless coordinates are in a projected CRS. Degrees will not do.
- **Coefficients must be comparable.** Local slopes are only interpretable side by side if the covariates are on a common scale, which means standardizing them before the fit.
- **Local significance is a multiple-comparison problem.** Testing one hypothesis per unit across hundreds of units manufactures false "significant" cells unless the local t-values are corrected.

The pipeline below is deliberately linear so each of those constraints maps to one step:

<svg viewBox="0 0 760 290" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Six-step pipeline for fitting GWR to disease-rate covariates in Python" style="width:100%;max-width:760px;display:block;margin:1.5rem auto">
  <title>Focused GWR Fitting Pipeline</title>
  <desc>A six-step pipeline in two rows. Row one: build coordinates from projected centroids, then standardize covariates to z-scores, then search a bandwidth with Sel_BW by minimizing AICc. A wrapping arrow drops to row two: fit GWR at the selected bandwidth, then extract local t-values with a multiple-comparison correction, then write a GeoParquet of local coefficients with embedded provenance.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="fg-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <rect x="20" y="50" width="210" height="72" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="125" y="80" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">1 · Projected</text>
  <text x="125" y="96" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">centroids</text>
  <text x="125" y="112" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">metric coords</text>
  <rect x="275" y="50" width="210" height="72" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="380" y="80" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">2 · Standardize</text>
  <text x="380" y="96" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">covariates</text>
  <text x="380" y="112" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">z-scores</text>
  <rect x="530" y="50" width="210" height="72" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="635" y="80" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">3 · Sel_BW</text>
  <text x="635" y="96" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">search</text>
  <text x="635" y="112" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">minimize AICc</text>
  <line x1="230" y1="86" x2="273" y2="86" stroke="currentColor" stroke-width="1.4" opacity="0.6" marker-end="url(#fg-arr)"/>
  <line x1="485" y1="86" x2="528" y2="86" stroke="currentColor" stroke-width="1.4" opacity="0.6" marker-end="url(#fg-arr)"/>
  <path d="M635,122 C635,150 125,150 125,166" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5" stroke-dasharray="5 4" marker-end="url(#fg-arr)"/>
  <text x="380" y="146" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.6">selected bandwidth</text>
  <rect x="20" y="168" width="210" height="72" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="125" y="198" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">4 · GWR fit</text>
  <text x="125" y="214" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">local betas</text>
  <rect x="275" y="168" width="210" height="72" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="380" y="192" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">5 · Local t-vals</text>
  <text x="380" y="208" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">+ correction</text>
  <text x="380" y="224" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">filter_tvals</text>
  <rect x="530" y="168" width="210" height="72" rx="7" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.8" opacity="0.7"/>
  <text x="635" y="192" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">6 · GeoParquet</text>
  <text x="635" y="208" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">+ provenance</text>
  <text x="635" y="224" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">audit-ready</text>
  <line x1="230" y1="204" x2="273" y2="204" stroke="currentColor" stroke-width="1.4" opacity="0.6" marker-end="url(#fg-arr)"/>
  <line x1="485" y1="204" x2="528" y2="204" stroke="currentColor" stroke-width="1.4" opacity="0.6" marker-end="url(#fg-arr)"/>
  <text x="380" y="272" text-anchor="middle" font-size="11" font-weight="600" fill="currentColor" opacity="0.65">Each step enforces one constraint — metric distance, comparable scale, corrected local significance</text>
</svg>

The whole reason to reach for GWR rather than a global model is visible in a single scatter of the
covariate against the rate, once the points are coloured by where they sit:

<svg viewBox="0 0 660 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Scatter of disease rate against a covariate with one flat global regression line and three steeply differing local regression lines" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>One Global Slope Hiding Three Local Ones</title>
  <desc>A scatter plot of disease rate against a deprivation covariate. A single global ordinary least squares line runs through the cloud with a shallow positive slope. Three local regression lines drawn through subsets of the same points — the northern tracts, the coastal tracts and the interior tracts — have visibly different slopes: one steep and positive, one shallow, and one very nearly flat. The global slope is close to the average of the three and describes none of them.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">The global slope is an average of relationships, not a relationship</text>
  <line x1="70" y1="252" x2="70" y2="52" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="70" y1="252" x2="620" y2="252" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <text x="40" y="155" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor" transform="rotate(-90 40 155)">disease rate</text>
  <text x="345" y="284" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">deprivation index</text>
  <circle cx="110" cy="222" r="3.4" fill="currentColor" opacity="0.55"/><circle cx="146" cy="206" r="3.4" fill="currentColor" opacity="0.55"/><circle cx="182" cy="188" r="3.4" fill="currentColor" opacity="0.55"/><circle cx="218" cy="166" r="3.4" fill="currentColor" opacity="0.55"/><circle cx="254" cy="146" r="3.4" fill="currentColor" opacity="0.55"/><circle cx="290" cy="122" r="3.4" fill="currentColor" opacity="0.55"/><circle cx="326" cy="100" r="3.4" fill="currentColor" opacity="0.55"/><circle cx="362" cy="82" r="3.4" fill="currentColor" opacity="0.55"/>
  <circle cx="150" cy="240" r="3.4" fill="currentColor" opacity="0.55"/><circle cx="200" cy="232" r="3.4" fill="currentColor" opacity="0.55"/><circle cx="250" cy="228" r="3.4" fill="currentColor" opacity="0.55"/><circle cx="300" cy="220" r="3.4" fill="currentColor" opacity="0.55"/><circle cx="350" cy="216" r="3.4" fill="currentColor" opacity="0.55"/><circle cx="400" cy="210" r="3.4" fill="currentColor" opacity="0.55"/><circle cx="450" cy="206" r="3.4" fill="currentColor" opacity="0.55"/><circle cx="500" cy="200" r="3.4" fill="currentColor" opacity="0.55"/>
  <circle cx="230" cy="196" r="3.4" fill="currentColor" opacity="0.55"/><circle cx="286" cy="182" r="3.4" fill="currentColor" opacity="0.55"/><circle cx="342" cy="170" r="3.4" fill="currentColor" opacity="0.55"/><circle cx="398" cy="154" r="3.4" fill="currentColor" opacity="0.55"/><circle cx="454" cy="142" r="3.4" fill="currentColor" opacity="0.55"/><circle cx="510" cy="128" r="3.4" fill="currentColor" opacity="0.55"/><circle cx="566" cy="114" r="3.4" fill="currentColor" opacity="0.55"/>
  <line x1="90" y1="222" x2="600" y2="140" stroke="currentColor" stroke-width="3" opacity="0.9"/>
  <text x="612" y="136" text-anchor="end" font-size="9.5" font-weight="700" fill="currentColor">global OLS</text>
  <line x1="104" y1="226" x2="368" y2="78" stroke="currentColor" stroke-width="1.6" opacity="0.6" stroke-dasharray="6 4"/>
  <text x="380" y="76" font-size="9" font-weight="700" fill="currentColor" opacity="0.8">northern tracts</text>
  <line x1="144" y1="242" x2="506" y2="198" stroke="currentColor" stroke-width="1.6" opacity="0.6" stroke-dasharray="6 4"/>
  <text x="518" y="196" font-size="9" font-weight="700" fill="currentColor" opacity="0.8">coastal</text>
  <line x1="224" y1="198" x2="572" y2="112" stroke="currentColor" stroke-width="1.6" opacity="0.6" stroke-dasharray="6 4"/>
  <text x="584" y="108" text-anchor="end" font-size="9" font-weight="700" fill="currentColor" opacity="0.8">interior</text>
  <text x="330" y="306" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.7">If the dashed slopes were parallel, GWR would be unnecessary &#8212; testing that is step one, not step six</text>
</svg>

Before fitting anything, test whether the dashed lines really do differ. A GWR run on data whose
relationship is genuinely stationary produces a coefficient surface that wanders only as far as
sampling noise allows, and reporting that wandering as geographic variation is the single most
common way GWR is misused in published health analyses.

## Prerequisites

Pin the stack so the bandwidth search and the output hash reproduce exactly across reviewers:

- `python` 3.11
- `geopandas` 0.14.4 (pulls `shapely` 2.0.x, `pyproj` 3.6.x)
- `mgwr` 2.2.1 — the GWR/MGWR estimator and bandwidth search
- `libpysal` 4.12.1 — spatial data structures mgwr builds on
- `numpy` 1.26.4, `pyarrow` 16.1.0 for GeoParquet output

Input state assumed by the code:

- **Units** as a polygon `GeoDataFrame` with a stable `geoid` column, one variance-stabilized disease-rate column, and one or more numeric covariate columns.
- **CRS:** a single projected/metric CRS for the layer. If you are unsure the reprojection is correct, resolve it with [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) before running anything here — GWR on geographic degrees is silently wrong, not merely imprecise.
- **Response** already smoothed upstream (empirical-Bayes or a log/`arcsine` transform) so a handful of tiny-denominator units do not dominate the local fits.

## Step-by-Step Solution

The function below builds coordinates from projected centroids, standardizes the covariates, searches an adaptive bandwidth by AICc, fits GWR, and extracts local coefficients alongside multiple-comparison-filtered local t-values. It logs a structured audit line and returns a tidy `GeoDataFrame`.

```python
# python 3.11
# mgwr==2.2.1  libpysal==4.12.1  geopandas==0.14.4  numpy==1.26.4
import json
import logging
import numpy as np
import geopandas as gpd
from mgwr.sel_bw import Sel_BW
from mgwr.gwr import GWR

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("gwr.fit")


def fit_disease_gwr(gdf, y_col, x_cols, *, kernel="bisquare", fixed=False):
    # --- guard: metric CRS or the kernel bandwidth is meaningless -------------
    if gdf.crs is None or gdf.crs.is_geographic:
        raise ValueError("Reproject to a projected CRS before GWR (degrees != metres).")

    # --- deterministic order => reproducible search and byte-stable output -----
    gdf = gdf.sort_values("geoid").reset_index(drop=True)

    # --- step 1: coordinates from projected representative points --------------
    pts = gdf.geometry.representative_point()      # guaranteed inside the polygon
    coords = np.column_stack([pts.x.to_numpy(), pts.y.to_numpy()])

    # --- step 2: response + standardized design matrix -------------------------
    y = gdf[[y_col]].to_numpy(float)
    X_raw = gdf[x_cols].to_numpy(float)
    mu, sd = X_raw.mean(axis=0), X_raw.std(axis=0)
    if np.any(sd == 0):
        raise ValueError(f"Zero-variance covariate(s): {np.array(x_cols)[sd == 0]}")
    X = (X_raw - mu) / sd                          # z-scores => comparable betas

    # --- step 3: bandwidth search (adaptive kNN by default) --------------------
    bw = Sel_BW(coords, y, X, kernel=kernel, fixed=fixed).search(criterion="AICc")
    log.info("selected bandwidth: %s (kernel=%s fixed=%s)", bw, kernel, fixed)

    # --- step 4: fit -----------------------------------------------------------
    res = GWR(coords, y, X, bw=bw, kernel=kernel, fixed=fixed).fit()
    log.info("GWR fit: AICc=%.2f R2=%.3f ENP=%.1f", res.aicc, res.R2, res.ENP)

    # --- step 5: local coefficients + corrected local t-values -----------------
    # filter_tvals() applies a dependent multiple-comparison correction and
    # zeroes local t-values that fail it, so only trustworthy locals survive.
    betas = res.params
    t_adj = res.filter_tvals()

    out = gdf[["geoid", "geometry"]].copy()
    names = ["intercept"] + list(x_cols)
    for k, name in enumerate(names):
        out[f"beta_{name}"] = betas[:, k]
        out[f"t_{name}"] = t_adj[:, k]
        out[f"sig_{name}"] = t_adj[:, k] != 0       # locally significant flag

    log.info("audit=%s", json.dumps({
        "mgwr_version": "2.2.1", "kernel": kernel, "fixed": fixed,
        "bandwidth": float(bw), "criterion": "AICc",
        "aicc": round(float(res.aicc), 2), "enp": round(float(res.ENP), 1),
        "n_units": int(len(gdf)), "covariates": list(x_cols),
    }))
    return out, res, float(bw)
```

Two design choices are load-bearing. First, `representative_point()` rather than `centroid` guarantees the coordinate falls inside its polygon even for concave counties, so no unit is anchored in a lake or across a bay. Second, `filter_tvals()` is what turns a wall of raw per-unit t-tests into defensible local significance — without it, a few dozen units will read "significant" purely by chance and light up the map with phantom local effects.

To compare against the global baseline you were trying to improve on, fit an OLS with the same standardized inputs and read the AICc difference:

```python
# mgwr bundles a plain OLS with matching diagnostics for a like-for-like AICc.
from mgwr.gwr import GWR
import numpy as np

def gwr_vs_ols_aicc(coords, y, X, bw, kernel="bisquare", fixed=False):
    gwr = GWR(coords, y, X, bw=bw, kernel=kernel, fixed=fixed).fit()
    # a "global" GWR with an enormous bandwidth reproduces the OLS fit
    n = len(y)
    ols = GWR(coords, y, X, bw=n - 1, kernel=kernel, fixed=fixed).fit()
    return {"gwr_aicc": float(gwr.aicc), "ols_aicc": float(ols.aicc),
            "improvement": float(ols.aicc - gwr.aicc)}
```

A meaningfully positive `improvement` (a rule of thumb is an AICc drop greater than 2–3) is the evidence that letting the coefficients vary was worth the extra parameters — that non-stationarity is real and not an artefact.

Finally, persist the surface with provenance so the layer is auditable:

```python
# geopandas==0.14.4  pyarrow==16.1.0
import datetime as dt, hashlib, json

def write_local_coeffs(out, *, bandwidth, kernel, fixed, covariates, path):
    cfg = {"kernel": kernel, "fixed": fixed, "bandwidth": bandwidth,
           "criterion": "AICc", "covariates": list(covariates)}
    cfg_hash = hashlib.sha256(json.dumps(cfg, sort_keys=True).encode()).hexdigest()
    out.to_parquet(path, index=True, schema_metadata={
        "title": "GWR local coefficient surface",
        "mgwr_version": "2.2.1",
        "crs_authority": out.crs.to_authority()[1],
        "config_sha256": cfg_hash,
        "generated_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
        "lineage": "GWR on projected representative points; standardized covariates; "
                   "AICc bandwidth; local t-values multiple-comparison filtered",
    })
    return cfg_hash
```

## Validation & Edge Cases

**1. Local multicollinearity inside the kernel window.** Two covariates can be uncorrelated across the whole study area yet nearly collinear inside a small local neighborhood, which makes those local coefficients swing wildly. Check it before you trust any regional pattern:

```python
lc = res.local_collinearity()      # returns local condition numbers (and VIFs)
cond = lc[0].ravel()
flagged = int((cond > 30).sum())
log.warning(json.dumps({"event": "local_collinearity",
                        "units_cond_gt_30": flagged, "max_cond": float(cond.max())}))
```

```text
WARNING {"event":"local_collinearity","units_cond_gt_30":14,"max_cond":58.7}
```

Condition numbers above ~30 mark regions where the local betas are not separable — report those areas as indeterminate rather than interpreting the coefficient.

**2. A bandwidth so small the surface is noise.** If `Sel_BW` returns an adaptive neighbor count barely above the covariate count, the effective number of parameters approaches the unit count and GWR is memorizing, not modeling:

```python
if res.ENP > 0.8 * len(out):
    log.warning(json.dumps({"event": "overfit_risk", "enp": round(float(res.ENP), 1),
                            "n_units": int(len(out))}))
```

The fix is not to trust the pretty surface — widen the bandwidth (or drop a covariate) and re-search. Tuning the bandwidth criterion is covered in [Choosing Adaptive vs Fixed Bandwidth for GWR](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/geographically-weighted-regression/choosing-adaptive-vs-fixed-gwr-bandwidth/).

**3. Residual spatial structure the local model failed to absorb.** GWR should leave residuals that look spatially random. Map the significant-coefficient surface (`sig_<covariate>`) and inspect the residuals; if clustering remains, a global spatial-dependence model such as [Spatial Lag & Error Regression](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-lag-and-error-regression/) may be the better tool for this dataset, or the response needs further stabilization.

The diagnostic that closes the loop is the one applied to the residuals, because a correctly
specified local model should have exhausted the spatial structure it was fitted to absorb:

<svg viewBox="0 0 660 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Moran's I of model residuals before and after fitting geographically weighted regression, with the permutation null distribution" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>Residual Autocorrelation Before and After the Local Fit</title>
  <desc>A permutation null distribution of Moran's I centred slightly below zero. The residuals of a global ordinary least squares fit sit far into the right tail at 0.41 with a pseudo p-value below 0.001, showing strong leftover spatial structure. The residuals of the geographically weighted fit sit at 0.04, comfortably inside the null distribution, which is the result a correctly specified local model should produce. A residual Moran's I still in the tail after GWR means the bandwidth or the covariates are wrong.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Where the residual Moran's I has to land</text>
  <text x="330" y="42" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">999-permutation null of I on the model residuals</text>
  <line x1="60" y1="230" x2="628" y2="230" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <path d="M92,230 C140,228 168,206 200,160 C224,124 244,84 268,80 C292,76 312,116 336,158 C368,206 396,227 440,230" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.8" opacity="0.75"/>
  <text x="268" y="68" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.8">permutation null</text>
  <line x1="268" y1="230" x2="268" y2="88" stroke="currentColor" stroke-width="1" opacity="0.3" stroke-dasharray="3 3"/>
  <text x="268" y="248" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">E[I] = &#8722;1/(n&#8722;1)</text>
  <text x="140" y="248" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">&#8722;0.2</text>
  <text x="404" y="248" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">0.2</text>
  <text x="540" y="248" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">0.4</text>
  <line x1="304" y1="230" x2="304" y2="150" stroke="currentColor" stroke-width="2.4" opacity="0.85"/>
  <circle cx="304" cy="150" r="5" fill="currentColor" opacity="0.9"/>
  <text x="304" y="138" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">GWR residuals</text>
  <text x="304" y="125" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">I = 0.04, p = 0.31</text>
  <line x1="562" y1="230" x2="562" y2="150" stroke="currentColor" stroke-width="2.4" opacity="0.85"/>
  <circle cx="562" cy="150" r="5" fill="currentColor" opacity="0.9"/>
  <text x="562" y="138" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">OLS residuals</text>
  <text x="562" y="125" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">I = 0.41, p &lt; 0.001</text>
  <text x="330" y="276" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">A GWR whose residuals are still in the tail has not absorbed the structure &#8212; re-check bandwidth first</text>
  <text x="330" y="292" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.62">then the covariate set, then whether the process is spatial at all</text>
</svg>

## Compliance Notes

For regulatory defensibility, three artifacts must be logged for every run. Persist the resolved `bandwidth`, `kernel`, and `fixed` flag together with the pinned `mgwr` version — because the bandwidth is searched rather than set, this triplet is what lets a reviewer re-fit deterministically instead of re-running the search. Record the SHA-256 configuration hash and the CRS authority code embedded by `write_local_coeffs`, so the exact input parameters are bound to the output layer. And never publish a coefficient map without its companion significance flag: a strongly-coloured but non-significant region is the most common way a GWR surface is over-read, and masking those units is a disclosure-control step, not a cosmetic one.

## Related Topics

- [Geographically Weighted Regression for Disease-Rate Modeling](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/geographically-weighted-regression/) — the parent guide covering kernels, bandwidth theory, and MGWR.
- [Choosing Adaptive vs Fixed Bandwidth for GWR](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/geographically-weighted-regression/choosing-adaptive-vs-fixed-gwr-bandwidth/) — how the bandwidth setting in step 3 changes the surface.
- [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) — the projection discipline every distance-weighted fit depends on.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Fit GWR for Disease-Rate Covariates in Python",
  "description": "Build coordinates from projected centroids, standardize covariates, search a bandwidth by AICc, fit GWR with mgwr, extract multiple-comparison-filtered local t-values, and write a provenance-stamped GeoParquet of local coefficients.",
  "step": [
    { "@type": "HowToStep", "name": "Build projected coordinates", "text": "Guard for a projected CRS, sort by stable geoid, and build a coordinate array from representative interior points so each unit is anchored inside its polygon." },
    { "@type": "HowToStep", "name": "Standardize covariates", "text": "Z-score the covariates so local coefficients are comparable across space and across variables, rejecting any zero-variance column." },
    { "@type": "HowToStep", "name": "Search the bandwidth", "text": "Use Sel_BW to search an adaptive or fixed bandwidth by minimizing AICc and log the resolved value." },
    { "@type": "HowToStep", "name": "Fit and extract locals", "text": "Fit GWR at the selected bandwidth and extract per-unit local coefficients plus multiple-comparison-filtered local t-values with a significance flag." },
    { "@type": "HowToStep", "name": "Validate and persist", "text": "Check local collinearity and overfitting, compare AICc against OLS, then write a GeoParquet of local coefficients with a SHA-256 config hash and CRS authority embedded." }
  ]
}
</script>
