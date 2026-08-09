---
title: "Spatial Equity Index Calculation for Public Health Infrastructure"
description: "Build a deterministic, audit-ready Spatial Equity Index pipeline for healthcare access — CRS harmonization, network-constrained catchments, vectorized E2SFCA supply-demand scoring, distance-decay tuning, sensitivity analysis, and SHA-256 provenance."
slug: "spatial-equity-index-calculation"
type: "guide"
breadcrumb: "Spatial Equity Index Calculation"
datePublished: "2025-03-11"
dateModified: "2026-06-25"
titleOverride: "Spatial Equity Index Calculation for Public Health"
---
# Spatial Equity Index Calculation for Public Health Infrastructure

This guide is part of the [Healthcare Access & Network Analysis Automation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/) section and covers how to turn harmonized population, facility, and network layers into a validated, reproducible Spatial Equity Index (SEI) that quantifies disparities in healthcare access across census-defined geographies. The SEI is the metric that converts catchment geometry and facility capacity into a single accessibility score per population unit; in operational public health it becomes compliance-critical infrastructure the moment it informs resource allocation, shortage-area designation, or interagency funding decisions.

At a glance, the calculation proceeds through five deterministic stages:

<svg viewBox="0 0 780 182" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Five-stage spatial equity index calculation pipeline" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Spatial Equity Index Calculation Pipeline</title>
  <desc>Five stages connected left to right: Harmonize spatial data and validate topology, Generate network-constrained catchments, Compute vectorized supply-demand ratios, Validate statistics and produce audit-ready output, and Integrate and deploy the pipeline.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.55"/>
    </marker>
  </defs>
  <rect x="8" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="74" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Harmonize</text>
  <text x="74" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">topology</text>
  <text x="74" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">validation</text>
  <rect x="166" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="232" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Catchments</text>
  <text x="232" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">network-</text>
  <text x="232" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">constrained</text>
  <line x1="142" y1="73" x2="164" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="324" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="390" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Supply/Demand</text>
  <text x="390" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">vectorized</text>
  <text x="390" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">ratios</text>
  <line x1="300" y1="73" x2="322" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="482" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="548" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Validate</text>
  <text x="548" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">stats &amp; audit-</text>
  <text x="548" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">ready output</text>
  <line x1="458" y1="73" x2="480" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="640" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="706" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Integrate</text>
  <text x="706" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">deploy</text>
  <text x="706" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">pipeline</text>
  <line x1="616" y1="73" x2="638" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <text x="390" y="168" text-anchor="middle" font-size="11" font-weight="600" fill="currentColor" opacity="0.65">Equity index — harmonized inputs become a validated, audit-ready spatial accessibility score</text>
</svg>

## Concept & Epidemiological Alignment

A Spatial Equity Index measures *realized* accessibility: for each population unit it answers "how much clinically-weighted supply is reachable, discounted by the travel cost of reaching it, and contested by every other resident competing for the same providers." It is distinct from raw provider-to-population ratios (which ignore where people and clinics actually are) and from simple nearest-facility distance (which ignores capacity and competition). The dominant family of estimators is the Two-Step Floating Catchment Area (2SFCA) and its Enhanced variant (E2SFCA), which add distance-decay weighting inside the catchment so a clinic at the edge of a 30-minute band counts for less than one across the street.

For a population unit $i$, the E2SFCA index $A_i$ is:

$$ A_i = \sum_{j \in \{d_{ij} \le d_0\}} R_j\, W(d_{ij}), \qquad R_j = \frac{S_j}{\displaystyle\sum_{k \in \{d_{kj} \le d_0\}} P_k\, W(d_{kj})} $$

where $S_j$ is clinically-weighted supply at facility $j$, $P_k$ is the population (demand) of unit $k$, $d_{ij}$ is the network travel cost, $d_0$ is the catchment threshold, and $W(\cdot)$ is the distance-decay kernel. Step one builds each facility's supply-to-demand ratio $R_j$; step two sums those ratios back onto residents.

<svg viewBox="0 0 800 430" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Two-step E2SFCA mechanic showing facility supply-to-demand ratios accumulated onto population units with distance decay" style="width:100%;max-width:800px;display:block;margin:1.75rem auto">
  <title>The Two Floating Catchments of E2SFCA</title>
  <desc>Step one floats a catchment from each facility j: it collects the demand-weighted population inside the threshold d0, discounts each resident by the distance-decay weight W, and divides clinically-weighted supply S_j by that weighted demand to form the ratio R_j. Step two floats a catchment from each population unit i: it collects every reachable facility ratio R_j, weights each by the same decay kernel, and sums them into the accessibility score A_i. The decay kernel discounts farther residents and farther facilities in both steps.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="sei2-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <!-- STEP 1 panel -->
  <text x="20" y="28" font-size="13" font-weight="700" fill="currentColor">Step 1 — float a catchment from each facility j</text>
  <text x="20" y="46" font-size="11" fill="currentColor" opacity="0.72">supply-to-demand ratio: R&#8202;<tspan baseline-shift="sub" font-size="8">j</tspan> = S&#8202;<tspan baseline-shift="sub" font-size="8">j</tspan> / &#931; demand-weighted population</text>
  <!-- catchment ring around facility -->
  <circle cx="150" cy="135" r="78" fill="currentColor" opacity="0.05" stroke="currentColor" stroke-width="1.2" stroke-dasharray="4 4"/>
  <text x="150" y="64" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.62">catchment d&#8202;<tspan baseline-shift="sub" font-size="7">0</tspan></text>
  <!-- facility node -->
  <rect x="135" y="120" width="30" height="30" rx="4" fill="currentColor" opacity="0.12"/>
  <rect x="135" y="120" width="30" height="30" rx="4" fill="none" stroke="currentColor" stroke-width="1.8"/>
  <text x="150" y="139" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">j</text>
  <text x="150" y="171" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">supply S&#8202;<tspan baseline-shift="sub" font-size="7">j</tspan></text>
  <!-- population nodes inside catchment, near = bold, far = faint -->
  <circle cx="108" cy="108" r="6" fill="currentColor" opacity="0.8"/>
  <line x1="135" y1="129" x2="113" y2="111" stroke="currentColor" stroke-width="1.3" opacity="0.7"/>
  <text x="98" y="100" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">near&#183;W&#8776;1</text>
  <circle cx="120" cy="180" r="6" fill="currentColor" opacity="0.55"/>
  <line x1="143" y1="148" x2="124" y2="174" stroke="currentColor" stroke-width="1.1" opacity="0.5"/>
  <circle cx="205" cy="160" r="6" fill="currentColor" opacity="0.32"/>
  <line x1="163" y1="142" x2="200" y2="158" stroke="currentColor" stroke-width="1" opacity="0.3"/>
  <text x="214" y="178" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.55">far&#183;W&#8595;</text>
  <!-- R_j output -->
  <rect x="246" y="118" width="74" height="34" rx="6" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.55"/>
  <text x="283" y="139" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">R&#8202;<tspan baseline-shift="sub" font-size="9">j</tspan></text>
  <line x1="213" y1="135" x2="244" y2="135" stroke="currentColor" stroke-width="1.4" opacity="0.6" marker-end="url(#sei2-arr)"/>
  <!-- divider -->
  <line x1="350" y1="20" x2="350" y2="250" stroke="currentColor" stroke-width="1" opacity="0.25"/>
  <!-- STEP 2 panel -->
  <text x="376" y="28" font-size="13" font-weight="700" fill="currentColor">Step 2 — float a catchment from each unit i</text>
  <text x="376" y="46" font-size="11" fill="currentColor" opacity="0.72">accessibility: A&#8202;<tspan baseline-shift="sub" font-size="8">i</tspan> = &#931; R&#8202;<tspan baseline-shift="sub" font-size="8">j</tspan>&#183;W(d&#8202;<tspan baseline-shift="sub" font-size="8">ij</tspan>)</text>
  <circle cx="500" cy="135" r="78" fill="currentColor" opacity="0.05" stroke="currentColor" stroke-width="1.2" stroke-dasharray="4 4"/>
  <text x="500" y="64" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.62">catchment d&#8202;<tspan baseline-shift="sub" font-size="7">0</tspan></text>
  <!-- population unit node (circle = resident) -->
  <circle cx="500" cy="135" r="15" fill="currentColor" opacity="0.12"/>
  <circle cx="500" cy="135" r="15" fill="none" stroke="currentColor" stroke-width="1.8"/>
  <text x="500" y="139" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">i</text>
  <text x="500" y="171" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">resident unit</text>
  <!-- facility ratios feeding in, near bold / far faint -->
  <rect x="452" y="96" width="22" height="22" rx="3" fill="currentColor" opacity="0.12"/>
  <rect x="452" y="96" width="22" height="22" rx="3" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="463" y="111" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor">R</text>
  <line x1="476" y1="113" x2="486" y2="125" stroke="currentColor" stroke-width="1.3" opacity="0.7" marker-end="url(#sei2-arr)"/>
  <text x="445" y="92" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">near&#183;W&#8776;1</text>
  <rect x="470" y="178" width="22" height="22" rx="3" fill="currentColor" opacity="0.12"/>
  <rect x="470" y="178" width="22" height="22" rx="3" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.7"/>
  <text x="481" y="193" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor" opacity="0.85">R</text>
  <line x1="490" y1="180" x2="497" y2="152" stroke="currentColor" stroke-width="1.1" opacity="0.5" marker-end="url(#sei2-arr)"/>
  <rect x="556" y="158" width="22" height="22" rx="3" fill="currentColor" opacity="0.12"/>
  <rect x="556" y="158" width="22" height="22" rx="3" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <text x="567" y="173" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor" opacity="0.7">R</text>
  <line x1="554" y1="162" x2="514" y2="143" stroke="currentColor" stroke-width="1" opacity="0.3" marker-end="url(#sei2-arr)"/>
  <text x="567" y="194" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.55">far&#183;W&#8595;</text>
  <!-- A_i output -->
  <rect x="604" y="118" width="86" height="34" rx="6" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.55"/>
  <text x="647" y="139" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">A&#8202;<tspan baseline-shift="sub" font-size="9">i</tspan> = SEI</text>
  <line x1="578" y1="135" x2="602" y2="135" stroke="currentColor" stroke-width="1.4" opacity="0.6" marker-end="url(#sei2-arr)"/>
  <!-- handoff arrow: R_j from step 1 feeds step 2 -->
  <path d="M283 154 C283 230 500 215 500 200" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.45" stroke-dasharray="5 4" marker-end="url(#sei2-arr)"/>
  <text x="392" y="235" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.6">each R&#8202;<tspan baseline-shift="sub" font-size="7">j</tspan> from step 1 is reused as an input in step 2</text>
  <!-- legend -->
  <line x1="20" y1="278" x2="780" y2="278" stroke="currentColor" stroke-width="1" opacity="0.2"/>
  <rect x="20" y="296" width="16" height="16" rx="3" fill="currentColor" opacity="0.85"/>
  <text x="44" y="308" font-size="10.5" fill="currentColor" opacity="0.78">facility (supply node)</text>
  <circle cx="208" cy="304" r="7" fill="currentColor" opacity="0.85"/>
  <text x="222" y="308" font-size="10.5" fill="currentColor" opacity="0.78">population unit (demand node)</text>
  <circle cx="430" cy="304" r="6" fill="currentColor" opacity="0.32"/>
  <text x="444" y="308" font-size="10.5" fill="currentColor" opacity="0.78">fainter = farther = lower decay weight W</text>
  <text x="20" y="338" font-size="10.5" fill="currentColor" opacity="0.72">The same decay kernel W discounts farther residents in Step 1 and farther facilities in Step 2, so a clinic at the</text>
  <text x="20" y="355" font-size="10.5" fill="currentColor" opacity="0.72">edge of the catchment contributes less than one across the street — competition (Step 1) and travel cost (Step 2)</text>
  <text x="20" y="372" font-size="10.5" fill="currentColor" opacity="0.72">are both priced into the final equity score A&#8202;<tspan baseline-shift="sub" font-size="8">i</tspan>.</text>
</svg>

Use the SEI when you must defend *who gets a new clinic, mobile unit, or grant* on accessibility grounds. Prefer a simpler metric when the question is purely descriptive. The estimator's validity rests on assumptions that frequently break in surveillance data: catchments are mobility-realistic (not Euclidean buffers); demand is correctly de-duplicated across overlapping catchments; supply is measured in clinically meaningful units rather than raw bed counts; and the decay kernel reflects observed care-seeking behavior for the service type in question. Each assumption below maps to a validation gate later in the pipeline.

## Method-Selection Table

| Scenario | Recommended estimator | Decay kernel | Why |
|---|---|---|---|
| Urban primary care, dense providers | E2SFCA, multi-band | Gaussian or stepwise | Competition and edge-of-catchment discounting matter most where catchments overlap heavily |
| Rural / frontier, sparse providers | E2SFCA, wide single band | Exponential, gentle slope | Few facilities; avoid over-penalizing the only reachable clinic |
| Emergency / time-critical service | 2SFCA on isochrone bands | Stepwise (cliff at threshold) | Care is binary inside/outside a response-time guarantee |
| Specialty referral (low volume) | E2SFCA with capacity weighting | Power-law | Long travel is normal; weight by true service capacity, not headcount |
| Screening / descriptive report only | Provider-to-population ratio | none | When no allocation decision rides on it, the simpler metric is defensible and cheaper |

## Spatial Data Prerequisites

Reliable indexing begins with harmonized inputs. Population denominators, facility locations, and network topology must share a single projected CRS optimized for distance preservation within the study area — enforce canonical [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) before any distance computation. For U.S. deployments, an EPSG:269xx UTM zone or the appropriate State Plane zone is mandatory; multi-state or national analyses require an equal-area projection (e.g. EPSG:5070 CONUS Albers) to control areal distortion in demand weighting.

Minimum requirements before the pipeline runs:

- **Geometry types:** population units as polygons (census blocks/block groups) reduced to representative points; facilities as points snapped to routable network nodes.
- **CRS:** one documented projected CRS for *all* layers; no lat/long arithmetic anywhere downstream.
- **Topology:** valid, non-self-intersecting geometries; floating-point coordinate drift snapped to sub-meter tolerance.
- **Minimum sample size:** at least one facility reachable within $d_0$ for the bulk of population units; flag and report units with zero reachable supply rather than imputing.
- **Covariates:** facility capacity in clinically meaningful units (FTEs, weighted beds), not raw counts; population de-duplicated against overlapping administrative boundaries.

Use `geopandas` and `shapely` to enforce valid geometries, remove self-intersections, and snap drift before any spatial operation. When fusing multi-agency datasets, implement a deterministic join key strategy on standardized identifiers (FIPS, NPI, facility-registry IDs) and log every unmatched record to an audit table — silent data loss here corrupts downstream scoring and breaks reproducibility.

```python
# geopandas==0.14.4, shapely==2.0.4, pyproj==3.6.1
import geopandas as gpd
from shapely.validation import make_valid

def harmonize_and_validate(gdf: gpd.GeoDataFrame, target_epsg: int) -> gpd.GeoDataFrame:
    """Deterministic geometry cleaning + reprojection before any distance op."""
    gdf = gdf.copy()
    gdf["geometry"] = gdf.geometry.apply(make_valid)          # repair invalid rings
    gdf = gdf[~gdf.geometry.is_empty & gdf.geometry.notna()]  # drop null/empty
    gdf = gdf.to_crs(epsg=target_epsg)                        # project FIRST
    # snap sub-meter drift AFTER projection so tolerance is in metres
    gdf["geometry"] = gdf.geometry.simplify(0.001, preserve_topology=True)
    return gdf.sort_index()                                   # stable order = reproducible
```

## Production Implementation: Network-Constrained Catchments

Catchments must reflect real-world mobility, not Euclidean buffers. Build them from [Drive-Time Isochrone Generation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/drive-time-isochrone-generation/) so the travel surface accounts for road hierarchy, speed limits, turn restrictions, and one-way constraints. In production, never generate isochrones on-the-fly per run: precompute a facility-to-population travel-time matrix (or cache `pandana`/`osmnx` graph traversals) and consume it as a fixed input so the SEI is reproducible bit-for-bit.

Parameterize catchment thresholds via configuration files (YAML/TOML), never hard-coded constants — every parameter must be justifiable in a compliance review:

```yaml
# config/catchment.yml
catchment:
  travel_time_bands: [5, 10, 15, 20, 30]   # minutes; nested E2SFCA zones
  mode: "drive"
  impedance_multiplier: 1.0
  max_edges: 50000
decay:
  kernel: "gaussian"        # gaussian | exponential | stepwise | power
  bandwidth_minutes: 15.0
  d0_minutes: 30.0
```

Load and schema-validate the configuration at pipeline init, then hash it (see Compliance & Audit Controls) so the exact parameter set is bound to every output artifact.

## Production Implementation: Vectorized E2SFCA Scoring

The computational backbone is the distance-decay weighted supply-to-demand ratio. For step-by-step derivation of the two-step mechanics, see [Calculating the Two-Step Floating Catchment Area Index](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/spatial-equity-index-calculation/calculating-the-two-step-floating-catchment-area-index/). A production implementation avoids `iterrows()`/`apply()`, which collapse past ~100k census blocks; instead use a `scipy.spatial` KD-tree for neighborhood queries and vectorized NumPy for decay weighting. The implementation below is deterministic, logs structured audit events, and reads $d_0$ from the validated config.

```python
# numpy==1.26.4, scipy==1.13.1, geopandas==0.14.4
import logging
import numpy as np
from scipy.spatial import cKDTree

log = logging.getLogger("sei.e2sfca")

def gaussian_decay(d, bandwidth):
    """Gaussian distance-decay; d and bandwidth in the same units (metres)."""
    return np.exp(-(d ** 2) / (2.0 * bandwidth ** 2))

def compute_e2sfca(pop_gdf, fac_gdf, *, max_dist, bandwidth, decay_fn=gaussian_decay):
    """
    Enhanced Two-Step Floating Catchment Area (E2SFCA).
      pop_gdf: GeoDataFrame, point geometry + 'population' (demand)
      fac_gdf: GeoDataFrame, point geometry + 'capacity'   (clinically-weighted supply)
      max_dist: catchment radius d0 in CRS units (metres for a projected CRS)
    Returns SEI per population unit, in the SAME row order as pop_gdf.
    """
    # stable ordering => reproducible output regardless of input shuffling
    pop_gdf = pop_gdf.sort_index()
    fac_gdf = fac_gdf.sort_index()

    pop_xy = np.column_stack([pop_gdf.geometry.x, pop_gdf.geometry.y])
    fac_xy = np.column_stack([fac_gdf.geometry.x, fac_gdf.geometry.y])
    pop = pop_gdf["population"].to_numpy(float)
    cap = fac_gdf["capacity"].to_numpy(float)

    pop_tree = cKDTree(pop_xy)
    fac_tree = cKDTree(fac_xy)

    # ---- Step 1: facility supply-to-demand ratio R_j ----
    ratios = np.zeros(len(fac_gdf))
    empty_catchments = 0
    for j, fxy in enumerate(fac_xy):
        idx = pop_tree.query_ball_point(fxy, r=max_dist)
        if not idx:
            empty_catchments += 1
            continue
        d = np.linalg.norm(pop_xy[idx] - fxy, axis=1)
        weighted_demand = float(np.sum(pop[idx] * decay_fn(d, bandwidth)))
        ratios[j] = cap[j] / weighted_demand if weighted_demand > 0 else 0.0

    # ---- Step 2: accumulate ratios back onto population units ----
    sei = np.zeros(len(pop_gdf))
    no_access = 0
    for i, pxy in enumerate(pop_xy):
        idx = fac_tree.query_ball_point(pxy, r=max_dist)
        if not idx:
            no_access += 1
            continue
        d = np.linalg.norm(fac_xy[idx] - pxy, axis=1)
        sei[i] = float(np.sum(ratios[idx] * decay_fn(d, bandwidth)))

    log.info(
        "e2sfca complete: facilities=%d empty_catchments=%d "
        "pop_units=%d zero_access=%d",
        len(fac_gdf), empty_catchments, len(pop_gdf), no_access,
    )
    return sei
```

Capacity normalization must account for service type, staffing ratios, and operational hours. Reference [Facility Capacity Allocation Models](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/facility-capacity-allocation-models/) for the weighting matrices that convert raw bed counts or provider FTEs into clinically meaningful supply units before they enter `cap`.

## Parameter Selection & Tuning

Three parameters dominate the SEI and must each be justified in writing:

- **Catchment threshold $d_0$.** Set from service type and jurisdictional standards (e.g. a 30-minute emergency guarantee, a 15-minute primary-care target), not convenience. Use nested bands so the decay is piecewise rather than a single cliff.
- **Decay kernel and bandwidth.** Gaussian is the default for primary care; exponential suits sparse rural networks; a stepwise kernel encodes a hard response-time guarantee. The bandwidth controls how fast access falls off — set it to the distance at which care-seeking behavior is observed to drop, not an arbitrary half-of-$d_0$.
- **Significance / instability thresholds.** Because the index has no analytic standard error, defensibility comes from sensitivity analysis rather than a p-value. Run the pipeline across a grid of plausible kernels and bandwidths and compute the coefficient of variation per geography. Flag any unit whose SEI varies more than 15% across the grid as parameter-sensitive, and surface that flag in the output so downstream allocation does not treat an unstable score as firm.

```python
# itertools for the parameter grid; numpy for CV
import itertools
import numpy as np

def sensitivity_grid(pop_gdf, fac_gdf, *, d0_set, bandwidth_set, kernels):
    """Return per-unit coefficient of variation across the parameter grid."""
    runs = []
    for d0, bw, kfn in itertools.product(d0_set, bandwidth_set, kernels):
        runs.append(compute_e2sfca(pop_gdf, fac_gdf, max_dist=d0,
                                    bandwidth=bw, decay_fn=kfn))
    stack = np.vstack(runs)                       # (n_runs, n_units)
    mean = stack.mean(axis=0)
    cv = np.divide(stack.std(axis=0), mean, out=np.zeros_like(mean), where=mean > 0)
    return cv                                     # flag cv > 0.15
```

Validate spatial outputs against independent benchmarks — CDC Social Vulnerability Index strata or HRSA shortage-area designations — and check for clustering artifacts with global Moran's I via [Global & Local Moran's I Implementation](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/); strong residual autocorrelation at jurisdictional edges usually signals an edge effect rather than a real disparity.

The two steps of the method are not symmetric, and understanding which step each distortion enters
is what makes a poor score diagnosable rather than merely bad:

<svg viewBox="0 0 700 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The two steps of the floating catchment method with the distortion each step introduces" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>What Each Step of the Catchment Method Can Distort</title>
  <desc>Step one computes a supply-to-demand ratio at each facility by summing the population within its catchment. Its distortions are demand double counting, because a resident inside three catchments is counted three times, and denominator inflation from a threshold set too wide. Step two sums those ratios over the facilities within each residential area's own catchment. Its distortions are the edge effect at the study-area boundary, where facilities across the line are invisible, and the assumption that all supply within the threshold is equally available.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="eq-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Two steps, two entirely different failure modes</text>
  <rect x="30" y="56" width="270" height="106" rx="8" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.7" opacity="0.7"/>
  <text x="165" y="82" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Step 1 &#183; at each facility</text>
  <text x="165" y="106" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.85">R&#8342; = S&#8342; / &#931; P&#7522; within the threshold</text>
  <text x="165" y="128" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">supply per head of the population</text>
  <text x="165" y="144" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">that could plausibly arrive</text>
  <rect x="400" y="56" width="270" height="106" rx="8" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.7" opacity="0.7"/>
  <text x="535" y="82" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Step 2 &#183; at each residence</text>
  <text x="535" y="106" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.85">A&#7522; = &#931; R&#8342; within the threshold</text>
  <text x="535" y="128" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">the accessibility score people</text>
  <text x="535" y="144" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">are actually assigned</text>
  <line x1="300" y1="109" x2="398" y2="109" stroke="currentColor" stroke-width="1.6" opacity="0.6" marker-end="url(#eq-arr)"/>
  <text x="349" y="100" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">R&#8342;</text>
  <line x1="165" y1="162" x2="165" y2="186" stroke="currentColor" stroke-width="1.3" opacity="0.5" marker-end="url(#eq-arr)"/>
  <line x1="535" y1="162" x2="535" y2="186" stroke="currentColor" stroke-width="1.3" opacity="0.5" marker-end="url(#eq-arr)"/>
  <rect x="30" y="188" width="270" height="86" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 3" opacity="0.6"/>
  <text x="165" y="210" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">distortions entering here</text>
  <text x="165" y="232" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">demand double counting across</text>
  <text x="165" y="246" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">overlapping catchments</text>
  <text x="165" y="264" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">denominator inflation if d&#8320; is wide</text>
  <rect x="400" y="188" width="270" height="86" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 3" opacity="0.6"/>
  <text x="535" y="210" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">distortions entering here</text>
  <text x="535" y="232" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">edge effect: facilities across the</text>
  <text x="535" y="246" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">study boundary are invisible</text>
  <text x="535" y="264" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">all supply treated as equally available</text>
  <text x="350" y="300" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">A low score at the map edge is almost always step 2; a low score in a dense core is almost always step 1</text>
</svg>

## Edge Cases & Failure Modes

- **Population units with zero reachable supply.** Report them as a distinct category (access desert), never as `SEI = 0` mixed in with genuinely low scores — the two mean very different things to an allocator. The implementation above counts these via `no_access`.
- **Island / disconnected geographies.** Units on a network component with no facility return empty KD-tree queries. Detect them at the topology stage, not by inspecting NaNs later.
- **Zero-inflation in supply.** Facilities with `capacity = 0` (closed, suspended) must be dropped before step one, or they silently dilute every ratio they touch.
- **Transboundary CRS drift.** Multi-state runs that mix UTM zones distort distances near zone seams; force a single equal-area CRS and re-validate after the reproject.
- **Memory at $N > 50\text{k}$.** `query_ball_point` per point is fine to a few hundred thousand units; beyond that, switch to a sparse `cKDTree.sparse_distance_matrix` or tile the study area with a halo buffer so cross-tile catchments are not truncated.
- **Edge-of-study-area inflation.** Residents near the boundary appear to have artificially few competitors because demand outside the frame is invisible. Apply buffer padding (include facilities and population one $d_0$ beyond the reporting boundary) and clip results back to the reporting area only at output.

## Compliance & Audit Controls

A SEI that drives funding must be reconstructable on demand. Enforce deterministic execution by sorting every layer on a stable identifier before computation (done in `compute_e2sfca`). Bind the exact configuration to each artifact with a SHA-256 hash, and serialize outputs with embedded lineage metadata.

```python
# pyproj==3.6.1 for CRS authority string; hashlib stdlib
import hashlib, json, datetime as dt
import geopandas as gpd

def write_sei_output(pop_gdf, sei, cv, config, path):
    pop_gdf = pop_gdf.copy()
    pop_gdf["sei"] = sei
    pop_gdf["sei_cv"] = cv
    pop_gdf["sei_unstable"] = cv > 0.15            # parameter-sensitivity flag

    cfg_hash = hashlib.sha256(
        json.dumps(config, sort_keys=True).encode()
    ).hexdigest()

    # ISO 19115-style lineage embedded in the GeoParquet schema metadata
    pop_gdf.to_parquet(path, index=True, schema_metadata={
        "title": "Spatial Equity Index",
        "crs_authority": pop_gdf.crs.to_authority()[1],
        "config_sha256": cfg_hash,
        "pipeline_version": "sei-2.1.0",
        "generated_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
        "lineage": "E2SFCA over network-constrained catchments; "
                   "inputs harmonized to single projected CRS",
    })
    return cfg_hash
```

Output schema (stable column names): `geoid` (stable ID), `population`, `sei`, `sei_cv`, `sei_unstable`, plus the embedded `config_sha256` and `crs_authority`. Wrap network-dependent steps (OSM graph download, external router calls) in retry-with-backoff, pin all dependencies, and run inside a versioned container so a re-run two years later reproduces the same scores.

## Production Implementation Checklist

- [ ] All layers reprojected to a single documented projected (or equal-area) CRS
- [ ] Geometries validated with `make_valid`; sub-meter drift snapped after projection
- [ ] Multi-agency joins keyed on standardized IDs; unmatched records logged, not dropped
- [ ] Facility capacity expressed in clinically-weighted units, not raw counts
- [ ] Closed / zero-capacity facilities removed before step one
- [ ] Travel-time matrix precomputed and cached; no on-the-fly isochrones per run
- [ ] $d_0$, decay kernel, and bandwidth set from config and justified in writing
- [ ] Access-desert units reported separately from genuinely low scores
- [ ] Sensitivity grid run; units with CV > 15% flagged `sei_unstable`
- [ ] Boundary padding applied; results clipped to reporting area at output only
- [ ] Output benchmarked against SVI / HRSA designations
- [ ] Config hashed (SHA-256) and ISO 19115 lineage attached to every artifact

## Frequently Asked Questions

**When should I use E2SFCA instead of a simple provider-to-population ratio?**
Whenever the result drives an allocation decision. Ratios ignore where people and clinics sit and assume residents never cross an administrative line for care. E2SFCA models real travel cost, capacity, and competition, so it can defend why one tract scores worse than its neighbor.

**Why must everything run in a projected CRS?**
Geographic coordinates (`EPSG:4326`) measure angles, not metres, so catchment radii and decay weights computed on lat/long are distorted and that error compounds through both steps. Enforce one projected — or equal-area for large extents — CRS before any distance computation.

**How do I pick the distance-decay bandwidth?**
Set it from observed care-seeking behavior for the service type, not a default fraction of $d_0$. Then run the sensitivity grid: if scores swing more than ~15% across plausible bandwidths, the result is parameter-sensitive and should be flagged rather than reported as firm.

**What breaks first at scale?**
Per-point `query_ball_point` over hundreds of thousands of census blocks becomes the bottleneck. Switch to `cKDTree.sparse_distance_matrix` or tile the study area with a one-$d_0$ halo so cross-tile catchments are not truncated, then reassemble.

## Related Topics

- [Healthcare Access & Network Analysis Automation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/) — the parent guide tying catchments, capacity, and equity scoring together.
- [Calculating the Two-Step Floating Catchment Area Index](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/spatial-equity-index-calculation/calculating-the-two-step-floating-catchment-area-index/) — the step-by-step 2SFCA derivation this page operationalizes.
- [Drive-Time Isochrone Generation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/drive-time-isochrone-generation/) — produces the network-constrained catchments the SEI consumes.
- [Facility Capacity Allocation Models](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/facility-capacity-allocation-models/) — converts raw bed/FTE counts into the clinically-weighted supply the index requires.
- [Batch Routing Error Handling](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/batch-routing-error-handling/) — timeout, retry, and partial-result handling when building the travel-time matrix at scale.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "Article",
  "headline": "Spatial Equity Index Calculation for Public Health Infrastructure",
  "description": "Build a deterministic, audit-ready Spatial Equity Index pipeline for healthcare access — CRS harmonization, network-constrained catchments, vectorized E2SFCA supply-demand scoring, distance-decay tuning, sensitivity analysis, and SHA-256 provenance.",
  "datePublished": "2025-03-11",
  "dateModified": "2026-06-25",
  "author": { "@type": "Organization", "name": "spatial-epidemiology.org" },
  "publisher": { "@type": "Organization", "name": "spatial-epidemiology.org" },
  "articleSection": "Healthcare Access & Network Analysis Automation",
  "about": ["spatial equity index", "two-step floating catchment area", "healthcare accessibility", "spatial epidemiology"]
}
</script>

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  "itemListElement": [
    { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://spatial-epidemiology.org/" },
    { "@type": "ListItem", "position": 2, "name": "Healthcare Access & Network Analysis", "item": "https://spatial-epidemiology.org/healthcare-access-network-analysis-automation/" },
    { "@type": "ListItem", "position": 3, "name": "Spatial Equity Index Calculation", "item": "https://spatial-epidemiology.org/healthcare-access-network-analysis-automation/spatial-equity-index-calculation/" }
  ]
}
</script>

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Spatial Equity Index Calculation for Public Health Infrastructure",
  "description": "Compute a deterministic, audit-ready Spatial Equity Index from population, facility, and network layers using vectorized E2SFCA.",
  "step": [
    { "@type": "HowToStep", "name": "Harmonize and validate inputs", "text": "Project all layers to one projected or equal-area CRS, repair geometries, snap drift, and key multi-agency joins on stable identifiers with unmatched records logged." },
    { "@type": "HowToStep", "name": "Generate network-constrained catchments", "text": "Precompute a cached travel-time matrix from drive-time isochrones and parameterize catchment bands from a validated config file." },
    { "@type": "HowToStep", "name": "Compute vectorized E2SFCA scores", "text": "Use a KD-tree for neighborhood queries and NumPy distance-decay weighting to build facility supply-to-demand ratios and accumulate them onto population units." },
    { "@type": "HowToStep", "name": "Tune parameters and run sensitivity analysis", "text": "Justify d0, kernel, and bandwidth, run a parameter grid, and flag units whose score varies more than 15 percent as parameter-sensitive." },
    { "@type": "HowToStep", "name": "Record audit controls", "text": "Hash the configuration with SHA-256, embed ISO 19115 lineage in the GeoParquet schema, and benchmark against SVI or HRSA designations." }
  ]
}
</script>

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    { "@type": "Question", "name": "When should I use E2SFCA instead of a simple provider-to-population ratio?", "acceptedAnswer": { "@type": "Answer", "text": "Whenever the result drives an allocation decision. Ratios ignore where people and clinics sit and assume residents never cross an administrative line for care. E2SFCA models real travel cost, capacity, and competition, so it can defend why one tract scores worse than its neighbor." } },
    { "@type": "Question", "name": "Why must everything run in a projected CRS?", "acceptedAnswer": { "@type": "Answer", "text": "Geographic coordinates measure angles, not metres, so catchment radii and decay weights computed on lat/long are distorted and that error compounds through both steps. Enforce one projected, or equal-area for large extents, CRS before any distance computation." } },
    { "@type": "Question", "name": "How do I pick the distance-decay bandwidth?", "acceptedAnswer": { "@type": "Answer", "text": "Set it from observed care-seeking behavior for the service type, not a default fraction of d0. Then run the sensitivity grid: if scores swing more than about 15 percent across plausible bandwidths, the result is parameter-sensitive and should be flagged rather than reported as firm." } },
    { "@type": "Question", "name": "What breaks first at scale?", "acceptedAnswer": { "@type": "Answer", "text": "Per-point neighborhood queries over hundreds of thousands of census blocks become the bottleneck. Switch to a sparse distance matrix or tile the study area with a one-d0 halo so cross-tile catchments are not truncated, then reassemble." } }
  ]
}
</script>
