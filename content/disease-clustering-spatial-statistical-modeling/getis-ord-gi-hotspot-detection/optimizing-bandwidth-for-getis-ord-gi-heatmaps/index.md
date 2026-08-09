---
titleOverride: "Optimizing Bandwidth for Getis-Ord Gi* Heatmaps"
---
# Optimizing Bandwidth for Getis-Ord Gi* Heatmaps

This guide solves one narrow problem: choosing the spatial weights bandwidth for a Getis-Ord Gi* heatmap by metric-driven search instead of visual guesswork, so the hotspots a response team maps are statistically defensible rather than an artifact of an arbitrary distance threshold. It is part of the [Getis-Ord Gi* Hotspot Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/) method family within the broader [Disease Clustering & Spatial Statistical Modeling](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/) pipeline.

## Problem Context & Constraints

Most Gi* tutorials hardcode a single distance band — `DistanceBand.from_dataframe(gdf, threshold=5000)` — and plot whatever falls out. That default path breaks the moment surveillance data hits it, for four reasons specific to public-health hotspot mapping.

**Bandwidth *is* the spatial weights matrix.** Gi* compares a local weighted sum of values against the global expectation under spatial randomness; the weights that define "local" come entirely from the bandwidth. A 2 km threshold and an 8 km threshold computed on the same incidence layer produce different neighbor sets, different z-scores, and different significant features. The bandwidth is the single most consequential parameter on the page, yet it is the one most often picked by eye.

**Heterogeneous population density poisons a fixed threshold.** A distance band that gives a dense urban tract 40 neighbors leaves a rural tract with zero. Over-connected urban cores regress toward the global mean and wash out real micro-clusters, while isolated rural features fall below the minimum-neighbor floor and either error out or return meaningless statistics. A single global distance cannot serve both regimes.

<svg viewBox="0 0 760 330" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="One fixed distance band applied to a dense urban region and a sparse rural region, over-connecting the city and under-connecting the countryside" style="width:100%;max-width:760px;display:block;margin:1.5rem auto">
  <title>Why One Fixed Distance Band Cannot Serve Both Density Regimes</title>
  <desc>The same circular distance threshold is centred on a feature in a dense urban cluster and on an isolated rural feature. In the city the band captures roughly forty neighbours, over-connecting the core so local sums regress toward the global mean. In the countryside the identical band captures zero neighbours, falling below the minimum-neighbor floor.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <!-- divider -->
  <line x1="380" y1="34" x2="380" y2="284" stroke="currentColor" stroke-width="1" stroke-dasharray="4 4" opacity="0.3"/>
  <!-- panel headings -->
  <text x="195" y="26" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">Dense urban tract</text>
  <text x="565" y="26" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">Sparse rural tract</text>
  <!-- LEFT: same band radius, many neighbours -->
  <circle cx="195" cy="155" r="92" fill="currentColor" opacity="0.06"/>
  <circle cx="195" cy="155" r="92" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 4" opacity="0.45"/>
  <!-- dense scatter of neighbour points -->
  <g fill="currentColor" opacity="0.5">
    <circle cx="150" cy="120" r="4"/><circle cx="178" cy="108" r="4"/><circle cx="210" cy="115" r="4"/>
    <circle cx="238" cy="132" r="4"/><circle cx="140" cy="150" r="4"/><circle cx="170" cy="142" r="4"/>
    <circle cx="222" cy="148" r="4"/><circle cx="248" cy="162" r="4"/><circle cx="145" cy="180" r="4"/>
    <circle cx="172" cy="178" r="4"/><circle cx="212" cy="180" r="4"/><circle cx="240" cy="192" r="4"/>
    <circle cx="160" cy="200" r="4"/><circle cx="198" cy="205" r="4"/><circle cx="225" cy="115" r="4"/>
    <circle cx="186" cy="170" r="4"/><circle cx="205" cy="138" r="4"/><circle cx="160" cy="135" r="4"/>
  </g>
  <!-- focal point -->
  <circle cx="195" cy="155" r="6" fill="currentColor"/>
  <text x="195" y="280" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor" opacity="0.8">~40 neighbours &#8594; over-connected</text>
  <text x="195" y="297" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.62">local sum regresses to global mean</text>
  <!-- RIGHT: identical band radius, zero neighbours -->
  <circle cx="565" cy="155" r="92" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 4" opacity="0.45"/>
  <circle cx="565" cy="155" r="6" fill="currentColor"/>
  <!-- distant rural points outside the band -->
  <g fill="currentColor" opacity="0.45">
    <circle cx="690" cy="90" r="4"/><circle cx="700" cy="220" r="4"/><circle cx="460" cy="250" r="4"/>
    <circle cx="448" cy="95" r="4"/>
  </g>
  <text x="565" y="280" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor" opacity="0.8">0 neighbours &#8594; under-connected</text>
  <text x="565" y="297" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.62">below min-neighbor floor, no valid statistic</text>
  <!-- shared-radius annotation -->
  <text x="380" y="322" text-anchor="middle" font-size="11" font-weight="600" fill="currentColor" opacity="0.65">Identical fixed bandwidth (same circle radius) applied to both density regimes</text>
</svg>

**The naive map has no significance discipline.** Plotting raw Gi* z-scores invites eyeballing "hot" colors as findings. With hundreds or thousands of simultaneous local tests, uncorrected p-values guarantee false hotspots. Bandwidth selection must be judged on the count of features that survive [False Discovery Rate correction](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/calculating-local-morans-i-for-infectious-disease-outbreaks/), not on raw color intensity.

**The response curve is single-peaked, so the optimum is findable.** As bandwidth widens, FDR-significant hotspot yield rises out of an under-connected, noisy regime, peaks where local structure is sharpest, then falls as wide neighborhoods dilute local sums toward the global mean and clusters dissolve. Because the curve has one interior maximum, a bounded sweep over the metric distance range will locate it — provided the search is scored on stabilized significance rather than visual preference.

<svg viewBox="0 0 760 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Bandwidth versus FDR-significant hotspot yield, showing under-connection, optimum, and over-smoothing regimes" style="width:100%;max-width:760px;display:block;margin:1.5rem auto">
  <title>Bandwidth Optimization Response Curve for Getis-Ord Gi*</title>
  <desc>A curve of FDR-significant hotspot count against bandwidth distance. It rises through an under-connected regime where many features fall below the minimum-neighbor floor, peaks at the optimal bandwidth that maximizes significant hotspots, then falls through an over-smoothed regime where local sums regress toward the global mean and clusters dissolve.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="bwarr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.55"/>
    </marker>
  </defs>
  <!-- axes -->
  <line x1="70" y1="40" x2="70" y2="290" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <line x1="70" y1="290" x2="710" y2="290" stroke="currentColor" stroke-width="1.4" opacity="0.6" marker-end="url(#bwarr)"/>
  <text x="70" y="28" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor" opacity="0.85">FDR-significant hotspots</text>
  <text x="700" y="316" text-anchor="end" font-size="11" font-weight="700" fill="currentColor" opacity="0.85">bandwidth distance &#8594;</text>
  <!-- regime dividers -->
  <line x1="245" y1="50" x2="245" y2="290" stroke="currentColor" stroke-width="1" stroke-dasharray="4 4" opacity="0.3"/>
  <line x1="475" y1="50" x2="475" y2="290" stroke="currentColor" stroke-width="1" stroke-dasharray="4 4" opacity="0.3"/>
  <!-- response curve: rise, peak ~x=360, fall -->
  <path d="M70,272 C150,255 200,210 245,170 C300,122 330,90 360,86 C390,90 430,135 475,180 C545,235 630,262 700,272" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.85"/>
  <!-- optimum marker -->
  <line x1="360" y1="86" x2="360" y2="290" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <circle cx="360" cy="86" r="5" fill="currentColor"/>
  <text x="360" y="74" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">optimal bandwidth</text>
  <text x="360" y="308" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">max significant yield</text>
  <!-- regime labels -->
  <text x="157" y="120" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor" opacity="0.78">under-connected</text>
  <text x="157" y="137" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.62">below min-neighbor</text>
  <text x="157" y="151" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.62">floor, noisy</text>
  <text x="592" y="120" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor" opacity="0.78">over-smoothed</text>
  <text x="592" y="137" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.62">regresses to global</text>
  <text x="592" y="151" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.62">mean, clusters fade</text>
  <!-- caption -->
  <text x="390" y="346" text-anchor="middle" font-size="11" font-weight="600" fill="currentColor" opacity="0.65">Sweep the metric distance range; select the threshold at the peak of FDR-stabilized hotspot yield</text>
</svg>

## Prerequisites

This procedure assumes a specific, pinned stack and an analysis-ready input layer. Mismatched versions or an un-projected CRS are the two most common causes of silently wrong bandwidths.

- **Library versions** (pin these in `requirements.txt`): `geopandas==0.14.4`, `libpysal==4.12.1`, `esda==2.5.1`, `statsmodels==0.14.2`, `numpy==1.26.4`, `pandas==2.2.2`. The `esda` API used below — `G_Local(..., star=True)`, `.Zs`, `.p_sim` — is stable across the 2.5.x line.
- **CRS state:** the input must be in a projected, metre-based CRS before any distance threshold is computed. A bandwidth of `5000` is meaningless in EPSG:4326 degrees. Enforce the projection step described in [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) — the code below auto-projects to the estimated UTM zone as a guard, but explicit EPSG selection is preferred for production.
- **Input data:** a `GeoDataFrame` of stable areal units (census tracts, ZCTAs, block groups) carrying a rate-based analysis variable — an age-standardized incidence rate or standardized morbidity ratio, never raw case counts. Direct patient coordinates must already have been aggregated and de-identified upstream.
- **No NaN/Inf** in the analysis variable. Impute or filter before the sweep; the function raises on contaminated input rather than propagating garbage z-scores.

## Step-by-Step Solution

The sweep below walks a bounded metric distance range, builds a row-standardized distance-band weights matrix at each step, computes Gi*, applies Benjamini-Hochberg FDR, scores each candidate on stabilized hotspot yield, and returns the winning bandwidth plus an audit-ready optimization log. The same weights-construction and FDR conventions are shared with [Getis-Ord Gi* Hotspot Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/), so a bandwidth chosen here drops straight into the production scoring pass.

```python
# Pinned: geopandas==0.14.4, libpysal==4.12.1, esda==2.5.1,
#         statsmodels==0.14.2, numpy==1.26.4, pandas==2.2.2
import geopandas as gpd
import libpysal
import numpy as np
import pandas as pd
from esda.getisord import G_Local
from statsmodels.stats.multitest import multipletests
import logging
from datetime import datetime, timezone

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(message)s",
    handlers=[logging.StreamHandler()],
)


def optimize_gistar_bandwidth(
    gdf: gpd.GeoDataFrame,
    variable: str,
    bw_range: np.ndarray = np.arange(1000, 15000, 1000),
    fdr_alpha: float = 0.05,
    min_neighbors: int = 3,
    row_standardize: bool = True,
    seed: int = 42,
) -> dict:
    """Select a Getis-Ord Gi* bandwidth by FDR-stabilized hotspot yield.

    Sweeps `bw_range` (metres), validating weights topology and the
    minimum-neighbor floor at each step, and returns the bandwidth whose
    Gi* output maximizes significant hotspots after FDR correction.
    """
    # 1. CRS enforcement — distance thresholds are only valid in a metre CRS.
    if gdf.crs is None or not gdf.crs.is_projected:
        target_crs = gdf.estimate_utm_crs()
        logging.info("Non-projected CRS; auto-projecting to %s", target_crs)
        gdf = gdf.to_crs(target_crs)
    else:
        target_crs = gdf.crs

    # 2. Deterministic ordering — Gi* is order-sensitive, so sort by a stable id.
    sort_col = "case_id" if "case_id" in gdf.columns else gdf.index.name or None
    if sort_col and sort_col in gdf.columns:
        gdf = gdf.sort_values(sort_col).reset_index(drop=True)

    y = gdf[variable].to_numpy(dtype=float)
    if np.any(~np.isfinite(y)):
        raise ValueError("Analysis variable contains NaN/Inf; impute or filter first.")

    results_log, best = [], None

    # 3. Bandwidth sweep.
    for bw in bw_range:
        try:
            w = libpysal.weights.DistanceBand.from_dataframe(
                gdf, threshold=float(bw), binary=False, silence_warnings=True
            )
            if row_standardize:
                w.transform = "R"

            if w.n != len(gdf):
                logging.warning("BW %dm: topology mismatch (w.n=%d); skipping.", bw, w.n)
                continue

            # cardinalities is a dict keyed by feature id -> neighbor count.
            neighbor_counts = np.array(list(w.cardinalities.values()))
            if neighbor_counts.min() < min_neighbors:
                logging.info("BW %dm: below min_neighbors floor; skipping.", bw)
                continue

            gi = G_Local(y, w, star=True, seed=seed)  # star=True => Gi*

            # FDR — multipletests -> (reject, pvals_corrected, alphacSidak, alphacBonf)
            _, p_fdr, _, _ = multipletests(gi.p_sim, alpha=fdr_alpha, method="fdr_bh")

            sig_mask = p_fdr < fdr_alpha
            hotspot_count = int(sig_mask.sum())

            # Penalize hotspots resting on the neighbor floor (fragmentation proxy).
            fragile = int(np.sum(neighbor_counts[sig_mask] <= min_neighbors))
            score = hotspot_count - 0.1 * fragile

            results_log.append({
                "bandwidth_m": int(bw),
                "hotspot_count": hotspot_count,
                "fragile_hotspots": fragile,
                "score": float(score),
                "min_neighbors_obs": int(neighbor_counts.min()),
                "fdr_alpha": fdr_alpha,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            })

            if best is None or score > best["score"]:
                best = {
                    "score": float(score),
                    "bandwidth_m": int(bw),
                    "weights": w,
                    "result": {
                        "z_scores": gi.Zs,        # G_Local exposes z-scores as .Zs
                        "p_values": gi.p_sim,
                        "p_fdr": p_fdr,
                        "hotspot_flag": sig_mask,
                    },
                }

        except Exception as exc:  # noqa: BLE001 — log and continue the sweep
            logging.error("BW %dm failed: %s", bw, exc)
            continue

    if best is None:
        raise RuntimeError(
            "No valid bandwidth in range. Widen bw_range or lower min_neighbors."
        )

    logging.info("Optimal bandwidth: %dm (score %.2f)", best["bandwidth_m"], best["score"])
    return {
        "optimal_bandwidth_m": best["bandwidth_m"],
        "weights_matrix": best["weights"],
        "results": best["result"],
        "optimization_log": pd.DataFrame(results_log),
        "crs_used": target_crs.to_epsg(),
        "fdr_alpha": fdr_alpha,
        "seed": seed,
    }
```

The returned `optimization_log` is the artifact that makes the choice reviewable: one row per candidate bandwidth with its significant-hotspot count, fragile-hotspot penalty, and the observed minimum neighbor count. A reviewer can read the peak straight off that table instead of trusting a single number, and the table doubles as the response curve plotted in the diagram above.

## Validation & Edge Cases

Three failure modes account for nearly every wrong bandwidth in practice. Each has a diagnostic you can assert on before publishing the heatmap.

**1. The whole range is skipped — a flat, empty log.** If every bandwidth trips the `min_neighbors` floor, `optimize_gistar_bandwidth` raises and `results_log` is empty. This is the signature of a sweep whose lower bound is far below the spatial scale of the layer (e.g. 1 km bands on tracts that are 10 km apart). Inspect the nearest-neighbor distribution to set a sane floor before sweeping:

```python
from libpysal.weights import KNN
nn = KNN.from_dataframe(gdf, k=1)
d1 = np.array([d for d in nn.weights.values()]).ravel()  # 1st-NN distances (m)
logging.info("1st-NN distance: median=%.0fm, 95th pct=%.0fm", np.median(d1), np.percentile(d1, 95))
# Start bw_range at roughly the 95th-percentile 1st-NN distance so rural units clear the floor.
```

**2. A flat-topped score with no clear peak.** If several adjacent bandwidths return near-identical `hotspot_count`, the response curve is being read at too coarse a step. Re-sweep at finer resolution around the plateau rather than accepting the first tie:

```python
log = result["optimization_log"]
top = log.nlargest(3, "score")["bandwidth_m"].to_numpy()
if top.max() - top.min() <= log["bandwidth_m"].diff().median():
    fine = np.arange(top.min() - 500, top.max() + 600, 250)
    logging.info("Flat peak near %s; refining sweep over %s", sorted(top), fine.tolist())
    # result = optimize_gistar_bandwidth(gdf, variable, bw_range=fine, ...)
```

**3. Counts masquerading as a hotspot field.** If the chosen bandwidth lights up exactly the densest, most populous units, you are almost certainly mapping population, not risk. Check the rank correlation between the analysis variable and population — a near-perfect correlation means the input is an unadjusted count:

```python
from scipy.stats import spearmanr
rho, _ = spearmanr(gdf[variable], gdf["population"])
if abs(rho) > 0.9:
    logging.error("Input tracks population (rho=%.2f); use an age-standardized rate.", rho)
```

For very large layers (N > 50k units) the dense `DistanceBand` matrix dominates memory at wide bandwidths. Hold the weights sparse, cap the upper end of `bw_range`, and where adaptive neighborhoods are acceptable substitute `libpysal.weights.KNN` with a fixed `k` derived from the winning fixed distance, or shard by jurisdiction rather than loading a national layer at once.

The clearest way to see why the bandwidth must be justified rather than defaulted is to hold the
data fixed and vary only the band:

<svg viewBox="0 0 720 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The same tract layer scanned at three distance bands, showing fragmented, stable and over-merged hotspot extents" style="width:100%;max-width:720px;display:block;margin:1.75rem auto">
  <title>Three Bandwidths, Three Different Findings</title>
  <desc>Three identical five-by-four tract grids scanned with Getis-Ord Gi star at distance bands of five, fifteen and thirty kilometres. At five kilometres, nine scattered tracts are flagged in a fragmented pattern. At fifteen kilometres, seventeen tracts form a single coherent core. At thirty kilometres, thirty-four tracts are flagged, covering most of the county, and the hotspot has stopped identifying anything in particular.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="360" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Same cases, same weights family, three answers</text>
  <text x="120" y="66" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">d = 5 km</text>
  <text x="360" y="66" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">d = 15 km</text>
  <text x="600" y="66" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">d = 30 km</text>
  <rect x="40" y="76" width="32" height="32" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="72" y="76" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="104" y="76" width="32" height="32" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="136" y="76" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="168" y="76" width="32" height="32" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="40" y="108" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="72" y="108" width="32" height="32" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="104" y="108" width="32" height="32" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="136" y="108" width="32" height="32" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="168" y="108" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="40" y="140" width="32" height="32" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="72" y="140" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="104" y="140" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="136" y="140" width="32" height="32" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="168" y="140" width="32" height="32" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="40" y="172" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="72" y="172" width="32" height="32" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="104" y="172" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="136" y="172" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="168" y="172" width="32" height="32" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="280" y="76" width="32" height="32" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="312" y="76" width="32" height="32" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="344" y="76" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="376" y="76" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="408" y="76" width="32" height="32" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="280" y="108" width="32" height="32" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="312" y="108" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="344" y="108" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="376" y="108" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="408" y="108" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="280" y="140" width="32" height="32" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="312" y="140" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="344" y="140" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="376" y="140" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="408" y="140" width="32" height="32" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="280" y="172" width="32" height="32" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="312" y="172" width="32" height="32" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="344" y="172" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="376" y="172" width="32" height="32" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="408" y="172" width="32" height="32" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="520" y="76" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="552" y="76" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="584" y="76" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="616" y="76" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="648" y="76" width="32" height="32" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="520" y="108" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="552" y="108" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="584" y="108" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="616" y="108" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="648" y="108" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="520" y="140" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="552" y="140" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="584" y="140" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="616" y="140" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="648" y="140" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="520" y="172" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="552" y="172" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="584" y="172" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="616" y="172" width="32" height="32" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="648" y="172" width="32" height="32" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <text x="120" y="228" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">9 tracts flagged</text>
  <text x="120" y="244" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">fragmented, unmappable</text>
  <text x="360" y="228" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">17 tracts flagged</text>
  <text x="360" y="244" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">a coherent core</text>
  <text x="600" y="228" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">34 tracts flagged</text>
  <text x="600" y="244" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">most of the county</text>
  <text x="360" y="278" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">A hotspot covering most of the study area has stopped being a hotspot &#8212; the band is the finding</text>
</svg>

## Compliance Notes

The bandwidth is a parameter that changes which communities get flagged, so its provenance has to be logged. For regulatory defensibility, persist the following to a JSON audit trail alongside the exported heatmap layer:

- **The full `optimization_log`** — every candidate bandwidth and its FDR-significant count — so a reviewer can confirm the peak was selected, not hand-picked.
- **`optimal_bandwidth_m` and the weights scheme** actually used (distance band vs KNN fallback), since this defines every downstream z-score.
- **CRS EPSG code** the sweep ran in, plus confirmation the input was reprojected from its source CRS — a bandwidth computed in the wrong units is silently wrong.
- **FDR method and α**, plus the raw-vs-corrected significant counts at the chosen bandwidth, so the number of suppressed false hotspots is visible.
- **The random `seed`** used for Gi* permutation inference — pseudo p-values are stochastic and irreproducible without it.
- **Library versions and a SHA-256 hash of the input layer** to lock data lineage, and confirmation that the de-identification gate ran before the layer reached this stage.
- **Output schema:** export a validated `GeoDataFrame` with explicit columns — `gi_z`, `gi_p_raw`, `gi_p_fdr`, `hotspot_flag`, `bandwidth_m` — and attach ISO 19115-compliant metadata before any interagency handoff.

## Frequently Asked Questions

**Should I optimize a fixed distance band or use adaptive KNN bandwidths?**
Use a fixed distance band when transmission risk is genuinely distance-driven and unit sizes are comparable, because it preserves true spatial continuity. Switch to adaptive KNN when population density is so heterogeneous that no single distance clears the minimum-neighbor floor everywhere — KNN guarantees neighbor count at the cost of distorting distance, so log which scheme ran.

**Why score on FDR-significant hotspot count instead of maximizing the Gi* z-scores?**
Wider neighborhoods can inflate individual z-scores while erasing real local structure, so raw z is a misleading objective. FDR-significant count rewards bandwidths that find many genuinely defensible hotspots and penalizes both the noisy under-connected regime and the over-smoothed regime — it tracks the single peak of the response curve.

**Can I reuse one bandwidth across a multi-week surveillance run?**
Re-optimize whenever the underlying geography or denominator changes materially; a bandwidth tuned on one week's incidence layer is not guaranteed optimal on the next. If you must hold it fixed for comparability, log that decision and the date of the last optimization in the audit trail.

**What if two bandwidths tie on significant hotspot count?**
Prefer the smaller bandwidth that has fewer hotspots resting on the minimum-neighbor floor — that is exactly what the fragility penalty in the score encodes. If the tie persists, refine the sweep at a finer step around the plateau as shown in the validation section rather than picking arbitrarily.

## Related Topics

- [Getis-Ord Gi* Hotspot Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/) — the parent method family this bandwidth feeds, with the shared weights and FDR conventions.
- [Calculating Local Moran's I for Infectious Disease Outbreaks](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/calculating-local-morans-i-for-infectious-disease-outbreaks/) — the sibling local statistic when you need HH/LL cluster classification rather than distance-based hotspot intensity.
- [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) — the metre-based CRS enforcement every distance threshold here depends on.
