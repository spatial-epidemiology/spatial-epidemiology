---
title: "Healthcare Access & Network Analysis Automation"
description: "Production Python/GIS pipelines that turn facility inventories, demographics, and road networks into audit-ready healthcare access and spatial equity metrics — CRS governance, isochrones, 2SFCA, and provenance-stamped output."
slug: "healthcare-access-network-analysis-automation"
type: "overview"
breadcrumb: "Healthcare Access & Network Analysis"
datePublished: "2025-02-18"
dateModified: "2026-06-25"
titleOverride: "Healthcare Access & Network Analysis Automation"
---
# Healthcare Access & Network Analysis Automation: Production Pipelines for Spatial Epidemiology

Healthcare access modeling has moved from one-off academic exercises to a standing operational requirement for public health agencies that must defend where mobile clinics, grant dollars, and provider incentives are placed. This section maps the full path a practitioner walks — from governed ingestion of facilities, demographics, and road networks, through CRS alignment and the four core access methods, to validation and provenance-stamped output — so every access metric a Python/GIS pipeline emits is deterministic, reproducible, and able to survive both operational stress and legal scrutiny.

Each section below corresponds to one stage of a single end-to-end access pipeline. The sub-topics linked throughout are not isolated techniques; together they convert raw facility and population data into capacity-adjusted equity scores within a governed flow that begins at de-identified ingestion and ends with audit-ready output:

<svg viewBox="0 0 1096 182" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Seven-stage healthcare access network analysis pipeline" style="width:100%;max-width:1096px;display:block;margin:1.5rem auto">
  <title>Healthcare Access Network Analysis Pipeline</title>
  <desc>Seven stages connected left to right: Ingest facilities, demographics and road network; CRS harmonization and spatial validation; Privacy-preserving aggregation (k-anonymity); Network routing and drive-time isochrones; Capacity-constrained access (2SFCA); Spatial equity index; and Audit-ready dashboards and reports.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.55"/>
    </marker>
  </defs>
  <rect x="8" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="74" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Ingest</text>
  <text x="74" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">facilities, demog,</text>
  <text x="74" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">road network</text>
  <rect x="166" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="232" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Harmonize</text>
  <text x="232" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">CRS align &amp;</text>
  <text x="232" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">validate</text>
  <line x1="142" y1="73" x2="164" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="324" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="390" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Aggregate</text>
  <text x="390" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">privacy-safe</text>
  <text x="390" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">k-anonymity</text>
  <line x1="300" y1="73" x2="322" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="482" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="548" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Routing</text>
  <text x="548" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">drive-time</text>
  <text x="548" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">isochrones</text>
  <line x1="458" y1="73" x2="480" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="640" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="706" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">2SFCA</text>
  <text x="706" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">capacity-</text>
  <text x="706" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">constrained</text>
  <line x1="616" y1="73" x2="638" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="798" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="864" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Equity Index</text>
  <text x="864" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">spatial access</text>
  <text x="864" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">scoring</text>
  <line x1="774" y1="73" x2="796" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="956" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="1022" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Reports</text>
  <text x="1022" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">audit-ready</text>
  <text x="1022" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">dashboards</text>
  <line x1="932" y1="73" x2="954" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <text x="548" y="168" text-anchor="middle" font-size="11" font-weight="600" fill="currentColor" opacity="0.65">Access analysis pipeline — raw facility and demographic data becomes audited equity metrics</text>
</svg>

The seven stages are not independent stations; they share one contract. The road graph reprojected and validated in the harmonize stage is the exact object the routing stage traverses to build isochrones, the drive-time bands the routing stage emits are the catchments the 2SFCA stage consumes, and the configuration hash written at ingestion is the same hash a regulator re-runs against your equity output. Treat the whole flow as one deterministic function: identical inputs, identical library versions, and an identical parameter file must always yield byte-identical isochrones and metrics, because an unreproducible access score is indefensible the moment it reallocates a clinic.

## Data Governance & Compliance Architecture

The foundation of any automated access analysis pipeline is strict data governance enforced at the ingestion layer, before any routing or proximity calculation runs. Public health agencies routinely combine heterogeneous datasets: census block groups, clinic and hospital locations, road networks, and sometimes patient-origin records or mobility traces. The instant a patient-origin point joins a facility-destination point, HIPAA and GDPR obligations attach, so de-identification must happen at ingestion rather than at presentation. The program-wide policy you encode here is the executable form of your [Compliance Mapping Frameworks](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/): HIPAA Safe Harbor forbids retaining the final digits of ZIP codes for low-population areas, and GDPR data-minimization obliges you to discard precise origin geocodes the moment an aggregated demand cell is assigned.

Encode those rules as assertions, not documentation, so a non-conforming record halts the pipeline instead of leaking into an isochrone or an equity layer. Demand is aggregated to a privacy-safe unit — a `k`-anonymity threshold per cell, hexagonal-grid binning, or dasymetric redistribution — at the same gate that suppresses small counts. Every transformation, validation outcome, and schema version is written to an immutable audit log. The audit record for a single run is small but non-negotiable: a SHA-256 hash of each input file, the resolved CRS authority code, the routing-engine version and profile, the catchment thresholds, and pinned library versions. When two analysts on different machines produce the same access surface, this record is the evidence that they ran the same computation rather than coincidentally agreeing.

```python
# Deterministic, audit-stamped ingestion gate for access modeling.
# Pinned: geopandas==0.14.4, pyproj==3.6.1, shapely==2.0.4
import hashlib
import json
import logging
import geopandas as gpd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("access.ingest")

def ingest_governed(path: str, target_crs: str, demand_col: str, k_threshold: int = 5) -> gpd.GeoDataFrame:
    gdf = gpd.read_file(path)

    # 1. CRS must be declared, never assumed.
    if gdf.crs is None:
        raise ValueError("Input has no CRS; refusing to guess. Set source authority explicitly.")
    gdf = gdf.to_crs(target_crs)

    # 2. Topology must be valid before any network snap or catchment is derived.
    invalid = (~gdf.is_valid).sum()
    if invalid:
        raise ValueError(f"{invalid} invalid geometries; run make_valid() upstream and re-attest.")

    # 3. k-anonymity / small-cell suppression on the demand population.
    gdf["suppressed"] = gdf[demand_col] < k_threshold
    log.info("Suppressed %d demand cells below k=%d", int(gdf["suppressed"].sum()), k_threshold)

    # 4. Stable ordering guarantees byte-reproducible downstream output.
    gdf = gdf.sort_values("geoid").reset_index(drop=True)

    # 5. Provenance record — re-runnable evidence of exactly what was processed.
    provenance = {
        "input_sha256": hashlib.sha256(open(path, "rb").read()).hexdigest(),
        "crs": str(gdf.crs.to_authority()),
        "n_features": len(gdf),
        "n_suppressed": int(gdf["suppressed"].sum()),
        "k_threshold": k_threshold,
    }
    log.info("provenance=%s", json.dumps(provenance))
    return gdf
```

Governance also mandates explicit documentation of aggregation boundaries, suppression rules, and version-controlled routing configurations. The choice of demand unit is itself a disclosure-control decision: block-group counts are frequently releasable, whereas household-level origins almost never are. Automated compliance checks must run prior to routing, flagging topology errors, missing geometries, or non-conforming CRS definitions that could invalidate downstream metrics or trigger a privacy violation.

## Spatial Data Preparation & CRS Alignment

Access modeling fails silently when coordinate systems are misaligned or projection distortion is ignored. All inputs — facility points, demand polygons, and the routing graph — must be projected to an equal-area or locally optimized CRS before any distance, catchment-radius, or density calculation. This is where the jurisdictional rules in [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) become load-bearing: a 30-minute catchment radius measured in unprojected WGS84 degrees is geometrically meaningless, and the error grows with latitude, so a fixed-radius catchment that behaves at 30°N silently mis-sizes service areas at 60°N. Pipelines built on `geopandas` and `pyproj` should enforce explicit transformation steps with validation assertions rather than relying on implicit defaults.

Topology cleaning — removing sliver polygons, snapping facility points to the nearest routable edge, and verifying network connectivity — prevents systematic bias in every downstream catchment. A facility snapped to the wrong side of a divided highway, or a road graph with a disconnected component, produces an isochrone that is plausible but wrong. Geocoding accuracy for facility addresses must be quantified and documented in line with your [precision standards for epi-mapping](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/precision-standards-in-epi-mapping/), with fallback strategies for ambiguous addresses. The input formats themselves — OSM extracts, GTFS feeds, facility shapefiles — are covered in [Spatial Data Types & Formats](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-data-types-formats/); the constraint that matters at this stage is that the geometry column is single-typed and the CRS is identical across every joined layer.

The CRS and topology gates are also where you lock the geometry the rest of the flow operates on. Aggregated demand polygons route toward catchment summation; precise facility points route toward network snapping and isochrone seeding; and the road graph routes toward edge-weighting. Lock that decision here, because retrofitting a point method onto already-aggregated demand discards the very resolution the equity analysis depends on.

```python
# Equal-area projection + topology gate before network snapping.
# Pinned: geopandas==0.14.4, shapely==2.0.4
def prepare_spatial(gdf, equal_area_crs="EPSG:5070"):  # CONUS Albers Equal Area
    gdf = gdf.to_crs(equal_area_crs)
    if gdf.geom_type.iloc[0] == "Polygon" or gdf.geom_type.iloc[0] == "MultiPolygon":
        gdf["geometry"] = gdf.buffer(0)      # heal self-intersections / slivers
        assert gdf.is_valid.all(), "Geometry still invalid after buffer(0); inspect upstream digitisation"
    assert gdf.geom_type.nunique() == 1, "Mixed geometry types; split facility and demand layers"
    return gdf
```

## Core Methods Overview

Once governance and spatial preparation are validated, the access workflow deploys a tiered set of methods, ordered by what each one needs from the stages before it: a routable graph first, then drive-time bands, then capacity adjustment, then equity normalization. The order is causal — each method consumes the artifact the previous one produced.

Network traversal is the computational core. Production systems replace ad-hoc desktop GIS operations with batch routing engines — OSRM, Valhalla, or GraphHopper — orchestrated from Python. [Drive-Time Isochrone Generation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/drive-time-isochrone-generation/) requires precise temporal discretization, traffic-aware edge weighting, and polygonal boundary smoothing to avoid topological artifacts. Routing graphs must be pre-processed to exclude restricted edges, seasonal closures, and low-clearance infrastructure that would distort accessibility, and temporal profiles (weekday peak vs. weekend off-peak) must be parameterized explicitly. Isochrones are validated against ground-truth travel times — historical GPS traces or transit GTFS schedules — and clipped to jurisdictional boundaries so service areas are not overestimated across a border the population cannot actually cross.

At statewide or regional scale the pipeline issues thousands of origin-destination queries, and resilience becomes the binding constraint. [Batch Routing & Error Handling](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/batch-routing-error-handling/) prevents cascading failures through retry logic, exponential backoff, circuit breakers, and dead-letter queues. Route calls are wrapped in async generators, JSON payloads are validated against strict schemas, and idempotent request IDs guarantee exactly-once semantics so a transient timeout cannot silently corrupt a longitudinal baseline. Python's native `asyncio` enables concurrent graph queries while keeping memory bounded through stream processing. Routing computation must stay decoupled from analytical aggregation: a network failure during refresh must never overwrite a previously validated access surface.

Raw travel time alone does not capture real-world accessibility — a clinic ten minutes away with no appointment slots is not accessible. [Facility Capacity Allocation Models](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/facility-capacity-allocation-models/) fold provider FTE counts, appointment throughput, and specialty availability into gravity-based or two-step floating catchment area (2SFCA) algorithms that adjust effective service boundaries by saturation. The 2SFCA method resolves accessibility in two passes: first a supply-to-demand ratio is computed at each facility within its catchment, then those ratios are summed back to each population location within reach.

<svg viewBox="0 0 1000 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Two-step floating catchment area accessibility computation" style="width:100%;max-width:1000px;display:block;margin:1.5rem auto">
  <title>Two-Step Floating Catchment Area (2SFCA)</title>
  <desc>Step 1: at each supply facility, a provider-to-population ratio Rj equals facility capacity Sj divided by the demand population within the catchment radius. Step 2: at each population location, accessibility Ai is the sum of the ratios Rj of every facility whose catchment reaches it. Higher summed ratios indicate better capacity-adjusted access.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="sfca-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.55"/>
    </marker>
  </defs>
  <text x="250" y="26" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Step 1 — supply ratio at each facility</text>
  <text x="750" y="26" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Step 2 — sum ratios at each location</text>
  <line x1="500" y1="44" x2="500" y2="300" stroke="currentColor" stroke-width="1" opacity="0.25" stroke-dasharray="4 4"/>
  <!-- Step 1: facility catchment -->
  <circle cx="250" cy="170" r="115" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.4" stroke-dasharray="5 4"/>
  <text x="250" y="296" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">catchment radius d₀ (drive-time)</text>
  <rect x="226" y="146" width="48" height="36" rx="6" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.6"/>
  <text x="250" y="169" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Sⱼ</text>
  <circle cx="160" cy="130" r="6" fill="currentColor" opacity="0.5"/>
  <circle cx="330" cy="120" r="6" fill="currentColor" opacity="0.5"/>
  <circle cx="170" cy="225" r="6" fill="currentColor" opacity="0.5"/>
  <circle cx="320" cy="230" r="6" fill="currentColor" opacity="0.5"/>
  <circle cx="250" cy="100" r="6" fill="currentColor" opacity="0.5"/>
  <text x="250" y="64" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.78">facility capacity Sⱼ ÷ population in reach</text>
  <rect x="150" y="248" width="200" height="30" rx="6" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="250" y="268" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Rⱼ = Sⱼ / Σ Pₖ</text>
  <!-- Bridge arrow -->
  <line x1="372" y1="170" x2="452" y2="170" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#sfca-arr)"/>
  <text x="412" y="160" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">Rⱼ</text>
  <!-- Step 2: population location catchment -->
  <circle cx="750" cy="170" r="115" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.4" stroke-dasharray="5 4"/>
  <text x="750" y="296" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">same threshold d₀ from location i</text>
  <circle cx="750" cy="170" r="7" fill="currentColor" opacity="0.6"/>
  <text x="750" y="192" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">i</text>
  <rect x="664" y="120" width="40" height="30" rx="5" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="684" y="139" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">R₁</text>
  <rect x="800" y="116" width="40" height="30" rx="5" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="820" y="135" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">R₂</text>
  <rect x="790" y="210" width="40" height="30" rx="5" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="810" y="229" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">R₃</text>
  <line x1="704" y1="138" x2="740" y2="163" stroke="currentColor" stroke-width="1.2" opacity="0.45" marker-end="url(#sfca-arr)"/>
  <line x1="800" y1="135" x2="760" y2="160" stroke="currentColor" stroke-width="1.2" opacity="0.45" marker-end="url(#sfca-arr)"/>
  <line x1="792" y1="224" x2="762" y2="184" stroke="currentColor" stroke-width="1.2" opacity="0.45" marker-end="url(#sfca-arr)"/>
  <text x="750" y="64" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.78">sum ratios of every facility in reach</text>
  <rect x="650" y="248" width="200" height="30" rx="6" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="750" y="268" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Aᵢ = Σ Rⱼ</text>
  <text x="500" y="314" text-anchor="middle" font-size="11" font-weight="600" fill="currentColor" opacity="0.65">Capacity-adjusted access — Aᵢ rises where reachable facilities have spare supply per resident</text>
</svg>

Formally, the supply ratio at facility $j$ and the accessibility at location $i$ are

$$R_j = \frac{S_j}{\sum_{k \,:\, d_{kj} \le d_0} P_k}, \qquad A_i = \sum_{j \,:\, d_{ij} \le d_0} R_j,$$

where $S_j$ is facility capacity, $P_k$ is the demand population at location $k$, and $d_0$ is the catchment travel-time threshold. The summed ratio $A_i$ rises where reachable facilities carry spare supply per resident and falls in saturated corridors — which is exactly why raw proximity overstates access in dense urban areas and understates it in rural catchments served by a single thinly staffed clinic.

The final stage converts capacity-adjusted access into a defensible disparity signal. [Spatial Equity Index Calculation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/spatial-equity-index-calculation/) combines travel-time deciles, socioeconomic deprivation indices, and demographic vulnerability layers into standardized disparity scores, enforcing consistent aggregation boundaries, applying an explicit spatial-weights matrix, and attaching uncertainty bounds to each index value. The weights construction here mirrors the autocorrelation work in the [Disease Clustering & Spatial Statistical Modeling](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/) section — both depend on the same row-standardized contiguity object — so an equity index and a hotspot surface built for the same region reconcile instead of contradicting each other.

Access metrics that divide supply by a population need a defensible population. [Catchment & Service Area Delineation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/catchment-and-service-area-delineation/) covers building facility service areas from patient discharge flows, comparing them with fixed-radius and network catchments, and keeping boundaries stable from year to year so facility rates stay comparable. The travel times behind every catchment and access score can be made time-of-day aware, and new facilities can be sited by optimisation, using the guides added to the isochrone and capacity allocation topics.

## What Access Metrics Cannot Tell You

Every method in this section converts geography into a number, and each number is honest about a
different thing. The failure that recurs in agency work is not a miscalculated index — it is a
correctly calculated index answering a question nobody asked.

<svg viewBox="0 0 720 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Four access metrics with the question each one actually answers and the question it is commonly mistaken for" style="width:100%;max-width:720px;display:block;margin:1.75rem auto">
  <title>The Question Each Access Metric Actually Answers</title>
  <desc>Four rows pairing a metric with the question it answers and the question it is commonly mistaken for. Drive-time isochrones answer how far someone can travel in a fixed time, and are mistaken for whether they can get an appointment. Facility capacity allocation answers how demand would distribute under an assignment rule, and is mistaken for how demand does distribute. The two-step floating catchment index answers how much supply is available per head within a catchment, and is mistaken for how good the care is. Batch routing answers how long a trip takes on the modelled network, and is mistaken for how long the trip takes for someone without a car.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="360" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Each metric answers one question and gets read as another</text>
  <text x="300" y="58" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">what it actually answers</text>
  <text x="550" y="58" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">what it is read as</text>
  <text x="16" y="96" font-size="10" font-weight="700" fill="currentColor">Drive-time isochrones</text>
  <rect x="190" y="74" width="220" height="38" rx="5" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.1" opacity="0.5"/>
  <text x="300" y="98" text-anchor="middle" font-size="9.5" fill="currentColor">how far you can travel in 30 min</text>
  <rect x="440" y="74" width="220" height="38" rx="5" fill="none" stroke="currentColor" stroke-width="1.1" stroke-dasharray="4 3" opacity="0.5"/>
  <text x="550" y="98" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">whether you can get seen</text>
  <text x="16" y="146" font-size="10" font-weight="700" fill="currentColor">Capacity allocation</text>
  <rect x="190" y="124" width="220" height="38" rx="5" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.1" opacity="0.5"/>
  <text x="300" y="148" text-anchor="middle" font-size="9.5" fill="currentColor">how demand would distribute</text>
  <rect x="440" y="124" width="220" height="38" rx="5" fill="none" stroke="currentColor" stroke-width="1.1" stroke-dasharray="4 3" opacity="0.5"/>
  <text x="550" y="148" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">how demand does distribute</text>
  <text x="16" y="196" font-size="10" font-weight="700" fill="currentColor">2SFCA equity index</text>
  <rect x="190" y="174" width="220" height="38" rx="5" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.1" opacity="0.5"/>
  <text x="300" y="198" text-anchor="middle" font-size="9.5" fill="currentColor">supply per head in a catchment</text>
  <rect x="440" y="174" width="220" height="38" rx="5" fill="none" stroke="currentColor" stroke-width="1.1" stroke-dasharray="4 3" opacity="0.5"/>
  <text x="550" y="198" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">how good the care is</text>
  <text x="16" y="246" font-size="10" font-weight="700" fill="currentColor">Batch routing</text>
  <rect x="190" y="224" width="220" height="38" rx="5" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.1" opacity="0.5"/>
  <text x="300" y="248" text-anchor="middle" font-size="9.5" fill="currentColor">trip time on the modelled network</text>
  <rect x="440" y="224" width="220" height="38" rx="5" fill="none" stroke="currentColor" stroke-width="1.1" stroke-dasharray="4 3" opacity="0.5"/>
  <text x="550" y="248" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">trip time without a car</text>
  <text x="360" y="284" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">The right column is what a commissioner hears. Write the left column into the metadata.</text>
</svg>

The gap between the two columns is not a modelling defect that better code would close. Every one of
these methods models *potential* access — the opportunity the built environment offers — and none of
them observes *realised* access, which is what a person actually obtained. Appointment availability,
insurance acceptance, language match, clinic hours, and whether the household owns a car are all
outside the geometry, and no amount of network refinement brings them in.

Two habits keep the distinction intact once results leave the analyst's hands. First, name the
metric in the output for what it measures — `potential_access_2sfca_30min_car` rather than
`access_score` — so the assumption travels with the column. Second, state the modal assumption in
the same sentence as the headline figure whenever results are summarised: "22% of the county is
beyond a 30-minute *drive*" is defensible, while "22% of the county cannot reach care" is not, and
the two sentences are otherwise identical.

The methods that follow are worth the effort precisely because potential access is the part of the
problem an agency can actually change. Where a clinic sits, how many hours it opens, and which roads
are maintained are policy levers; whether a given household owns a working car is not. Modelling the
lever honestly, and labelling it as a lever rather than as an outcome, is what makes the number
usable in a decision that has to survive review.

## Threshold Tuning & Validation

A 2SFCA surface is only as trustworthy as its catchment threshold and its denominator. The single largest source of unstable equity scores is an arbitrary $d_0$: a 30-minute threshold and a 60-minute threshold can rank the same county at opposite extremes. Treat $d_0$ as a tuned parameter, not a default — sweep a small set of thresholds, and where rankings flip, report the band rather than a single brittle number. Distance-decay (Gaussian or kernel-weighted enhanced 2SFCA) further removes the cliff edge at the catchment boundary, where a resident one minute beyond $d_0$ otherwise drops from full access to none.

Validation must also guard the denominator. A quietly revised census population or a re-tiered facility-capacity feed will manufacture an "access gap" that is really a data revision, so drift detection should compare the demand and supply distributions between releases before any score is published. Isochrone geometry is validated against ground-truth travel times with a configurable tolerance; routes exceeding that tolerance are flagged rather than averaged away. Where many locations are screened for significant under-service, the same multiple-testing discipline used in cluster detection applies — control the false-discovery rate across locations rather than reading a raw cutoff, so a statewide screen does not surface dozens of spurious "deserts."

```python
# Catchment-threshold sensitivity sweep for a 2SFCA access surface.
# Pinned: numpy==1.26.4, pandas==2.2.2
import numpy as np
import pandas as pd

def threshold_sensitivity(access_by_d0: dict[int, pd.Series]) -> pd.DataFrame:
    """access_by_d0 maps a catchment threshold (minutes) -> A_i Series indexed by geoid.
    Returns per-location rank volatility so brittle scores can be flagged, not published blind."""
    ranks = pd.DataFrame({d0: a.rank(ascending=False) for d0, a in access_by_d0.items()})
    out = pd.DataFrame(index=ranks.index)
    out["rank_min"] = ranks.min(axis=1)
    out["rank_max"] = ranks.max(axis=1)
    out["rank_swing"] = out["rank_max"] - out["rank_min"]
    # A location whose rank moves by > 10% of N across thresholds is threshold-sensitive.
    out["unstable"] = out["rank_swing"] > 0.10 * len(ranks)
    return out.sort_values("rank_swing", ascending=False)
```

## Operationalization & Output Standards

Deploying an access pipeline into production demands the same software-engineering discipline as any regulated data system. Routing configurations, catchment thresholds, distance-decay parameters, and aggregation boundaries are version-controlled alongside code; containerized execution guarantees dependency reproducibility; and structured logging captures CRS transformations, snap distances, routing-engine responses, and validation outcomes. Deterministic output is mandatory — identical inputs must yield byte-identical isochrones and metrics across machines, which is why features are sorted by stable ID before serialization.

Prefer GeoParquet for analytical handoff: it preserves column types, the CRS, and the bounding box, and reads column-selectively at scale, which matters when an equity surface carries dozens of vulnerability covariates. Reserve GeoJSON for the web tier, where human-readability and slippy-map ingestion outweigh size, and Cloud-Optimized GeoTIFF (COG) for any rasterized access-density layer that a tiling server streams. Every serialized artifact carries the same ISO 19115 lineage block and the SHA-256 configuration hash recorded at ingestion, closing the audit loop so a funding decision can be traced back to the exact routing run that produced it. Automated validation gates block pipeline progression if CRS mismatches, snap-distance outliers, or capacity-allocation anomalies exceed predefined thresholds, ensuring that an analyst never hands a regulator a surface the pipeline itself would not certify.

### Refreshing an access layer without breaking its history

Access metrics are usually published as a series rather than a one-off, and the most common way a
series becomes unusable is an unannounced change to one of its inputs. A road network refresh, a new
facility inventory, or a routing-engine upgrade will each shift every number in the layer, and none
of them is visible in the output. Treat each of the three as a versioned input with its own vintage
field, and publish the vintages alongside the metric so a year-over-year change can be attributed to
the world rather than to the pipeline.

Where a refresh does move the numbers materially, the honest response is to recompute the prior
period on the new inputs and publish both series for one cycle. That is more work than overwriting
the history, and it is the only way a commissioner can tell whether a service area improved or
merely got re-measured.

## Production Implementation Checklist

- [ ] Patient-origin identifiers de-identified and demand cells `k`-anonymized at ingestion, with the `k` threshold logged
- [ ] Every input file hashed (SHA-256) and the hashes written to the provenance record
- [ ] Facilities, demand, and the road graph reprojected to a single documented equal-area CRS before any catchment computation
- [ ] Facility points snapped to the nearest routable edge, with snap distances logged and outliers flagged
- [ ] Road graph connectivity verified; disconnected components reported before routing
- [ ] Routing-engine version and travel-time profile (peak/off-peak) pinned and recorded
- [ ] Isochrones validated against ground-truth travel times within a configurable tolerance and clipped to jurisdictional boundaries
- [ ] Batch routing wrapped with retry, backoff, circuit breaker, and dead-letter handling; request IDs idempotent
- [ ] 2SFCA catchment threshold `d₀` swept for sensitivity; threshold-unstable locations flagged
- [ ] Drift checks run on demand and supply distributions between releases
- [ ] Features sorted by stable ID so output is byte-reproducible
- [ ] Output written as GeoParquet (analytical) / GeoJSON (web) with CRS, ISO 19115 lineage, and config hash embedded
- [ ] Library and routing-engine versions pinned and recorded alongside results

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Run a Governed Healthcare Access & Network Analysis Pipeline",
  "description": "Take facility, demographic, and road-network data from governed ingestion through CRS alignment, drive-time isochrones, batch routing, 2SFCA capacity adjustment, equity indexing, and provenance-stamped output.",
  "step": [
    { "@type": "HowToStep", "name": "Govern ingestion", "text": "De-identify patient-origin records, apply k-anonymity to demand cells, hash every input file with SHA-256, and sort by stable ID for reproducibility." },
    { "@type": "HowToStep", "name": "Align and clean geometry", "text": "Reproject facilities, demand, and the road graph to a single equal-area CRS, heal slivers, snap facilities to routable edges, and verify network connectivity." },
    { "@type": "HowToStep", "name": "Generate drive-time isochrones", "text": "Traverse the routing graph with a pinned engine and travel-time profile, smooth catchment polygons, validate against ground-truth times, and clip to jurisdictional boundaries." },
    { "@type": "HowToStep", "name": "Batch route at scale", "text": "Issue origin-destination queries with retry, exponential backoff, circuit breakers, dead-letter queues, and idempotent request IDs so transient failures never corrupt the baseline." },
    { "@type": "HowToStep", "name": "Compute capacity-adjusted access", "text": "Apply two-step floating catchment area scoring, folding facility capacity and demand population into per-location accessibility, then sweep the catchment threshold for sensitivity." },
    { "@type": "HowToStep", "name": "Index equity and operationalize output", "text": "Combine access deciles with deprivation and vulnerability layers into a standardized disparity index, then serialize to GeoParquet with CRS, ISO 19115 lineage, and the configuration hash embedded." }
  ]
}
</script>
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    { "@type": "Question", "name": "Why measure access in a projected equal-area CRS instead of WGS84 degrees?", "acceptedAnswer": { "@type": "Answer", "text": "A catchment radius or drive-time band measured in unprojected WGS84 degrees is geometrically meaningless, and the distortion grows with latitude. A fixed-radius catchment that behaves at 30 degrees north silently mis-sizes service areas at 60 degrees north, biasing every isochrone and equity score downstream." } },
    { "@type": "Question", "name": "Why is raw drive time not enough to measure healthcare access?", "acceptedAnswer": { "@type": "Answer", "text": "A nearby facility with no appointment slots is not accessible. Two-step floating catchment area (2SFCA) scoring folds provider capacity and demand population into the metric, so access rises where reachable facilities have spare supply per resident and falls in saturated corridors, correcting the over- and under-estimation that pure proximity produces." } },
    { "@type": "Question", "name": "How do I keep a batch of thousands of routing calls from corrupting results?", "acceptedAnswer": { "@type": "Answer", "text": "Decouple routing from aggregation and wrap every route call with retry, exponential backoff, a circuit breaker, and a dead-letter queue, using idempotent request IDs for exactly-once semantics. A transient timeout is then retried or quarantined rather than silently overwriting a validated access baseline." } },
    { "@type": "Question", "name": "What makes a healthcare access score defensible to a regulator?", "acceptedAnswer": { "@type": "Answer", "text": "Reproducibility. Record a SHA-256 hash of each input file, the CRS authority code, the routing-engine version and profile, the catchment thresholds, and pinned library versions. With that record a reviewer can re-run the exact computation and obtain byte-identical isochrones and metrics." } }
  ]
}
</script>

## Related Topics

- [Drive-Time Isochrone Generation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/drive-time-isochrone-generation/) — traffic-aware routing and smoothed, validated service-area polygons.
- [Batch Routing & Error Handling](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/batch-routing-error-handling/) — resilient origin-destination processing at statewide scale.
- [Facility Capacity Allocation Models](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/facility-capacity-allocation-models/) — gravity and 2SFCA scoring that fold provider supply into access.
- [Spatial Equity Index Calculation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/spatial-equity-index-calculation/) — standardized disparity scoring with vulnerability weighting.
- [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) — projection selection the whole access pipeline depends on.
