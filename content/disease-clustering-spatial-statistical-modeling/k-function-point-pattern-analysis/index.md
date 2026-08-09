---
titleOverride: "K-Function & Point Pattern Analysis"
---
# K-Function & Point Pattern Analysis: Production-Ready Implementation for Public Health Surveillance

This guide is part of [Disease Clustering & Spatial Statistical Modeling](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/), and covers how to turn geocoded event locations into scale-specific, significance-tested clustering signals using Ripley's K-function and its companion second-order statistics. The operational purpose is narrow and high-stakes: decide *at what distance* disease cases, vector habitats, or exposure coordinates depart from complete spatial randomness, so that intervention radii and surveillance windows are set from evidence rather than convention.

## Concept & Epidemiological Alignment

Ripley's K-function, $K(d)$, is a *second-order* summary of a point process: it measures the expected number of additional events within distance $d$ of a typical event, normalized by the overall intensity $\lambda$ (events per unit area). Where first-order statistics describe how many events occur, $K(d)$ describes how events relate to one another across a continuum of scales. This is what distinguishes point pattern analysis from lattice methods such as [Global & Local Moran's I Implementation](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/) or [Getis-Ord Gi* Hotspot Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/): those operate on counts aggregated to administrative polygons and inherit the modifiable areal unit problem, whereas $K(d)$ operates directly on event coordinates and preserves the resolution at which transmission actually happens.

The estimator and its variance-stabilizing transform are:

$$\hat{K}(d) = \frac{|A|}{n(n-1)} \sum_{i \neq j} w_{ij}\, \mathbf{1}\!\left(d_{ij} \le d\right), \qquad \hat{L}(d) = \sqrt{\hat{K}(d)/\pi} - d$$

where $|A|$ is the study window area, $n$ the event count, $d_{ij}$ the inter-event distance, $\mathbf{1}(\cdot)$ the indicator function, and $w_{ij}$ an edge-correction weight. Besag's $L(d)$ centers the homogeneous-Poisson null expectation at zero, so $L(d) > 0$ reads as clustering and $L(d) < 0$ as inhibition (regularity) at scale $d$.

**When to use it — and when not to.** Reach for the K-function when you have precise event points and a genuine spatial question of scale: *Is there clustering, and over what distance band?* Prefer Moran's I or Gi\* when your data arrive pre-aggregated to tracts or counties. Prefer [Spatial Scan Statistics Configuration](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-scan-statistics-configuration/) when *where* and *when* must be answered jointly and you need a single most-likely cluster with a location and a window. The K-function answers "at what scale," not "exactly where" — it is a global, scale-resolved diagnostic that should *precede* localized cluster mapping.

**Assumptions that must hold in surveillance data.** The homogeneous-Poisson null assumes constant intensity across the window. Public health point patterns almost never satisfy this: cases track population density. Treating population-driven heterogeneity as disease clustering is the single most common analytical failure. Where intensity is non-stationary, use the inhomogeneous K-function $K_{\text{inhom}}(d)$ with an intensity surface estimated from a population or at-risk denominator, so that the null becomes "clustered no more than the underlying population is."

## Method Selection

| Situation | Recommended estimator | Why |
|---|---|---|
| Precise event points, roughly uniform at-risk population | Homogeneous $K(d)$ / $L(d)$ | Null of complete spatial randomness is defensible |
| Event points, population density varies across window | Inhomogeneous $K_{\text{inhom}}(d)$ | Controls for first-order intensity; isolates true clustering |
| Need clustering vs. regularity at a glance | Besag $L(d)$ | Linearizes null at zero, stabilizes variance across scales |
| Pre-aggregated counts per polygon | Moran's I / Getis-Ord Gi\* | K-function needs point geometry, not areal units |
| Where *and* when, single most-likely cluster | Spatial scan statistic | K-function gives scale, not location or onset |
| Pairwise scale signature without cumulative blur | Pair correlation $g(d)$ | Non-cumulative; separates adjacent scales the cumulative $K$ merges |

<svg viewBox="304 -2 578 466" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Decision flow routing point data to the homogeneous K-function, the inhomogeneous K-function, or the pair-correlation function based on intensity stationarity and the analytic question" style="width:100%;max-width:578px;display:block;margin:1.5rem auto">
  <title>Choosing the Second-Order Estimator for Point Pattern Data</title>
  <desc>A decision tree starting from geocoded event points. First branch: is the at-risk population stationary across the study window? If no, route to the inhomogeneous K-function with a denominator-derived intensity surface. If yes, second branch: do you need to separate adjacent scales without cumulative blur? If yes, route to the pair-correlation function g(d); if no, route to the homogeneous K(d) and Besag L(d).</desc>
  <rect class="svg-bg" x="304" y="-2" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="df-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.55"/>
    </marker>
  </defs>
  <!-- start -->
  <rect x="330" y="14" width="220" height="56" rx="8" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.55"/>
  <text x="440" y="38" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Geocoded event points</text>
  <text x="440" y="56" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">projected, de-duplicated, in window</text>
  <line x1="440" y1="70" x2="440" y2="96" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#df-arr)"/>
  <!-- decision 1: stationary? -->
  <path d="M440,100 L560,150 L440,200 L320,150 Z" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.6"/>
  <text x="440" y="146" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">At-risk population</text>
  <text x="440" y="162" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">stationary?</text>
  <!-- NO branch to inhom -->
  <line x1="560" y1="150" x2="700" y2="150" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#df-arr)"/>
  <text x="612" y="142" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor" opacity="0.7">NO</text>
  <rect x="700" y="116" width="166" height="68" rx="8" fill="currentColor" opacity="0.07"/>
  <rect x="700" y="116" width="166" height="68" rx="8" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.6"/>
  <text x="783" y="140" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Inhomogeneous</text>
  <text x="783" y="156" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">K&#8202;inhom(d)</text>
  <text x="783" y="174" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">denominator intensity</text>
  <!-- YES branch down -->
  <line x1="440" y1="200" x2="440" y2="236" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#df-arr)"/>
  <text x="452" y="222" text-anchor="start" font-size="10" font-weight="700" fill="currentColor" opacity="0.7">YES</text>
  <!-- decision 2: separate adjacent scales? -->
  <path d="M440,240 L560,290 L440,340 L320,290 Z" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.6"/>
  <text x="440" y="285" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Separate adjacent</text>
  <text x="440" y="301" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">scales?</text>
  <!-- YES -> pair correlation -->
  <line x1="560" y1="290" x2="700" y2="290" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#df-arr)"/>
  <text x="612" y="282" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor" opacity="0.7">YES</text>
  <rect x="700" y="256" width="166" height="68" rx="8" fill="currentColor" opacity="0.07"/>
  <rect x="700" y="256" width="166" height="68" rx="8" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.6"/>
  <text x="783" y="280" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Pair correlation</text>
  <text x="783" y="296" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">g(d)</text>
  <text x="783" y="314" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">non-cumulative</text>
  <!-- NO -> homogeneous K -->
  <line x1="440" y1="340" x2="440" y2="376" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#df-arr)"/>
  <text x="452" y="362" text-anchor="start" font-size="10" font-weight="700" fill="currentColor" opacity="0.7">NO</text>
  <rect x="320" y="380" width="240" height="68" rx="8" fill="currentColor" opacity="0.07"/>
  <rect x="320" y="380" width="240" height="68" rx="8" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.6"/>
  <text x="440" y="404" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Homogeneous K(d) &#8594; Besag L(d)</text>
  <text x="440" y="422" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">CSR null centred at zero</text>
  <text x="440" y="437" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">clustering vs. inhibition by scale</text>
</svg>

## Spatial Data Prerequisites

Point pattern analysis is unforgiving about geometry and projection. Validate every prerequisite before computing a single distance.

- **Geometry type:** a single-part `Point` layer. Split any mixed polygon/point inputs; resolve multipoints to their constituents.
- **CRS:** a planar, metric projection — UTM for localized investigations, Albers Equal Area or Lambert Conformal Conic for multi-jurisdiction extents. Distances on unprojected WGS84 degrees are geometrically meaningless and distort with latitude. Choose the projection per [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) and record the authority code.
- **Study window:** the *true sampling frame* — a vector-control operational boundary, a healthcare catchment, an environmental monitoring extent — not an arbitrary administrative polygon. A misaligned window biases every neighbor count near the boundary.
- **Topology:** drop exact duplicate coordinates, snap GPS drift, and assert all points fall inside the window polygon.
- **Minimum sample size:** roughly $n \ge 30$ events for stable envelopes; below that, Monte Carlo bounds are too wide to be informative.
- **De-identification:** where HIPAA or GDPR restricts residential or facility coordinates, apply geomasking, hexagonal aggregation, or coordinate rounding *before* analysis, consistent with [Precision Standards in Epi-Mapping](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/precision-standards-in-epi-mapping/), and log the disclosure threshold used.

## Core Algorithm Implementation & Edge Correction

The empirical computation flows from projection through edge-corrected estimation into the significance step:

<svg viewBox="0 0 938 182" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Six-stage Ripley's K-function point pattern analysis pipeline" style="width:100%;max-width:938px;display:block;margin:1.5rem auto">
  <title>Ripley's K-Function Point Pattern Analysis Pipeline</title>
  <desc>Six stages connected left to right: Project points and define study window, Compute K(d) across distance bands, Apply edge correction (translation or isotropic), Besag L(d) transform, Monte Carlo CSR envelopes (999 or more), and Flag scales beyond the envelope.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.55"/>
    </marker>
  </defs>
  <rect x="8" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="74" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Project Points</text>
  <text x="74" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">define study</text>
  <text x="74" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">window</text>
  <rect x="166" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="232" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Compute K(d)</text>
  <text x="232" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">across distance</text>
  <text x="232" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">bands</text>
  <line x1="142" y1="73" x2="164" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="324" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="390" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Edge Correction</text>
  <text x="390" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">translation /</text>
  <text x="390" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">isotropic</text>
  <line x1="300" y1="73" x2="322" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="482" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="548" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Besag L(d)</text>
  <text x="548" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">variance-</text>
  <text x="548" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">stabilizing</text>
  <line x1="458" y1="73" x2="480" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="640" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="706" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">CSR Envelopes</text>
  <text x="706" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">Monte Carlo</text>
  <text x="706" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">999+ sims</text>
  <line x1="616" y1="73" x2="638" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="798" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="864" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Flag Scales</text>
  <text x="864" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">beyond the</text>
  <text x="864" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">envelope</text>
  <line x1="774" y1="73" x2="796" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <text x="469" y="168" text-anchor="middle" font-size="11" font-weight="600" fill="currentColor" opacity="0.65">K-function pipeline — point events tested against complete spatial randomness across scales</text>
</svg>

For epidemiological applications, distance increments must be calibrated to pathogen or vector ecology rather than chosen for round numbers: 500 m to 5 km steps typically resolve mosquito flight ranges, localized human mobility clusters, and environmental gradient effects. **Edge correction is non-negotiable.** Near the study boundary, some true neighbors fall *outside* the window and go uncounted; without correction this systematically deflates $K(d)$ and produces false-negative clustering signals. Translation correction reweights each pair by the proportion of valid translations keeping both points inside the window; isotropic (Ripley) correction reweights by the arc fraction of the neighbor circle inside the window. The reference implementation below uses `libpysal` and `pointpats`, with parameters externalized so the same code is portable across jurisdictions.

```python
# K-function surveillance pipeline
# Pinned: geopandas==0.14.4, libpysal==4.12.1, pointpats==2.5.0,
#         pyproj==3.6.1, shapely==2.0.4, numpy==1.26.4
import hashlib
import json
import logging
from datetime import datetime, timezone

import geopandas as gpd
import numpy as np
from pointpats import PointPattern, Genv  # G/F/K estimators + envelopes
from pointpats.distance_statistics import k_test
from shapely.geometry import Point

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(message)s",
)
log = logging.getLogger("kfunction")


def run_k_function(
    events_path: str,
    window_path: str,
    target_crs: str,        # e.g. "EPSG:32616" (UTM 16N) — metric, equal-distance
    d_min: float = 500.0,   # metres; calibrate to transmission/vector ecology
    d_max: float = 5000.0,
    d_step: float = 500.0,
    n_sims: int = 999,      # CSR realizations; raise to 9999 for tighter p
    seed: int = 20260625,   # pin the RNG so significance is reproducible
):
    cfg = dict(
        target_crs=target_crs, d_min=d_min, d_max=d_max,
        d_step=d_step, n_sims=n_sims, seed=seed,
    )
    cfg_hash = hashlib.sha256(
        json.dumps(cfg, sort_keys=True).encode()
    ).hexdigest()
    log.info("config sha256=%s", cfg_hash)

    # --- Load, project, validate -------------------------------------------
    events = gpd.read_file(events_path).to_crs(target_crs)
    window = gpd.read_file(window_path).to_crs(target_crs)

    events = events[events.geometry.type == "Point"].copy()
    # Deterministic order so any downstream tie-breaking is byte-reproducible
    events = events.sort_values("event_id").reset_index(drop=True)
    # Drop exact duplicate coordinates (duplicate trap deployments, re-reports)
    events = events.drop_duplicates(subset=events.geometry.apply(
        lambda p: (round(p.x, 3), round(p.y, 3))
    ).rename("xy_key"))

    win_poly = window.union_all()  # GeoSeries.unary_union is deprecated
    inside = events[events.within(win_poly)]
    dropped = len(events) - len(inside)
    if dropped:
        log.warning("%d events fell outside the study window", dropped)
    n = len(inside)
    if n < 30:
        raise ValueError(f"n={n} too small for stable CSR envelopes (need >=30)")

    # --- Build the point pattern over the explicit window ------------------
    coords = np.column_stack([inside.geometry.x, inside.geometry.y])
    pp = PointPattern(coords)
    log.info("n=%d  intensity=%.6f pts/m^2  window_area=%.1f m^2",
             n, pp.lambda_window, win_poly.area)

    # --- K-function + Monte Carlo CSR envelope (translation edge corr.) ----
    support = np.arange(d_min, d_max + d_step, d_step)
    rng = np.random.default_rng(seed)
    k_result = k_test(
        coords,
        support=support,
        keep_simulations=True,
        n_simulations=n_sims,
        hull="bounding_box",   # or pass the actual window for tighter bounds
        edge_correction="ripley",
        seed=rng,
    )

    # Besag L(d) = sqrt(K/pi) - d; envelope from the simulated K surface
    l_obs = np.sqrt(k_result.statistic / np.pi) - support
    sims_l = np.sqrt(k_result.simulations / np.pi) - support
    lo = np.percentile(sims_l, 2.5, axis=0)
    hi = np.percentile(sims_l, 97.5, axis=0)

    flags = []
    for d, lo_d, lobs_d, hi_d in zip(support, lo, l_obs, hi):
        if lobs_d > hi_d:
            verdict = "clustering"
        elif lobs_d < lo_d:
            verdict = "inhibition"
        else:
            verdict = "random"
        flags.append({"d_m": float(d), "L_obs": float(lobs_d),
                      "env_lo": float(lo_d), "env_hi": float(hi_d),
                      "verdict": verdict})

    # Distance of maximum positive deviation == candidate intervention radius
    dev = l_obs - hi
    intervention_radius = float(support[int(np.argmax(dev))]) if dev.max() > 0 else None

    out = {
        "config_sha256": cfg_hash,
        "crs": target_crs,
        "n_events": int(n),
        "events_dropped_outside_window": int(dropped),
        "intervention_radius_m": intervention_radius,
        "executed_utc": datetime.now(timezone.utc).isoformat(),
        "bands": flags,
    }
    log.info("intervention_radius_m=%s", intervention_radius)
    return out
```

Detailed workflow patterns for arbovirus surveillance and vector habitat mapping — including geomasking-aware ingestion and seeded envelope generation — are documented in [Implementing Ripley's K-Function in Python for Vector-Borne Diseases](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/k-function-point-pattern-analysis/implementing-ripleys-k-function-in-python-for-vector-borne-diseases/). Core spatial weight and point pattern routines should follow [libpysal documentation](https://pysal.org/libpysal/) and [Geopandas documentation](https://geopandas.org/en/stable/) for CRS handling and topology preservation.

## Statistical Envelopes & Hypothesis Testing

Significance comes from Monte Carlo simulation under complete spatial randomness. Generating 999–9999 randomized realizations within the *validated* window yields per-distance envelopes; an observed $L(d)$ above the upper envelope is statistically significant clustering at that scale, below it is regularity. The interpretation hinges on where the observed $L(d)$ curve sits relative to the envelope at each scale:

<svg viewBox="0 0 760 440" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Besag L(d) curve plotted against a Monte Carlo complete spatial randomness envelope, showing clustering, randomness, and inhibition zones across distance" style="width:100%;max-width:760px;display:block;margin:1.5rem auto">
  <title>Reading the Besag L(d) Curve Against the CSR Envelope</title>
  <desc>An x-axis of distance d and a y-axis of L(d). A grey band centred on zero is the Monte Carlo complete-spatial-randomness envelope from 999 or more simulations. The observed L(d) curve rises above the band at short distances (significant clustering), returns inside the band at mid distances (consistent with randomness), and dips below the band at large distances (spatial inhibition or regularity). The distance of maximum deviation above the envelope is marked as the optimal intervention radius.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="ld-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <!-- axes -->
  <line x1="70" y1="40" x2="70" y2="370" stroke="currentColor" stroke-width="1.6" opacity="0.7" marker-end="url(#ld-arr)"/>
  <line x1="70" y1="240" x2="720" y2="240" stroke="currentColor" stroke-width="1.6" opacity="0.7" marker-end="url(#ld-arr)"/>
  <text x="40" y="48" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">L(d)</text>
  <text x="724" y="262" text-anchor="end" font-size="13" font-weight="700" fill="currentColor">distance d</text>
  <text x="60" y="244" text-anchor="end" font-size="11" fill="currentColor" opacity="0.7">0</text>
  <text x="40" y="150" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.65" transform="rotate(-90 40 150)">clustering &#8593;&#160;&#160;&#160;inhibition &#8595;</text>
  <!-- CSR envelope band (centred on zero = y 240) -->
  <path d="M70,224 L290,222 L470,228 L640,232 L700,234 L700,246 L640,248 L470,252 L290,258 L70,256 Z" fill="currentColor" opacity="0.12"/>
  <line x1="70" y1="240" x2="700" y2="240" stroke="currentColor" stroke-width="1" stroke-dasharray="4 4" opacity="0.45"/>
  <text x="694" y="210" text-anchor="end" font-size="9.5" fill="currentColor" opacity="0.6">upper CSR envelope (999+ sims)</text>
  <text x="694" y="288" text-anchor="end" font-size="9.5" fill="currentColor" opacity="0.6">lower CSR envelope</text>
  <!-- observed L(d) curve: up (cluster), back in band, down (inhibition) -->
  <path d="M70,240 C120,150 150,90 190,96 C240,104 270,180 330,224 C400,272 470,250 560,260 C620,266 660,300 700,318" fill="none" stroke="currentColor" stroke-width="2.6"/>
  <text x="200" y="84" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">observed L(d)</text>
  <!-- max deviation marker -->
  <line x1="190" y1="96" x2="190" y2="240" stroke="currentColor" stroke-width="1.1" stroke-dasharray="3 3" opacity="0.55"/>
  <circle cx="190" cy="96" r="4" fill="currentColor"/>
  <!-- zone labels -->
  <text x="150" y="400" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">CLUSTERING</text>
  <text x="150" y="416" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.68">above envelope</text>
  <text x="390" y="400" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor" opacity="0.75">RANDOM (CSR)</text>
  <text x="390" y="416" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.68">inside envelope</text>
  <text x="620" y="400" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">INHIBITION</text>
  <text x="620" y="416" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.68">below envelope</text>
  <line x1="290" y1="378" x2="290" y2="240" stroke="currentColor" stroke-width="0.8" stroke-dasharray="2 3" opacity="0.3"/>
  <line x1="490" y1="378" x2="490" y2="240" stroke="currentColor" stroke-width="0.8" stroke-dasharray="2 3" opacity="0.3"/>
  <!-- intervention radius annotation -->
  <text x="190" y="130" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">max deviation</text>
  <text x="190" y="223" text-anchor="middle" font-size="9.5" font-weight="600" fill="currentColor" opacity="0.78">&#8635; intervention radius</text>
</svg>

The distance of maximum positive deviation identifies a candidate intervention radius for resource deployment. Two disciplines keep this honest. First, **pre-specify the evaluation range** from transmission biology, vector dispersal literature, or operational constraints — post-hoc distance selection inflates the false-positive rate. Second, because you test many distances at once, use **simultaneous inference**: a maximum-absolute-deviation (global) envelope controls the family-wise error rate across all bands, rather than a pointwise envelope that is valid at only one distance. When the K-function feeds a [Spatial Scan Statistics Configuration](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-scan-statistics-configuration/) downstream, the scale of maximum deviation is the natural upper bound for the scan's maximum window radius, which prevents overfitting to stochastic noise.

## Parameter Selection & Tuning

- **Distance support (`d_min`, `d_max`, `d_step`):** anchor the upper bound to no more than half the shortest window dimension — beyond that, edge correction degrades. Set the step to the finest operationally meaningful scale (e.g. 250–500 m for arbovirus vectors).
- **Edge correction method:** translation is the robust default for irregular windows; isotropic (Ripley) is preferable for convex windows and is more accurate near corners. Record which one was used — results are not comparable across methods.
- **Number of simulations:** the smallest attainable pointwise p-value is $1/(n_{\text{sims}}+1)$. Use 999 for screening, 9999 when a band sits near the envelope and you need a defensible p < 0.001.
- **Homogeneous vs. inhomogeneous null:** if a Poisson dispersion test or a kernel intensity surface shows the at-risk population is non-stationary, switch to $K_{\text{inhom}}(d)$ with a denominator-derived intensity. This is the parameter that most often flips a "cluster" verdict.
- **Multiplicity control across scales:** prefer a global (rank-based) envelope test reporting a single p-value over reading significance off each band independently — the latter is the cumulative analogue of an uncorrected α cutoff.

## Edge Cases & Failure Modes

- **Population heterogeneity masquerading as clustering.** Cases cluster because people cluster. Validate stationarity first; if it fails, the homogeneous envelope will declare clustering everywhere. Switch to $K_{\text{inhom}}$ or restrict the window to a homogeneous sub-region.
- **Disconnected or island windows.** A multipart window (e.g. an archipelago catchment) breaks naive bounding-box edge correction. Pass the actual window polygon to the estimator and correct against true boundaries, or analyze each component separately when inter-component distances are operationally irrelevant.
- **Sparse data ($n < 30$).** Envelopes widen until nothing is significant. Pool surveillance periods, or fall back to a first-order intensity description rather than forcing a second-order test.
- **Duplicate and snapped coordinates.** Stacked points (re-reports at one address, repeated trap visits) inflate short-distance $K(d)$ and manufacture clustering. De-duplicate before estimation; if duplicates are genuine multiplicity, weight rather than drop.
- **Transboundary CRS drift.** Mixing UTM zones or unprojected feeds across a multi-state extent silently corrupts distances. Reproject everything to one equal-area CRS and assert the authority code at ingestion.
- **Memory for large $N$.** The pairwise distance step is $O(n^2)$. Above ~50,000 points, use chunked or KD-tree neighbor enumeration and avoid materializing the full distance matrix; for ~100k+ points, sparse banded computation keeps memory bounded.
- **Reporting lag.** Delayed case confirmation thins recent periods and biases the estimate. Apply temporal thinning or time-weighted K-functions to mitigate staggered laboratory turnaround.

## Compliance & Audit Controls

Every run must be reproducible by a reviewer who has only the inputs and the recorded configuration. Sort events by a stable `event_id` so any tie-breaking is byte-reproducible; pin the RNG seed so the CSR envelope is identical on re-run; and attest the configuration with a SHA-256 hash (as in the code above). Serialize outputs — $K/L$ values, envelope bounds, per-band verdicts, and the candidate intervention radius — alongside the CRS authority code, the edge-correction method, point counts before and after de-duplication, the disclosure threshold applied during geomasking, an execution timestamp, and pinned library versions. Where coordinates are de-identified, the masking parameters belong in the run record per [Compliance Mapping Frameworks](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/), so the privacy transformation is itself auditable. Emit the metadata block as GeoParquet or JSON with ISO 19115 lineage fields so the result survives interagency exchange and regulatory review.

<svg viewBox="0 0 880 392" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Auditable K-function output record grouped into statistical, provenance, and privacy field blocks" style="width:100%;max-width:880px;display:block;margin:1.5rem auto">
  <title>Audit-Ready K-Function Output Record Schema</title>
  <desc>The serialized result record split into three field groups. Statistical block: K and L arrays, env_lo and env_hi envelope bounds, per-band verdict, and intervention_radius_m. Provenance block: crs authority code, edge_correction method, seed, config_sha256, n before and after de-duplication, executed_utc timestamp, and lib_versions. Privacy block: disclosure_threshold and the geomasking parameters applied. Together they let a reviewer reproduce the run from inputs and configuration alone.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <!-- statistical block -->
  <rect x="14" y="40" width="276" height="312" rx="9" fill="currentColor" opacity="0.05"/>
  <rect x="14" y="40" width="276" height="312" rx="9" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.55"/>
  <text x="152" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">STATISTICAL</text>
  <text x="152" y="66" text-anchor="middle" font-size="11.5" fill="currentColor" font-family="monospace">K[], L[]</text>
  <line x1="40" y1="80" x2="264" y2="80" stroke="currentColor" stroke-width="0.8" opacity="0.25"/>
  <text x="152" y="100" text-anchor="middle" font-size="11.5" fill="currentColor" font-family="monospace">env_lo[], env_hi[]</text>
  <line x1="40" y1="114" x2="264" y2="114" stroke="currentColor" stroke-width="0.8" opacity="0.25"/>
  <text x="152" y="134" text-anchor="middle" font-size="11.5" fill="currentColor" font-family="monospace">verdict (per band)</text>
  <line x1="40" y1="148" x2="264" y2="148" stroke="currentColor" stroke-width="0.8" opacity="0.25"/>
  <text x="152" y="168" text-anchor="middle" font-size="11.5" fill="currentColor" font-family="monospace">intervention_radius_m</text>
  <text x="152" y="210" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.6">scale-resolved</text>
  <text x="152" y="225" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.6">clustering signal</text>
  <!-- provenance block -->
  <rect x="302" y="40" width="276" height="312" rx="9" fill="currentColor" opacity="0.05"/>
  <rect x="302" y="40" width="276" height="312" rx="9" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.55"/>
  <text x="440" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">PROVENANCE</text>
  <text x="440" y="64" text-anchor="middle" font-size="11" fill="currentColor" font-family="monospace">crs (authority code)</text>
  <line x1="328" y1="76" x2="552" y2="76" stroke="currentColor" stroke-width="0.8" opacity="0.25"/>
  <text x="440" y="94" text-anchor="middle" font-size="11" fill="currentColor" font-family="monospace">edge_correction</text>
  <line x1="328" y1="106" x2="552" y2="106" stroke="currentColor" stroke-width="0.8" opacity="0.25"/>
  <text x="440" y="124" text-anchor="middle" font-size="11" fill="currentColor" font-family="monospace">seed</text>
  <line x1="328" y1="136" x2="552" y2="136" stroke="currentColor" stroke-width="0.8" opacity="0.25"/>
  <text x="440" y="154" text-anchor="middle" font-size="11" fill="currentColor" font-family="monospace">config_sha256</text>
  <line x1="328" y1="166" x2="552" y2="166" stroke="currentColor" stroke-width="0.8" opacity="0.25"/>
  <text x="440" y="184" text-anchor="middle" font-size="11" fill="currentColor" font-family="monospace">n_pre / n_post dedup</text>
  <line x1="328" y1="196" x2="552" y2="196" stroke="currentColor" stroke-width="0.8" opacity="0.25"/>
  <text x="440" y="214" text-anchor="middle" font-size="11" fill="currentColor" font-family="monospace">executed_utc</text>
  <line x1="328" y1="226" x2="552" y2="226" stroke="currentColor" stroke-width="0.8" opacity="0.25"/>
  <text x="440" y="244" text-anchor="middle" font-size="11" fill="currentColor" font-family="monospace">lib_versions</text>
  <text x="440" y="286" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.6">reproducible</text>
  <text x="440" y="301" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.6">re-run lineage</text>
  <!-- privacy block -->
  <rect x="590" y="40" width="276" height="312" rx="9" fill="currentColor" opacity="0.05"/>
  <rect x="590" y="40" width="276" height="312" rx="9" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.55"/>
  <text x="728" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">PRIVACY</text>
  <text x="728" y="66" text-anchor="middle" font-size="11.5" fill="currentColor" font-family="monospace">disclosure_threshold</text>
  <line x1="616" y1="80" x2="840" y2="80" stroke="currentColor" stroke-width="0.8" opacity="0.25"/>
  <text x="728" y="100" text-anchor="middle" font-size="11.5" fill="currentColor" font-family="monospace">geomask_params</text>
  <text x="728" y="158" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.6">auditable</text>
  <text x="728" y="173" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.6">de-identification</text>
  <!-- footer note -->
  <text x="440" y="380" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.6">Serialized as GeoParquet / JSON with ISO 19115 lineage fields</text>
</svg>

Deploying K-function analysis in public health operations demands rigorous spatial preprocessing, epidemiologically grounded parameterization, and audit-ready pipelines. Combined with complementary spatial statistics and automated validation, it provides a scalable, defensible foundation for outbreak detection, vector control optimization, and environmental risk assessment.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Run a Ripley's K-Function Point Pattern Analysis for Disease Surveillance",
  "description": "Project geocoded events, compute the edge-corrected K-function and Besag L transform, test against a Monte Carlo complete-spatial-randomness envelope, and record an auditable result.",
  "step": [
    { "@type": "HowToStep", "name": "Validate and project", "text": "Reproject events and the study window to a single planar equal-distance CRS, drop duplicate coordinates, and assert every event falls inside the true sampling window." },
    { "@type": "HowToStep", "name": "Choose the null", "text": "Test first-order stationarity; if the at-risk population varies across the window, use the inhomogeneous K-function with a denominator-derived intensity instead of the homogeneous Poisson null." },
    { "@type": "HowToStep", "name": "Compute K and L with edge correction", "text": "Evaluate K(d) over a pre-specified distance support with translation or isotropic edge correction, then apply the Besag L(d) transform to stabilize variance." },
    { "@type": "HowToStep", "name": "Build the CSR envelope", "text": "Generate 999 or more seeded complete-spatial-randomness realizations within the window and derive a simultaneous (global) envelope to control family-wise error across scales." },
    { "@type": "HowToStep", "name": "Flag scales and record provenance", "text": "Flag bands where observed L(d) exceeds the envelope, take the distance of maximum deviation as the candidate intervention radius, and serialize results with CRS, seed, edge method, and a SHA-256 config hash." }
  ]
}
</script>
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    { "@type": "Question", "name": "What does the K-function tell me that Moran's I does not?", "acceptedAnswer": { "@type": "Answer", "text": "The K-function answers at what distance scale events cluster, computed directly on precise event coordinates. Moran's I and Getis-Ord Gi* operate on counts aggregated to polygons and answer whether neighbouring administrative units are similar. Use the K-function for point events and questions of scale; use Moran's I or Gi* when data arrive pre-aggregated." } },
    { "@type": "Question", "name": "Why do I get clustering everywhere even with no real disease signal?", "acceptedAnswer": { "@type": "Answer", "text": "The homogeneous Poisson null assumes constant intensity, but disease cases track population density. When the at-risk population is non-stationary, the homogeneous K-function reports the population structure as clustering. Switch to the inhomogeneous K-function with an intensity surface estimated from a population or at-risk denominator." } },
    { "@type": "Question", "name": "How many Monte Carlo simulations do I need?", "acceptedAnswer": { "@type": "Answer", "text": "The smallest attainable pointwise p-value is one over the number of simulations plus one. Use 999 simulations for routine screening and 9999 when a distance band sits close to the envelope and you need a defensible p below 0.001. Always pin the random seed so the envelope is reproducible." } },
    { "@type": "Question", "name": "Why is edge correction mandatory?", "acceptedAnswer": { "@type": "Answer", "text": "Near the study boundary, some true neighbours fall outside the window and go uncounted, which systematically deflates K(d) and produces false-negative clustering signals. Translation or isotropic correction reweights boundary pairs to compensate; the chosen method must be recorded because results are not comparable across methods." } }
  ]
}
</script>

## Related Topics

- [Global & Local Moran's I Implementation](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/) — autocorrelation diagnostics on aggregated administrative units.
- [Getis-Ord Gi* Hotspot Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/) — signed z-score hotspot surfaces for intervention zoning.
- [Spatial Scan Statistics Configuration](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-scan-statistics-configuration/) — likelihood-ratio space-time outbreak detection that consumes the K-function scale.
- [Implementing Ripley's K-Function in Python for Vector-Borne Diseases](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/k-function-point-pattern-analysis/implementing-ripleys-k-function-in-python-for-vector-borne-diseases/) — geomasking-aware ingestion and seeded envelopes for arbovirus surveillance.
- [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) — projection selection the entire distance computation depends on.
