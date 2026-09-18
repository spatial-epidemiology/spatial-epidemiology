---
titleOverride: "Disease Clustering & Spatial Statistical Modeling"
---
# Disease Clustering & Spatial Statistical Modeling: Production-Ready GIS Pipelines for Public Health Surveillance

Disease clustering and spatial statistical modeling form the operational backbone of modern public health surveillance, turning de-identified case data into defensible, audit-ready signals for outbreak response and resource allocation. This section maps the full path a practitioner walks — from governed ingestion, through coordinate alignment and the four core detection methods, to validation and provenance-stamped output — so that every statistical result a Python/GIS pipeline emits can survive operational stress testing and legal scrutiny.

Each section below corresponds to one stage of a single end-to-end surveillance pipeline. The sub-topics linked throughout are not isolated techniques — together they perform cluster detection within a governed flow that begins at de-identified ingestion and ends with provenance-stamped output:

<svg viewBox="0 0 820 350" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="End-to-end disease-clustering surveillance pipeline architecture" style="width:100%;max-width:820px;display:block;margin:1.75rem auto">
  <title>Disease-Clustering Surveillance Pipeline Architecture</title>
  <desc>A horizontal data-flow pipeline with five governed stages. Stage one, governed ingestion: de-identification, audit logging and HIPAA/GDPR checks. Stage two, spatial preparation: CRS alignment, topology cleaning and spatial weights. Stage three, cluster detection, which fans out into four methods — Global and Local Moran's I, Getis-Ord Gi*, Ripley's K point-pattern analysis, and spatial scan statistics. Stage four, validation: FDR correction, drift detection and cross-validation. Stage five, operationalization: GeoJSON and GeoParquet output with provenance metadata. A compliance audit log runs underneath all stages.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="pa" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.55"/>
    </marker>
  </defs>
  <!-- stage boxes -->
  <rect x="14" y="40" width="150" height="62" rx="8" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="89" y="64" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">1 · Governed</text>
  <text x="89" y="79" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">ingestion</text>
  <text x="89" y="94" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">de-id · audit</text>
  <rect x="178" y="40" width="150" height="62" rx="8" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="253" y="64" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">2 · Spatial</text>
  <text x="253" y="79" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">preparation</text>
  <text x="253" y="94" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">CRS · weights</text>
  <rect x="342" y="40" width="150" height="62" rx="8" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="2" opacity="0.85"/>
  <text x="417" y="64" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">3 · Cluster</text>
  <text x="417" y="79" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">detection</text>
  <text x="417" y="94" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">covered here</text>
  <rect x="506" y="40" width="150" height="62" rx="8" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="581" y="64" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">4 · Validation</text>
  <text x="581" y="79" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">&amp; tuning</text>
  <text x="581" y="94" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">FDR · drift</text>
  <rect x="670" y="40" width="136" height="62" rx="8" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="738" y="64" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">5 · Output</text>
  <text x="738" y="79" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">handoff</text>
  <text x="738" y="94" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">GeoParquet</text>
  <!-- flow arrows between stages -->
  <line x1="164" y1="71" x2="178" y2="71" stroke="currentColor" stroke-width="1.5" opacity="0.6" marker-end="url(#pa)"/>
  <line x1="328" y1="71" x2="342" y2="71" stroke="currentColor" stroke-width="1.5" opacity="0.6" marker-end="url(#pa)"/>
  <line x1="492" y1="71" x2="506" y2="71" stroke="currentColor" stroke-width="1.5" opacity="0.6" marker-end="url(#pa)"/>
  <line x1="656" y1="71" x2="670" y2="71" stroke="currentColor" stroke-width="1.5" opacity="0.6" marker-end="url(#pa)"/>
  <!-- fan-out to four methods -->
  <line x1="417" y1="102" x2="417" y2="132" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <path d="M417,132 L110,132 L110,160" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#pa)"/>
  <path d="M417,132 L315,132 L315,160" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#pa)"/>
  <path d="M417,132 L520,132 L520,160" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#pa)"/>
  <path d="M417,132 L725,132 L725,160" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#pa)"/>
  <rect x="36" y="160" width="148" height="48" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.45"/>
  <text x="110" y="181" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Moran's I</text>
  <text x="110" y="196" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">global &amp; local</text>
  <rect x="241" y="160" width="148" height="48" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.45"/>
  <text x="315" y="181" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Getis-Ord Gi*</text>
  <text x="315" y="196" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">hotspot zoning</text>
  <rect x="446" y="160" width="148" height="48" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.45"/>
  <text x="520" y="181" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Ripley's K</text>
  <text x="520" y="196" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">point pattern</text>
  <rect x="651" y="160" width="148" height="48" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.45"/>
  <text x="725" y="181" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Scan statistics</text>
  <text x="725" y="196" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">space-time</text>
  <!-- re-converge to validation -->
  <path d="M110,208 L110,232 L581,232 L581,102" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.32" stroke-dasharray="4 4"/>
  <path d="M315,208 L315,232" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.32" stroke-dasharray="4 4"/>
  <path d="M520,208 L520,232" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.32" stroke-dasharray="4 4"/>
  <path d="M725,208 L725,232 L581,232" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.32" stroke-dasharray="4 4"/>
  <text x="345" y="226" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.55">results re-converge to validation →</text>
  <!-- compliance audit band -->
  <rect x="14" y="278" width="792" height="40" rx="8" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.3" stroke-dasharray="6 4" opacity="0.6"/>
  <text x="410" y="297" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Immutable compliance audit log</text>
  <text x="410" y="311" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">SHA-256 config hashes · CRS &amp; extent provenance · suppression rules — spans every stage</text>
  <line x1="89" y1="102" x2="89" y2="278" stroke="currentColor" stroke-width="1" opacity="0.18"/>
  <line x1="253" y1="102" x2="253" y2="278" stroke="currentColor" stroke-width="1" opacity="0.18"/>
  <line x1="581" y1="232" x2="581" y2="278" stroke="currentColor" stroke-width="1" opacity="0.18"/>
  <line x1="738" y1="102" x2="738" y2="278" stroke="currentColor" stroke-width="1" opacity="0.18"/>
  <text x="410" y="24" text-anchor="middle" font-size="11" font-weight="600" fill="currentColor" opacity="0.65">Governed surveillance pipeline — cluster detection sits at the center of an audited data flow</text>
</svg>

The five stages are not independent stations; they share a single contract. A weights matrix built in stage two is the exact object a Local Moran's I run consumes in stage three, and the configuration hash written in stage one is the same hash a regulator re-runs against your output in stage five. Treat the whole flow as one deterministic function: the same input data, the same library versions, and the same parameter file must always produce byte-identical results, because an unreproducible cluster declaration is indefensible the moment it triggers a public health intervention.

## Data Governance & Compliance Architecture

Before any spatial statistic is computed, the underlying data architecture must enforce HIPAA and GDPR compliance at the ingestion layer. Case-level geocodes, demographic covariates, and temporal metadata require deterministic de-identification, cryptographic hashing of direct identifiers, and role-based access controls. The de-identification stage is where the program-wide policy defined in your [Compliance Mapping Frameworks](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/) is made executable: HIPAA Safe Harbor forbids retaining the final digits of ZIP codes for low-population areas, and GDPR's data-minimization principle obliges you to discard precise geocodes the moment an aggregated unit is assigned. Encode those rules as assertions, not documentation, so a non-conforming record halts the pipeline instead of leaking into an output layer.

Production pipelines should implement immutable audit logs that track every transformation from raw ingestion to analytical output. The audit record for a single run is small but non-negotiable: a SHA-256 hash of the input geometry file, the resolved CRS authority code, the spatial-weights specification, the random seed used for permutation inference, and the pinned versions of every library in the stack. When two analysts on different machines produce the same cluster map, this record is the evidence that they ran the same computation rather than coincidentally agreeing.

```python
# Deterministic, audit-stamped ingestion gate.
# Pinned: geopandas==0.14.4, pyproj==3.6.1, shapely==2.0.4
import hashlib
import json
import logging
import geopandas as gpd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("ingest")

def ingest_governed(path: str, target_crs: str, min_cell_count: int = 5) -> gpd.GeoDataFrame:
    gdf = gpd.read_file(path)

    # 1. CRS must be declared, never assumed.
    if gdf.crs is None:
        raise ValueError("Input has no CRS; refusing to guess. Set source authority explicitly.")
    gdf = gdf.to_crs(target_crs)

    # 2. Topology must be valid before any neighbour relationship is derived.
    invalid = (~gdf.is_valid).sum()
    if invalid:
        raise ValueError(f"{invalid} invalid geometries; run make_valid() upstream and re-attest.")

    # 3. Small-cell suppression — HIPAA / disclosure-control gate.
    gdf["suppressed"] = gdf["case_count"] < min_cell_count
    log.info("Suppressed %d low-count cells (threshold=%d)", int(gdf["suppressed"].sum()), min_cell_count)

    # 4. Stable ordering guarantees byte-reproducible downstream output.
    gdf = gdf.sort_values("geoid").reset_index(drop=True)

    # 5. Provenance record — re-runnable evidence of exactly what was processed.
    provenance = {
        "input_sha256": hashlib.sha256(open(path, "rb").read()).hexdigest(),
        "crs": str(gdf.crs.to_authority()),
        "n_features": len(gdf),
        "n_suppressed": int(gdf["suppressed"].sum()),
        "min_cell_count": min_cell_count,
    }
    log.info("provenance=%s", json.dumps(provenance))
    return gdf
```

Geospatial data governance also mandates explicit documentation of spatial aggregation boundaries, suppression rules for low-count cells, and version-controlled spatial weights matrices. The choice of aggregation unit is itself a disclosure-control decision: county-level counts are nearly always releasable, whereas census-block counts frequently are not. Automated compliance checks must run prior to model execution, flagging topology errors, missing geometries, or non-conforming CRS definitions that could invalidate downstream inference or trigger privacy violations.

## Spatial Data Preparation & CRS Alignment

Spatial statistical modeling fails silently when coordinate systems are misaligned or projection distortions are ignored. All input datasets must be projected to an equal-area or locally optimized CRS appropriate for the study region before distance calculations, spatial weights construction, or kernel density estimation. This is where the jurisdictional rules in [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) become load-bearing: distance and adjacency computed on unprojected WGS84 degrees are geometrically meaningless, and the error grows with latitude, so a fixed-distance weights matrix that behaves at 30°N silently mis-bands neighbours at 60°N. Python pipelines leveraging [GeoPandas](https://geopandas.org/en/stable/) and `pyproj` should enforce explicit CRS transformation steps with validation assertions rather than relying on implicit defaults.

Topology cleaning — removing sliver polygons, snapping vertices, and validating adjacency — prevents artificial inflation or deflation of spatial autocorrelation metrics. A single duplicated vertex can fracture a shared boundary into two near-coincident edges, which a contiguity rule then reads as two non-adjacent units; the result is an artificially deflated autocorrelation coefficient and a missed cluster. Geocoding accuracy must be quantified and documented in line with your [precision standards for epi-mapping](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/precision-standards-in-epi-mapping/), with fallback strategies for address-level uncertainty, such as areal interpolation or probabilistic assignment to census tracts. Every pipeline stage should log projection metadata and spatial extent boundaries to maintain chain-of-custody for regulatory audits.

The CRS and topology gates are also where you choose the geometry the rest of the flow will operate on. Aggregated polygons (counts per administrative unit) route toward contiguity-weighted autocorrelation; precise event points route toward distance-based point-pattern methods; and a stream of timestamped events routes toward space-time scanning. Lock that decision here, because retrofitting a point method onto already-aggregated data — or vice versa — discards the very signal the analysis depends on. The input formats themselves are covered in [Spatial Data Types & Formats](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-data-types-formats/); the relevant constraint for this stage is simply that the geometry column is single-typed and the CRS is identical across every joined layer.

```python
# Equal-area projection + topology gate before weights construction.
# Pinned: geopandas==0.14.4, shapely==2.0.4
def prepare_spatial(gdf, equal_area_crs="EPSG:5070"):  # CONUS Albers Equal Area
    gdf = gdf.to_crs(equal_area_crs)
    gdf["geometry"] = gdf.buffer(0)          # heal self-intersections / slivers
    assert gdf.is_valid.all(), "Geometry still invalid after buffer(0); inspect upstream digitisation"
    assert gdf.geom_type.nunique() == 1, "Mixed geometry types; split polygon and point layers"
    return gdf
```

## Core Methods Overview

Once data governance and spatial preparation are validated, analytical workflows deploy a tiered approach to cluster detection, ordered by the geometry of the data rather than by statistical fashion. Global and local spatial autocorrelation metrics establish baseline patterns of non-random distribution. [Global & Local Moran's I Implementation](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/) requires careful construction of row-standardized spatial weights matrices, typically managed through [libpysal](https://pysal.org/libpysal/), followed by permutation-based inference to assess statistical significance. Global Moran's I answers a single yes/no question — is the case rate spatially structured at all — and is computed as:

$$I = \frac{n}{\sum_i \sum_j w_{ij}} \cdot \frac{\sum_i \sum_j w_{ij}\,(x_i - \bar{x})(x_j - \bar{x})}{\sum_i (x_i - \bar{x})^2}$$

where $w_{ij}$ is the spatial weight between units $i$ and $j$, $x_i$ is the case rate in unit $i$, and $n$ is the number of units. A value near the expected $-1/(n-1)$ indicates no spatial structure; a significantly positive value confirms that similar rates cluster together and licenses the local decomposition that follows.

For localized intensity mapping, [Getis-Ord Gi* Hotspot Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/) identifies statistically significant spatial concentrations of high or low case rates, enabling targeted intervention zoning. Where Local Moran's I distinguishes high-high cores from low-high spatial outliers, Gi\* returns a signed z-score per unit, making it the natural input to a choropleth that an agency can act on directly. Its standardized form is:

$$G_i^* = \frac{\sum_j w_{ij} x_j - \bar{x}\sum_j w_{ij}}{S\sqrt{\dfrac{n\sum_j w_{ij}^2 - \left(\sum_j w_{ij}\right)^2}{n-1}}}$$

When working with precise point-level case data rather than aggregated polygons, [K-Function & Point Pattern Analysis](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/k-function-point-pattern-analysis/) evaluates spatial dependence across multiple distance bands, revealing scale-specific clustering that polygon-based methods often obscure. Ripley's K estimates the expected number of additional events within distance $r$ of a typical event, normalized by intensity $\lambda$:

$$\hat{K}(r) = \frac{1}{\lambda\,n} \sum_{i} \sum_{j \neq i} \frac{\mathbf{1}\!\left(d_{ij} \le r\right)}{w_{ij}}$$

with $d_{ij}$ the inter-event distance and $w_{ij}$ an edge-correction weight. Plotting $\hat{K}(r)$ against the Poisson expectation $\pi r^2$ reveals the distance bands at which transmission clusters tighten — information that polygon aggregation destroys.

For outbreak detection and retrospective surveillance, [Spatial Scan Statistics Configuration](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-scan-statistics-configuration/) utilizes cylindrical scanning windows to evaluate likelihood ratios across varying geographic radii and temporal windows, providing robust control for multiple testing and population heterogeneity. This is the method to reach for when "where" and "when" must be answered together — for example, isolating an emerging space-time cluster against a stable endemic baseline.

Method selection follows directly from the geometry of the surveillance data and the question being asked:

<svg viewBox="0 0 760 470" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Decision tree for selecting a spatial clustering method" style="width:100%;max-width:760px;display:block;margin:1.5rem auto">
  <title>Spatial Clustering Method Selection</title>
  <desc>A decision tree. Start from validated CRS-aligned surveillance data, then branch on data geometry: aggregated polygons lead to a global-or-local choice (Global Moran's I, or Local Moran's I and Getis-Ord Gi*); point-level events lead to Ripley's K point pattern analysis; space-time surveillance leads to spatial scan statistics (SaTScan).</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.55"/>
    </marker>
  </defs>
  <rect x="300" y="16" width="160" height="56" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="380" y="40.5" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Validated data</text>
  <text x="380" y="58.5" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">CRS-aligned surveillance</text>
  <polygon points="380,100 458,150 380,200 302,150" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="380" y="147.5" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Data</text>
  <text x="380" y="160.5" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">geometry?</text>
  <line x1="380" y1="72" x2="380" y2="100" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <polygon points="150,252 228,300 150,348 72,300" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="150" y="297.5" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Global or</text>
  <text x="150" y="310.5" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">local?</text>
  <path d="M302,150 L150,150 L150,252" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <text x="220" y="142" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.6">Aggregated polygons</text>
  <rect x="20" y="372" width="130" height="48" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="85" y="392.5" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Global Moran's I</text>
  <text x="85" y="410.5" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">single coefficient</text>
  <path d="M150,348 L85,348 L85,372" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <text x="60" y="364" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.6">Global</text>
  <rect x="170" y="372" width="150" height="48" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="245" y="392.5" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Local Moran's I / Gi*</text>
  <text x="245" y="410.5" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">feature-level clusters</text>
  <path d="M150,348 L245,348 L245,372" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <text x="270" y="364" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.6">Local</text>
  <rect x="360" y="270" width="150" height="56" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="435" y="294.5" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Ripley's K</text>
  <text x="435" y="312.5" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">point pattern analysis</text>
  <line x1="380" y1="200" x2="380" y2="270" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <text x="392" y="235" text-anchor="start" font-size="9.5" fill="currentColor" opacity="0.6">Point events</text>
  <rect x="560" y="270" width="180" height="56" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="650" y="294.5" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Spatial scan statistics</text>
  <text x="650" y="312.5" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">SaTScan space-time</text>
  <path d="M458,150 L650,150 L650,270" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <text x="560" y="142" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.6">Space-time surveillance</text>
  <text x="380" y="458" text-anchor="middle" font-size="11" fill="currentColor" opacity="0.65" font-weight="600">Method selection — surveillance data is routed to the clustering test matched to its geometry</text>
</svg>

In practice the methods are layered, not chosen in isolation: a global test gates whether any local decomposition is warranted, Local Moran's I and Gi\* run on the same weights object to cross-confirm cores, and scan statistics provide the temporal dimension the autocorrelation family lacks. The shared dependency across all four is the weights matrix — get its construction wrong in stage two and every method downstream inherits the same bias.

Detection answers *where* rates cluster; explaining *why* they cluster moves into spatial regression. When a covariate–incidence relationship is stable across the study area but the residuals stay spatially autocorrelated, [Spatial Lag and Spatial Error Regression Models](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-lag-and-error-regression/) restore valid inference with a single global spillover or error term. When the relationship itself varies over space — poverty predicting incidence strongly in one region and weakly in another — [Geographically Weighted Regression for Disease-Rate Modeling](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/geographically-weighted-regression/) fits a separate coefficient surface per location. Both consume the same weights object and CRS as the detection methods above.

Two further topic areas round out the detection toolkit. Where cases are geocoded points and a control series is available, [Kernel Density & Spatial Relative Risk Surfaces](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/kernel-density-and-relative-risk-surfaces/) maps where risk is elevated without forcing points into administrative areas. And before any of these methods is trusted in production, [Cluster Detection Power & Benchmarking](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/cluster-detection-power-and-benchmarking/) measures how often it finds realistic planted outbreaks, how often it raises false alarms, and where alert thresholds should sit given the team's capacity to investigate.

## When the Methods Disagree

Running all four methods on one dataset is normal practice, and they will not always agree. That is
not a defect to be resolved by picking the most convenient answer; it is information, because each
method is sensitive to a different *shape* of excess risk. A disagreement tells you what shape the
signal has, provided you know in advance what each method can and cannot see.

<svg viewBox="0 0 720 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Grid showing which spatial patterns each of five clustering methods can detect, from a focal excess to an emerging temporal signal" style="width:100%;max-width:720px;display:block;margin:1.75rem auto">
  <title>What Each Method Can and Cannot See</title>
  <desc>A capability grid with five methods as rows and four pattern shapes as columns. Global Moran's I is partial on a focal excess, strong on a diffuse gradient, partial on a linear corridor, and blind to emergence in time. Local Moran's I detects a focal excess and a linear corridor well, is partial on a diffuse gradient, and blind in time. Getis-Ord Gi star detects a focal excess, is partial on gradients and corridors, and blind in time. Ripley's K detects a focal excess, is blind to a diffuse gradient, partial on corridors, and blind in time. The spatial scan detects a focal excess and emergence in time, is blind to a diffuse gradient, and partial on corridors.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="360" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Each method is tuned to a different shape of excess risk</text>
  <text x="360" y="42" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">a disagreement between two rows is evidence about the shape, not a tie to be broken</text>
  <text x="340" y="64" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">focal</text>
  <text x="340" y="77" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">excess</text>
  <text x="440" y="64" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">diffuse</text>
  <text x="440" y="77" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">gradient</text>
  <text x="540" y="64" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">linear</text>
  <text x="540" y="77" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">corridor</text>
  <text x="640" y="64" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">emerging</text>
  <text x="640" y="77" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">in time</text>
  <text x="16" y="108" font-size="10" font-weight="700" fill="currentColor">Global Moran's I</text>
  <circle cx="340" cy="104" r="9" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.4"/>
  <circle cx="440" cy="104" r="9" fill="currentColor" fill-opacity="0.8" stroke="currentColor" stroke-width="1.4"/>
  <circle cx="540" cy="104" r="9" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.4"/>
  <circle cx="640" cy="104" r="9" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="16" y="150" font-size="10" font-weight="700" fill="currentColor">Local Moran's I (LISA)</text>
  <circle cx="340" cy="146" r="9" fill="currentColor" fill-opacity="0.8" stroke="currentColor" stroke-width="1.4"/>
  <circle cx="440" cy="146" r="9" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.4"/>
  <circle cx="540" cy="146" r="9" fill="currentColor" fill-opacity="0.8" stroke="currentColor" stroke-width="1.4"/>
  <circle cx="640" cy="146" r="9" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="16" y="192" font-size="10" font-weight="700" fill="currentColor">Getis-Ord Gi*</text>
  <circle cx="340" cy="188" r="9" fill="currentColor" fill-opacity="0.8" stroke="currentColor" stroke-width="1.4"/>
  <circle cx="440" cy="188" r="9" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.4"/>
  <circle cx="540" cy="188" r="9" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.4"/>
  <circle cx="640" cy="188" r="9" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="16" y="234" font-size="10" font-weight="700" fill="currentColor">Ripley's K</text>
  <circle cx="340" cy="230" r="9" fill="currentColor" fill-opacity="0.8" stroke="currentColor" stroke-width="1.4"/>
  <circle cx="440" cy="230" r="9" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <circle cx="540" cy="230" r="9" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.4"/>
  <circle cx="640" cy="230" r="9" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="16" y="276" font-size="10" font-weight="700" fill="currentColor">Spatial scan statistic</text>
  <circle cx="340" cy="272" r="9" fill="currentColor" fill-opacity="0.8" stroke="currentColor" stroke-width="1.4"/>
  <circle cx="440" cy="272" r="9" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <circle cx="540" cy="272" r="9" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.4"/>
  <circle cx="640" cy="272" r="9" fill="currentColor" fill-opacity="0.8" stroke="currentColor" stroke-width="1.4"/>
  <circle cx="188" cy="302" r="7" fill="currentColor" fill-opacity="0.8" stroke="currentColor" stroke-width="1.3"/>
  <text x="202" y="306" font-size="9.5" fill="currentColor" opacity="0.8">detects it</text>
  <circle cx="330" cy="302" r="7" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.3"/>
  <text x="344" y="306" font-size="9.5" fill="currentColor" opacity="0.8">partial &#8212; depends on scale</text>
  <circle cx="530" cy="302" r="7" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <text x="544" y="306" font-size="9.5" fill="currentColor" opacity="0.8">structurally blind</text>
</svg>

Read the grid down a column rather than across a row and the disagreements become diagnostic.

**A global test that fires while every local test is quiet** points at the diffuse-gradient column.
Moran's I is the only method in the catalogue that is genuinely strong there, because it summarises
covariance across the whole map rather than searching for a bounded excess. A significant global I
with no LISA cluster and no scan cluster usually means a smooth regional trend — an
urban-to-rural gradient, an age structure, a testing-intensity slope — and the correct next step is
a regression that models the trend rather than a search for a cluster that does not exist. Treating
it as a failed cluster hunt is how a real ecological gradient gets reported as "no signal".

**Local tests that fire while the global test is quiet** point the other way. A handful of LISA or
Gi\* clusters against a non-significant global I is the signature of a genuinely local phenomenon
sitting in an otherwise unstructured map — precisely the case surveillance exists to catch. The
global test is quiet because two or three tracts cannot move a statistic computed over eight
hundred. Any workflow that gates the local analysis on a significant global result will miss this
case entirely, which is why the global test belongs in the report as context and never as a
precondition.

**The scan firing alone** points at the time column, and it is the only method in the grid that can.
Purely spatial methods evaluate one snapshot; an excess that is unremarkable in cumulative counts
but concentrated in the last three weeks is invisible to all four of the others. If the scan is the
only method flagging a location, check the temporal window before concluding it is a false
positive — the disagreement is often the entire finding.

**Ripley's K disagreeing with the areal methods** is usually a scale statement rather than a
contradiction. K works on points and reports the distances at which clustering occurs; LISA and
Gi\* work on polygons and report where. When K shows clear excess at 400 m and the areal methods
show nothing, the cluster is smaller than the aggregation unit, and the honest conclusion is that
the tract geometry has averaged the signal away — a modifiable-areal-unit result, not a null one.

The operational rule that falls out of all four cases is to record every method's verdict, not just
the one that agreed with the hypothesis. A surveillance report that says "Gi\* flagged three tracts"
is much weaker than one that says "Gi\* flagged three tracts, global I was non-significant, and the
scan placed the same excess in the last four weeks" — the second is a shape, and a shape is
something an investigation can act on.

## Threshold Tuning, Validation & Operationalization

Statistical significance alone does not dictate operational action. Production systems must integrate threshold tuning and model validation protocols that balance sensitivity against false discovery rates. Local statistics test one hypothesis per spatial unit, so a 1,000-county surface tested at $\alpha = 0.05$ yields roughly 50 false hotspots by chance alone. Correct for this with a false-discovery-rate procedure rather than a raw cutoff: rank the $m$ local p-values and retain those satisfying the Benjamini–Hochberg criterion,

$$p_{(k)} \le \frac{k}{m}\,\alpha,$$

which controls the expected proportion of false positives among declared clusters while preserving far more power than a Bonferroni correction at surveillance scale.

```python
# Benjamini–Hochberg FDR control for local cluster p-values.
# Pinned: numpy==1.26.4, scipy==1.13.1
import numpy as np

def bh_significant(pvals, alpha=0.05):
    p = np.asarray(pvals, dtype=float)
    m = p.size
    order = np.argsort(p)
    ranked = p[order]
    thresh = (np.arange(1, m + 1) / m) * alpha
    passed = ranked <= thresh
    k = np.max(np.where(passed)[0]) + 1 if passed.any() else 0
    keep = np.zeros(m, dtype=bool)
    if k:
        keep[order[:k]] = True
    return keep  # boolean mask of units that survive FDR control
```

Beyond per-run correction, automated pipelines should implement drift detection to monitor shifts in spatial weights stability and demographic covariate distributions; a quietly changing denominator population will manufacture a "cluster" that is really a census revision. Cross-validation against historical baselines distinguishes a genuine emerging signal from recurring seasonal structure. In near-real-time surveillance architectures, reporting delays must be addressed through nowcasting algorithms, temporal smoothing, and adaptive windowing to prevent premature cluster declarations or missed emerging signals.

Final outputs must be serialized into standardized formats with embedded provenance metadata, ensuring seamless handoff to dashboarding platforms and interagency data exchange frameworks. Prefer GeoParquet for analytical handoff — it preserves column types, CRS, and bounding box, and reads column-selectively at scale — and reserve GeoJSON for web-tier consumption where human-readability matters more than size. Every serialized artifact should carry the same ISO 19115 lineage block and SHA-256 configuration hash recorded at ingestion, closing the audit loop. Where a downstream accessibility analysis consumes these cluster surfaces — for example pairing a confirmed hotspot with [Healthcare Access & Network Analysis Automation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/) to size the response — the provenance metadata is what lets the two pipelines be reconciled after the fact. Any surface bound for external publication must first pass through [Privacy-Preserving Spatial Analytics](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/): a hotspot choropleth built on small numerators can re-identify individuals, so small-count suppression or noise infusion is applied to the released layer, not the internal one.

### A note on reporting order

The order in which results are written up is not cosmetic. A surveillance report that opens with a
map and closes with the method has already told the reader what to believe before telling them how
much to believe it, and in practice the method section is then read by nobody. Lead instead with
the question the analysis was commissioned to answer, state the governed inputs and the aggregation
unit, give the methods and their parameters, and only then show the map. Readers who need the
headline will still find it in ten seconds; readers who have to defend it will find the parameters
in the same place every time.

Two items belong in every write-up regardless of which method produced the finding. The first is
the negative result: methods that were run and did not fire are evidence, and omitting them turns
a multi-method analysis into a single-method one chosen after the fact. The second is the sample
the statistic actually consumed, which is rarely the sample that was collected — records lost to
geocoding, to disclosure suppression, or to a disconnected weights graph all reduce it, and the
difference between the two numbers is exactly what a reviewer will ask about first.

## Production Implementation Checklist

- [ ] Direct identifiers hashed and small-count cells suppressed at ingestion, with the suppression threshold logged
- [ ] Input geometry file hashed (SHA-256) and the hash written to the provenance record
- [ ] All layers reprojected to a single documented equal-area CRS before any distance or adjacency computation
- [ ] Geometry validity asserted with an is_valid all-true check and slivers healed before weights construction
- [ ] Single geometry type confirmed; polygon and point layers split rather than mixed
- [ ] Spatial weights specification version-controlled and attached to the run record
- [ ] Permutation seed pinned so significance results are reproducible
- [ ] Local p-values corrected with Benjamini–Hochberg FDR, not a raw α cutoff
- [ ] Drift checks run on denominator population and covariate distributions between releases
- [ ] Features sorted by stable ID so output is byte-reproducible
- [ ] Output written as GeoParquet with CRS, ISO 19115 lineage, and config hash embedded
- [ ] Library versions pinned and recorded alongside results

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Run a Governed Disease-Clustering Surveillance Pipeline",
  "description": "Take de-identified case data from governed ingestion through CRS alignment, cluster detection, FDR validation, and provenance-stamped output.",
  "step": [
    { "@type": "HowToStep", "name": "Govern ingestion", "text": "Hash direct identifiers, suppress small-count cells, attest the input file with a SHA-256 hash, and sort by stable ID for reproducibility." },
    { "@type": "HowToStep", "name": "Align and clean geometry", "text": "Reproject every layer to a single equal-area CRS, heal slivers, and assert geometry validity before constructing spatial weights." },
    { "@type": "HowToStep", "name": "Detect clusters by geometry", "text": "Route aggregated polygons to Global and Local Moran's I and Getis-Ord Gi*, point events to Ripley's K, and space-time streams to scan statistics, all on the same weights object." },
    { "@type": "HowToStep", "name": "Validate and tune", "text": "Apply Benjamini-Hochberg FDR control to local p-values, run drift detection on denominators and covariates, and cross-validate against historical baselines." },
    { "@type": "HowToStep", "name": "Operationalize output", "text": "Serialize to GeoParquet with CRS, ISO 19115 lineage, and the configuration hash embedded, then hand off to dashboards or interagency exchange." }
  ]
}
</script>
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    { "@type": "Question", "name": "Which clustering method should I use first?", "acceptedAnswer": { "@type": "Answer", "text": "Let data geometry decide. Aggregated counts per administrative unit go to Global Moran's I (a single yes/no on spatial structure) and then to Local Moran's I or Getis-Ord Gi* for feature-level clusters. Precise event points go to Ripley's K, and timestamped event streams go to spatial scan statistics when where and when must be answered together." } },
    { "@type": "Question", "name": "Why must everything run in a projected equal-area CRS?", "acceptedAnswer": { "@type": "Answer", "text": "Distance and adjacency computed on unprojected WGS84 degrees are geometrically meaningless, and the distortion grows with latitude. A fixed-distance weights matrix that behaves correctly at 30 degrees north silently mis-bands neighbours at 60 degrees north, biasing every downstream method." } },
    { "@type": "Question", "name": "How do I avoid false hotspots when testing thousands of units?", "acceptedAnswer": { "@type": "Answer", "text": "Local statistics test one hypothesis per unit, so a raw 0.05 cutoff over 1,000 units yields about 50 false hotspots. Apply a Benjamini-Hochberg false-discovery-rate procedure, which controls the expected proportion of false positives among declared clusters while keeping far more power than Bonferroni at surveillance scale." } },
    { "@type": "Question", "name": "What makes a clustering declaration defensible to a regulator?", "acceptedAnswer": { "@type": "Answer", "text": "Reproducibility. Record a SHA-256 hash of the input geometry, the CRS authority code, the spatial-weights specification, the permutation seed, and pinned library versions. With that record a reviewer can re-run the exact computation and obtain byte-identical results." } }
  ]
}
</script>

## Related Topics

- [Global & Local Moran's I Implementation](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/) — row-standardized weights and permutation inference for baseline autocorrelation.
- [Getis-Ord Gi* Hotspot Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/) — signed z-score hotspot surfaces for intervention zoning.
- [K-Function & Point Pattern Analysis](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/k-function-point-pattern-analysis/) — scale-specific clustering from precise event points.
- [Spatial Scan Statistics Configuration](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-scan-statistics-configuration/) — likelihood-ratio space-time outbreak detection.
- [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) — projection selection that the entire pipeline depends on.
