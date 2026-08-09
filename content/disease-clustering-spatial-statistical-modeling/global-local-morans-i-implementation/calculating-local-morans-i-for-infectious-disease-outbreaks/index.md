---
titleOverride: "Calculating Local Moran's I for Infectious Disease Outbreaks"
---
# Calculating Local Moran's I for Infectious Disease Outbreaks

This guide solves one narrow but high-stakes problem: running a defensible, audit-ready Local Moran's I (LISA) computation on infectious disease incidence so an outbreak response team can declare statistically significant clusters without generating false alarms. It applies the shared weights and inference conventions from [Global & Local Moran's I Implementation](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/) and sits within the broader [Disease Clustering & Spatial Statistical Modeling](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/) workflow.

## Problem Context & Constraints

Exploratory tutorials run `esda.Moran_Local(y, w)` on a clean GeoDataFrame and plot the result. That naive path fails the moment surveillance data hits it, for four concrete reasons specific to outbreak response:

- **Uncorrected per-tract p-values.** A LISA test runs once per spatial unit. Across 600 census tracts at α = 0.05 you expect roughly 30 false-positive "significant" tracts by chance alone. Mapping those as outbreak clusters triggers wasted field investigations and erodes trust in the surveillance product. Multiple-testing control is not optional here — it is the difference between a hotspot and a coin flip.
- **Geographic coordinates breaking neighbor topology.** Incidence layers frequently arrive in WGS84 (EPSG:4326). Queen/Rook contiguity does not care about units, but any distance- or k-nearest-neighbor weighting computed on degrees produces a topology that is wrong by an amount that varies with latitude. The fix is to enforce a metric projection up front; see [how to align WGS84 and UTM for county health data](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/how-to-align-wgs84-and-utm-for-county-health-data/) for the canonical reprojection pattern.
- **Island polygons.** Rural jurisdictions, coastal tracts, and fragmented health districts routinely yield polygons with no contiguity neighbor. A single island makes a row-standardized weights matrix undefined for that row, and `esda` will either error or silently emit a meaningless statistic.
- **Raw counts masquerading as rates.** Local Moran's I on raw case counts mostly rediscovers where people live. Inputs must be an age-standardized or population-adjusted incidence rate before the statistic is meaningful, or the result is ecological fallacy with a p-value attached.

The pipeline below addresses each constraint with an explicit gate, so every cluster declaration carries a reproducible justification.

<svg viewBox="0 0 880 250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Six-stage Local Moran's I outbreak pipeline with the FDR step annotated as the false-positive control gate" style="width:100%;max-width:880px;display:block;margin:1.5rem auto">
  <title>Audit-ready Local Moran's I (LISA) outbreak pipeline</title>
  <desc>Data flows left to right through six gated stages: ingest and validate (CRS, geometry, and PHI gate), build row-standardized weights (Queen contiguity with a KNN island fallback), compute Moran_Local with 999 permutations, apply Benjamini-Hochberg FDR correction as the false-positive control gate, classify HH, LL, HL, and LH quadrants, and export an audit-ready GeoParquet layer.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="lisa-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.55"/>
    </marker>
  </defs>
  <!-- Row 1 -->
  <rect x="8" y="40" width="156" height="82" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="86" y="66" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">1. Ingest + Validate</text>
  <text x="86" y="84" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">enforce metric CRS</text>
  <text x="86" y="99" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">repair geometry</text>
  <text x="86" y="114" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">strip PHI columns</text>
  <rect x="200" y="40" width="156" height="82" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="278" y="66" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">2. Build Weights</text>
  <text x="278" y="84" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">Queen contiguity</text>
  <text x="278" y="99" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">KNN island fallback</text>
  <text x="278" y="114" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">row-standardized</text>
  <rect x="392" y="40" width="156" height="82" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="470" y="66" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">3. Moran_Local</text>
  <text x="470" y="84" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">999 permutations</text>
  <text x="470" y="99" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">per-unit p_sim</text>
  <text x="470" y="114" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">+ global Moran's I</text>
  <line x1="166" y1="81" x2="198" y2="81" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#lisa-arr)"/>
  <line x1="358" y1="81" x2="390" y2="81" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#lisa-arr)"/>
  <!-- elbow connector from stage 3 down to stage 4 -->
  <path d="M470,122 L470,150 L716,150 L716,166" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#lisa-arr)"/>
  <!-- Row 2 -->
  <rect x="638" y="166" width="156" height="82" rx="7" fill="none" stroke="currentColor" stroke-width="2.1" opacity="0.9"/>
  <text x="716" y="190" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">4. FDR Correction</text>
  <text x="716" y="207" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.78">Benjamini-Hochberg</text>
  <text x="716" y="222" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">false-positive control gate</text>
  <text x="716" y="236" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">p_fdr &lt; α</text>
  <rect x="423" y="166" width="156" height="82" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="501" y="190" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">5. Classify</text>
  <text x="501" y="208" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">quadrants q</text>
  <text x="501" y="223" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">HH / LL / HL / LH</text>
  <text x="501" y="238" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">significant only</text>
  <rect x="208" y="166" width="156" height="82" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="286" y="190" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">6. Export</text>
  <text x="286" y="208" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">GeoParquet layer</text>
  <text x="286" y="223" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">de-identified</text>
  <text x="286" y="238" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">audit trail</text>
  <line x1="636" y1="207" x2="581" y2="207" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#lisa-arr)"/>
  <line x1="421" y1="207" x2="366" y2="207" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#lisa-arr)"/>
</svg>

## Prerequisites

Pin these versions; LISA quadrant codes and the `Moran_Local` permutation API have shifted across releases, and reproducibility is a compliance requirement, not a nicety.

```python
# Pinned stack (tested):
#   geopandas==0.14.4
#   libpysal==4.10
#   esda==2.5.1
#   statsmodels==0.14.2
#   shapely==2.0.4
#   numpy==1.26.4
```

Input data requirements:

- A polygon `GeoDataFrame` of spatial units (tracts, ZIP code tabulation areas, or health districts).
- A numeric `incidence_rate` column that is already **age-standardized or population-adjusted** — not raw counts.
- A stable, unique identifier column (e.g. `geoid`) used to sort the frame deterministically before weight construction. Spatial weight builders are order-sensitive; without a stable sort the same input can yield different permutation p-values across runs.

## Step-by-Step Solution

The workflow isolates four discrete, testable stages: validated ingestion, weights construction with island fallback, LISA computation with False Discovery Rate (FDR) correction, and quadrant classification with audit export. Each stage emits structured logs so the run is reconstructable from the log alone.

### 1. Ingest, validate geometry, and enforce compliance

```python
import geopandas as gpd
import numpy as np
import logging
from shapely.validation import make_valid

logging.basicConfig(level=logging.INFO, format="%(asctime)s | %(levelname)s | %(message)s")

def ingest_and_validate_spatial_data(
    gdf: gpd.GeoDataFrame,
    id_col: str = "geoid",
    target_epsg: int = 32617,   # UTM zone for the surveillance AOI
    rate_col: str = "incidence_rate",
) -> gpd.GeoDataFrame:
    """Enforce CRS alignment, repair geometries, strip PHI, and sort deterministically."""
    # Deterministic ordering — required for reproducible permutation p-values
    gdf = gdf.sort_values(id_col).reset_index(drop=True)

    # Geometry validation & repair
    invalid_mask = ~gdf.geometry.is_valid
    if invalid_mask.any():
        gdf.loc[invalid_mask, "geometry"] = gdf.loc[invalid_mask, "geometry"].apply(make_valid)
        logging.warning("Repaired %d invalid geometries.", invalid_mask.sum())

    # CRS enforcement: contiguity is unit-agnostic, but any KNN fallback needs metric coords
    if gdf.crs is None or gdf.crs.to_epsg() == 4326:
        gdf = gdf.to_crs(epsg=target_epsg)
        logging.info("Projected to EPSG:%d for metric spatial operations.", target_epsg)
    elif gdf.crs.to_epsg() != target_epsg:
        gdf = gdf.to_crs(epsg=target_epsg)

    # PHI/PII compliance gate — drop direct identifiers before any analysis
    sensitive_patterns = ["ssn", "name", "phone", "email", "patient_id", "mrn"]
    sensitive_cols = [c for c in gdf.columns if any(p in c.lower() for p in sensitive_patterns)]
    if sensitive_cols:
        gdf = gdf.drop(columns=sensitive_cols)
        logging.info("Stripped PII/PHI columns: %s", sensitive_cols)

    # Zero-variance guard — LISA is undefined when the rate is constant
    if gdf[rate_col].std() == 0:
        raise ValueError("Incidence rate has zero variance; Local Moran's I cannot compute.")

    return gdf
```

### 2. Build row-standardized weights with island fallback

The weights matrix `W` defines neighborhood topology and therefore controls LISA sensitivity directly. Start with Queen contiguity for areal incidence data; fall back to k-nearest-neighbor (KNN) only when contiguity produces islands, so the topology stays defined for every row. Row-standardization (`transform = "r"`) is mandatory — it makes the local statistic comparable across units with different neighbor counts.

```python
import libpysal
from libpysal.weights import Queen, KNN

def construct_spatial_weights(gdf: gpd.GeoDataFrame, k: int = 4) -> libpysal.weights.W:
    """Row-standardized weights; switch Queen -> KNN when islands appear."""
    W = Queen.from_dataframe(gdf, use_index=True)
    if W.islands:
        logging.warning("Queen weights have %d island(s); switching to KNN(k=%d).", len(W.islands), k)
        W = KNN.from_dataframe(gdf, k=k, use_index=True)

    W.transform = "r"  # row-standardization is required for LISA comparability
    logging.info("Weights built: n=%d, transform='%s'.", W.n, W.transform)
    return W
```

### 3. Compute Local Moran's I with FDR correction

Local Moran's I decomposes the global statistic into a per-unit contribution. With 999 conditional permutations, `esda` returns a pseudo p-value (`p_sim`) per unit. Feed every `p_sim` through Benjamini-Hochberg FDR control so the significant set holds its false-discovery rate at α across the whole map, not per individual test.

The local statistic for unit \(i\) is

$$ I_i = \frac{(x_i - \bar{x})}{m_2} \sum_{j} w_{ij} (x_j - \bar{x}), \qquad m_2 = \frac{\sum_i (x_i - \bar{x})^2}{n} $$

where \(w_{ij}\) are the row-standardized weights and \(\bar{x}\) is the mean incidence rate. The sum of all \(I_i\) is proportional to the global Moran's I, which is why the two are reported together.

```python
import esda
from statsmodels.stats.multitest import multipletests
from typing import Tuple

def compute_local_moran_with_fdr(
    gdf: gpd.GeoDataFrame,
    W: libpysal.weights.W,
    rate_col: str = "incidence_rate",
    permutations: int = 999,
    alpha: float = 0.05,
    seed: int = 42,
) -> Tuple[gpd.GeoDataFrame, dict]:
    """Local Moran's I with permutation inference + Benjamini-Hochberg FDR."""
    np.random.seed(seed)  # log the seed; permutation p-values are stochastic
    y = gdf[rate_col].to_numpy(dtype=float)

    lisa = esda.Moran_Local(y, W, permutations=permutations)

    # FDR control across all per-unit tests
    _, p_fdr, _, _ = multipletests(lisa.p_sim, alpha=alpha, method="fdr_bh")

    gdf = gdf.copy()
    gdf["lisa_i"] = lisa.Is
    gdf["p_sim"] = lisa.p_sim
    gdf["p_fdr"] = p_fdr
    gdf["significant_fdr"] = p_fdr < alpha

    logging.info("LISA done. Significant units (FDR<%.2f): %d", alpha, int(gdf["significant_fdr"].sum()))

    # Global Moran's I for the summary header (reported, not used for classification)
    g = esda.Moran(y, W, permutations=permutations)
    return gdf, {"global_moran_i": float(g.I), "global_p_sim": float(g.p_sim), "seed": seed}
```

### 4. Classify quadrants and export an audit-ready layer

Each significant unit falls into one of four quadrants. `esda` exposes `lisa.q` directly (1=HH, 2=LH, 3=LL, 4=HL), which is more reliable than re-deriving the quadrant by hand. The quadrants are defined on the Moran scatterplot — a unit's standardized incidence rate on the x-axis against its spatial lag (the neighbor-weighted mean) on the y-axis — so HH and LL fall on the positive-association diagonal while HL and LH are spatial outliers. High-High units are the operational signal — elevated incidence surrounded by elevated incidence — and are what an outbreak team acts on first.

<svg viewBox="0 0 760 470" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Moran scatterplot showing the four LISA quadrants, with High-High emphasized as the outbreak signal" style="width:100%;max-width:680px;display:block;margin:1.5rem auto">
  <title>LISA quadrants on the Moran scatterplot</title>
  <desc>A scatterplot with standardized incidence rate on the x-axis and spatial lag (neighbor-weighted mean) on the y-axis, crossing at the mean origin. The top-right quadrant is High-High and the bottom-left is Low-Low; both sit on the positive-association diagonal and represent spatially coherent clusters. The top-left quadrant is Low-High and the bottom-right is High-Low; both are spatial outliers off the diagonal. The High-High quadrant is shaded and labelled as the operational outbreak signal that a response team acts on first.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="lisa-q-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <!-- HH emphasis fill (top-right) -->
  <rect x="384" y="56" width="304" height="160" fill="currentColor" opacity="0.07"/>
  <!-- positive-association diagonal -->
  <line x1="96" y1="376" x2="688" y2="56" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 5" opacity="0.4"/>
  <!-- axes -->
  <line x1="80" y1="376" x2="704" y2="376" stroke="currentColor" stroke-width="1.6" opacity="0.85" marker-end="url(#lisa-q-arr)"/>
  <line x1="384" y1="392" x2="384" y2="40" stroke="currentColor" stroke-width="1.6" opacity="0.85" marker-end="url(#lisa-q-arr)"/>
  <!-- axis titles -->
  <text x="384" y="430" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">standardized incidence rate (z)</text>
  <text x="384" y="450" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.7">mean origin at (0, 0)</text>
  <text x="40" y="216" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor" transform="rotate(-90 40 216)">spatial lag W·z</text>
  <!-- quadrant labels -->
  <text x="536" y="92" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor">HH</text>
  <text x="536" y="112" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.78">high rate, high neighbors</text>
  <text x="536" y="128" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor" opacity="0.9">outbreak signal — act first</text>
  <text x="232" y="92" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor" opacity="0.7">LH</text>
  <text x="232" y="112" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.62">low rate, high neighbors</text>
  <text x="232" y="128" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.62">spatial outlier</text>
  <text x="232" y="320" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor" opacity="0.7">LL</text>
  <text x="232" y="340" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.62">low rate, low neighbors</text>
  <text x="232" y="356" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.62">coherent low-burden</text>
  <text x="536" y="320" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor" opacity="0.7">HL</text>
  <text x="536" y="340" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.62">high rate, low neighbors</text>
  <text x="536" y="356" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.62">isolated spike — QA check</text>
  <!-- sample points: HH cluster on/near diagonal -->
  <circle cx="612" cy="108" r="4.5" fill="currentColor" opacity="0.85"/>
  <circle cx="560" cy="150" r="4.5" fill="currentColor" opacity="0.85"/>
  <circle cx="500" cy="186" r="4.5" fill="currentColor" opacity="0.85"/>
  <!-- LL cluster on diagonal -->
  <circle cx="180" cy="320" r="4" fill="currentColor" opacity="0.55"/>
  <circle cx="248" cy="288" r="4" fill="currentColor" opacity="0.55"/>
  <!-- outliers off diagonal -->
  <circle cx="300" cy="120" r="4" fill="currentColor" opacity="0.5"/>
  <circle cx="600" cy="300" r="4" fill="currentColor" opacity="0.5"/>
</svg>


```python
def classify_and_export(
    gdf: gpd.GeoDataFrame,
    lisa_q,
    output_path: str = "lisa_outbreak_clusters.parquet",
) -> gpd.GeoDataFrame:
    """Map esda quadrant codes, gate on FDR significance, export GeoParquet."""
    quad_map = {1: "HH", 2: "LH", 3: "LL", 4: "HL"}
    gdf = gdf.copy()
    gdf["cluster_type"] = np.where(gdf["significant_fdr"], np.vectorize(quad_map.get)(lisa_q), "NS")
    gdf["is_significant_cluster"] = gdf["significant_fdr"] & (gdf["cluster_type"] != "NS")

    export_cols = ["lisa_i", "p_sim", "p_fdr", "cluster_type", "is_significant_cluster", "geometry"]
    gdf[export_cols].to_parquet(output_path, index=False)  # requires geopandas >= 0.8
    logging.info("Audit-ready LISA layer exported to %s", output_path)
    return gdf[gdf["is_significant_cluster"]]
```

Wired together, the four stages take a raw surveillance layer to a de-identified, FDR-controlled cluster layer ready for interagency handoff:

```python
gdf = ingest_and_validate_spatial_data(raw_gdf)
W = construct_spatial_weights(gdf)
gdf, summary = compute_local_moran_with_fdr(gdf, W)
clusters = classify_and_export(gdf, esda.Moran_Local(
    gdf["incidence_rate"].to_numpy(float), W, permutations=999).q)
logging.info("Global Moran's I=%.3f (p=%.3f); HH clusters=%d",
             summary["global_moran_i"], summary["global_p_sim"],
             int((clusters["cluster_type"] == "HH").sum()))
```

## Validation & Edge Cases

Three failure modes account for nearly every bad LISA map in surveillance practice. Each has a diagnostic you can assert on before publishing results.

**1. Silent island contamination.** If Queen contiguity slips through with islands, affected rows return `lisa_i` near zero with `p_sim ≈ 1.0` — they look "not significant" but are actually undefined. Assert the topology before computing:

```python
assert not W.islands, f"Islands present: {W.islands[:5]} — KNN fallback did not trigger."
# Log line you want to see instead:
#   WARNING | Queen weights have 3 island(s); switching to KNN(k=4).
```

**2. Counts mistaken for rates.** A LISA map dominated by a few enormous HH units in the densest tracts is the classic signature of feeding raw counts. Diagnose by checking the rank correlation between the input and population — a near-perfect correlation means you are mapping population, not risk:

```python
from scipy.stats import spearmanr
rho, _ = spearmanr(gdf["incidence_rate"], gdf["population"])
if abs(rho) > 0.9:
    logging.error("Input tracks population (rho=%.2f). Use an age-standardized rate.", rho)
```

**3. Over-permissive significance.** Compare the raw vs. FDR-corrected counts every run. A large gap is expected and is exactly the false alarms you are suppressing; a zero gap means FDR was never applied:

```python
raw_sig = int((gdf["p_sim"] < 0.05).sum())
fdr_sig = int((gdf["p_fdr"] < 0.05).sum())
logging.info("Significant: raw=%d, FDR=%d (suppressed %d false positives).",
             raw_sig, fdr_sig, raw_sig - fdr_sig)
```

For very large frames (N > 50k spatial units) the dense permutation step dominates runtime and memory; cap `permutations` at 999, ensure `W` is held sparse (the `libpysal` default), and shard by jurisdiction rather than loading a national layer at once.

One parameter silently caps what the whole analysis can conclude, and it is usually left at its
library default:

<svg viewBox="0 0 700 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Finest attainable pseudo p-value against permutation count, against the threshold a multiple-testing correction over 800 tracts demands" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Permutation Count Caps the Finest p-Value You Can Report</title>
  <desc>A rising curve of the finest attainable pseudo p-value, one over m plus one, against the number of permutations. Ninety-nine permutations can resolve no finer than 0.01, nine hundred and ninety-nine reach 0.001, and nine thousand nine hundred and ninety-nine reach 0.0001. A dashed line marks the threshold a false-discovery correction across eight hundred tracts requires, about six point three times ten to the minus five. Only twenty thousand permutations clear it, so any smaller run reports a p-value that is censored by the permutation count rather than by the data.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">The default permutation count decides what you are allowed to conclude</text>
  <text x="350" y="42" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">finest attainable pseudo p = 1 / (m + 1)</text>
  <line x1="90" y1="268" x2="90" y2="100" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="90" y1="268" x2="660" y2="268" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <text x="80" y="254" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">0.01</text>
  <text x="80" y="199" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">0.001</text>
  <text x="80" y="144" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">0.0001</text>
  <line x1="90" y1="128.8" x2="660" y2="128.8" stroke="currentColor" stroke-width="1.5" opacity="0.6" stroke-dasharray="6 4"/>
  <text x="98" y="121" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">threshold needed for 800 tracts: 6.3 &#215; 10&#8315;&#8309;</text>
  <path d="M120,250 L220,211.6 L320,195 L420,156.6 L520,140 L620,123.4" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.85"/>
  <circle cx="120" cy="250" r="5" fill="currentColor" opacity="0.9"/>
  <circle cx="220" cy="211.6" r="5" fill="currentColor" opacity="0.9"/>
  <circle cx="320" cy="195" r="5" fill="currentColor" opacity="0.9"/>
  <circle cx="420" cy="156.6" r="5" fill="currentColor" opacity="0.9"/>
  <circle cx="520" cy="140" r="5" fill="currentColor" opacity="0.9"/>
  <circle cx="620" cy="123.4" r="6.5" fill="currentColor" opacity="1"/>
  <text x="120" y="240" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">0.01</text>
  <text x="220" y="202" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">0.002</text>
  <text x="320" y="185" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">0.001</text>
  <text x="420" y="147" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">0.0002</text>
  <text x="520" y="164" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">0.0001</text>
  <text x="620" y="147" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">0.00005</text>
  <text x="120" y="286" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">99</text>
  <text x="220" y="286" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">499</text>
  <text x="320" y="286" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">999</text>
  <text x="420" y="286" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">4,999</text>
  <text x="520" y="286" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">9,999</text>
  <text x="620" y="286" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">19,999</text>
  <text x="350" y="308" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">permutations m &#8212; below 16,000 the p-value is censored by the run, not by the data</text>
</svg>

The failure this causes is quiet and one-directional: every tract that should have survived
correction is reported as non-significant, and nothing in the output distinguishes "not a cluster"
from "the permutation count could not say". Choose `permutations` from the number of tests and the
correction you intend to apply, fix the seed, and log both — a run at 999 permutations and a run at
19,999 are different analyses, not the same analysis at different speeds.

## Compliance Notes

For regulatory defensibility, the run is only as good as what it logs. Persist the following to a JSON audit trail alongside the output layer:

- **Random seed** used for the permutation inference — pseudo p-values are stochastic and irreproducible without it.
- **CRS EPSG code** the analysis ran in, plus confirmation the input was reprojected from its source CRS.
- **Weights provenance:** which scheme actually ran (Queen or the KNN fallback) and the `k` value, since this changes every downstream p-value.
- **FDR method and α**, plus the raw-vs-corrected significant counts, so a reviewer can see how many candidate clusters were suppressed.
- **Library versions and a SHA-256 hash of the input layer** to lock data lineage.
- Confirmation that the PHI/PII gate ran and which columns it dropped — never let direct identifiers reach the exported cluster layer that goes to interagency partners.

## Frequently Asked Questions

**Should I correct LISA p-values with FDR or Bonferroni?**
Use Benjamini-Hochberg FDR (`method="fdr_bh"`) for surveillance. Bonferroni controls the family-wise error rate and is so conservative that real localized outbreaks get discarded; FDR controls the expected proportion of false discoveries and preserves sensitivity to true clusters.

**Why use Queen contiguity instead of distance-based weights for outbreak data?**
For areal incidence (tracts, districts) Queen contiguity respects administrative adjacency and is unit-agnostic, so it survives an un-projected CRS. Distance and KNN weights are appropriate when units vary wildly in size or when contiguity yields islands — which is exactly the documented fallback trigger above.

**Which quadrant do I act on first?**
High-High (HH) units: elevated incidence surrounded by elevated incidence. These are the spatially coherent hotspots. High-Low (HL) units are isolated spikes worth a data-quality check, while Low-Low (LL) units mark consistently low-burden areas.

**Can I run this on raw case counts?**
No. Feed an age-standardized or population-adjusted incidence rate. Raw counts make LISA rediscover population density; the Spearman check in the validation section flags this before you publish.

## Related Topics

- [Global & Local Moran's I Implementation](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/) — the parent method family and shared weights/inference standards.
- [Optimizing Bandwidth for Getis-Ord Gi* Heatmaps](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/optimizing-bandwidth-for-getis-ord-gi-heatmaps/) — the sibling local statistic when you need distance-based hotspot intensity rather than HH/LL classification.
- [How to Align WGS84 and UTM for County Health Data](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/how-to-align-wgs84-and-utm-for-county-health-data/) — the CRS enforcement step this pipeline depends on.
