---
title: "Geographically Weighted Regression for Disease-Rate Modeling"
description: "Fit local regressions with GWR so disease-rate covariate coefficients vary across space — kernel and bandwidth choice, an mgwr Python pipeline, local t-values, MGWR comparison, and audit controls."
slug: "geographically-weighted-regression"
type: "guide"
breadcrumb: "Geographically Weighted Regression"
datePublished: "2026-07-13"
dateModified: "2026-07-13"
---
# Geographically Weighted Regression for Disease-Rate Modeling

A single global regression coefficient assumes a covariate's effect on disease rates is identical everywhere; geographically weighted regression relaxes that by fitting a local model at every spatial unit, and it extends the regression toolkit in [Disease Clustering & Spatial Statistical Modeling](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/). GWR maps where a driver such as poverty, age structure, or air quality actually moves incidence — and, critically for public health, where its sign flips between regions that a global ordinary least squares (OLS) model would average into a single misleading number.

The problem GWR solves is spatial non-stationarity: the assumption that one relationship holds across the whole study area is often false in epidemiology. Poverty may raise respiratory-disease rates sharply in a dense industrial corridor, have almost no measurable effect in an affluent suburban belt, and be confounded by altitude or humidity in a rural interior. A global model reports the population-weighted average of those distinct regimes — a coefficient that describes nowhere in particular and can be significant, null, or wrong-signed depending only on how the study area was drawn.

## Concept & Epidemiological Alignment

GWR is a local regression. Instead of estimating one coefficient vector $\beta$ for the entire dataset, it estimates a separate coefficient vector at each location $(u, v)$ by re-fitting a weighted least squares model in which nearby observations count more than distant ones. The estimator at location $(u, v)$ is:

$$\hat{\beta}(u, v) = \left(X^{\top} W(u, v)\, X\right)^{-1} X^{\top} W(u, v)\, y$$

where $X$ is the design matrix of covariates, $y$ is the disease-rate response, and $W(u, v)$ is a diagonal matrix of geographic weights that depends on the location being fitted. Every unit gets its own $W(u, v)$, so the model produces one coefficient *surface* per covariate rather than one number. Where a spatial-lag or spatial-error model (covered under [Spatial Lag & Error Regression](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-lag-and-error-regression/)) keeps the coefficients global and instead absorbs spatial dependence through an autoregressive term, GWR keeps the errors simple and lets the *coefficients themselves* carry the spatial structure. The two are complementary lenses on the same residual problem, not substitutes.

The weights come from a distance-decay kernel centered on the fit point. The two standard choices are the Gaussian kernel, which is continuous and never reaches zero,

$$w_{ij} = \exp\!\left(-\tfrac{1}{2}\left(\frac{d_{ij}}{b}\right)^{2}\right),$$

and the bisquare kernel, which is compact — it assigns zero weight beyond the bandwidth $b$ and so bounds each local fit to a finite neighborhood,

$$w_{ij} = \begin{cases}\left[1 - \left(\dfrac{d_{ij}}{b}\right)^{2}\right]^{2}, & d_{ij} \le b \\[2mm] 0, & d_{ij} > b\end{cases}$$

Here $d_{ij}$ is the distance from fit location $i$ to observation $j$ and $b$ is the bandwidth. Bandwidth is the single most consequential parameter: too small and each local fit sees too few observations, producing noisy, overfit coefficients; too large and GWR collapses back toward global OLS. The choice between a fixed-distance $b$ and an adaptive nearest-neighbor $b$ is important enough to have its own guide — see [Choosing Adaptive vs Fixed Bandwidth for GWR](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/geographically-weighted-regression/choosing-adaptive-vs-fixed-gwr-bandwidth/).

The contrast between what a global model reports and what GWR reveals is the whole reason to reach for it:

<svg viewBox="0 0 760 430" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Comparison of a uniform global OLS coefficient against a spatially varying GWR coefficient surface" style="width:100%;max-width:760px;display:block;margin:1.5rem auto">
  <title>Global OLS Coefficient vs GWR Coefficient Surface</title>
  <desc>Two nine-cell map panels for the same covariate. The left panel, global OLS, shows the identical coefficient value 0.42 in every cell — one relationship imposed everywhere. The right panel, GWR, shows the coefficient varying cell by cell from strongly positive in the top-left through near zero in the centre to negative in the lower-left, so the sign of the covariate effect reverses across the study area. A labelled arrow between the panels marks that both describe the same covariate.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="gwr-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <text x="180" y="40" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">Global OLS</text>
  <text x="180" y="58" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">one coefficient for every unit</text>
  <rect x="30" y="70" width="300" height="240" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.55"/>
  <line x1="130" y1="70" x2="130" y2="310" stroke="currentColor" stroke-width="1" opacity="0.3"/>
  <line x1="230" y1="70" x2="230" y2="310" stroke="currentColor" stroke-width="1" opacity="0.3"/>
  <line x1="30" y1="150" x2="330" y2="150" stroke="currentColor" stroke-width="1" opacity="0.3"/>
  <line x1="30" y1="230" x2="330" y2="230" stroke="currentColor" stroke-width="1" opacity="0.3"/>
  <text x="80" y="114" text-anchor="middle" font-size="11" fill="currentColor">0.42</text>
  <text x="180" y="114" text-anchor="middle" font-size="11" fill="currentColor">0.42</text>
  <text x="280" y="114" text-anchor="middle" font-size="11" fill="currentColor">0.42</text>
  <text x="80" y="194" text-anchor="middle" font-size="11" fill="currentColor">0.42</text>
  <text x="180" y="194" text-anchor="middle" font-size="11" fill="currentColor">0.42</text>
  <text x="280" y="194" text-anchor="middle" font-size="11" fill="currentColor">0.42</text>
  <text x="80" y="274" text-anchor="middle" font-size="11" fill="currentColor">0.42</text>
  <text x="180" y="274" text-anchor="middle" font-size="11" fill="currentColor">0.42</text>
  <text x="280" y="274" text-anchor="middle" font-size="11" fill="currentColor">0.42</text>
  <text x="580" y="40" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">GWR</text>
  <text x="580" y="58" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">coefficient surface B(u,v)</text>
  <rect x="430" y="70" width="300" height="240" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.55"/>
  <rect x="430" y="70" width="100" height="80" fill="currentColor" fill-opacity="0.07"/>
  <rect x="430" y="230" width="100" height="80" fill="currentColor" fill-opacity="0.07"/>
  <rect x="530" y="230" width="100" height="80" fill="currentColor" fill-opacity="0.07"/>
  <line x1="530" y1="70" x2="530" y2="310" stroke="currentColor" stroke-width="1" opacity="0.3"/>
  <line x1="630" y1="70" x2="630" y2="310" stroke="currentColor" stroke-width="1" opacity="0.3"/>
  <line x1="430" y1="150" x2="730" y2="150" stroke="currentColor" stroke-width="1" opacity="0.3"/>
  <line x1="430" y1="230" x2="730" y2="230" stroke="currentColor" stroke-width="1" opacity="0.3"/>
  <text x="480" y="114" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">0.61</text>
  <text x="580" y="114" text-anchor="middle" font-size="11" fill="currentColor">0.44</text>
  <text x="680" y="114" text-anchor="middle" font-size="11" fill="currentColor">0.12</text>
  <text x="480" y="194" text-anchor="middle" font-size="11" fill="currentColor">0.30</text>
  <text x="580" y="194" text-anchor="middle" font-size="11" fill="currentColor">0.05</text>
  <text x="680" y="194" text-anchor="middle" font-size="11" fill="currentColor">0.28</text>
  <text x="480" y="274" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">-0.19</text>
  <text x="580" y="274" text-anchor="middle" font-size="11" fill="currentColor">0.08</text>
  <text x="680" y="274" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">-0.31</text>
  <line x1="336" y1="190" x2="424" y2="190" stroke="currentColor" stroke-width="1.5" opacity="0.6" marker-end="url(#gwr-arr)"/>
  <text x="380" y="182" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.65">same</text>
  <text x="380" y="205" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.65">covariate</text>
  <text x="380" y="360" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">shaded cells mark where the local effect weakens or reverses sign</text>
  <text x="380" y="410" text-anchor="middle" font-size="11" font-weight="600" fill="currentColor" opacity="0.65">GWR replaces one imposed coefficient with a per-unit surface that exposes regional reversals</text>
</svg>

Reach for GWR when the scientific question is explicitly *where does this relationship hold, and where does it break*, and when you have enough units (roughly 150+) to support a stable local fit. Prefer a global model when the relationship is genuinely constant, when the unit count is small, or when a single interpretable coefficient is what a policy audience needs. GWR is descriptive and exploratory first; it is not a substitute for a causal design, and a coefficient surface is a hypothesis generator, not proof of a local mechanism.

## Method-Selection Table

| Method | Coefficients | Handles spatial dependence via | Use when | Main risk |
|---|---|---|---|---|
| OLS | Global, one per covariate | Nothing — assumes independent errors | Relationship is stationary; small n; you need one headline number | Averages away regional reversals; autocorrelated residuals invalidate inference |
| Spatial lag / error | Global | An autoregressive term on $y$ or the error | Dependence is a nuisance you want to model out, coefficients still assumed constant | Still reports one coefficient per covariate |
| GWR | Local, one surface per covariate, single bandwidth | Letting coefficients vary over space | Non-stationarity is the question; all covariates vary at a similar scale | One bandwidth forces every covariate to the same spatial scale; overfitting |
| MGWR | Local, one surface per covariate, covariate-specific bandwidth | Per-covariate spatial scale | Some drivers act regionally and others locally | Slower to fit; heavier configuration and audit surface |

The progression down the table trades interpretability and speed for spatial flexibility. Multiscale GWR (MGWR) is the natural next step once you accept non-stationarity but reject the assumption — baked into plain GWR — that every covariate operates at one shared bandwidth; population age structure may vary smoothly at a regional scale while a point-source pollutant acts within a few kilometres.

## Spatial Data Prerequisites

GWR is built on distances, so its correctness depends entirely on a metric coordinate system. Running it on unprojected WGS84 degrees makes the kernel bandwidth a nonsense quantity — a "kilometre" of decay means something different at every latitude. Reproject every layer to a single projected CRS before you compute a centroid or a distance, following [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/); an equal-area projection such as EPSG:5070 for CONUS-scale work, or the local UTM/State Plane zone for a single region, keeps the decay geometry honest.

Minimum inputs before a fit:

- **Response:** a disease rate, ideally variance-stabilized (an empirical-Bayes smoothed rate or a log/`arcsine`-transformed rate) so that a few tiny-denominator units do not dominate the local fits.
- **Covariates:** numeric, standardized to zero mean and unit variance so local coefficients are comparable in magnitude across space and across variables.
- **Geometry:** polygon units reduced to representative interior points, or event points aggregated to units; centroids must fall inside their polygon (use a point-on-surface fallback for concave shapes).
- **CRS:** one documented projected CRS for all layers; no geographic-coordinate arithmetic anywhere.
- **Unit count:** enough units that the smallest local sample (set by the bandwidth) still exceeds the number of covariates by a comfortable margin.

The neighborhood structure GWR imposes through its kernel is conceptually the same object formalized in [Spatial Weights Matrix Construction](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-weights-matrix-construction/) — a continuous distance-decay weighting rather than a binary contiguity rule, but a spatial-weights specification nonetheless, and one that must be logged with the same discipline.

## Production Implementation

The reference implementation uses the [mgwr](https://mgwr.readthedocs.io/en/latest/) package with [libpysal](https://pysal.org/libpysal/) and [GeoPandas](https://geopandas.org/en/stable/). It searches for a bandwidth by minimizing the corrected Akaike Information Criterion (AICc), fits the model, and extracts local coefficients together with local $t$-values so that non-significant local estimates can be masked out on the map.

```python
# Pinned: mgwr==2.2.1, libpysal==4.12.1, geopandas==0.14.4, numpy==1.26.4, scipy==1.13.1
import hashlib
import json
import logging
import numpy as np
import geopandas as gpd
from mgwr.sel_bw import Sel_BW
from mgwr.gwr import GWR

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("gwr")


def fit_gwr(gdf, y_col, x_cols, *, kernel="bisquare", fixed=False, criterion="AICc"):
    """Fit GWR on a projected GeoDataFrame and return coefficients + local t-values.

    gdf     : GeoDataFrame with a projected CRS and a stable 'geoid' column
    y_col   : disease-rate response column (variance-stabilized upstream)
    x_cols  : list of covariate columns
    kernel  : 'bisquare' (compact) or 'gaussian' (continuous)
    fixed   : False -> adaptive nearest-neighbour bandwidth; True -> fixed distance
    """
    # 1. CRS gate: distances are meaningless in degrees.
    if gdf.crs is None or gdf.crs.is_geographic:
        raise ValueError("Reproject to a projected/metric CRS before GWR.")

    # 2. Deterministic ordering => reproducible bandwidth search and output.
    gdf = gdf.sort_values("geoid").reset_index(drop=True)

    # 3. Coordinates from representative interior points (safe for concave polygons).
    pts = gdf.geometry.representative_point()
    coords = np.column_stack([pts.x.to_numpy(), pts.y.to_numpy()])

    # 4. Response and standardized design matrix.
    y = gdf[[y_col]].to_numpy(float)
    X = gdf[x_cols].to_numpy(float)
    X = (X - X.mean(axis=0)) / X.std(axis=0)  # z-scores => comparable local betas

    # 5. Data-driven bandwidth search (adaptive kNN count or fixed distance).
    selector = Sel_BW(coords, y, X, kernel=kernel, fixed=fixed)
    bw = selector.search(criterion=criterion)
    log.info("bandwidth search complete: bw=%s kernel=%s fixed=%s crit=%s",
             bw, kernel, fixed, criterion)

    # 6. Fit and summarize.
    model = GWR(coords, y, X, bw=bw, kernel=kernel, fixed=fixed)
    results = model.fit()
    log.info("GWR fit: AICc=%.2f R2=%.3f ENP=%.1f",
             results.aicc, results.R2, results.ENP)

    # 7. Local coefficients (col 0 = intercept) and filtered local t-values.
    #    filter_tvals applies a dependent multiple-comparison correction.
    betas = results.params                      # (n_units, k+1)
    t_filtered = results.filter_tvals()         # non-sig local t-values -> 0

    out = gdf.copy()
    for k, name in enumerate(["intercept"] + list(x_cols)):
        out[f"beta_{name}"] = betas[:, k]
        out[f"t_{name}"] = t_filtered[:, k]

    # 8. Provenance for audit: the run is only defensible if it re-runs identically.
    provenance = {
        "mgwr_version": "2.2.1",
        "kernel": kernel,
        "fixed_bandwidth": fixed,
        "bandwidth": float(bw),
        "criterion": criterion,
        "n_units": int(len(gdf)),
        "covariates": list(x_cols),
        "config_sha256": hashlib.sha256(
            json.dumps({"kernel": kernel, "fixed": fixed, "bw": float(bw),
                        "crit": criterion, "x": list(x_cols)}, sort_keys=True).encode()
        ).hexdigest(),
    }
    log.info("provenance=%s", json.dumps(provenance))
    return out, results, provenance
```

The returned `GeoDataFrame` carries one `beta_<covariate>` column and one `t_<covariate>` column per predictor. Mapping the beta column produces the coefficient surface; masking cells where the filtered $t$-value is zero prevents you from over-interpreting local estimates that are not distinguishable from no effect. Because `filter_tvals()` applies a correction that accounts for the many local hypotheses being tested at once, the surviving significant cells are far more trustworthy than a raw per-unit cutoff would leave.

```python
# Map local coefficients, masking locally non-significant units.
# Pinned: geopandas==0.14.4, matplotlib==3.8.4
import matplotlib.pyplot as plt

def map_local_coefficient(out, covariate, ax=None):
    col, tcol = f"beta_{covariate}", f"t_{covariate}"
    ax = ax or plt.gca()
    signif = out[out[tcol] != 0]     # keep only locally significant units
    masked = out[out[tcol] == 0]
    masked.plot(ax=ax, color="none", edgecolor="grey", linewidth=0.3)  # hatch-out
    signif.plot(ax=ax, column=col, cmap="RdBu", legend=True,
                edgecolor="white", linewidth=0.2)
    ax.set_title(f"Local coefficient for {covariate} (non-sig units left blank)")
    ax.set_axis_off()
    return ax
```

Bandwidth is not a nuisance parameter to be optimised away; it is the dial that sets how local
"local" is, and the search surface it produces has a floor bounded on both sides by different
failures:

<svg viewBox="0 0 660 336" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="AICc against GWR bandwidth showing a minimum at 160 neighbours, with a collinearity-risk band at small bandwidths and an over-smoothing band at large ones" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>The Bandwidth Search Surface and Its Two Failure Bands</title>
  <desc>A U-shaped curve of corrected Akaike information criterion against bandwidth measured in nearest neighbours. The curve falls steeply from a bandwidth of twenty, reaches its minimum at about one hundred and sixty neighbours, and rises again toward two hundred and sixty. A shaded band on the left marks bandwidths where local condition numbers exceed thirty and coefficients become unstable. A shaded band on the right marks bandwidths so wide that the local model has collapsed back toward global ordinary least squares. The minimum is only meaningful because it sits between them.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">The AICc minimum is only trustworthy between the two failure bands</text>
  <rect x="80" y="56" width="90" height="214" rx="4" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1" opacity="0.35"/>
  <text x="125" y="72" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor" opacity="0.8">collinearity</text>
  <text x="125" y="85" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.7">cond. no. &gt; 30</text>
  <rect x="530" y="56" width="90" height="214" rx="4" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1" opacity="0.35"/>
  <text x="575" y="72" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor" opacity="0.8">over-smoothed</text>
  <text x="575" y="85" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.7">&#8594; global OLS</text>
  <line x1="80" y1="270" x2="80" y2="56" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <line x1="80" y1="270" x2="632" y2="270" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="70" y="220" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">1200</text>
  <text x="70" y="155" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">1250</text>
  <text x="70" y="90" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">1300</text>
  <text x="40" y="163" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor" transform="rotate(-90 40 163)">AICc</text>
  <path d="M80,80 L125,128 L170,167 L215,197 L260,218 L305,232 L350,239 L395,240 L440,235 L485,223 L530,204 L575,175 L620,140" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.9"/>
  <line x1="395" y1="240" x2="395" y2="270" stroke="currentColor" stroke-width="1.2" opacity="0.45" stroke-dasharray="4 3"/>
  <circle cx="395" cy="240" r="5.5" fill="currentColor" opacity="0.9"/>
  <text x="148" y="286" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">50</text>
  <text x="260" y="286" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">100</text>
  <text x="485" y="286" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">200</text>
  <text x="598" y="286" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">250</text>
  <text x="395" y="304" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">AICc minimum at 160 neighbours</text>
  <text x="330" y="322" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.68">bandwidth (nearest neighbours) &#8212; a minimum inside either shaded band is a warning, not a result</text>
</svg>

An optimiser that lands inside the left band has found a bandwidth at which the local design matrix
is nearly singular; the AICc is low because the model is fitting noise, and the coefficient surface
that results will swing wildly between adjacent units. A minimum inside the right band means the
local model has degenerated into global OLS and the whole exercise has bought nothing. Always report
the selected bandwidth together with the local condition-number distribution, so a reviewer can see
which side of the surface the answer came from.

## Parameter Selection & Tuning

Four decisions govern a GWR fit, and each must be recorded, not defaulted:

- **Kernel shape.** Bisquare is compact and usually preferred for surveillance data because each local fit is bounded to a genuine neighborhood; Gaussian is smoother but lets every observation influence every fit, which can leak signal across sharp regional boundaries. Report which you used — the coefficient surface is not comparable across kernels.
- **Fixed vs adaptive bandwidth.** A fixed-distance kernel uses the same radius everywhere; an adaptive kernel uses the same *number of neighbors* everywhere, expanding in sparse areas and contracting in dense ones. For the heterogeneous population densities typical of health geography, adaptive is the safer default — the reasoning and diagnostics are worked through in the dedicated bandwidth guide.
- **Bandwidth criterion.** `Sel_BW.search()` minimizes AICc by default, which penalizes the effective number of parameters and so guards against the overfitting a raw cross-validation score can miss. Cross-validation (`criterion="CV"`) is an alternative but tends to select smaller, noisier bandwidths.
- **Effective degrees of freedom.** After fitting, check `results.ENP` (effective number of parameters) and `results.tr_S`. A model whose ENP approaches the unit count is overfit — the bandwidth is too small and every local fit is memorizing its neighborhood.

When you suspect covariates act at genuinely different spatial scales, refit with MGWR and compare AICc; a materially lower AICc for MGWR is evidence that forcing all coefficients through one bandwidth was distorting the surfaces. Whatever you choose, hold the random state and library versions fixed so the bandwidth search is reproducible.

## Edge Cases & Failure Modes

- **Local multicollinearity.** Two covariates can be uncorrelated globally yet nearly collinear inside a small local window, which inflates and destabilizes local coefficients. Compute the local condition number and local variance-inflation factors (mgwr exposes `local_collinearity()` on the results object); condition numbers above ~30 in a region mean those local betas are not interpretable there.
- **Small local samples.** An adaptive bandwidth that resolves to a neighbor count barely above the covariate count yields high-variance, near-singular local fits. Raise the minimum neighbor count or drop a covariate rather than trusting the surface.
- **Overfitting from a tiny bandwidth.** If the search returns a bandwidth so small that ENP nears $n$, the "surface" is noise. Inspect AICc across the search path; a criterion curve with no clear minimum is a warning that the data do not support local estimation at all.
- **Edge effects.** Units at the study-area boundary borrow from fewer neighbors on one side, biasing their coefficients. Pad the study area with a buffer of units beyond the reporting boundary and clip the surface to the reporting area only at output.
- **Unstable rates in the response.** A raw rate from a tiny denominator is dominated by Poisson noise; feed GWR a variance-stabilized rate, or the local fits will chase sampling artefacts. Diagnosing whether residual spatial structure remains is exactly the job of [Global & Local Moran's I Implementation](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/) — run Moran's I on the GWR residuals; near-zero autocorrelation confirms the local model has absorbed the spatial structure a global model left in its residuals.

A coefficient surface should never be published on its own. It is one of three surfaces the fit
produces, and the other two say whether the first is worth reading:

<svg viewBox="0 0 720 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Three GWR diagnostic surfaces side by side: the coefficient surface, local R squared, and local condition number with an unstable corner highlighted" style="width:100%;max-width:720px;display:block;margin:1.75rem auto">
  <title>The Three Surfaces a GWR Fit Produces</title>
  <desc>Three shaded grids. The first is the GWR coefficient surface, rising smoothly from left to right — the map an analyst wants to publish. The second is local R squared, highest in the centre of the study area and weak at the edges, showing where the model actually explains anything. The third is the local condition number, low almost everywhere but very high in the bottom-left corner, which is circled: in that corner the coefficients are numerically unstable and must not be mapped.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="360" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">One fit, three surfaces &#8212; publishing only the first is the classic GWR error</text>
  <text x="120" y="62" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">coefficient &#946;&#8321;(u,v)</text>
  <text x="360" y="62" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">local R&#178;</text>
  <text x="600" y="62" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">local condition number</text>
  <rect x="30" y="70" width="36" height="37.5" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="66" y="70" width="36" height="37.5" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="102" y="70" width="36" height="37.5" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="138" y="70" width="36" height="37.5" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="174" y="70" width="36" height="37.5" fill="currentColor" fill-opacity="0.38" stroke="currentColor" stroke-width="0.7" opacity="0.5"/>
  <rect x="30" y="107.5" width="36" height="37.5" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="66" y="107.5" width="36" height="37.5" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="102" y="107.5" width="36" height="37.5" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="138" y="107.5" width="36" height="37.5" fill="currentColor" fill-opacity="0.34" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="174" y="107.5" width="36" height="37.5" fill="currentColor" fill-opacity="0.42" stroke="currentColor" stroke-width="0.7" opacity="0.5"/>
  <rect x="30" y="145" width="36" height="37.5" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="66" y="145" width="36" height="37.5" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="102" y="145" width="36" height="37.5" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="138" y="145" width="36" height="37.5" fill="currentColor" fill-opacity="0.4" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="174" y="145" width="36" height="37.5" fill="currentColor" fill-opacity="0.48" stroke="currentColor" stroke-width="0.7" opacity="0.5"/>
  <rect x="30" y="182.5" width="36" height="37.5" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="66" y="182.5" width="36" height="37.5" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="102" y="182.5" width="36" height="37.5" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="138" y="182.5" width="36" height="37.5" fill="currentColor" fill-opacity="0.32" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="174" y="182.5" width="36" height="37.5" fill="currentColor" fill-opacity="0.4" stroke="currentColor" stroke-width="0.7" opacity="0.5"/>
  <rect x="270" y="70" width="36" height="37.5" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="306" y="70" width="36" height="37.5" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="342" y="70" width="36" height="37.5" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="378" y="70" width="36" height="37.5" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="414" y="70" width="36" height="37.5" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="0.7" opacity="0.5"/>
  <rect x="270" y="107.5" width="36" height="37.5" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="306" y="107.5" width="36" height="37.5" fill="currentColor" fill-opacity="0.32" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="342" y="107.5" width="36" height="37.5" fill="currentColor" fill-opacity="0.44" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="378" y="107.5" width="36" height="37.5" fill="currentColor" fill-opacity="0.34" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="414" y="107.5" width="36" height="37.5" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="0.7" opacity="0.5"/>
  <rect x="270" y="145" width="36" height="37.5" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="306" y="145" width="36" height="37.5" fill="currentColor" fill-opacity="0.36" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="342" y="145" width="36" height="37.5" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="378" y="145" width="36" height="37.5" fill="currentColor" fill-opacity="0.38" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="414" y="145" width="36" height="37.5" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="0.7" opacity="0.5"/>
  <rect x="270" y="182.5" width="36" height="37.5" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="306" y="182.5" width="36" height="37.5" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="342" y="182.5" width="36" height="37.5" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="378" y="182.5" width="36" height="37.5" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="414" y="182.5" width="36" height="37.5" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="0.7" opacity="0.5"/>
  <rect x="510" y="70" width="36" height="37.5" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="546" y="70" width="36" height="37.5" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="582" y="70" width="36" height="37.5" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="618" y="70" width="36" height="37.5" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="654" y="70" width="36" height="37.5" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="0.7" opacity="0.5"/>
  <rect x="510" y="107.5" width="36" height="37.5" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="546" y="107.5" width="36" height="37.5" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="582" y="107.5" width="36" height="37.5" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="618" y="107.5" width="36" height="37.5" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="654" y="107.5" width="36" height="37.5" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="0.7" opacity="0.5"/>
  <rect x="510" y="145" width="36" height="37.5" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="546" y="145" width="36" height="37.5" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="582" y="145" width="36" height="37.5" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="618" y="145" width="36" height="37.5" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="654" y="145" width="36" height="37.5" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="0.7" opacity="0.5"/>
  <rect x="510" y="182.5" width="36" height="37.5" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.7" opacity="0.6"/><rect x="546" y="182.5" width="36" height="37.5" fill="currentColor" fill-opacity="0.42" stroke="currentColor" stroke-width="0.7" opacity="0.6"/><rect x="582" y="182.5" width="36" height="37.5" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="618" y="182.5" width="36" height="37.5" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="654" y="182.5" width="36" height="37.5" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="0.7" opacity="0.5"/>
  <circle cx="546" cy="196" r="36" fill="none" stroke="currentColor" stroke-width="2" opacity="0.85" stroke-dasharray="6 4"/>
  <text x="120" y="246" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">the map you want to publish</text>
  <text x="360" y="246" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">where the model explains anything</text>
  <text x="600" y="246" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">where the coefficients are unstable</text>
  <text x="360" y="278" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Mask the first surface wherever the second is weak or the third is high &#8212; the circled corner is both</text>
</svg>

## Compliance & Audit Controls

A GWR coefficient surface that informs where a health department targets an intervention must be reconstructable on demand. The non-negotiable record for one run is the pinned `mgwr` version, the kernel, the fixed-vs-adaptive flag, the searched bandwidth, the selection criterion, the covariate list and their standardization, the CRS authority code, and a SHA-256 hash binding that configuration to the output. Because the bandwidth is *searched* rather than set by hand, logging the resolved value is what lets a reviewer skip the search and re-fit deterministically.

```python
# Persist the coefficient surface with embedded provenance for audit.
# Pinned: geopandas==0.14.4, pyarrow==16.1.0
import datetime as dt

def write_gwr_surface(out, provenance, path):
    provenance = dict(provenance)
    provenance["crs_authority"] = out.crs.to_authority()[1]
    provenance["generated_utc"] = dt.datetime.now(dt.timezone.utc).isoformat()
    # GeoParquet preserves CRS, column types, and bbox; embed lineage in metadata.
    out.to_parquet(path, index=True, schema_metadata={
        "title": "GWR local coefficient surface",
        "lineage": "GWR over projected units; standardized covariates; "
                   "AICc-selected bandwidth; local t-values multiple-comparison filtered",
        **{k: str(v) for k, v in provenance.items()},
    })
    return provenance["config_sha256"]
```

Suppress or hatch-out locally non-significant units in any published map, and never release a coefficient surface without the companion $t$-value surface — a strongly-coloured but non-significant region is the single most common way GWR output is over-read.

## Production Implementation Checklist

- [ ] All layers reprojected to one documented projected CRS before any distance or centroid computation
- [ ] Disease-rate response variance-stabilized upstream; covariates standardized to z-scores
- [ ] Representative interior points used for coordinates so centroids stay inside their polygon
- [ ] Bandwidth searched with AICc and the resolved value logged, not hand-set
- [ ] Kernel and fixed-vs-adaptive flag recorded; surfaces not compared across kernels
- [ ] Effective number of parameters (ENP) checked against unit count for overfitting
- [ ] Local multicollinearity (condition number / local VIF) checked before interpreting regional betas
- [ ] Local t-values multiple-comparison filtered; non-significant units masked on maps
- [ ] GWR residuals tested for residual spatial autocorrelation
- [ ] Config hashed (SHA-256), mgwr version and CRS authority embedded in the GeoParquet output

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Fit Geographically Weighted Regression for Disease-Rate Modeling",
  "description": "Fit a GWR model on projected disease-rate data with mgwr — search a bandwidth by AICc, extract local coefficients and filtered local t-values, and persist an audit-ready coefficient surface.",
  "step": [
    { "@type": "HowToStep", "name": "Project and prepare inputs", "text": "Reproject every layer to one projected CRS, variance-stabilize the disease-rate response, and standardize covariates to z-scores." },
    { "@type": "HowToStep", "name": "Build coordinates", "text": "Reduce polygons to representative interior points and stack them into a coordinate array in a stable, sorted order." },
    { "@type": "HowToStep", "name": "Search the bandwidth", "text": "Use Sel_BW with the chosen kernel and fixed-or-adaptive setting to search a bandwidth by minimizing AICc, and log the resolved value." },
    { "@type": "HowToStep", "name": "Fit and extract locals", "text": "Fit GWR at the selected bandwidth, then extract per-unit local coefficients and multiple-comparison-filtered local t-values." },
    { "@type": "HowToStep", "name": "Validate and persist", "text": "Check ENP for overfitting and local multicollinearity, test residuals for spatial autocorrelation, and write a GeoParquet coefficient surface with SHA-256 provenance." }
  ]
}
</script>
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    { "@type": "Question", "name": "How is GWR different from a spatial-lag or spatial-error model?", "acceptedAnswer": { "@type": "Answer", "text": "A spatial-lag or spatial-error model keeps the coefficients global and absorbs spatial dependence through an autoregressive term on the outcome or the error. GWR keeps the errors simple and instead lets the coefficients vary over space, producing one coefficient surface per covariate. They are complementary diagnoses of the same residual structure, not substitutes." } },
    { "@type": "Question", "name": "Why must GWR run in a projected CRS?", "acceptedAnswer": { "@type": "Answer", "text": "GWR weights observations by geographic distance through a kernel bandwidth. On unprojected degrees a kilometre of decay means something different at every latitude, so the kernel is geometrically meaningless. Reproject to an equal-area or local projected CRS before computing any centroid or distance." } },
    { "@type": "Question", "name": "Should I use a Gaussian or a bisquare kernel?", "acceptedAnswer": { "@type": "Answer", "text": "Bisquare is compact — it assigns zero weight beyond the bandwidth, bounding each local fit to a real neighborhood, which suits surveillance data with sharp regional boundaries. Gaussian is smoother but lets every observation influence every fit. Report which you used, because coefficient surfaces are not comparable across kernels." } },
    { "@type": "Question", "name": "When should I move from GWR to MGWR?", "acceptedAnswer": { "@type": "Answer", "text": "Move to MGWR when you suspect covariates act at different spatial scales — for example a regional age structure alongside a local point-source exposure. Plain GWR forces every covariate through one shared bandwidth; a materially lower AICc for MGWR is evidence that shared bandwidth was distorting the surfaces." } }
  ]
}
</script>

## Related Topics

- [Disease Clustering & Spatial Statistical Modeling](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/) — the parent section placing local regression alongside the autocorrelation and scan-statistic families.
- [Fitting GWR for Disease-Rate Covariates in Python](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/geographically-weighted-regression/fitting-gwr-for-disease-rate-covariates-in-python/) — a focused end-to-end mgwr walkthrough with provenance output.
- [Choosing Adaptive vs Fixed Bandwidth for GWR](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/geographically-weighted-regression/choosing-adaptive-vs-fixed-gwr-bandwidth/) — matching the kernel support to uneven population density.
- [Spatial Lag & Error Regression](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-lag-and-error-regression/) — the global alternative that models dependence rather than varying the coefficients.
- [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) — the projection discipline every distance-weighted method depends on.
