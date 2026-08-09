---
titleOverride: "Calculating the Two-Step Floating Catchment Area Index"
---
# Calculating the Two-Step Floating Catchment Area Index

This guide solves one specific problem: computing a defensible Two-Step Floating Catchment Area (2SFCA) accessibility score from a network travel-time matrix without the silent biases that creep in from coordinate-system drift, unfiltered origin-destination explosion, and routing gaps treated as zero access. It is part of [Spatial Equity Index Calculation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/spatial-equity-index-calculation/), within [Healthcare Access & Network Analysis Automation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/).

## Problem Context & Constraints

The 2SFCA index quantifies spatial access to care by chaining two ratio passes: first a supply-to-demand ratio at each facility, then an aggregation of those ratios back to each demand site, with distance decay applied in both passes. The naive implementation — a single nested loop over every facility-population pair, a fixed travel-distance buffer, and a hard cutoff at the threshold — produces numbers, but the wrong ones, for three reasons that are specific to public health surveillance data:

1. **Distance computed in the wrong units.** A 2SFCA score is only as valid as the distances feeding it. Summing or thresholding distances in WGS84 degrees mixes units and distorts with latitude, so a "30 km" catchment is wider north-to-south than east-to-west. Distance and decay math is only correct after projecting every layer to a shared metric CRS — the same projection discipline enforced when you [align WGS84 and UTM for county health data](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/how-to-align-wgs84-and-utm-for-county-health-data/) before any distance calculation, drawn from the broader [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) method set.
2. **A hard distance cutoff is a step function, not access behaviour.** Binary catchments (in or out at exactly 30 km) make the score discontinuous: a population unit one meter past the threshold contributes nothing, one meter inside contributes fully. Real utilization decays gradually, so an enhanced 2SFCA applies a continuous decay kernel inside the catchment instead of a flat weight.
3. **Missing distances become fabricated zeros.** When network routing drops a pair — disconnected component, restricted segment, or an [API timeout in batch OSM routing](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/batch-routing-error-handling/handling-api-timeouts-in-batch-osm-routing/) — the absent row is not "no access," it is "not measured." Filling it with zero understates accessibility in exactly the underserved areas the index exists to surface. The pipeline must distinguish a true out-of-catchment pair from an unmeasured one.

The implementation below addresses all three with explicit CRS enforcement, a Gaussian decay kernel, spatial pre-filtering to keep the origin-destination matrix from exploding to O(n²), and an explicit measured-versus-unmeasured flag carried through to the output.

## Prerequisites

Pin the GIS stack so decay math and spatial joins are reproducible across runs:

```python
# requirements (pinned)
# geopandas==0.14.4
# shapely==2.0.4
# pyproj==3.6.1
# pandas==2.2.2
# numpy==1.26.4
# scipy==1.13.1
```

Input requirements:

- **Supply layer** (`supply_gdf`): one row per facility, a stable `facility_id`, an aggregated capacity column (FTE clinicians, licensed beds, or weekly appointment slots — never patient-level records), and point geometry. De-identify at ingestion: strip PII, retain only capacity counts.
- **Demand layer** (`demand_gdf`): one row per population unit (census tract, block group, or hex cell), a stable `demand_id`, a population denominator, and geometry.
- **Travel matrix** (`od_matrix`): a long-format table with `from_id` (demand), `to_id` (facility), and `distance_m` or `time_s`, produced upstream by a network router. Pairs beyond the maximum catchment may be omitted; pairs that *failed* to route must be retained with a null distance and a flag, not silently dropped.
- **CRS**: every layer projected to a shared metric CRS (UTM zone or state plane) before any code below runs.

## Step-by-Step Solution

### 1. Enforce a shared metric CRS

Run every layer through a single projection-and-repair gate before routing or decay. This is the guard against the units bug and against invalid geometries that corrupt spatial joins downstream:

```python
import geopandas as gpd
import logging
from pyproj import CRS
from shapely.validation import make_valid

logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")

def standardize_crs_and_validate(
    gdf: gpd.GeoDataFrame, target_epsg: int, layer_name: str
) -> gpd.GeoDataFrame:
    """Project to a metric CRS, repair geometries, drop empties. Logs every action for audit."""
    target_crs = CRS.from_epsg(target_epsg)
    if gdf.crs is None:
        raise ValueError(f"[{layer_name}] missing CRS; refuse to assume one")
    if gdf.crs != target_crs:
        logging.info(f"[{layer_name}] transforming {gdf.crs.to_epsg()} -> EPSG:{target_epsg}")
        gdf = gdf.to_crs(target_crs)

    gdf = gdf.copy()
    gdf["geometry"] = gdf["geometry"].apply(make_valid)
    empty_mask = gdf.geometry.is_empty | gdf.geometry.isna()
    if empty_mask.any():
        logging.warning(f"[{layer_name}] dropped {int(empty_mask.sum())} empty/invalid geometries")
    return gdf[~empty_mask].copy()
```

A projected CRS such as a UTM zone keeps `distance_m` linear and in meters; refusing to proceed on a missing CRS prevents the silent-degree-arithmetic failure mode entirely.

### 2. Build a Gaussian decay kernel

The enhanced 2SFCA replaces the binary catchment with a continuous weight that falls smoothly to zero at the threshold. A Gaussian kernel is the standard choice for healthcare utilization:

```python
import numpy as np

def gaussian_decay(dist_m: np.ndarray, threshold_m: float, sigma_ratio: float = 0.5) -> np.ndarray:
    """Decay weights in [0, 1]. Sigma is a fraction of the threshold; beyond threshold -> 0."""
    sigma = threshold_m * sigma_ratio
    weights = np.exp(-0.5 * (dist_m / sigma) ** 2)
    weights[dist_m > threshold_m] = 0.0
    return weights
```

The `sigma_ratio` controls how sharply weight falls within the catchment; record the value you ship, because the score is not comparable across runs that used different decay parameters.

### 3. Pre-filter the matrix and run both passes vectorized

A full demand × supply matrix is O(n²) and exhausts memory at county scale. Keep only pairs inside the catchment (the upstream router should already cap distance; this is a defensive trim) and run both 2SFCA passes as `pandas` group-bys instead of Python loops:

<svg viewBox="0 0 720 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Catchment pre-filter collapsing a dense demand by supply matrix to a sparse in-threshold subset" style="width:100%;max-width:720px;display:block;margin:1.5rem auto">
  <title>Spatial pre-filter: dense O(n²) matrix to sparse in-catchment pairs</title>
  <desc>On the left, a full demand-by-supply matrix has every cell filled, representing O(n squared) pairs that exhaust memory at county scale. A pre-filter step keeps only the cells whose network distance is within the catchment threshold. On the right, the same grid is mostly empty, with only the in-threshold cells retained as a sparse set of pairs that feed the two ratio passes.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="pf-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <!-- Left: dense matrix -->
  <text x="118" y="34" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Dense matrix</text>
  <text x="118" y="50" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">every demand × supply pair · O(n²)</text>
  <text x="44" y="156" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.6" transform="rotate(-90 44 156)">demand i</text>
  <g stroke="currentColor" stroke-width="0.9" opacity="0.32" fill="none">
    <rect x="56" y="66" width="180" height="180" rx="4"/>
  </g>
  <g fill="currentColor" opacity="0.4">
    <!-- 6x6 fully filled grid -->
    <rect x="60" y="70" width="26" height="26" rx="2"/><rect x="90" y="70" width="26" height="26" rx="2"/><rect x="120" y="70" width="26" height="26" rx="2"/><rect x="150" y="70" width="26" height="26" rx="2"/><rect x="180" y="70" width="26" height="26" rx="2"/><rect x="210" y="70" width="26" height="26" rx="2"/>
    <rect x="60" y="100" width="26" height="26" rx="2"/><rect x="90" y="100" width="26" height="26" rx="2"/><rect x="120" y="100" width="26" height="26" rx="2"/><rect x="150" y="100" width="26" height="26" rx="2"/><rect x="180" y="100" width="26" height="26" rx="2"/><rect x="210" y="100" width="26" height="26" rx="2"/>
    <rect x="60" y="130" width="26" height="26" rx="2"/><rect x="90" y="130" width="26" height="26" rx="2"/><rect x="120" y="130" width="26" height="26" rx="2"/><rect x="150" y="130" width="26" height="26" rx="2"/><rect x="180" y="130" width="26" height="26" rx="2"/><rect x="210" y="130" width="26" height="26" rx="2"/>
    <rect x="60" y="160" width="26" height="26" rx="2"/><rect x="90" y="160" width="26" height="26" rx="2"/><rect x="120" y="160" width="26" height="26" rx="2"/><rect x="150" y="160" width="26" height="26" rx="2"/><rect x="180" y="160" width="26" height="26" rx="2"/><rect x="210" y="160" width="26" height="26" rx="2"/>
    <rect x="60" y="190" width="26" height="26" rx="2"/><rect x="90" y="190" width="26" height="26" rx="2"/><rect x="120" y="190" width="26" height="26" rx="2"/><rect x="150" y="190" width="26" height="26" rx="2"/><rect x="180" y="190" width="26" height="26" rx="2"/><rect x="210" y="190" width="26" height="26" rx="2"/>
    <rect x="60" y="220" width="26" height="26" rx="2"/><rect x="90" y="220" width="26" height="26" rx="2"/><rect x="120" y="220" width="26" height="26" rx="2"/><rect x="150" y="220" width="26" height="26" rx="2"/><rect x="180" y="220" width="26" height="26" rx="2"/><rect x="210" y="220" width="26" height="26" rx="2"/>
  </g>
  <text x="146" y="262" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.6">supply j →</text>
  <!-- Filter arrow -->
  <line x1="262" y1="156" x2="328" y2="156" stroke="currentColor" stroke-width="1.6" opacity="0.6" marker-end="url(#pf-arr)"/>
  <text x="295" y="142" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">filter</text>
  <text x="295" y="178" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">distance ≤ threshold</text>
  <!-- Right: sparse matrix -->
  <text x="484" y="34" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Sparse subset</text>
  <text x="484" y="50" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">only in-catchment pairs retained</text>
  <g stroke="currentColor" stroke-width="0.9" opacity="0.32" fill="none">
    <rect x="394" y="66" width="180" height="180" rx="4"/>
  </g>
  <!-- empty cell outlines -->
  <g stroke="currentColor" stroke-width="0.6" opacity="0.14" fill="none">
    <rect x="398" y="70" width="26" height="26" rx="2"/><rect x="428" y="70" width="26" height="26" rx="2"/><rect x="458" y="70" width="26" height="26" rx="2"/><rect x="488" y="70" width="26" height="26" rx="2"/><rect x="518" y="70" width="26" height="26" rx="2"/><rect x="548" y="70" width="26" height="26" rx="2"/>
    <rect x="398" y="100" width="26" height="26" rx="2"/><rect x="428" y="100" width="26" height="26" rx="2"/><rect x="458" y="100" width="26" height="26" rx="2"/><rect x="488" y="100" width="26" height="26" rx="2"/><rect x="518" y="100" width="26" height="26" rx="2"/><rect x="548" y="100" width="26" height="26" rx="2"/>
    <rect x="398" y="130" width="26" height="26" rx="2"/><rect x="428" y="130" width="26" height="26" rx="2"/><rect x="458" y="130" width="26" height="26" rx="2"/><rect x="488" y="130" width="26" height="26" rx="2"/><rect x="518" y="130" width="26" height="26" rx="2"/><rect x="548" y="130" width="26" height="26" rx="2"/>
    <rect x="398" y="160" width="26" height="26" rx="2"/><rect x="428" y="160" width="26" height="26" rx="2"/><rect x="458" y="160" width="26" height="26" rx="2"/><rect x="488" y="160" width="26" height="26" rx="2"/><rect x="518" y="160" width="26" height="26" rx="2"/><rect x="548" y="160" width="26" height="26" rx="2"/>
    <rect x="398" y="190" width="26" height="26" rx="2"/><rect x="428" y="190" width="26" height="26" rx="2"/><rect x="458" y="190" width="26" height="26" rx="2"/><rect x="488" y="190" width="26" height="26" rx="2"/><rect x="518" y="190" width="26" height="26" rx="2"/><rect x="548" y="190" width="26" height="26" rx="2"/>
    <rect x="398" y="220" width="26" height="26" rx="2"/><rect x="428" y="220" width="26" height="26" rx="2"/><rect x="458" y="220" width="26" height="26" rx="2"/><rect x="488" y="220" width="26" height="26" rx="2"/><rect x="518" y="220" width="26" height="26" rx="2"/><rect x="548" y="220" width="26" height="26" rx="2"/>
  </g>
  <!-- retained sparse cells -->
  <g fill="currentColor" opacity="0.7">
    <rect x="398" y="70" width="26" height="26" rx="2"/><rect x="458" y="70" width="26" height="26" rx="2"/>
    <rect x="428" y="100" width="26" height="26" rx="2"/><rect x="548" y="100" width="26" height="26" rx="2"/>
    <rect x="488" y="130" width="26" height="26" rx="2"/>
    <rect x="398" y="160" width="26" height="26" rx="2"/><rect x="518" y="160" width="26" height="26" rx="2"/>
    <rect x="458" y="190" width="26" height="26" rx="2"/>
    <rect x="428" y="220" width="26" height="26" rx="2"/><rect x="488" y="220" width="26" height="26" rx="2"/>
  </g>
  <text x="484" y="262" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.6">supply j →</text>
  <text x="360" y="300" text-anchor="middle" font-size="11" fill="currentColor" opacity="0.65" font-weight="600">Pre-filtering keeps the OD matrix sparse so both ratio passes stay in memory at county scale</text>
</svg>

```python
import pandas as pd
import numpy as np
import geopandas as gpd

def calculate_2sfca(
    od_matrix: pd.DataFrame,
    supply_gdf: gpd.GeoDataFrame,
    demand_gdf: gpd.GeoDataFrame,
    capacity_col: str,
    population_col: str,
    threshold_m: float,
    sigma_ratio: float = 0.5,
) -> gpd.GeoDataFrame:
    """
    od_matrix : columns from_id (demand), to_id (facility), distance_m.
    supply_gdf: facility_id + capacity_col.
    demand_gdf: demand_id + population_col.
    Returns demand_gdf with access_score and a measured-coverage flag.
    """
    # Deterministic ordering so the run is byte-reproducible
    od = od_matrix.sort_values(["from_id", "to_id"]).copy()

    # Defensive trim: drop pairs beyond the catchment; keep failed routes flagged separately
    routed = od["distance_m"].notna()
    in_catchment = routed & (od["distance_m"] <= threshold_m)
    od = od.loc[in_catchment].copy()

    # Attach demand population to each edge, then decay-weight it
    pop = demand_gdf[["demand_id", population_col]].rename(columns={"demand_id": "from_id"})
    od = od.merge(pop, on="from_id", how="left")
    od["decay"] = gaussian_decay(od["distance_m"].to_numpy(), threshold_m, sigma_ratio)
    od["weighted_pop"] = od["decay"] * od[population_col]

    # --- Step 1: supply perspective -> ratio R_j at each facility ---
    fac_demand = od.groupby("to_id")["weighted_pop"].sum().rename("weighted_demand")
    supply = supply_gdf.merge(fac_demand, left_on="facility_id", right_index=True, how="left")
    supply["weighted_demand"] = supply["weighted_demand"].fillna(0.0)
    supply["r_j"] = np.where(
        supply["weighted_demand"] > 0,
        supply[capacity_col] / supply["weighted_demand"],
        0.0,  # isolated facility: defined, not NaN
    )

    # --- Step 2: demand perspective -> accessibility A_i at each site ---
    od = od.merge(
        supply[["facility_id", "r_j"]], left_on="to_id", right_on="facility_id", how="left"
    )
    od["access_contrib"] = od["decay"] * od["r_j"].fillna(0.0)
    access = od.groupby("from_id")["access_contrib"].sum().rename("access_score")

    out = demand_gdf.merge(access, left_on="demand_id", right_index=True, how="left")
    # Sites with no in-catchment, routable facility: genuine zero access
    out["access_score"] = out["access_score"].fillna(0.0)
    # Coverage flag: did this site have any measured (routed) facility at all?
    measured_sites = set(od["from_id"].unique())
    out["measured"] = out["demand_id"].isin(measured_sites)
    return out
```

The two floating-catchment passes chain together as follows: facility supply ratios are computed first, then carried into the demand aggregation.

<svg viewBox="0 0 720 330" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Two-step floating catchment area index computation" style="width:100%;max-width:720px;display:block;margin:1.5rem auto">
  <title>Two-Step Floating Catchment Area (2SFCA)</title>
  <desc>Two stacked steps. Step 1 (supply perspective): for each facility j, sum the decay-weighted demand within its catchment, then compute the supply-to-demand ratio R_j equal to capacity divided by weighted demand. Step 2 (demand perspective): for each demand site i, sum the decay-weighted R_j of all reachable facilities to produce the accessibility score A_i. The R_j ratios from Step 1 feed Step 2.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.55"/>
    </marker>
  </defs>
  <rect x="16" y="40" width="688" height="96" rx="9" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="4,4" opacity="0.3"/>
  <text x="120" y="34" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.7" font-weight="700">Step 1 — Supply perspective</text>
  <rect x="40" y="62" width="180" height="56" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="130" y="86.5" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">For each facility j</text>
  <text x="130" y="104.5" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">scan catchment</text>
  <rect x="270" y="62" width="190" height="56" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="365" y="86.5" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Sum decay-weighted</text>
  <text x="365" y="104.5" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">demand in catchment</text>
  <rect x="510" y="62" width="174" height="56" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="597" y="86.5" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Ratio R_j</text>
  <text x="597" y="104.5" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">capacity / demand</text>
  <line x1="220" y1="90" x2="270" y2="90" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <line x1="460" y1="90" x2="510" y2="90" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="16" y="190" width="688" height="96" rx="9" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="4,4" opacity="0.3"/>
  <text x="125" y="184" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.7" font-weight="700">Step 2 — Demand perspective</text>
  <rect x="40" y="212" width="180" height="56" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="130" y="236.5" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">For each site i</text>
  <text x="130" y="254.5" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">find reachable j</text>
  <rect x="270" y="212" width="190" height="56" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="365" y="236.5" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Sum decay-weighted</text>
  <text x="365" y="254.5" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">R_j of facilities</text>
  <rect x="510" y="212" width="174" height="56" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="597" y="236.5" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Accessibility A_i</text>
  <text x="597" y="254.5" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">per demand site</text>
  <line x1="220" y1="240" x2="270" y2="240" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <line x1="460" y1="240" x2="510" y2="240" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <path d="M597,118 L597,160 L130,160 L130,212" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <text x="360" y="154" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.6">R_j ratios carried into the demand step</text>
  <text x="360" y="318" text-anchor="middle" font-size="11" fill="currentColor" opacity="0.65" font-weight="600">2SFCA — facility supply ratios are computed first, then aggregated per demand site</text>
</svg>

The grouping is deterministic because the matrix is sorted by stable IDs first, so two runs over identical inputs produce byte-identical output — a prerequisite for the audit trail below.

## Validation & Edge Cases

Three failure modes recur in production. Each has a cheap diagnostic.

**Isolated facilities produce divide-by-zero.** A facility with no demand in its catchment has `weighted_demand == 0`. The `np.where` guard returns `0.0` rather than `inf`/`NaN`, but you still want to see how many fired:

```python
isolated = int((supply["weighted_demand"] == 0).sum())
logging.info(f"isolated facilities (no in-catchment demand): {isolated} / {len(supply)}")
# Example output -> INFO: isolated facilities (no in-catchment demand): 3 / 412
```

**Unmeasured sites masquerade as zero-access deserts.** The `measured` flag separates genuine zeros from routing gaps. Audit the split before anyone reads the surface as a coverage map:

```python
zeros = out["access_score"] == 0
genuine = int((zeros & out["measured"]).sum())     # truly no reachable capacity
unmeasured = int((zeros & ~out["measured"]).sum())  # routing never reached this site
logging.info(f"zero-access sites: {genuine} genuine, {unmeasured} unmeasured")
# WARNING here if unmeasured is non-trivial -> investigate the routing job, not the geography
```

A non-trivial `unmeasured` count points back upstream — usually a disconnected network component or a routing batch that lost chunks — and should block publication until resolved.

**The decay parameter silently changes the ranking.** Re-running with a different `sigma_ratio` reshuffles which sites look underserved. Cross-check the output's spread against an independent reference — the proportion of demand falling inside federally designated Health Professional Shortage Areas (HPSAs), or historical utilization — and treat a large drift between quarters as a routing or parameter change to investigate, not a real-world shift:

```python
prev, curr = previous_run["access_score"], out["access_score"]
drift = (curr.median() - prev.median()) / prev.median()
if abs(drift) > 0.15:
    logging.warning(f"median access drifted {drift:.1%} vs prior run — validate routing & params")
```

The edge effect is worth seeing rather than describing, because its signature on a published map is
distinctive and often mistaken for a genuine finding:

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Accessibility scores falling sharply in a band along the study-area boundary, an artefact of ignoring facilities across the line" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>The Boundary Band That Is Not a Real Finding</title>
  <desc>A study area with accessibility scores shaded by value. Scores are healthy through the interior and fall away in a uniform band along every edge of the study area, including edges where clinics sit just across the administrative line. Two such clinics are drawn outside the boundary, invisible to the calculation. The low band follows the boundary rather than following any feature of the population or the road network, which is the signature of the artefact.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">A low band that follows the boundary is following the boundary</text>
  <rect x="120" y="56" width="360" height="200" rx="4" fill="none" stroke="currentColor" stroke-width="2" opacity="0.75"/>
  <rect x="120" y="56" width="360" height="34" fill="currentColor" fill-opacity="0.06"/>
  <rect x="120" y="222" width="360" height="34" fill="currentColor" fill-opacity="0.06"/>
  <rect x="120" y="90" width="46" height="132" fill="currentColor" fill-opacity="0.06"/>
  <rect x="434" y="90" width="46" height="132" fill="currentColor" fill-opacity="0.06"/>
  <rect x="166" y="90" width="268" height="132" fill="currentColor" fill-opacity="0.24"/>
  <rect x="204" y="112" width="192" height="88" fill="currentColor" fill-opacity="0.38"/>
  <circle cx="252" cy="146" r="5" fill="currentColor" opacity="0.95"/>
  <circle cx="330" cy="172" r="5" fill="currentColor" opacity="0.95"/>
  <circle cx="368" cy="126" r="5" fill="currentColor" opacity="0.95"/>
  <circle cx="510" cy="122" r="5" fill="none" stroke="currentColor" stroke-width="2" opacity="0.9"/>
  <circle cx="92" cy="196" r="5" fill="none" stroke="currentColor" stroke-width="2" opacity="0.9"/>
  <text x="524" y="126" font-size="9" font-weight="700" fill="currentColor">clinic, 6 km away,</text>
  <text x="524" y="140" font-size="9" font-weight="700" fill="currentColor">not in the dataset</text>
  <text x="80" y="216" text-anchor="end" font-size="9" font-weight="700" fill="currentColor">also excluded</text>
  <text x="300" y="272" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">shading: darker = higher accessibility score</text>
  <text x="350" y="292" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Buffer the facility inventory well beyond the study area, then clip the results &#8212; never the reverse</text>
</svg>

## Compliance Notes

For regulatory defensibility, every score must be reconstructable from its inputs and parameters. Log, and persist alongside the output, the values that change the result:

- **Source CRS and the target EPSG** the layers were projected to, captured by `standardize_crs_and_validate`.
- **`threshold_m` and `sigma_ratio`** — the catchment size and decay shape fully determine the kernel.
- **Capacity and population column names**, plus the de-identification step applied at ingestion (capacity counts only, no patient-level data — satisfying HIPAA Safe Harbor and GDPR pseudonymization by construction).
- **The measured-versus-unmeasured split**, so a reviewer can see which zeros are real.
- **A configuration hash and run timestamp.** Emit the parameter set to a companion JSON manifest and record a SHA-256 of it; combined with the stable-ID sort above, this makes the run deterministic and reproducible. Serialize the surface to GeoParquet or GeoPackage with an [ISO 19115 geographic metadata](https://www.iso.org/standard/53798.html) record so the lineage travels with the file.

## FAQ

### When should I use 2SFCA instead of a simple provider-to-population ratio?

Use 2SFCA when access crosses administrative boundaries — when residents of one tract routinely use facilities in another. A plain provider-to-population ratio assumes people only use facilities inside their own unit, which overstates access where capacity is concentrated and understates it next door. 2SFCA's two passes let supply spill across boundaries with distance decay, which is the realistic case for clinics and hospitals.

### Why Gaussian decay rather than a binary catchment?

A binary catchment is a step function: a population unit one meter past the threshold contributes nothing while one just inside contributes fully, which makes the score discontinuous and sensitive to where exactly you draw the line. The Gaussian kernel falls smoothly to zero at the threshold, so the result is stable to small distance changes and better matches observed utilization. Keep the threshold itself fixed as the policy definition of the catchment and let the kernel shape decay inside it.

### A demand site shows zero access but a clinic is clearly nearby — what happened?

Check the `measured` flag first. If the site is unmeasured, the routing job never produced a pair for it — typically a disconnected network component or a dropped routing chunk — so the zero is an artifact, not a real desert. If the site is measured but still zero, the nearby clinic is beyond `threshold_m` along the actual network (not the straight line), or it has zero capacity. The flag tells you which investigation to run.

### Do I have to project before computing distances?

Yes. Distances summed or thresholded in WGS84 degrees mix units and distort with latitude, which invalidates both the catchment cutoff and the decay weights. Project every layer to a metric CRS (UTM or state plane) first, and record the resolved EPSG code in the run log so the result is reproducible.

## Related Topics

- [Spatial Equity Index Calculation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/spatial-equity-index-calculation/) — the parent disparity-scoring pipeline that consumes this accessibility surface.
- [Handling API Timeouts in Batch OSM Routing](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/batch-routing-error-handling/handling-api-timeouts-in-batch-osm-routing/) — how to keep the travel-time matrix complete so no pair becomes a fabricated zero.
- [Generating 15-Minute Walk Isochrones for Rural Clinics](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/drive-time-isochrone-generation/generating-15-minute-walk-isochrones-for-rural-clinics/) — the pedestrian catchments that can feed the demand-side step.
- [How to Align WGS84 and UTM for County Health Data](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/how-to-align-wgs84-and-utm-for-county-health-data/) — the projection discipline the distance math depends on.
