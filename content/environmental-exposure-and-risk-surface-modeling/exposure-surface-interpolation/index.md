---
title: "Interpolating Environmental Exposure Surfaces"
description: "Geostatistical interpolation of monitor data into a continuous exposure surface for health analysis — variogram fitting, ordinary and universal kriging, inverse distance weighting, and the prediction variance that makes the result usable in an epidemiological model."
slug: "exposure-surface-interpolation"
type: "topic"
breadcrumb: "Exposure Interpolation"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Interpolating Environmental Exposure Surfaces

This guide is part of the [Environmental Exposure & Risk Surface Modeling](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/) section. It covers the case where you have direct measurements of the exposure — a network of air quality monitors, well samples, noise loggers — and need a value everywhere, including the places nobody measured.

## Concept & Epidemiological Alignment

Interpolation answers a narrow question: given measurements at $n$ locations, what is the most defensible estimate at an unmeasured location? Geostatistical methods answer it by first estimating how quickly the measured quantity decorrelates with distance, then using that model to weight nearby observations. The weighting is not a heuristic — for kriging it is the set of weights that minimises expected squared prediction error under the fitted covariance model, which is why kriging alone returns a prediction variance along with the prediction.

That variance is the reason this family matters to epidemiology. Every other way of producing a surface hands you a number with no stated precision, and a number with no stated precision cannot be carried honestly into a health model. Kriging hands you $\hat{Z}(s_0)$ and $\sigma^2(s_0)$ at every location, and the second quantity is what tells you whether the eastern half of the state is being described or guessed.

The method's assumptions are strong and must be checked against surveillance reality rather than assumed. **Second-order stationarity** requires that the covariance between two points depends only on the vector between them, not on where they are — a state where one region is dominated by industrial sources and another by wildfire smoke violates it. **Isotropy**, the default in most fitting code, requires that decorrelation is the same in all directions, which prevailing winds routinely break. **Adequate sampling** means enough site pairs at short separations to estimate the variogram near the origin, where it matters most; below about thirty sites, the fitted model is largely an assumption in numerical clothing.

Interpolation is the right tool for regionally smooth exposures — fine particulate matter, ozone, temperature, groundwater chemistry. It is the wrong tool for anything whose variation is driven by a source at street scale, because the method's premise is that nearby places are similar, and a roadside and the garden behind it are not. For those, [Land-Use Regression for Air Pollution Exposure](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/land-use-regression-models/) is the correct family.

## Method Selection

| Method | Needs | Gives a variance | Good for | Breaks when |
|---|---|---|---|---|
| Inverse distance weighting | A power parameter only | No | Quick screening, very few sites | The power is unjustified; surface has bullseyes at data points |
| Ordinary kriging | Fitted variogram, ≥30 sites | Yes | Regionally smooth pollutants with a decent network | The mean drifts across the region, or anisotropy is ignored |
| Universal kriging | Variogram of residuals plus a trend model | Yes | A clear large-scale gradient, e.g. coast to interior | The trend is overfitted and eats the spatial signal |
| Regression kriging | Covariates on a grid plus residual variogram | Yes | Covariates explain much of the variation | Covariate rasters are unavailable at prediction locations |
| Nearest monitor | Nothing | No | Auditable coarse screening | Residences are far from sites; artificial boundary jumps |

The decision is mostly made by two facts you can measure before fitting anything: how many sites you have, and whether a plot of the measured values against easting and northing shows a systematic trend.

<svg viewBox="0 0 780 350" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Decision path from monitor count and trend presence to the appropriate interpolation method" style="width:100%;max-width:780px;display:block;margin:1.75rem auto">
  <title>Choosing an Interpolation Method From Two Measurable Facts</title>
  <desc>A decision sequence starting from the monitor count. Below thirty usable sites the variogram cannot be estimated reliably and the path leads to inverse distance weighting or nearest-monitor assignment, both labelled as screening only. With thirty or more sites the next question is whether the measured values show a large-scale trend across the region. No trend leads to ordinary kriging. A trend leads to universal kriging when the trend is a smooth function of position, or regression kriging when covariate rasters explain it. Each terminal box notes whether a prediction variance is produced.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Count the sites, then look for a trend — the rest follows</text>
  <rect x="40" y="46" width="200" height="56" rx="8" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="140" y="70" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Usable sites after</text>
  <text x="140" y="88" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">the completeness rule</text>
  <line x1="140" y1="102" x2="140" y2="142" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <rect x="40" y="142" width="200" height="56" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="140" y="166" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Fewer than 30</text>
  <text x="140" y="184" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">variogram not estimable</text>
  <line x1="140" y1="198" x2="140" y2="238" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <rect x="40" y="238" width="200" height="62" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="140" y="260" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Distance weighting</text>
  <text x="140" y="276" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">or nearest monitor</text>
  <text x="140" y="292" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">no variance — screening only</text>
  <line x1="240" y1="74" x2="330" y2="74" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <rect x="330" y="46" width="200" height="56" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="430" y="70" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">30 or more sites</text>
  <text x="430" y="88" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">is there a regional trend?</text>
  <line x1="430" y1="102" x2="430" y2="142" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <rect x="330" y="142" width="200" height="56" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="430" y="166" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">No trend visible</text>
  <text x="430" y="184" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">mean roughly constant</text>
  <line x1="430" y1="198" x2="430" y2="238" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <rect x="330" y="238" width="200" height="62" rx="8" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="430" y="260" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Ordinary kriging</text>
  <text x="430" y="276" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">fit variogram, predict</text>
  <text x="430" y="292" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">variance returned</text>
  <line x1="530" y1="74" x2="620" y2="74" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <rect x="560" y="142" width="190" height="56" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="655" y="166" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Trend present</text>
  <text x="655" y="184" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">coast to interior, urban core</text>
  <path d="M620,74 L655,74 L655,142" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <line x1="655" y1="198" x2="655" y2="238" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <rect x="560" y="238" width="190" height="62" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="655" y="260" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Universal or</text>
  <text x="655" y="276" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">regression kriging</text>
  <text x="655" y="292" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">trend removed, residuals fitted</text>
  <text x="390" y="326" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">Both left-hand outcomes are legitimate — they are simply not surfaces you can attach an error bar to</text>
</svg>

## Spatial Data Prerequisites

- **Geometry:** monitor sites as points with a stable site identifier; the prediction target as either a regular grid or the centroids or geometries you will summarise to.
- **Coordinate reference system:** one projected metric system for sites and prediction grid, chosen for the study extent. Variogram distances are in the units of this system, so a geographic system silently produces a variogram in degrees.
- **Sample size:** at least 30 sites for a defensible variogram, preferably 50 or more; below that, use a published variogram from the literature and say so, or use a non-geostatistical method.
- **Temporal alignment:** one averaging window applied identically at every site, with a completeness rule and a record of which sites it removed.
- **Value distribution:** strongly right-skewed measurements — many environmental concentrations are — should be log-transformed before fitting, with back-transformation handled explicitly rather than by exponentiating the mean.
- **Duplicate coordinates:** two sites at the same location produce a singular kriging system. Deduplicate or jitter deliberately, and log the decision.

## Production Implementation

The routine below fits an exponential variogram by weighted least squares, solves the ordinary kriging system at each prediction location using the nearest $k$ sites, and returns prediction and variance together. It keeps the neighbourhood local, which is what makes a state-wide grid tractable, and it logs the fitted parameters so the surface is reproducible.

```python
# Ordinary kriging of a monitor network onto a prediction grid.
# Pinned: geopandas==0.14.4, numpy==1.26.4, scipy==1.13.1, pyproj==3.6.1
import hashlib
import json
import logging

import numpy as np
import geopandas as gpd
from scipy.optimize import curve_fit
from scipy.spatial import cKDTree

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("exposure.kriging")


def exponential_model(h, nugget, sill, rng):
    """Exponential semivariogram. rng is the practical range / 3."""
    return nugget + (sill - nugget) * (1.0 - np.exp(-h / rng))


def fit_variogram(xy, z, n_lags=15, max_frac=0.5):
    """Empirical semivariogram + weighted least-squares exponential fit."""
    d = np.sqrt(((xy[:, None, :] - xy[None, :, :]) ** 2).sum(-1))
    iu = np.triu_indices_from(d, k=1)
    h, g = d[iu], 0.5 * (z[iu[0]] - z[iu[1]]) ** 2
    cutoff = max_frac * h.max()
    keep = h <= cutoff
    edges = np.linspace(0, cutoff, n_lags + 1)
    idx = np.digitize(h[keep], edges) - 1
    lag_h, lag_g, lag_n = [], [], []
    for b in range(n_lags):
        m = idx == b
        if m.sum() < 30:          # too few pairs to trust this lag
            continue
        lag_h.append(h[keep][m].mean())
        lag_g.append(g[keep][m].mean())
        lag_n.append(int(m.sum()))
    lag_h, lag_g = np.asarray(lag_h), np.asarray(lag_g)
    p0 = [lag_g.min(), lag_g.max(), cutoff / 3.0]
    # Weight each lag by its pair count: short lags decide the near-origin shape.
    popt, _ = curve_fit(exponential_model, lag_h, lag_g, p0=p0,
                        sigma=1.0 / np.sqrt(lag_n), maxfev=20000,
                        bounds=([0, 0, 1.0], [np.inf, np.inf, np.inf]))
    log.info("variogram nugget=%.4f sill=%.4f range=%.0f m lags=%d",
             popt[0], popt[1], popt[2] * 3.0, len(lag_h))
    return tuple(float(v) for v in popt)


def ordinary_kriging(sites: gpd.GeoDataFrame, value_col: str,
                     grid: gpd.GeoDataFrame, k: int = 24):
    """Predict value_col at every grid point with a local ordinary kriging system.

    Returns (prediction, variance) arrays aligned to `grid`. Both frames must
    already share one projected CRS in metres.
    """
    if sites.crs is None or grid.crs is None or sites.crs != grid.crs:
        raise ValueError("sites and grid must share one projected CRS")
    if sites.crs.is_geographic:
        raise ValueError("project to metres before kriging; degrees are not distances")

    sites = sites.sort_values("site_id").reset_index(drop=True)  # deterministic
    xy = np.c_[sites.geometry.x.values, sites.geometry.y.values]
    z = sites[value_col].to_numpy(float)
    nugget, sill, rng = fit_variogram(xy, z)

    tree = cKDTree(xy)
    gxy = np.c_[grid.geometry.x.values, grid.geometry.y.values]
    k = min(k, len(sites))
    dists, nbr = tree.query(gxy, k=k)
    pred = np.empty(len(gxy))
    var = np.empty(len(gxy))

    for i in range(len(gxy)):
        idx = nbr[i]
        h = np.sqrt(((xy[idx][:, None, :] - xy[idx][None, :, :]) ** 2).sum(-1))
        A = np.ones((k + 1, k + 1))
        A[:k, :k] = exponential_model(h, nugget, sill, rng)
        np.fill_diagonal(A[:k, :k], 0.0)
        A[k, k] = 0.0
        b = np.ones(k + 1)
        b[:k] = exponential_model(dists[i], nugget, sill, rng)
        try:
            w = np.linalg.solve(A, b)
        except np.linalg.LinAlgError:          # duplicate coordinates
            w = np.linalg.lstsq(A, b, rcond=None)[0]
        pred[i] = w[:k] @ z[idx]
        var[i] = max(w[:k] @ b[:k] + w[k], 0.0)

    cfg = {"model": "exponential", "nugget": nugget, "sill": sill,
           "range_m": rng * 3.0, "k": k, "crs": sites.crs.to_string()}
    log.info("kriged %d locations cfg_sha256=%s", len(gxy),
             hashlib.sha256(json.dumps(cfg, sort_keys=True).encode()).hexdigest()[:16])
    return pred, var
```

Three details in that code are the difference between a working surface and a plausible fiction. The variogram fit is weighted by pair count, so the short lags — which control the near-origin behaviour and therefore almost all of the prediction weight — dominate the fit instead of being outvoted by the noisy long lags. The kriging system is solved on the nearest $k$ sites rather than globally, which keeps the cost linear in grid size and also limits the damage from a distant outlier. And the variance is floored at zero, because a numerically negative kriging variance signals a non-positive-definite system rather than a physically meaningful result.

<svg viewBox="0 0 720 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Anatomy of a fitted semivariogram showing nugget, sill and range, and what each parameter controls in the resulting surface" style="width:100%;max-width:720px;display:block;margin:1.75rem auto">
  <title>What Each Variogram Parameter Does to the Surface</title>
  <desc>A semivariogram plot with separation distance on the horizontal axis and semivariance on the vertical axis. Empirical lag points rise from a nonzero intercept and flatten out. A fitted exponential curve passes through them. The intercept is labelled nugget and annotated as measurement error plus variation below the shortest site spacing, which controls how much the surface smooths through the data. The plateau is labelled sill and equals the total variance. The distance where the curve reaches ninety-five per cent of the sill is labelled range, annotated as the distance beyond which a monitor contributes almost nothing, which is what determines how far the network can be trusted.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="360" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Three numbers decide how far your monitors reach</text>
  <line x1="90" y1="248" x2="90" y2="50" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="90" y1="248" x2="660" y2="248" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <path d="M90,214 C160,160 250,116 360,100 C460,88 560,84 655,82" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.9"/>
  <circle cx="122" cy="206" r="3.4" fill="currentColor" opacity="0.75"/>
  <circle cx="168" cy="178" r="3.4" fill="currentColor" opacity="0.75"/>
  <circle cx="226" cy="146" r="3.4" fill="currentColor" opacity="0.75"/>
  <circle cx="292" cy="118" r="3.4" fill="currentColor" opacity="0.75"/>
  <circle cx="366" cy="104" r="3.4" fill="currentColor" opacity="0.75"/>
  <circle cx="452" cy="92" r="3.4" fill="currentColor" opacity="0.75"/>
  <circle cx="548" cy="88" r="3.4" fill="currentColor" opacity="0.75"/>
  <circle cx="632" cy="80" r="3.4" fill="currentColor" opacity="0.75"/>
  <line x1="90" y1="214" x2="660" y2="214" stroke="currentColor" stroke-width="1.1" opacity="0.4" stroke-dasharray="4 4"/>
  <line x1="90" y1="82" x2="660" y2="82" stroke="currentColor" stroke-width="1.1" opacity="0.4" stroke-dasharray="4 4"/>
  <line x1="420" y1="248" x2="420" y2="96" stroke="currentColor" stroke-width="1.2" opacity="0.45" stroke-dasharray="5 3"/>
  <text x="100" y="208" font-size="9.5" font-weight="700" fill="currentColor">nugget</text>
  <text x="100" y="76" font-size="9.5" font-weight="700" fill="currentColor">sill</text>
  <text x="428" y="120" font-size="9.5" font-weight="700" fill="currentColor">range</text>
  <text x="188" y="286" font-size="9.5" fill="currentColor" opacity="0.78">high nugget: surface smooths through the data</text>
  <text x="188" y="302" font-size="9.5" fill="currentColor" opacity="0.78">and the map stops showing local contrast</text>
  <text x="428" y="286" font-size="9.5" fill="currentColor" opacity="0.78">short range: monitors stop informing</text>
  <text x="428" y="302" font-size="9.5" fill="currentColor" opacity="0.78">each other and variance climbs in gaps</text>
  <text x="375" y="268" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">separation distance</text>
  <text x="74" y="150" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75" transform="rotate(-90 74 150)">semivariance</text>
</svg>

## Parameter Selection & Tuning

**The variogram model family** matters less than the near-origin behaviour. Exponential and spherical models fit most environmental data adequately; a Gaussian model implies an unrealistically smooth field and frequently produces an unstable kriging system. Fit two families and compare their cross-validated error rather than arguing about which is theoretically preferable.

**The lag binning** is the parameter most people leave at a default and should not. Bins must be narrow enough to resolve the rise near the origin and wide enough that each holds enough pairs — thirty is a common minimum — for a stable mean. The maximum lag should stop at roughly half the study extent, because beyond that the pair count collapses and the empirical points are noise.

**The neighbourhood size** $k$ trades bias against cost. Values between 16 and 32 are typical; below about 12 the prediction becomes jumpy at cell boundaries, and above 40 the gain is negligible while the solve cost grows cubically. Check the choice by re-running cross-validation at two settings — if the error is insensitive, take the cheaper one.

**Anisotropy** should be tested, not assumed away. Compute directional variograms in four sectors; if the range differs by more than roughly a factor of two between the longest and shortest directions, an isotropic model is misallocating weight, and the surface will be smeared perpendicular to the true gradient.

**The nugget** should not be forced to zero to make the surface pass exactly through the observations. An exact interpolator is only appropriate when the measurements have no error, which is never true of environmental monitoring. Forcing a zero nugget produces the characteristic bullseye artefact around each site.

## Edge Cases & Failure Modes

**Fewer than thirty sites.** The fitted variogram is dominated by sampling noise and the resulting surface has an unearned appearance of precision. Use a published variogram for the pollutant and region, declare that you did, and inflate the reported uncertainty accordingly.

**A gap wider than the range.** Inside such a gap, kriging returns the global mean with a variance near the sill — mathematically honest, cartographically misleading, because the colour ramp shows a smooth field. Mask or flag every prediction whose variance exceeds a stated fraction of the sill rather than shipping it as if it were informed.

**Skewed data and naive back-transformation.** Kriging the log of a concentration and exponentiating the prediction returns a median, not a mean, and understates the mean by a factor that depends on the variance. If your health model needs a mean, apply the lognormal correction explicitly and note it.

**Preferential monitor siting.** Regulatory networks are sited where problems are expected, which means the sample is not representative of the region. Kriging assumes nothing about representativeness for the prediction itself, but it does mean that the study-area average computed from the surface is biased. Report area-weighted summaries from the grid, not the mean of the monitors.

**Temporal gaps masquerading as spatial structure.** A site that reported for eight months of a year, kept by a lenient completeness rule, contributes a value from a different season than its neighbours. This appears as a spurious short-range nugget. Enforce the completeness rule before fitting, not after.

**Memory on a fine grid.** A 30 m grid over a state is hundreds of millions of cells. Predict in tiles with a halo wider than the range, write each tile to a cloud-optimized GeoTIFF, and never assemble the whole array in memory — the patterns for this are covered in [Cloud-Native Geospatial Storage for Surveillance](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/cloud-native-geospatial-storage/).

The variance band is where most of those failure modes become visible at once. A map of prediction variance beside the prediction itself is the single most useful diagnostic an interpolated surface can ship with:

<svg viewBox="0 0 760 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Prediction and prediction variance maps side by side, with variance rising in a network gap the prediction map hides" style="width:100%;max-width:760px;display:block;margin:1.75rem auto">
  <title>The Variance Map Shows What the Prediction Map Hides</title>
  <desc>Two panels of the same state. The prediction panel shows a smooth concentration surface with no visible sign of where monitors are sparse. The variance panel shows low variance in rings around each monitor and a broad region of high variance in the north-east where no monitor lies within the fitted range. A mask threshold drawn on the variance scale identifies the cells whose prediction is little better than the regional mean and should be flagged or withheld.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="380" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Ship the variance band, or nobody can see where the surface is guessing</text>
  <rect x="30" y="46" width="330" height="200" rx="7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="195" y="66" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Prediction</text>
  <rect x="46" y="80" width="298" height="150" fill="currentColor" fill-opacity="0.12"/>
  <rect x="46" y="80" width="150" height="75" fill="currentColor" fill-opacity="0.1"/>
  <rect x="196" y="155" width="148" height="75" fill="currentColor" fill-opacity="0.08"/>
  <text x="195" y="160" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">smooth everywhere</text>
  <rect x="420" y="46" width="330" height="200" rx="7" fill="currentColor" fill-opacity="0.04" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="585" y="66" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Prediction variance</text>
  <rect x="586" y="80" width="148" height="80" fill="currentColor" fill-opacity="0.34"/>
  <circle cx="480" cy="120" r="22" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <circle cx="540" cy="196" r="22" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <circle cx="650" cy="206" r="22" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <text x="660" y="116" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">no monitor</text>
  <text x="660" y="130" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">within range</text>
  <text x="585" y="236" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">low variance rings at each monitor</text>
  <text x="390" y="276" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">Mask or flag cells whose variance exceeds the agreed share of the sill</text>
</svg>

## Compliance & Audit Controls

A kriged surface is a derived product with a long downstream life, so its provenance must travel with it. Record the source monitor dataset and vintage, the averaging window and completeness rule, the site count after the rule, the variogram family and fitted nugget, sill and range, the neighbourhood size, the projected coordinate reference system, and the cross-validated error and bias. Hash that configuration and write the digest into the raster metadata so a given file maps to exactly one run.

Determinism requires a stable site sort before fitting and a fixed optimiser seed where the fit is stochastic. The surface itself is not protected data — it contains no personal information — but the moment it is joined to residences it enters the protected environment, and the join is a separately logged step. Publish the surface and its variance band openly where policy allows: an exposure surface that external analysts can re-run is the cheapest form of peer review available.

## Production Implementation Checklist

- [ ] Sites and prediction grid share one projected metric coordinate reference system
- [ ] Completeness rule applied before fitting and the number of dropped sites recorded
- [ ] Site count confirmed adequate for variogram estimation, or a published variogram used and declared
- [ ] Values checked for skew and log-transformed with an explicit back-transformation where needed
- [ ] Duplicate site coordinates resolved before the kriging system is built
- [ ] Empirical variogram binned with a minimum pair count per lag and a cutoff near half the extent
- [ ] Directional variograms inspected and anisotropy modelled if the ranges differ materially
- [ ] Nugget fitted rather than forced to zero
- [ ] Neighbourhood size chosen by cross-validation rather than left at a default
- [ ] Leave-one-site-out validation reported as error, bias and fit in exposure units
- [ ] Predictions with variance above the agreed threshold masked or flagged, not published as informed
- [ ] Prediction variance written as a band alongside the prediction, not discarded
- [ ] Variogram parameters and configuration hash recorded in the output metadata

## Frequently Asked Questions

**Is inverse distance weighting ever acceptable?**
Yes, for screening and for networks too small to fit a variogram, provided you do not attach an error bar to it. Its weakness is that the power parameter is chosen rather than estimated, so the smoothness of the surface is an author's decision instead of a property of the data, and it gives you no way to say where the surface is uninformed.

**How do I krige a whole time series without refitting every day?**
Fit the variogram on a pooled or seasonal basis rather than daily, because a single day's network rarely has enough pairs. Check the pooled model against a handful of individual days, and refit when the cross-validated error drifts rather than on a fixed schedule.

**Why does my kriged surface have rings around the monitors?**
Almost always a nugget forced to zero, which makes kriging an exact interpolator and forces the surface to pass through each measurement. Fit the nugget instead. A secondary cause is a neighbourhood so small that the set of contributing sites changes abruptly between adjacent cells.

**Should I krige the pollutant or its logarithm?**
Krige whichever is closer to symmetric, which for most concentration data is the logarithm. Then decide deliberately what the health model needs: exponentiating gives a median, and recovering a mean requires the lognormal correction using the local kriging variance.

**What do I do about the prediction variance in the health model?**
At minimum, report it and restrict sensitivity analyses to well-informed areas. Better, carry it forward — either by multiple imputation from the predictive distribution or by a measurement-error model. The methods are set out in [Exposure Measurement Error & Uncertainty](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-measurement-error/).

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Interpolate a Monitor Network Into a Validated Exposure Surface",
  "description": "Fit a variogram to monitor measurements, krige onto a prediction grid with a local neighbourhood, and return prediction plus variance with reproducible provenance.",
  "step": [
    { "@type": "HowToStep", "name": "Prepare the network", "text": "Reproject sites and grid to one metric coordinate reference system, apply the averaging window and completeness rule, resolve duplicate coordinates, and record the surviving site count." },
    { "@type": "HowToStep", "name": "Fit the variogram", "text": "Bin the empirical semivariogram with a minimum pair count per lag and a cutoff near half the extent, then fit an exponential or spherical model weighted by pair count." },
    { "@type": "HowToStep", "name": "Test the assumptions", "text": "Inspect directional variograms for anisotropy, check the values for skew, and confirm no prediction area lies in a gap wider than the fitted range." },
    { "@type": "HowToStep", "name": "Krige with a local neighbourhood", "text": "Solve the ordinary kriging system on the nearest sites at each prediction location, returning both the prediction and the kriging variance." },
    { "@type": "HowToStep", "name": "Validate out of sample", "text": "Run leave-one-site-out cross-validation and report error, bias and fit in the units of the exposure before the surface is used." },
    { "@type": "HowToStep", "name": "Serialize with provenance", "text": "Write prediction and variance bands with the variogram parameters, source vintages and configuration hash embedded in the metadata." }
  ]
}
</script>
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    { "@type": "Question", "name": "Is inverse distance weighting ever acceptable?", "acceptedAnswer": { "@type": "Answer", "text": "Yes for screening and for networks too small to fit a variogram, provided no error bar is attached. Its power parameter is chosen rather than estimated, so surface smoothness is an author's decision, and it offers no way to say where the surface is uninformed." } },
    { "@type": "Question", "name": "How do I krige a whole time series without refitting every day?", "acceptedAnswer": { "@type": "Answer", "text": "Fit the variogram on a pooled or seasonal basis because a single day's network rarely has enough pairs, check the pooled model against individual days, and refit when the cross-validated error drifts rather than on a fixed schedule." } },
    { "@type": "Question", "name": "Why does my kriged surface have rings around the monitors?", "acceptedAnswer": { "@type": "Answer", "text": "Usually a nugget forced to zero, which makes kriging an exact interpolator that must pass through each measurement. Fit the nugget instead. A small neighbourhood can also cause it, because the contributing site set changes abruptly between adjacent cells." } },
    { "@type": "Question", "name": "Should I krige the pollutant or its logarithm?", "acceptedAnswer": { "@type": "Answer", "text": "Krige whichever is closer to symmetric, usually the logarithm for concentration data. Then decide what the health model needs: exponentiating returns a median, and recovering a mean requires the lognormal correction using the local kriging variance." } },
    { "@type": "Question", "name": "What do I do about the prediction variance in the health model?", "acceptedAnswer": { "@type": "Answer", "text": "At minimum report it and restrict sensitivity analyses to well-informed areas. Better, carry it forward through multiple imputation from the predictive distribution or an explicit measurement-error model." } }
  ]
}
</script>

## Related Topics

- [Environmental Exposure & Risk Surface Modeling](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/) — the parent section and where interpolation sits among the four modeling families.
- [Kriging PM2.5 Monitor Data for Tract Exposure](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-surface-interpolation/kriging-pm25-monitor-data-for-tract-exposure/) — the end-to-end run from a state monitor pull to a tract-level exposure table.
- [Cross-Validating an Exposure Surface With Held-Out Monitors](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-surface-interpolation/cross-validating-an-exposure-surface-with-held-out-monitors/) — the validation protocol that reports the error which actually applies.
- [Exposure Measurement Error & Uncertainty](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-measurement-error/) — carrying kriging variance into the health effect estimate instead of discarding it.
