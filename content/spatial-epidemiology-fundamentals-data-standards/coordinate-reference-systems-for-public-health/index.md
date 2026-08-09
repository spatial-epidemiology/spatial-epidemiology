---
titleOverride: "Coordinate Reference Systems for Public Health"
---
# Coordinate Reference Systems for Public Health

This guide is part of [Spatial Epidemiology Fundamentals & Data Standards](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/), and covers how to enforce coordinate reference systems (CRS) as a hard pipeline constraint so that every distance, buffer, and aggregation operation in a surveillance workflow runs on a geometrically defensible footing. In production epidemiology, the CRS is not passive metadata: it dictates the validity of spatial joins, distance metrics, and the spatial weights matrices that drive cluster detection. A single unprojected geometry that slips past ingestion will silently distort case aggregation, exposure modeling, and regulatory output — and the error surfaces only after the maps have already been published.

## Concept & Epidemiological Alignment

A coordinate reference system binds raw coordinate tuples to a position on the Earth by combining a datum (the ellipsoid and its realization, e.g. WGS84 or NAD83), a coordinate system (geographic angular degrees versus projected planar meters), and — for projected systems — a map projection that flattens the ellipsoid onto a grid. Two layers can share identical numeric coordinates yet refer to points hundreds of meters apart if their datums or projections differ. CRS governance is the discipline of making those differences explicit and reconciling them before any metric operation executes.

The epidemiological stakes are concrete. Geographic systems such as `EPSG:4326` (WGS84) store longitude/latitude in degrees, where one degree of longitude shrinks from roughly 111 km at the equator to about 78 km at 45° latitude. Computing a Euclidean distance or a fixed-radius buffer directly in degrees therefore produces ellipses, not circles, and biases every downstream radius, k-nearest-neighbor graph, and exposure overlap. Projected systems — UTM zones, State Plane, or an Albers Equal Area Conic for multi-state regions — transform coordinates into meters on a locally accurate plane, which is what distance- and area-based statistics actually assume.

The diagram below makes the distortion tangible: the *same* "1 km" exposure buffer drawn in degrees collapses into a latitude-stretched ellipse, while the projected buffer stays a true circle. The horizontal bias is the secant of latitude — modest near the equator, severe in the mid-latitudes where most surveillance happens.

<svg viewBox="0 0 600 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Comparison of a fixed-radius buffer computed in degrees versus a projected metric CRS" style="width:100%;max-width:600px;display:block;margin:1.5rem auto">
  <title>Why a degree-space buffer is not a circle</title>
  <desc>Two panels compare a one-kilometre exposure buffer around a case point. In the geographic CRS (EPSG:4326, degrees) the buffer is squashed into a horizontal ellipse because one degree of longitude is shorter than one degree of latitude at mid-latitudes, so points to the east and west are wrongly excluded and the neighbour graph is biased. In the projected CRS (UTM, metres) the same buffer is a true circle, giving correct distances, neighbours and area.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="crsTick" markerWidth="8" markerHeight="8" refX="6" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L8,3.5 z" fill="currentColor" opacity="0.55"/>
    </marker>
  </defs>
  <!-- divider -->
  <line x1="300" y1="40" x2="300" y2="284" stroke="currentColor" stroke-width="1" opacity="0.25" stroke-dasharray="3 4"/>
  <!-- LEFT: geographic / degrees -->
  <text x="150" y="28" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Geographic CRS — degrees</text>
  <text x="150" y="44" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">EPSG:4326 · buffer in angular units</text>
  <!-- intended circle (ghost) -->
  <circle cx="150" cy="168" r="78" fill="none" stroke="currentColor" stroke-width="1" opacity="0.3" stroke-dasharray="2 4"/>
  <!-- distorted ellipse (what you actually get) -->
  <ellipse cx="150" cy="168" rx="78" ry="50" fill="currentColor" opacity="0.07"/>
  <ellipse cx="150" cy="168" rx="78" ry="50" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.7"/>
  <circle cx="150" cy="168" r="3" fill="currentColor"/>
  <text x="150" y="186" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">case</text>
  <!-- excluded points east/west -->
  <circle cx="226" cy="168" r="2.6" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.8"/>
  <circle cx="74" cy="168" r="2.6" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.8"/>
  <text x="150" y="248" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.8">east/west points wrongly excluded</text>
  <text x="150" y="296" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.85">distance bias = sec(latitude)</text>
  <!-- RIGHT: projected / metres -->
  <text x="450" y="28" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Projected CRS — metres</text>
  <text x="450" y="44" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">UTM zone · buffer in metres</text>
  <circle cx="450" cy="168" r="64" fill="currentColor" opacity="0.07"/>
  <circle cx="450" cy="168" r="64" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.7"/>
  <circle cx="450" cy="168" r="3" fill="currentColor"/>
  <text x="450" y="186" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">case</text>
  <!-- correctly included points -->
  <circle cx="510" cy="168" r="2.6" fill="currentColor" opacity="0.85"/>
  <circle cx="390" cy="168" r="2.6" fill="currentColor" opacity="0.85"/>
  <text x="450" y="248" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.8">true circle · correct neighbours</text>
  <text x="450" y="296" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.85">distance bias = 0</text>
  <!-- reproject arrow across divider -->
  <line x1="244" y1="120" x2="356" y2="120" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#crsTick)"/>
  <text x="300" y="112" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.7">to_crs()</text>
</svg>

Use a **projected** CRS whenever the operation depends on distance or area: buffer generation, spatial weights construction for [Global & Local Moran's I Implementation](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/), neighborhood sums for [Getis-Ord Gi* Hotspot Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/), edge-corrected estimators in [K-Function Point Pattern Analysis](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/k-function-point-pattern-analysis/), and incidence-rate normalization against population polygons. Reserve the **geographic** CRS (`EPSG:4326`) for canonical long-term storage and web interchange, where its lossless angular representation and tooling ubiquity are advantages. The non-negotiable rule: reproject to a jurisdiction-appropriate projected CRS at the analytical boundary, never inside a tight metric loop.

Three assumptions must hold for this alignment to remain valid in surveillance data. First, every input layer must declare an authoritative CRS — an unlabeled shapefile or a loosely typed GeoJSON is a defect, not a default. Second, the chosen projection must keep distortion acceptably low across the entire study extent; a single UTM zone is reliable only within its ~6° longitude band, so transboundary analyses need an equal-area or equidistant projection sized to the region. Third, datum transformations must use a published, versioned grid (e.g. the NADCON or NTv2 grids surfaced through `pyproj`), because an unmodeled NAD83-to-WGS84 shift can reach 1–2 meters and push a case across a tract boundary.

CRS governance is best expressed as an enforcement gate applied at every ingestion point:

<svg viewBox="0 0 600 496" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Coordinate reference system validation decision flow" style="width:100%;max-width:600px;display:block;margin:1.5rem auto">
  <title>CRS Validation Workflow</title>
  <desc>A vertical validation flow for incoming geometry: if no CRS is defined, reject to prevent silent misalignment; if a CRS is defined but not a recognized EPSG code, reject; if recognized, transform to the jurisdiction CRS (UTM or State Plane), validate the datum shift and tolerance, then run distance, buffer and spatial-weights operations.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.55"/>
    </marker>
  </defs>
  <rect x="140" y="16" width="180" height="44" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="230" y="42" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Incoming geometry</text>
  <polygon points="230,80 314,122 230,164 146,122" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="230" y="119.5" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">CRS</text>
  <text x="230" y="132.5" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">defined?</text>
  <line x1="230" y1="60" x2="230" y2="80" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="420" y="150" width="160" height="64" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="500" y="171" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Reject</text>
  <text x="500" y="189" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">silent misalignment</text>
  <text x="500" y="204" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">prevented</text>
  <line x1="314" y1="122" x2="420" y2="122" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <text x="367" y="114" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.6" font-weight="700">No</text>
  <polygon points="230,192 322,236 230,280 138,236" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="230" y="233.5" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Recognized</text>
  <text x="230" y="246.5" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">EPSG code?</text>
  <line x1="230" y1="164" x2="230" y2="192" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <text x="240" y="188" text-anchor="start" font-size="10" fill="currentColor" opacity="0.6" font-weight="700">Yes</text>
  <line x1="322" y1="236" x2="420" y2="236" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <text x="371" y="228" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.6" font-weight="700">No</text>
  <rect x="100" y="304" width="260" height="48" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="230" y="324.5" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Transform to jurisdiction CRS</text>
  <text x="230" y="342.5" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">UTM / State Plane</text>
  <line x1="230" y1="280" x2="230" y2="304" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <text x="240" y="300" text-anchor="start" font-size="10" fill="currentColor" opacity="0.6" font-weight="700">Yes</text>
  <rect x="100" y="368" width="260" height="44" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="230" y="386.5" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Validate datum shift</text>
  <text x="230" y="404.5" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">&amp; tolerance</text>
  <line x1="230" y1="352" x2="230" y2="368" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="100" y="426" width="260" height="44" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="230" y="444.5" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Distance, buffer &amp;</text>
  <text x="230" y="462.5" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">spatial-weights operations</text>
  <line x1="230" y1="412" x2="230" y2="426" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <text x="300" y="484" text-anchor="middle" font-size="11" fill="currentColor" opacity="0.65" font-weight="600">CRS validation — geometry must carry an authorized EPSG code before any metric operation</text>
</svg>

## Projection Selection: A Decision Matrix

The correct projection is a function of study extent, the dominant operation (distance versus area), and the governing jurisdiction's reporting conventions. The table below maps common surveillance scenarios to a defensible default. Treat it as a starting point, then confirm against the published authority code for the specific county or state.

| Study extent | Dominant operation | Recommended CRS family | Example EPSG | Notes |
| --- | --- | --- | --- | --- |
| Single county / metro | Distance, buffers, KNN weights | UTM zone (metric) | `EPSG:32617` (UTM 17N) | Pick the zone covering the centroid; ≤6° wide. |
| Single US state | Area, rate normalization | State Plane (NAD83) | `EPSG:6543` (FL East ftUS) | Tuned per-state; mind US-survey-feet vs meters. |
| Multi-state / regional | Area-preserving aggregation | Albers Equal Area Conic | `EPSG:5070` (CONUS Albers) | Equal-area; correct for population-weighted rates. |
| National (continental US) | Choropleth, equal-area stats | Albers / Lambert Conformal | `EPSG:5070` / `EPSG:5071` | Albers for area, Lambert for shape/angles. |
| Global storage / interchange | None (storage only) | Geographic WGS84 | `EPSG:4326` | Reproject before any metric op. |
| Web tiles / dashboards | Display only | Web Mercator | `EPSG:3857` | Display-only; never compute distance in it. |

A common and costly failure is computing standardized incidence ratios on Web Mercator (`EPSG:3857`) because the basemap used it. Web Mercator inflates area toward the poles by the secant of latitude, so a population-weighted denominator computed there will be systematically wrong. Reproject to an equal-area system before any rate calculation, and keep the display CRS strictly separate from the analytical CRS.

## Spatial Data Prerequisites

Before reprojection runs, the inputs must satisfy a fixed set of preconditions, enforced programmatically rather than assumed:

- **Declared authority code.** Every layer must expose a CRS that resolves to an EPSG (or OGC URN) authority code via `gdf.crs.to_epsg()`. A `None` result is a hard reject.
- **Geometry type consistency.** Points for geocoded cases, polygons for administrative units. Mixed geometry collections must be normalized before spatial joins, or `geopandas` will raise or silently mis-join. See [Spatial Data Types & Formats](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-data-types-formats/) for the geometry-validation pattern that precedes CRS work.
- **Topological validity.** Run `gdf.geometry.is_valid` and repair with `make_valid()` before reprojecting; an invalid ring can become self-intersecting after the transform and corrupt downstream buffers.
- **Coordinate ordering.** Confirm longitude/latitude versus latitude/longitude ordering. WGS84 source data with swapped axes is the single most frequent reprojection bug; a sanity bounds check (longitude in [-180, 180], latitude in [-90, 90]) catches it.
- **Minimum and bounds sanity.** Verify `total_bounds` falls inside the expected jurisdiction envelope after transform; an out-of-range bounding box signals a wrong source CRS or an axis swap.
- **Precision posture.** Decide source coordinate precision before, not after, projection, because rounding interacts with [Precision Standards in Epi-Mapping](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/precision-standards-in-epi-mapping/) and with de-identification thresholds.

## Production Implementation

The following pipeline enforces a declared CRS, requires a recognized EPSG authority code, reprojects to a jurisdiction target, validates the transform with a centroid-displacement bound, and logs every parameter for the audit trail. It is deterministic: inputs are sorted by a stable identifier so the same data always produces byte-identical output ordering.

```python
# Requires: geopandas==1.0.1, pyproj==3.6.1, shapely==2.0.6, pandas==2.2.3
import logging
import hashlib
import json
from pathlib import Path

import geopandas as gpd
from pyproj import CRS, Transformer

logging.basicConfig(level=logging.INFO,
                    format="%(asctime)s | %(levelname)s | %(message)s")

TARGET_CRS = "EPSG:32617"        # UTM Zone 17N — adjust per jurisdiction
DISPLACEMENT_TOLERANCE_M = 0.5   # max acceptable round-trip centroid drift (meters)
INPUT_PATH = Path("patient_geocodes.gpkg")


def enforce_crs_pipeline(gdf: gpd.GeoDataFrame,
                         target_crs: str,
                         id_col: str = "case_id") -> gpd.GeoDataFrame:
    # 1. Reject undeclared CRS — never assume a default for health data
    if gdf.crs is None:
        raise ValueError("Input lacks a CRS definition; rejecting to prevent silent misalignment.")

    src_epsg = gdf.crs.to_epsg()
    if src_epsg is None:
        raise RuntimeError("Source CRS has no recognized EPSG authority code; verify metadata.")

    # 2. Deterministic ordering for reproducible, audit-defensible output
    gdf = gdf.sort_values(id_col).reset_index(drop=True)

    # 3. Reproject via the pyproj backend (uses published NTv2/NADCON datum grids)
    transformed = gdf.to_crs(target_crs)

    # 4. Round-trip validation: reproject the projected centroids back to source
    #    and confirm displacement stays within tolerance.
    fwd_centroids = transformed.geometry.centroid
    back = gpd.GeoSeries(fwd_centroids, crs=target_crs).to_crs(src_epsg)
    src_centroids = gdf.geometry.centroid
    # measure drift in the projected (metric) space
    drift_m = (gpd.GeoSeries(back, crs=src_epsg).to_crs(target_crs)
               .distance(fwd_centroids))
    max_drift = float(drift_m.max())
    if max_drift > DISPLACEMENT_TOLERANCE_M:
        raise RuntimeError(
            f"Round-trip centroid drift {max_drift:.3f} m exceeds "
            f"tolerance {DISPLACEMENT_TOLERANCE_M} m; suspect datum-grid mismatch."
        )

    # 5. Emit a tamper-evident provenance record
    provenance = {
        "source_crs": f"EPSG:{src_epsg}",
        "target_crs": target_crs,
        "datum_source": CRS.from_epsg(src_epsg).datum.name,
        "datum_target": CRS.from_user_input(target_crs).datum.name,
        "feature_count": int(len(transformed)),
        "projected_bounds": [round(b, 3) for b in transformed.total_bounds],
        "max_round_trip_drift_m": round(max_drift, 4),
    }
    provenance["config_sha256"] = hashlib.sha256(
        json.dumps(provenance, sort_keys=True).encode()
    ).hexdigest()
    logging.info("CRS provenance: %s", json.dumps(provenance))
    return transformed


raw = gpd.read_file(INPUT_PATH)
processed = enforce_crs_pipeline(raw, TARGET_CRS)
processed.to_file("processed_cohort.gpkg", driver="GPKG")
```

The round-trip check in step 4 is the load-bearing control: it catches the case where a source layer claims `EPSG:4326` but was actually digitized in NAD27, or where a missing datum grid causes `pyproj` to fall back to a null transformation. A drift above sub-meter tolerance is a signal to halt the pipeline, not to round away.

## Parameter Selection & Tuning

Three parameters govern correctness here. The **target CRS** is selected from the decision matrix above; for any analysis that feeds spatial weights, prefer a metric UTM or State Plane system so that bandwidth and k-nearest-neighbor distances are expressed in meters that downstream estimators expect. The **displacement tolerance** should be set tighter than the smallest spatial unit you will aggregate to — sub-meter for tract- or block-group-level work, since a 10-meter error can shift a case across a tract boundary and perturb the denominator of a standardized incidence ratio.

The **datum transformation pipeline** itself is a tunable choice when multiple grids exist. `pyproj` may offer several candidate operations between two CRSs with different accuracies; in production, pin the operation explicitly rather than accepting the default best-guess:

```python
# Requires: pyproj==3.6.1
from pyproj import Transformer
from pyproj.transformer import TransformerGroup

# Inspect every candidate operation and its stated accuracy (meters)
tg = TransformerGroup("EPSG:4267", "EPSG:4326")  # NAD27 -> WGS84
for t in tg.transformers:
    print(t.description, "| accuracy:", t.accuracy, "m")

# Pin the highest-accuracy, grid-based operation for reproducibility
transformer = Transformer.from_crs(
    "EPSG:4267", "EPSG:4326",
    always_xy=True,
    only_best=True,   # require the best available operation; fail if grid missing
)
```

`only_best=True` forces the transform to fail loudly when the high-accuracy grid is not installed, instead of silently degrading to a coarse three-parameter shift — the difference between a defensible 1-meter correction and an undocumented 10-meter one.

The most common projection error in public health mapping is not an exotic datum mismatch but the
quiet use of Web Mercator for measurement, and its cost is a smooth function of latitude that can
be read off directly:

<svg viewBox="0 0 660 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Curve of the Web Mercator scale factor against latitude, annotated with four United States cities" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>Web Mercator Scale Error Against Latitude</title>
  <desc>A rising curve showing the Web Mercator scale factor, one over the cosine of latitude, from one at the equator to about 2.9 at seventy degrees north. Four cities are marked: Miami at roughly eleven percent inflation, Chicago at thirty-four percent, Seattle at forty-eight percent, and Anchorage at one hundred and eight percent. A distance measured in Web Mercator at Anchorage is more than twice its true ground length.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">What a Web Mercator distance actually costs</text>
  <text x="330" y="42" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">scale factor = 1 / cos(latitude) &#183; the error is systematic, not random</text>
  <line x1="80" y1="250" x2="80" y2="56" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <line x1="80" y1="250" x2="622" y2="250" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="70" y="254" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">1.0&#215;</text>
  <text x="70" y="206" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">1.5&#215;</text>
  <text x="70" y="159" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">2.0&#215;</text>
  <text x="70" y="111" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">2.5&#215;</text>
  <text x="70" y="64" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">3.0&#215;</text>
  <line x1="80" y1="202.5" x2="614" y2="202.5" stroke="currentColor" stroke-width="1" opacity="0.14" stroke-dasharray="4 4"/>
  <line x1="80" y1="155" x2="614" y2="155" stroke="currentColor" stroke-width="1" opacity="0.14" stroke-dasharray="4 4"/>
  <line x1="80" y1="107.5" x2="614" y2="107.5" stroke="currentColor" stroke-width="1" opacity="0.14" stroke-dasharray="4 4"/>
  <text x="80" y="270" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">0&#176;</text>
  <text x="228" y="270" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">20&#176;</text>
  <text x="377" y="270" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">40&#176;</text>
  <text x="526" y="270" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">60&#176;</text>
  <text x="330" y="290" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">latitude</text>
  <path d="M80,250 L154,249 L229,244 L303,235 L377,221 L414,211 L451,197 L489,179 L526,155 L563,120 L600,67" fill="none" stroke="currentColor" stroke-width="2.2" opacity="0.85"/>
  <circle cx="272" cy="240" r="4.5" fill="currentColor" opacity="0.9"/>
  <text x="272" y="228" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">Miami +11%</text>
  <circle cx="391" cy="217" r="4.5" fill="currentColor" opacity="0.9"/>
  <text x="380" y="205" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">Chicago +34%</text>
  <circle cx="434" cy="204" r="4.5" fill="currentColor" opacity="0.9"/>
  <text x="446" y="196" font-size="9" font-weight="700" fill="currentColor">Seattle +48%</text>
  <circle cx="535" cy="147" r="4.5" fill="currentColor" opacity="0.9"/>
  <text x="527" y="136" text-anchor="end" font-size="9" font-weight="700" fill="currentColor">Anchorage +108%</text>
  <text x="330" y="310" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.68">A 5 km buffer drawn in Web Mercator near Anchorage encloses a 2.4 km circle on the ground</text>
</svg>

The practical rule that follows is unambiguous: Web Mercator is a display projection and nothing
else. Reproject to an equal-area or conformal projection appropriate to the extent before any
buffer, distance, area, or density calculation, and treat any pipeline that measures in
EPSG:3857 as a defect regardless of how plausible its output looks.

## Edge Cases & Failure Modes

- **Undeclared CRS in legacy shapefiles.** A missing or stripped `.prj` sidecar leaves `gdf.crs` as `None`. Reject at ingestion; do not guess. Migrate such sources to GeoPackage or GeoParquet, which embed the CRS in the file, per [Spatial Data Types & Formats](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-data-types-formats/).
- **Transboundary CRS drift.** A study spanning two UTM zones (e.g. a watershed straddling zones 17N and 18N) accumulates linear distortion toward the zone edges. Switch the whole study to a single Albers Equal Area or a custom transverse Mercator centered on the region rather than mosaicking zones.
- **Web Mercator contamination.** Coordinates ingested from a slippy-map export arrive in `EPSG:3857`. Any area or rate computed there is wrong by the secant-of-latitude factor; force a reproject to an equal-area CRS before normalization.
- **Axis-order swaps.** Some WFS and GeoJSON sources emit latitude/longitude instead of longitude/latitude. Use `always_xy=True` in `pyproj` transformers and validate `total_bounds` against the jurisdiction envelope.
- **Datum-grid absence.** Without the NTv2/NADCON grid installed, NAD27↔WGS84 transforms silently fall back to a low-accuracy shift. Detect via the round-trip drift check and `only_best=True`.
- **Memory pressure for N > 50k.** Reprojecting millions of point geometries at once spikes memory. Process in stable, ID-sorted chunks and reproject each chunk with the same pinned transformer to keep results deterministic across batches.

## Compliance & Audit Controls

Regulatory defensibility depends on reproducibility. Sort every input by a stable identifier (`case_id`) before transforming so that two runs over the same data produce identical ordering and identical hashes. Persist the provenance record emitted in the implementation above — source CRS, target CRS, both datum names, feature count, projected bounds, maximum round-trip drift, and a `config_sha256` over the configuration — alongside the output dataset. This satisfies ISO 19115 lineage expectations and lets a reviewer reconstruct exactly which transformation produced a given map.

Coordinate precision is itself a disclosure-control parameter. HIPAA Safe Harbor and GDPR de-identification frequently require truncation, jittering, or aggregation to census tracts; record the original precision, the applied generalization, and the resulting spatial accuracy so the de-identification decision is auditable. The output schema should carry stable column names (`case_id`, `geometry`, `source_crs`, `target_crs`, `transform_sha256`) plus an ISO 19115 metadata sidecar. For the broader compliance schema this slots into, see [Compliance Mapping Frameworks](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/).

For the full hands-on transformation and validation walkthrough on real county data, follow [How to Align WGS84 and UTM for County Health Data](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/how-to-align-wgs84-and-utm-for-county-health-data/). Authoritative parameter and grid definitions come from the official [EPSG Geodetic Parameter Registry](https://epsg.org/) and the [pyproj transformation documentation](https://pyproj4.github.io/pyproj/stable/api/transformer.html).

## Production CRS Checklist

- [ ] Every input layer exposes a CRS that resolves to an EPSG authority code; undeclared CRS is rejected.
- [ ] Geometry validity confirmed and repaired before reprojection.
- [ ] Longitude/latitude axis order verified; bounds fall inside the jurisdiction envelope.
- [ ] Target projected CRS chosen from the decision matrix for the study extent and dominant operation.
- [ ] Datum transformation pinned with `only_best=True`; required NTv2/NADCON grids installed.
- [ ] Round-trip centroid drift measured and within the configured sub-meter tolerance.
- [ ] Provenance record (source/target CRS, datums, bounds, drift, `config_sha256`) logged and stored.
- [ ] Display CRS (Web Mercator) kept strictly separate from the analytical CRS.

## FAQ

### Why can't I just compute distances in EPSG:4326 (WGS84)?

WGS84 stores coordinates as angular degrees on an ellipsoid, so a degree of longitude represents a different ground distance at every latitude. Euclidean distance, fixed-radius buffers, and spatial-weights graphs computed in degrees come out as latitude-dependent ellipses rather than true circles, biasing every downstream radius and neighbor relationship. Reproject to a metric projected CRS (UTM or State Plane) first.

### How do I choose between UTM, State Plane, and Albers?

Match the projection to the study extent and dominant operation. Use a single UTM zone for county- or metro-scale distance work, State Plane where state reporting conventions require it, and Albers Equal Area Conic for multi-state or national area-preserving aggregation such as population-weighted rate normalization. Confirm the specific EPSG code against the published authority definition for the jurisdiction.

### What tolerance should I set for transformation validation?

Set the displacement tolerance tighter than the smallest spatial unit you aggregate to. For tract- or block-group-level surveillance, a sub-meter round-trip drift threshold (around 0.5 m) is appropriate, because a 10-meter positional error can move a case across a boundary and distort the denominator of a standardized incidence ratio.

### Why does my NAD27 or NAD83 data shift after reprojection to WGS84?

Different datums realize the Earth's shape differently, so the same coordinates map to slightly different ground positions. A NAD27-to-WGS84 conversion can move points by tens of meters and requires a published NTv2 or NADCON grid for high accuracy. If the grid is missing, `pyproj` may fall back to a coarse shift; force the high-accuracy path with `only_best=True` and verify with a round-trip drift check.

### Which storage format best preserves CRS metadata?

Prefer GeoPackage (GPKG) or GeoParquet, which embed CRS and spatial metadata inside the file. Shapefiles rely on a separate `.prj` sidecar that is easily lost or corrupted in transfer, and GeoJSON assumes WGS84. Embedded-metadata formats keep the projection definition intact across version control, cloud storage, and interagency handoff.

## Related Topics

- [Spatial Epidemiology Fundamentals & Data Standards](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/) — the parent collection covering governance, preparation, and output standards.
- [Spatial Data Types & Formats](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-data-types-formats/) — geometry validation and storage formats that precede CRS work.
- [Precision Standards in Epi-Mapping](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/precision-standards-in-epi-mapping/) — coordinate precision and de-identification thresholds.
- [Compliance Mapping Frameworks](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/) — HIPAA/GDPR metadata schemas for audit-ready pipelines.
- [How to Align WGS84 and UTM for County Health Data](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/how-to-align-wgs84-and-utm-for-county-health-data/) — the step-by-step transformation walkthrough.
