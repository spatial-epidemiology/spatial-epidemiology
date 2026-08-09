# Global & Local Moran's I Implementation

This guide is part of [Disease Clustering & Spatial Statistical Modeling](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/), and covers the production deployment of Global and Local Moran's I for spatial autocorrelation testing and spatial-outlier detection across areal public health surveillance data. Global Moran's I returns a single coefficient summarizing whether high-incidence and low-incidence units are spatially clustered region-wide; Local Moran's I (LISA) decomposes that signal to the feature level, labelling each unit as a hotspot, a coldspot, or a spatial outlier. Reach for this pair when an agency needs to confirm that clustering exists at all before steering response budgets, and to distinguish genuine high-amid-high transmission from isolated units that diverge from their neighbors.

## Concept & Epidemiological Alignment

Moran's I quantifies the correlation between a unit's analysis value and the spatially weighted mean of its neighbors' values. A positive global coefficient means like values sit near like values (clustering of high or low incidence); a coefficient near the expected value indicates a spatially random surface; a negative coefficient indicates a checkerboard pattern where high units are systematically bordered by low ones. The local form, Local Indicators of Spatial Association (LISA), runs the same logic per feature and additionally separates the *kind* of association: agreement with neighbors (High-High hotspots, Low-Low coldspots) versus disagreement (High-Low and Low-High spatial outliers).

Use the global test as a gate. Compute it first; only when it is significant does feature-level LISA mapping carry interpretive weight, because mapping local clusters on a globally random surface manufactures false positives. Where the surveillance question is purely *where is intensity concentrated* — hot versus cold, with no interest in outliers — [Getis-Ord Gi* Hotspot Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/) is the more direct local statistic; Moran's I earns its place specifically when High-Low and Low-High spatial outliers are operationally meaningful (for example, a single elevated tract embedded in a quiet region that warrants a targeted investigation).

Three assumptions must hold before Moran's I is epidemiologically valid in surveillance data:

- **The analysis variable is a population-normalized rate or a count with an explicit expected baseline.** Raw case counts encode the population denominator, so what looks like clustered high counts can simply be densely populated census tracts grouped together. Aggregate to an age-standardized or expected-adjusted rate before computing weights, or the autocorrelation you detect is population structure, not disease structure.
- **A single, consistent areal support.** Mixing census tracts, ZIP Code Tabulation Areas, and point geocodes in one run yields a neighborhood graph that cannot be interpreted. Resolve to one areal geometry before building the [spatial weights matrix](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/).
- **Spatial stationarity is plausible, or its violation is acknowledged.** The global statistic assumes one autocorrelation regime across the whole region; strong density gradients or administrative discontinuities break that assumption. When global and local results conflict, treat it as evidence of non-stationarity rather than overriding the local signal.

## Method Selection

| Surveillance question | Preferred method | Why not Moran's I |
| --- | --- | --- |
| Does any spatial clustering exist region-wide? | **Global Moran's I** | — |
| Which areal units are high/low-but-surrounded-by-the-opposite (spatial outliers)? | **Local Moran's I (LISA)** | — |
| Which units are simply high-intensity vs low-intensity hotspots? | [Getis-Ord Gi* Hotspot Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/) | LISA reports an outlier sign Gi* lacks, but Gi* gives cleaner hot/cold intensity. |
| Is there clustering at unknown distance bands in raw point geocodes? | [K-Function & Point Pattern Analysis](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/k-function-point-pattern-analysis/) | Moran's I needs areal aggregation and a neighborhood graph. |
| Where and when is the single most likely cluster across many windows? | [Spatial Scan Statistics Configuration](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-scan-statistics-configuration/) | Moran's I tests a fixed neighborhood, not variable-radius space-time windows. |

A robust workflow runs the global test first, then drills into local clusters only when global autocorrelation is significant:

<svg viewBox="0 0 560 496" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Global and Local Moran's I implementation decision flow" style="width:100%;max-width:560px;display:block;margin:1.5rem auto">
  <title>Global-to-Local Moran's I Workflow</title>
  <desc>A vertical decision flow: row-standardized weights W feed Global Moran's I with permutation inference; if global autocorrelation is not significant, report a dispersed or random pattern; if significant, run Local Moran's I (LISA), classify HH, LL, HL and LH clusters, then apply FDR correction and audit export.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.55"/>
    </marker>
  </defs>
  <rect x="190" y="16" width="180" height="50" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="280" y="37.5" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Row-standardized W</text>
  <text x="280" y="55.5" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">spatial weights matrix</text>
  <rect x="190" y="96" width="180" height="50" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="280" y="117.5" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Global Moran's I</text>
  <text x="280" y="135.5" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">permutation inference</text>
  <line x1="280" y1="66" x2="280" y2="96" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <polygon points="280,159 376,205 280,251 184,205" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="280" y="202.5" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Significant global</text>
  <text x="280" y="215.5" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">autocorrelation?</text>
  <line x1="280" y1="146" x2="280" y2="159" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="400" y="182" width="150" height="48" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="475" y="202.5" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Report dispersed /</text>
  <text x="475" y="220.5" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">random pattern</text>
  <line x1="376" y1="205" x2="400" y2="205" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <text x="388" y="197" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.6" font-weight="700">No</text>
  <rect x="190" y="268" width="180" height="48" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="280" y="288.5" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Local Moran's I (LISA)</text>
  <text x="280" y="306.5" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">local indicators</text>
  <line x1="280" y1="251" x2="280" y2="268" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <text x="290" y="264" text-anchor="start" font-size="10" fill="currentColor" opacity="0.6" font-weight="700">Yes</text>
  <rect x="190" y="344" width="180" height="48" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="280" y="364.5" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Classify clusters</text>
  <text x="280" y="382.5" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">HH / LL / HL / LH</text>
  <line x1="280" y1="316" x2="280" y2="344" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="190" y="408" width="180" height="48" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="280" y="428.5" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">FDR correction</text>
  <text x="280" y="446.5" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">&amp; audit export</text>
  <line x1="280" y1="392" x2="280" y2="408" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <text x="280" y="484" text-anchor="middle" font-size="11" fill="currentColor" opacity="0.65" font-weight="600">Moran's I workflow — global significance gates the local cluster analysis and audit export</text>
</svg>

## The Moran's I Statistic

Global Moran's I is the cross-product of mean-centered values weighted by the spatial weights matrix, normalized by the variance of the variable and the total of the weights:

$$I = \frac{n}{\sum_{i=1}^{n}\sum_{j=1}^{n} w_{ij}} \cdot \frac{\sum_{i=1}^{n}\sum_{j=1}^{n} w_{ij}\,(x_i - \bar{x})(x_j - \bar{x})}{\sum_{i=1}^{n}(x_i - \bar{x})^2}$$

Where $n$ is the number of areal units, $w_{ij}$ is the spatial weight between features *i* and *j*, $x_i$ is the analysis value, and $\bar{x}$ is the sample mean. Under the null of spatial randomness the expected value is $E[I] = -1/(n-1)$, which approaches zero only for large $n$ — a detail that matters when reporting the observed statistic against its expectation rather than against a naive zero.

The local decomposition assigns each unit its own indicator, and the global statistic is proportional to the mean of the local ones:

$$I_i = \frac{(x_i - \bar{x})}{m_2} \sum_{j=1}^{n} w_{ij}\,(x_j - \bar{x}), \qquad m_2 = \frac{\sum_{i=1}^{n}(x_i - \bar{x})^2}{n}$$

The sign of $I_i$ together with the unit's own value sets the LISA class: a high unit with a positive $I_i$ is a High-High hotspot, a low unit with a positive $I_i$ is a Low-Low coldspot, and a negative $I_i$ marks a High-Low or Low-High spatial outlier. Because each unit is one of thousands of simultaneous hypotheses, uncorrected pseudo p-values inflate the false-positive rate; the Benjamini-Hochberg False Discovery Rate (FDR) procedure is the production standard for controlling that inflation while preserving power.

## Spatial Data Prerequisites

- **Geometry type:** clean, non-overlapping polygons at one areal support (tracts, block groups, or ZCTAs). Validate topology before building weights — a single self-intersecting polygon corrupts the contiguity graph.
- **CRS projection:** reproject to an equal-area system appropriate to the jurisdiction (Albers Equal Area Conic, a national grid, or the correct UTM zone) so adjacency and distance reflect true spatial exposure. Enforce a canonical projection per the [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) standard; assert `crs.is_geographic` is false before any neighbor computation.
- **Minimum sample size:** permutation inference is unstable below roughly 30 units, and the asymptotic expectation $-1/(n-1)$ only becomes negligible at larger $n$. Report $n$ alongside the statistic.
- **Covariate requirements:** the analysis column must be a population-normalized rate or an expected-adjusted count with no nulls; impute or flag missing units explicitly rather than letting them silently break the weights graph.
- **Boundary handling:** features intersecting the study edge must be buffered with a spatial-join mask or flagged in execution metadata. Silently clipping or dropping boundary polygons introduces spatial bias and breaks reproducibility for agency reporting.

Enforce topology validation before anything else:

```python
# geopandas 0.14.x, pyproj 3.6.x
import geopandas as gpd

gdf = gdf.to_crs("EPSG:5070")  # jurisdiction-specific equal-area CRS (e.g. US Albers)
assert not gdf.crs.is_geographic, "Project to an equal-area CRS before neighbor computation"
if not gdf.is_valid.all():
    gdf["geometry"] = gdf.geometry.make_valid()  # repair self-intersections, do not drop
```

## Production Implementation

The pipeline builds a row-standardized weights matrix, runs the global gate, and only computes LISA when the global test is significant. Isolated polygons (zero neighbors) are logged and flagged rather than dropped, the permutation seed is pinned for byte-identical reruns, and every parameter is captured for the audit trail.

The weight matrix defines the neighborhood structure and therefore dictates the autocorrelation result. For administrative units, `Queen` or `Rook` contiguity is standard; for irregular surveillance grids, distance-based KNN. For vector-borne or airborne pathogens, derive any distance threshold from documented transmission radii rather than an arbitrary default.

```python
# libpysal 4.9.x, esda 2.5.x, numpy 1.26.x
import libpysal
import numpy as np
import logging

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

def build_weights(gdf, id_col="geoid"):
    """Row-standardized Queen contiguity; isolates flagged, not dropped."""
    gdf = gdf.sort_values(id_col).reset_index(drop=True)  # deterministic ordering
    w = libpysal.weights.Queen.from_dataframe(gdf, ids=gdf[id_col].tolist())
    w.transform = "r"  # row-standardize: each row sums to 1
    if w.islands:
        logging.warning("Isolated polygons (zero neighbors): %s — flagged for audit", w.islands)
    return gdf, w
```

```python
from esda.moran import Moran, Moran_Local

def compute_global_moran(gdf, variable, w, seed=42, permutations=9999):
    """Global gate. Permutation inference avoids the normality assumption."""
    np.random.seed(seed)
    y = gdf[variable].to_numpy()
    mi = Moran(y, w, permutations=permutations, two_tailed=True)
    return {
        "I_obs": mi.I,
        "I_exp": mi.EI,            # -1 / (n - 1)
        "z_sim": mi.z_sim,
        "p_sim": mi.p_sim,         # permutation-derived pseudo p-value
        "permutations": permutations,
        "is_significant": mi.p_sim < 0.05,
    }

def compute_local_moran(gdf, variable, w, seed=42, permutations=9999, fdr_alpha=0.05):
    """LISA with Benjamini-Hochberg FDR. Run only when the global gate is significant."""
    from statsmodels.stats.multitest import multipletests
    np.random.seed(seed)
    y = gdf[variable].to_numpy()
    lisa = Moran_Local(y, w, permutations=permutations, seed=seed)
    reject, p_fdr, _, _ = multipletests(lisa.p_sim, alpha=fdr_alpha, method="fdr_bh")
    labels = {1: "HH", 2: "LH", 3: "LL", 4: "HL"}  # esda quadrant codes
    out = gdf.copy()
    out["lisa_I"] = lisa.Is
    out["lisa_p_raw"] = lisa.p_sim
    out["lisa_p_fdr"] = p_fdr
    out["lisa_significant"] = reject
    out["lisa_class"] = [labels[q] if r else "ns" for q, r in zip(lisa.q, reject)]
    return out

def run_pipeline(gdf, variable, id_col="geoid", seed=42):
    gdf, w = build_weights(gdf, id_col=id_col)
    g = compute_global_moran(gdf, variable, w, seed=seed)
    logging.info("Global Moran's I=%.4f p=%.4f (n=%d)", g["I_obs"], g["p_sim"], w.n)
    if not g["is_significant"]:
        logging.info("Global autocorrelation not significant — halting before LISA")
        return g, None
    local = compute_local_moran(gdf, variable, w, seed=seed)
    return g, local
```

If the global statistic is non-significant after correction, halt downstream local analysis to prevent false-positive cluster mapping. Validate the global output against historical surveillance baselines to confirm the expected spatial structure before any resource allocation.

When the global gate passes, each unit is placed on the Moran scatterplot by its standardized value (z) against the spatially lagged mean of its neighbors (Wz). The quadrant it lands in — read against the global means — determines its LISA class: agreement with neighbors yields hotspots or coldspots, disagreement yields spatial outliers.

<svg viewBox="0 0 540 460" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Moran scatterplot quadrant classification for Local Moran's I (LISA)" style="width:100%;max-width:540px;display:block;margin:1.5rem auto">
  <title>LISA Quadrant Classification</title>
  <desc>A Moran scatterplot with two axes: the horizontal axis is the unit's standardized value z (low to high) and the vertical axis is the spatially lagged neighbor mean Wz (low to high). The crossing axes divide the plane into four quadrants. Upper-right is High-High, a hotspot where a high unit is surrounded by high neighbors. Lower-left is Low-Low, a coldspot where a low unit is surrounded by low neighbors. Lower-right is High-Low, a spatial outlier where a high unit is surrounded by low neighbors. Upper-left is Low-High, a spatial outlier where a low unit is surrounded by high neighbors. The diagonal trend line indicates positive spatial autocorrelation.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="axarr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.55"/>
    </marker>
  </defs>
  <!-- plot frame -->
  <rect x="70" y="40" width="400" height="340" rx="4" fill="none" stroke="currentColor" stroke-width="1.1" opacity="0.25"/>
  <!-- quadrant tint blocks (subtle, theme-safe via opacity on currentColor) -->
  <rect x="270" y="40" width="200" height="170" fill="currentColor" opacity="0.07"/>
  <rect x="70" y="210" width="200" height="170" fill="currentColor" opacity="0.07"/>
  <!-- positive-autocorrelation trend line -->
  <line x1="90" y1="360" x2="450" y2="60" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 5" opacity="0.4"/>
  <!-- axes through the global means -->
  <line x1="270" y1="40" x2="270" y2="380" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <line x1="70" y1="210" x2="470" y2="210" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <!-- axis tips -->
  <line x1="270" y1="44" x2="270" y2="34" stroke="currentColor" stroke-width="1.3" opacity="0.5" marker-end="url(#axarr)"/>
  <line x1="466" y1="210" x2="476" y2="210" stroke="currentColor" stroke-width="1.3" opacity="0.5" marker-end="url(#axarr)"/>
  <!-- axis labels -->
  <text x="270" y="402" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">unit value z (low &#8594; high)</text>
  <text x="48" y="210" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor" transform="rotate(-90 48 210)">lagged neighbors Wz (low &#8594; high)</text>
  <!-- HH quadrant -->
  <text x="370" y="118" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">High-High</text>
  <text x="370" y="137" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">hotspot</text>
  <text x="370" y="152" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.6">high amid high</text>
  <circle cx="408" cy="92" r="3.2" fill="currentColor" opacity="0.55"/>
  <circle cx="430" cy="76" r="3.2" fill="currentColor" opacity="0.55"/>
  <circle cx="388" cy="108" r="3.2" fill="currentColor" opacity="0.55"/>
  <!-- LL quadrant -->
  <text x="170" y="298" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">Low-Low</text>
  <text x="170" y="317" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">coldspot</text>
  <text x="170" y="332" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.6">low amid low</text>
  <circle cx="112" cy="330" r="3.2" fill="currentColor" opacity="0.55"/>
  <circle cx="134" cy="346" r="3.2" fill="currentColor" opacity="0.55"/>
  <circle cx="150" cy="316" r="3.2" fill="currentColor" opacity="0.55"/>
  <!-- HL quadrant -->
  <text x="370" y="290" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">High-Low</text>
  <text x="370" y="309" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">spatial outlier</text>
  <text x="370" y="324" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.6">high amid low</text>
  <circle cx="420" cy="334" r="3.2" fill="currentColor" opacity="0.4"/>
  <!-- LH quadrant -->
  <text x="170" y="112" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">Low-High</text>
  <text x="170" y="131" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">spatial outlier</text>
  <text x="170" y="146" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.6">low amid high</text>
  <circle cx="120" cy="86" r="3.2" fill="currentColor" opacity="0.4"/>
  <!-- caption -->
  <text x="270" y="440" text-anchor="middle" font-size="11" fill="currentColor" opacity="0.65" font-weight="600">Quadrant against the global means sets each unit's LISA label; only FDR-significant units are mapped</text>
</svg>

Pathogen-specific LISA workflows — including integration with temporal incidence curves to separate sustained transmission from transient noise — are detailed in [Calculating Local Moran's I for Infectious Disease Outbreaks](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/calculating-local-morans-i-for-infectious-disease-outbreaks/).

## Parameter Selection & Tuning

- **Weights type.** Queen contiguity captures shared edges and corners and is the safe default for tract-level surveillance; Rook (edges only) suits gridded supports where corner-touching is not a meaningful adjacency. Switch to KNN or distance-band weights only when contiguity produces many islands (coastal or fragmented geographies) or when a pathogen's transmission radius defines the relevant neighborhood.
- **Row-standardization.** Always apply `w.transform = "r"`. It normalizes influence across units with different neighbor counts so that a tract with twelve neighbors does not dominate one with three.
- **Permutations.** Use `permutations=9999`. The minimum achievable pseudo p-value is `1 / (permutations + 1)`, so 999 permutations floors at 0.001 — too coarse for FDR ranking across thousands of units. More permutations reduce Monte Carlo variance at linear cost.
- **Significance threshold and FDR.** Set a documented `fdr_alpha` (typically 0.05) and apply Benjamini-Hochberg across all local p-values. Report both the raw and FDR-adjusted p-values; never map units on raw pseudo p-values alone.
- **Seed.** Pin the permutation seed so z-scores, p-values, and classifications are byte-identical across reruns and compute environments.

A global statistic is a single number summarising an entire map, and a single number cannot
distinguish between arrangements that are epidemiologically very different:

<svg viewBox="0 0 700 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Two tract maps with an identical global Moran's I but completely different local structure" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Two Maps, One Global Moran's I</title>
  <desc>Two six-by-five tract grids. The left grid has a single compact block of high-rate tracts in the upper right. The right grid has two separate high-rate blocks in opposite corners. Both produce a global Moran's I of 0.31 with a pseudo p-value of 0.001, because both are equally clustered on average. The global statistic cannot tell an outbreak with one focus from an outbreak with two, which is the whole reason the local decomposition exists.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">The same global I, two different outbreaks</text>
  <text x="142" y="68" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">one focus</text>
  <text x="502" y="68" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">two foci</text>
  <rect x="40" y="80" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="74" y="80" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="108" y="80" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="142" y="80" width="34" height="34" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="176" y="80" width="34" height="34" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="210" y="80" width="34" height="34" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="40" y="114" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="74" y="114" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="108" y="114" width="34" height="34" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="142" y="114" width="34" height="34" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="176" y="114" width="34" height="34" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="210" y="114" width="34" height="34" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="40" y="148" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="74" y="148" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="108" y="148" width="34" height="34" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="142" y="148" width="34" height="34" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="176" y="148" width="34" height="34" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="210" y="148" width="34" height="34" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="40" y="182" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="74" y="182" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="108" y="182" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="142" y="182" width="34" height="34" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="176" y="182" width="34" height="34" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="210" y="182" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="40" y="216" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="74" y="216" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="108" y="216" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="142" y="216" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="176" y="216" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="210" y="216" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="400" y="80" width="34" height="34" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="434" y="80" width="34" height="34" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="468" y="80" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="502" y="80" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="536" y="80" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="570" y="80" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="400" y="114" width="34" height="34" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="434" y="114" width="34" height="34" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="468" y="114" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="502" y="114" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="536" y="114" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="570" y="114" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="400" y="148" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="434" y="148" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="468" y="148" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="502" y="148" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="536" y="148" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="570" y="148" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="400" y="182" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="434" y="182" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="468" y="182" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="502" y="182" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="536" y="182" width="34" height="34" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="570" y="182" width="34" height="34" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="400" y="216" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="434" y="216" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="468" y="216" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="502" y="216" width="34" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="536" y="216" width="34" height="34" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="570" y="216" width="34" height="34" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <text x="142" y="272" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">I = 0.31, p = 0.001</text>
  <text x="502" y="272" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">I = 0.31, p = 0.001</text>
  <text x="142" y="290" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">one investigation</text>
  <text x="502" y="290" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">two investigations, possibly unrelated</text>
  <text x="350" y="312" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Report the global test as context and the local decomposition as the finding &#8212; never the reverse</text>
</svg>

This is the precise reason the workflow computes the global statistic first and then decomposes it,
rather than treating a significant global I as the answer. The global test establishes that the map
is not random; it says nothing about how many distinct excesses there are, where they sit, or
whether they are the same phenomenon. Two agencies handed the two maps above would mount very
different responses, and the number in their reports would be identical.

The corollary matters for reporting. A surveillance summary that quotes only the global I and its
p-value has told the reader that structure exists and withheld every operational detail about it.
Quote the global statistic to establish that the local results are not an artefact of scanning a
random map, then let the local layer carry the finding.

## Edge Cases & Failure Modes

- **Island polygons (zero neighbors).** Contiguity weights leave coastal or detached units with no neighbors; their LISA statistic is undefined. Log the offending IDs and apply a domain-justified fallback — nearest-neighbor injection or an explicit exclusion flag — rather than dropping them silently, which biases the surface.
- **Zero-inflation and rare counts.** Sparse rare-disease counts violate the variance assumptions behind the statistic, producing unstable z-scores. Aggregate to a coarser support, lengthen the temporal window, or switch to an expected-adjusted rate before computing weights.
- **Transboundary CRS drift.** Multi-jurisdictional studies that concatenate layers in different projections corrupt adjacency. Reproject every input to one documented equal-area CRS and assert agreement before the union.
- **Memory for N > 50k.** Dense weight representations scale quadratically. Use the sparse representation (`w.sparse`) and cache validated matrices; for real-time surveillance, recompute weights only for modified or newly reported polygons rather than rebuilding the full graph.
- **Global/local disagreement.** A non-significant global result with apparently strong local clusters usually signals non-stationarity or an artifact of population heterogeneity. Cross-validate against [K-Function & Point Pattern Analysis](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/k-function-point-pattern-analysis/) at the point level and against [Getis-Ord Gi* Hotspot Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/) under a different weighting scheme; if LISA and Gi* diverge beyond roughly 15% spatial mismatch, trigger a manual review and log weight-matrix sensitivity diagnostics.

## Compliance & Audit Controls

Government and inter-agency deployments require that any published cluster be reproducible from logged inputs. Aggregate or hash all patient-level identifiers to administrative units that clear disclosure thresholds before any spatial computation.

- **Deterministic execution.** Sort by a stable feature ID before building weights and pin the permutation `seed`, so every rerun reproduces identical I values, p-values, and classifications.
- **Configuration logging.** Record weights type, transform, permutation count, `seed`, `fdr_alpha`, CRS EPSG code, temporal window, and aggregation method in a metadata registry. Hash the input geometry file and the configuration block with SHA-256 and attach both hashes to every output.
- **Output schema.** Emit explicit, documented columns — `lisa_I`, `lisa_p_raw`, `lisa_p_fdr`, `lisa_significant`, `lisa_class` — alongside the stable ID, and write ISO 19115 lineage metadata (projection, source, processing steps) with the file. Prefer serialization formats covered in [Spatial Data Types & Formats](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-data-types-formats/) so provenance survives interagency handoff.
- **Environment pinning.** Deploy via containers with pinned `geopandas`, `libpysal`, `esda`, and GDAL versions to prevent silent statistical drift across dependency updates.

### What to keep from a run, beyond the statistic

The outputs worth persisting from a Moran's I run are wider than the coefficient and its p-value.
Keep the spatial lag vector itself: it is the quantity the statistic is computed from, it is what a
Moran scatterplot is drawn from, and having it on disk means a later question about a specific unit
can be answered without recomputing the whole analysis. Keep the permutation distribution's summary
statistics as well — its mean and standard deviation — because a pseudo p-value quoted without them
cannot be checked for the pathologies that make it unreliable, such as a null distribution that is
strongly skewed by a handful of high-leverage units.

Finally, keep the number of units that entered the computation and the number that were present in
the input frame. Those two numbers are equal in a healthy run and diverge silently whenever the
weights graph has dropped something. Recording both turns an invisible failure into a one-line
diagnostic that any reviewer can check at a glance.

## Production Readiness Checklist

- [ ] All inputs reprojected to one documented equal-area CRS; `crs.is_geographic` asserted false
- [ ] Patient-level coordinates aggregated to areal units that clear disclosure thresholds
- [ ] Analysis column is a population-normalized rate or expected-adjusted count with no nulls
- [ ] Frame sorted by a stable ID and permutation seed pinned for byte-identical reruns
- [ ] Weights row-standardized (`w.transform = "r"`); islands detected and flagged, not dropped
- [ ] Global Moran's I run first as a gate; LISA computed only when it is significant
- [ ] `permutations=9999`; FDR (Benjamini-Hochberg) applied at a documented alpha
- [ ] Weights type, permutations, alpha, seed, CRS, and input hash recorded in the metadata registry
- [ ] Output written with explicit I/p/classification columns and ISO 19115 lineage metadata

## Related Topics

- [Disease Clustering & Spatial Statistical Modeling](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/) — parent overview of the end-to-end surveillance pipeline.
- [Getis-Ord Gi* Hotspot Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/) — intensity-focused local statistic to cross-validate LISA hotspots.
- [K-Function & Point Pattern Analysis](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/k-function-point-pattern-analysis/) — second-order clustering for raw point geocodes before areal aggregation.
- [Spatial Scan Statistics Configuration](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-scan-statistics-configuration/) — variable-radius space-time cluster scanning.
- [Calculating Local Moran's I for Infectious Disease Outbreaks](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/calculating-local-morans-i-for-infectious-disease-outbreaks/) — pathogen-specific LISA workflow with temporal integration.
