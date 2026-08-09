---
title: "Choosing Adaptive vs Fixed Bandwidth for GWR"
description: "Decide between a fixed-distance and an adaptive nearest-neighbor GWR bandwidth by density heterogeneity — compare AICc, local sample sizes, and coefficient stability in Python, and log the criterion for audit."
slug: "choosing-adaptive-vs-fixed-gwr-bandwidth"
type: "article"
breadcrumb: "Adaptive vs Fixed Bandwidth"
datePublished: "2026-07-13"
dateModified: "2026-07-13"
---
# Choosing Adaptive vs Fixed Bandwidth for GWR

A fixed-distance bandwidth applies the same kernel radius to every unit, which starves data-sparse rural counties of neighbors while over-smoothing dense urban ones; an adaptive nearest-neighbor bandwidth adjusts the kernel support to local density instead. This guide, part of [Geographically Weighted Regression for Disease-Rate Modeling](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/geographically-weighted-regression/), shows how to choose between the two by measuring density heterogeneity, comparing AICc, and checking what each does to local sample sizes and coefficient stability.

## Problem Context & Constraints

Bandwidth is the parameter that makes or breaks a GWR fit, and it comes in two flavors that behave very differently over a population surface with uneven density. A **fixed** bandwidth is a distance — say 40 km — and every local regression pulls in whatever units fall inside that radius. An **adaptive** bandwidth is a count — say the 30 nearest units — and the radius silently expands or contracts so that each local fit always sees the same number of neighbors.

Epidemiological study areas are almost never uniform in density. A state contains a handful of dense metropolitan counties packed into a small footprint and a broad scattering of large, sparse rural counties. A fixed 40 km radius is two contradictory things on that surface at once: in the metro it encloses dozens of small counties and over-smooths the coefficient surface into near-global mush; in the frontier it may enclose only one or two counties, so the local regression is fit on almost no data and its coefficient is dominated by noise — sometimes it cannot be estimated at all because the local sample is smaller than the number of covariates. The adaptive bandwidth sidesteps this by holding the neighbor count constant: its radius shrinks in the metro and stretches across the frontier, keeping every local fit on comparable statistical footing.

Three constraints frame the choice:

- **Density heterogeneity is the deciding variable.** The more the number of units per unit area varies across the study region, the more a fixed bandwidth mistreats one end of that range.
- **A degenerate local fit is worse than a smooth one.** A local regression with fewer observations than parameters is singular; the pipeline must detect that, not silently emit a garbage coefficient.
- **The chosen criterion must be auditable.** Whether the bandwidth is fixed or adaptive, and the value it resolved to, has to be logged so the surface can be reproduced.

The mechanics of the two kernels over the same uneven density are the whole argument in one picture:

<svg viewBox="0 0 760 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Fixed-distance kernel versus adaptive nearest-neighbor kernel over uneven point density" style="width:100%;max-width:760px;display:block;margin:1.5rem auto">
  <title>Fixed-Distance vs Adaptive Nearest-Neighbor Kernels</title>
  <desc>Two panels over the same uneven point density, a sparse cluster of units at the top and a dense cluster at the bottom. The left panel, fixed-distance bandwidth, draws the same-radius kernel around a unit in each panel: in the sparse region the fixed radius encloses only a few units, in the dense region the same radius encloses many. The right panel, adaptive nearest-neighbor bandwidth, draws a large kernel in the sparse region and a small kernel in the dense region so that each encloses the same fixed neighbor count k. An arrow between the panels marks that the adaptive radius adjusts to local density.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="bw-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <text x="190" y="30" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">Fixed-distance bandwidth</text>
  <text x="190" y="48" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">same radius r everywhere</text>
  <text x="570" y="30" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">Adaptive kNN bandwidth</text>
  <text x="570" y="48" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">radius adjusts to hold k neighbors</text>
  <line x1="380" y1="60" x2="380" y2="340" stroke="currentColor" stroke-width="1" opacity="0.25"/>
  <circle cx="110" cy="120" r="45" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.3" stroke-dasharray="4 4" opacity="0.6"/>
  <circle cx="75" cy="105" r="3.5" fill="currentColor" opacity="0.75"/>
  <circle cx="120" cy="98" r="3.5" fill="currentColor" opacity="0.75"/>
  <circle cx="98" cy="140" r="3.5" fill="currentColor" opacity="0.75"/>
  <circle cx="150" cy="150" r="3.5" fill="currentColor" opacity="0.4"/>
  <circle cx="185" cy="110" r="3.5" fill="currentColor" opacity="0.4"/>
  <text x="110" y="185" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">sparse: catches 3</text>
  <circle cx="235" cy="285" r="45" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.3" stroke-dasharray="4 4" opacity="0.6"/>
  <circle cx="205" cy="270" r="3.5" fill="currentColor" opacity="0.75"/>
  <circle cx="222" cy="288" r="3.5" fill="currentColor" opacity="0.75"/>
  <circle cx="238" cy="272" r="3.5" fill="currentColor" opacity="0.75"/>
  <circle cx="250" cy="292" r="3.5" fill="currentColor" opacity="0.75"/>
  <circle cx="228" cy="304" r="3.5" fill="currentColor" opacity="0.75"/>
  <circle cx="248" cy="270" r="3.5" fill="currentColor" opacity="0.75"/>
  <circle cx="215" cy="258" r="3.5" fill="currentColor" opacity="0.75"/>
  <circle cx="258" cy="300" r="3.5" fill="currentColor" opacity="0.75"/>
  <text x="235" y="345" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">dense: catches 8 — over-smoothed</text>
  <circle cx="490" cy="120" r="62" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.3" stroke-dasharray="4 4" opacity="0.6"/>
  <circle cx="455" cy="105" r="3.5" fill="currentColor" opacity="0.75"/>
  <circle cx="500" cy="98" r="3.5" fill="currentColor" opacity="0.75"/>
  <circle cx="478" cy="140" r="3.5" fill="currentColor" opacity="0.75"/>
  <circle cx="530" cy="150" r="3.5" fill="currentColor" opacity="0.75"/>
  <circle cx="540" cy="105" r="3.5" fill="currentColor" opacity="0.75"/>
  <text x="490" y="200" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">sparse: wide radius, k=6</text>
  <circle cx="620" cy="285" r="30" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.3" stroke-dasharray="4 4" opacity="0.6"/>
  <circle cx="600" cy="272" r="3.5" fill="currentColor" opacity="0.75"/>
  <circle cx="615" cy="288" r="3.5" fill="currentColor" opacity="0.75"/>
  <circle cx="632" cy="278" r="3.5" fill="currentColor" opacity="0.75"/>
  <circle cx="625" cy="298" r="3.5" fill="currentColor" opacity="0.75"/>
  <circle cx="608" cy="300" r="3.5" fill="currentColor" opacity="0.75"/>
  <circle cx="638" cy="295" r="3.5" fill="currentColor" opacity="0.75"/>
  <text x="620" y="335" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">dense: tight radius, k=6</text>
  <line x1="360" y1="200" x2="398" y2="200" stroke="currentColor" stroke-width="1.4" opacity="0.6" marker-end="url(#bw-arr)"/>
  <text x="380" y="372" text-anchor="middle" font-size="11" font-weight="600" fill="currentColor" opacity="0.65">Adaptive support keeps every local fit on the same neighbor count k despite uneven density</text>
</svg>

The choice is decided by one property of the study area that can be measured before any model is
fitted: how far sample density varies from the densest place to the sparsest.

<svg viewBox="0 0 700 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Sample density across zones from urban core to rural edge, and the local sample size a fixed bandwidth yields in each zone" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Why a Fixed Band Starves the Sparse End of the Transect</title>
  <desc>Two bar charts. The left shows tract density falling steeply from an urban core to a rural edge across eight zones. The right shows the local sample size a single fixed fifteen-kilometre bandwidth produces in each of those zones: ninety-six regressions' worth of data at the urban end, falling to three at the rural edge. A dashed floor marks p plus one, the minimum needed to estimate the model at all; the two rightmost zones fall below it, so those local regressions are under-determined.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">One bandwidth, two very different regression problems</text>
  <text x="186" y="64" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">tract density per zone</text>
  <text x="526" y="64" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">local n under a fixed 15 km band</text>
  <line x1="40" y1="250" x2="332" y2="250" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="380" y1="250" x2="672" y2="250" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <rect x="42" y="90" width="28" height="160" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="78" y="113" width="28" height="137" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="114" y="143" width="28" height="107" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="150" y="178" width="28" height="72" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="186" y="204" width="28" height="46" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="222" y="221" width="28" height="29" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="258" y="233" width="28" height="17" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="294" y="241" width="28" height="9" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="382" y="110" width="28" height="140" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="418" y="136" width="28" height="114" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="454" y="165" width="28" height="85" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="490" y="200" width="28" height="50" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="526" y="222" width="28" height="28" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="562" y="234" width="28" height="16" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="598" y="241" width="28" height="9" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="3 2" opacity="0.85"/>
  <rect x="634" y="246" width="28" height="4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="3 2" opacity="0.85"/>
  <line x1="380" y1="241" x2="672" y2="241" stroke="currentColor" stroke-width="1.2" opacity="0.6" stroke-dasharray="5 3"/>
  <text x="392" y="236" font-size="9" font-weight="700" fill="currentColor" opacity="0.8">p + 1 = 6</text>
  <text x="614" y="214" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">under-determined</text>
  <text x="186" y="272" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">urban core &#8594; rural edge</text>
  <text x="526" y="272" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">urban core &#8594; rural edge</text>
  <text x="350" y="300" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.7">An adaptive kernel holds the right-hand chart flat by construction &#8212; that is the whole of the argument</text>
</svg>

## Prerequisites

Pin the stack so the two bandwidth searches are reproducible:

- `python` 3.11
- `geopandas` 0.14.4, `libpysal` 4.12.1
- `mgwr` 2.2.1 — provides both `fixed=True` and `fixed=False` search modes
- `numpy` 1.26.4

Input state assumed here:

- **Units** as a projected polygon `GeoDataFrame` with a stable `geoid`, a variance-stabilized rate, and standardized covariates — the same prepared frame produced by [Fitting GWR for Disease-Rate Covariates in Python](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/geographically-weighted-regression/fitting-gwr-for-disease-rate-covariates-in-python/).
- **CRS** projected and metric; a fixed bandwidth is a distance, so its units are only interpretable in a projected CRS aligned per [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/).

## Step-by-Step Solution

First, quantify how uneven the density actually is — this is the number that tips the decision. A simple, defensible measure is the coefficient of variation of nearest-neighbor distances: near zero means near-uniform density (a fixed bandwidth is fine), while a large value means a fixed radius will mistreat one end of the range.

```python
# python 3.11
# geopandas==0.14.4  libpysal==4.12.1  numpy==1.26.4
import logging
import numpy as np
from scipy.spatial import cKDTree

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("gwr.bandwidth")

def density_heterogeneity(coords):
    """CV of 1st-nearest-neighbour distance. ~0 uniform; >0.6 strongly uneven."""
    tree = cKDTree(coords)
    d, _ = tree.query(coords, k=2)     # k=1 is the point itself
    nn = d[:, 1]
    cv = float(nn.std() / nn.mean())
    log.info("nn-distance CV=%.3f (uniform~0, uneven>0.6)", cv)
    return cv
```

Next, run `Sel_BW` both ways on identical inputs and compare AICc. The fixed search returns a distance in CRS units; the adaptive search returns a neighbor count.

```python
# mgwr==2.2.1
import numpy as np
from mgwr.sel_bw import Sel_BW
from mgwr.gwr import GWR

def compare_bandwidths(coords, y, X, kernel="bisquare"):
    """Search fixed and adaptive bandwidths; return both with their AICc."""
    bw_fixed = Sel_BW(coords, y, X, kernel=kernel, fixed=True).search(criterion="AICc")
    bw_adapt = Sel_BW(coords, y, X, kernel=kernel, fixed=False).search(criterion="AICc")

    aicc_fixed = GWR(coords, y, X, bw=bw_fixed, kernel=kernel, fixed=True).fit().aicc
    aicc_adapt = GWR(coords, y, X, bw=bw_adapt, kernel=kernel, fixed=False).fit().aicc

    log.info("fixed:  bw=%.0f (map units)  AICc=%.2f", bw_fixed, aicc_fixed)
    log.info("adapt:  bw=%d (neighbours)   AICc=%.2f", int(bw_adapt), aicc_adapt)
    chosen = "adaptive" if aicc_adapt < aicc_fixed else "fixed"
    log.info("lower AICc => choose %s bandwidth", chosen)
    return {"bw_fixed": float(bw_fixed), "aicc_fixed": float(aicc_fixed),
            "bw_adaptive": int(bw_adapt), "aicc_adaptive": float(aicc_adapt),
            "chosen": chosen}
```

AICc is the right adjudicator because it penalizes the effective number of parameters, so it will not reward a fixed bandwidth that fits the dense core beautifully at the cost of degenerate rural fits. In practice the decision rule is a two-part check: if `density_heterogeneity` is high, favor adaptive on principle; then confirm with AICc. When the CV is near zero *and* the two AICc values are within a point or two, a fixed bandwidth is the simpler, equally defensible choice.

Finally, make the consequence concrete by counting how many units each fixed radius actually reaches, because an average conceals the starved tail:

```python
# scipy==1.13.1
from scipy.spatial import cKDTree
import numpy as np

def local_sample_sizes(coords, radius):
    """How many units fall inside a fixed radius around each unit."""
    tree = cKDTree(coords)
    counts = np.array([len(tree.query_ball_point(c, r=radius)) - 1 for c in coords])
    log.info("fixed radius=%.0f: neighbours min=%d median=%d max=%d",
             radius, counts.min(), int(np.median(counts)), counts.max())
    return counts
```

A `min` near zero is the alarm: those units have essentially no local data under the fixed radius, and their coefficients are noise. The adaptive kernel, by construction, gives every unit the same neighbor count, so this failure mode cannot occur — which is exactly why adaptive is the safer default whenever density is uneven.

## Validation & Edge Cases

**1. The bandwidth search does not converge.** `Sel_BW` uses a golden-section search over the bandwidth; a flat or multimodal AICc curve can leave it at a boundary value. Detect a fixed bandwidth that lands at the maximum inter-point distance (it has collapsed to global OLS) or an adaptive count equal to $n$:

```python
n = len(coords)
if int(res_bw_adapt) >= n - 1:
    log.warning('{"event":"bw_degenerate","mode":"adaptive","bw":%d,"n":%d}'
                % (int(res_bw_adapt), n))
```

A degenerate maximum bandwidth is not a bug to paper over — it is GWR telling you the data show no non-stationarity at all, and a global model is the honest report.

**2. A degenerate (near-singular) local kernel.** If an adaptive neighbor count is barely above the covariate count, the local design matrix is nearly singular and coefficients explode. Guard the minimum neighbor count against the number of covariates:

```python
k_cov = X.shape[1]
min_neighbours = max(int(res_bw_adapt), 0)
if min_neighbours < 2 * k_cov:
    log.warning('{"event":"thin_local_fit","bw":%d,"covariates":%d}'
                % (min_neighbours, k_cov))
```

```text
WARNING {"event":"thin_local_fit","bw":9,"covariates":5}
```

Raise the floor on the adaptive count (or drop a covariate) so each local fit keeps a comfortable ratio of observations to parameters.

**3. Coefficient instability across the density gradient.** Even when a fixed bandwidth "works," its local coefficients are far noisier in the sparse tail than the adaptive equivalent. Compare the variance of a coefficient surface between the two fits; a fixed bandwidth whose sparse-region coefficients swing wildly relative to adaptive is over-fitting the frontier. This residual instability is also what you would catch by testing the surface for leftover spatial structure with [Global & Local Moran's I Implementation](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/) — patchy, high-variance coefficients often leave autocorrelated residuals behind.

Stated as a single number per tract, the difference between the two kernels is stark, and it is the
number that should decide the choice:

<svg viewBox="0 0 700 310" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Grouped bars comparing effective local sample size under a fixed bandwidth and an adaptive nearest-neighbour bandwidth across six tracts" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Effective Local Sample Size Under Each Kernel</title>
  <desc>Grouped bars for six tracts running from urban to remote. Under a fixed bandwidth the local sample size falls from eighty-eight in the first urban tract to four in the most remote, crossing below the minimum of six. Under an adaptive nearest-neighbour bandwidth every tract has exactly thirty observations by construction, so no local regression is under-determined, at the cost of a physically different neighbourhood radius in each place.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Effective local sample size, tract by tract</text>
  <rect x="356" y="42" width="14" height="10" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <text x="376" y="51" font-size="9.5" fill="currentColor" opacity="0.8">fixed 15 km</text>
  <rect x="466" y="42" width="14" height="10" fill="currentColor" fill-opacity="0.62" stroke="currentColor" stroke-width="1" opacity="0.8"/>
  <text x="486" y="51" font-size="9.5" fill="currentColor" opacity="0.8">adaptive, k = 30</text>
  <line x1="70" y1="250" x2="620" y2="250" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="70" y1="250" x2="70" y2="66" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <text x="60" y="254" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">0</text>
  <text x="60" y="184" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">30</text>
  <text x="60" y="118" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">60</text>
  <text x="60" y="72" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">90</text>
  <line x1="70" y1="236.8" x2="620" y2="236.8" stroke="currentColor" stroke-width="1.2" opacity="0.55" stroke-dasharray="5 3"/>
  <text x="626" y="241" font-size="9" font-weight="700" fill="currentColor" opacity="0.8">minimum n = 6</text>
  <rect x="90" y="56" width="30" height="194" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="124" y="184" width="30" height="66" fill="currentColor" fill-opacity="0.62" stroke="currentColor" stroke-width="1" opacity="0.8"/>
  <rect x="180" y="109" width="30" height="141" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="214" y="184" width="30" height="66" fill="currentColor" fill-opacity="0.62" stroke="currentColor" stroke-width="1" opacity="0.8"/>
  <rect x="270" y="160" width="30" height="90" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="304" y="184" width="30" height="66" fill="currentColor" fill-opacity="0.62" stroke="currentColor" stroke-width="1" opacity="0.8"/>
  <rect x="360" y="202" width="30" height="48" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="394" y="184" width="30" height="66" fill="currentColor" fill-opacity="0.62" stroke="currentColor" stroke-width="1" opacity="0.8"/>
  <rect x="450" y="230" width="30" height="20" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="484" y="184" width="30" height="66" fill="currentColor" fill-opacity="0.62" stroke="currentColor" stroke-width="1" opacity="0.8"/>
  <rect x="540" y="241" width="30" height="9" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="574" y="184" width="30" height="66" fill="currentColor" fill-opacity="0.62" stroke="currentColor" stroke-width="1" opacity="0.8"/>
  <text x="122" y="270" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">urban</text>
  <text x="212" y="270" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">urban</text>
  <text x="302" y="270" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">suburb</text>
  <text x="392" y="270" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">suburb</text>
  <text x="482" y="270" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">rural</text>
  <text x="572" y="270" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">remote</text>
  <text x="350" y="294" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.7">Adaptive trades a constant radius for a constant sample &#8212; and only one of those two can be constant</text>
</svg>

## Compliance Notes

Whichever bandwidth wins, the audit record must state the *criterion* as well as the value: the `fixed` flag (distance vs neighbor count), the resolved bandwidth, the selection criterion (`AICc`), the kernel, and the measured density-heterogeneity CV that justified the choice. Logging only the number is not enough — a bandwidth of "30" is a distance in one mode and a neighbor count in the other, and a reviewer cannot reproduce the surface without knowing which. Bind that record to the output layer with the same SHA-256 configuration hash used for the coefficient surface, so the bandwidth decision is reconstructable alongside the result it produced.

## Related Topics

- [Geographically Weighted Regression for Disease-Rate Modeling](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/geographically-weighted-regression/) — the parent guide covering kernels, the GWR estimator, and MGWR.
- [Fitting GWR for Disease-Rate Covariates in Python](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/geographically-weighted-regression/fitting-gwr-for-disease-rate-covariates-in-python/) — the end-to-end fit this bandwidth choice plugs into.
- [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) — why a fixed-distance bandwidth is only interpretable in a projected CRS.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Choose Between an Adaptive and Fixed GWR Bandwidth",
  "description": "Measure density heterogeneity, search fixed and adaptive bandwidths with mgwr, compare AICc and local sample sizes, and log the chosen bandwidth criterion for audit.",
  "step": [
    { "@type": "HowToStep", "name": "Measure density heterogeneity", "text": "Compute the coefficient of variation of nearest-neighbour distances; near zero favors a fixed bandwidth, a large value favors adaptive." },
    { "@type": "HowToStep", "name": "Search both bandwidths", "text": "Run Sel_BW with fixed=True and fixed=False on identical inputs, fit each, and compare AICc to pick the lower one." },
    { "@type": "HowToStep", "name": "Inspect local sample sizes", "text": "Count how many units fall inside the fixed radius around each unit and flag a minimum near zero as a starved local fit that adaptive would prevent." },
    { "@type": "HowToStep", "name": "Guard against degenerate kernels", "text": "Detect a bandwidth that collapses to global OLS or an adaptive neighbour count too close to the covariate count, and raise the floor accordingly." },
    { "@type": "HowToStep", "name": "Log the criterion", "text": "Record the fixed flag, resolved bandwidth, criterion, kernel, and density CV, and bind them to the output with a SHA-256 configuration hash." }
  ]
}
</script>
