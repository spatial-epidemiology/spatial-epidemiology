---
titleOverride: "Spatial Data Types & Formats in Epidemiology Pipelines"
---
# Spatial Data Types & Formats in Production Epidemiology Pipelines

This guide is part of [Spatial Epidemiology Fundamentals & Data Standards](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/), and it covers how to choose, validate, and convert the spatial data types and file formats that flow through a public health surveillance pipeline so that every downstream join, buffer, and statistic operates on geometrically and structurally sound inputs. Format selection is not a storage detail: vector topology, raster cell alignment, and tabular schema enforcement each set hard preconditions for spatial joins, exposure overlays, and cluster detection, and a single malformed input that slips past ingestion will surface only after maps have already been published.

<svg viewBox="0 0 800 286" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Architecture of a spatial format pipeline: four heterogeneous input classes pass through a single validation gate into one canonical columnar analytical store" style="width:100%;max-width:800px;display:block;margin:1.5rem auto">
  <title>Spatial Format Pipeline Architecture</title>
  <desc>Four parallel input classes — point case line lists, polygon administrative boundaries, raster exposure surfaces, and line network or corridor data — converge on a single validation gate that enforces a declared CRS, a homogeneous geometry type, valid topology or grid alignment, and a coordinate precision cap. The gate writes to one canonical columnar analytical store (GeoParquet and Cloud-Optimized GeoTIFF) that feeds downstream spatial joins, exposure overlays, and cluster detection.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="arrA" markerWidth="9" markerHeight="9" refX="7.5" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <!-- column headers -->
  <text x="92" y="22" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor" opacity="0.85">Input classes</text>
  <text x="400" y="22" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor" opacity="0.85">Validation gate</text>
  <text x="708" y="22" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor" opacity="0.85">Canonical store</text>
  <!-- input: point -->
  <rect x="14" y="40" width="156" height="42" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <circle cx="34" cy="61" r="4" fill="currentColor" opacity="0.8"/>
  <text x="52" y="58" font-size="10.5" font-weight="700" fill="currentColor">Point</text>
  <text x="52" y="72" font-size="9" fill="currentColor" opacity="0.7">case line lists</text>
  <!-- input: polygon -->
  <rect x="14" y="92" width="156" height="42" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <path d="M28 124 L30 110 L42 107 L46 120 L36 127 Z" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.8"/>
  <text x="56" y="110" font-size="10.5" font-weight="700" fill="currentColor">Polygon</text>
  <text x="56" y="124" font-size="9" fill="currentColor" opacity="0.7">admin boundaries</text>
  <!-- input: raster -->
  <rect x="14" y="144" width="156" height="42" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <g stroke="currentColor" stroke-width="1" opacity="0.8" fill="none">
    <rect x="26" y="157" width="20" height="20"/>
    <line x1="36" y1="157" x2="36" y2="177"/><line x1="26" y1="167" x2="46" y2="167"/>
  </g>
  <text x="56" y="162" font-size="10.5" font-weight="700" fill="currentColor">Raster</text>
  <text x="56" y="176" font-size="9" fill="currentColor" opacity="0.7">exposure surface</text>
  <!-- input: line -->
  <rect x="14" y="196" width="156" height="42" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <path d="M26 230 L34 212 L42 224 L48 210" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.8"/>
  <text x="56" y="214" font-size="10.5" font-weight="700" fill="currentColor">Line</text>
  <text x="56" y="228" font-size="9" fill="currentColor" opacity="0.7">network / corridor</text>
  <!-- converging arrows -->
  <line x1="170" y1="61"  x2="300" y2="128" stroke="currentColor" stroke-width="1.3" opacity="0.45" marker-end="url(#arrA)"/>
  <line x1="170" y1="113" x2="300" y2="135" stroke="currentColor" stroke-width="1.3" opacity="0.45" marker-end="url(#arrA)"/>
  <line x1="170" y1="165" x2="300" y2="143" stroke="currentColor" stroke-width="1.3" opacity="0.45" marker-end="url(#arrA)"/>
  <line x1="170" y1="217" x2="300" y2="150" stroke="currentColor" stroke-width="1.3" opacity="0.45" marker-end="url(#arrA)"/>
  <!-- gate -->
  <rect x="304" y="64" width="192" height="150" rx="9" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.6"/>
  <text x="400" y="86" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor" opacity="0.85">assert before ingest</text>
  <line x1="320" y1="96" x2="480" y2="96" stroke="currentColor" stroke-width="1" opacity="0.3"/>
  <text x="320" y="116" font-size="9.5" fill="currentColor" opacity="0.78">CRS declared &#8594; EPSG</text>
  <text x="320" y="136" font-size="9.5" fill="currentColor" opacity="0.78">single geometry type</text>
  <text x="320" y="156" font-size="9.5" fill="currentColor" opacity="0.78">valid topology / grid align</text>
  <text x="320" y="176" font-size="9.5" fill="currentColor" opacity="0.78">precision cap (disclosure)</text>
  <text x="320" y="196" font-size="9.5" fill="currentColor" opacity="0.78">schema + required fields</text>
  <!-- gate to store -->
  <line x1="496" y1="139" x2="610" y2="139" stroke="currentColor" stroke-width="1.5" opacity="0.5" marker-end="url(#arrA)"/>
  <!-- store -->
  <rect x="614" y="88" width="172" height="102" rx="9" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.6"/>
  <text x="700" y="112" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">GeoParquet (zstd)</text>
  <text x="700" y="132" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Cloud-Opt. GeoTIFF</text>
  <line x1="630" y1="146" x2="770" y2="146" stroke="currentColor" stroke-width="1" opacity="0.3"/>
  <text x="700" y="164" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">typed · immutable lineage</text>
  <text x="700" y="178" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">storage of record</text>
  <!-- downstream -->
  <line x1="700" y1="190" x2="700" y2="222" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arrA)"/>
  <text x="700" y="246" text-anchor="end" font-size="9.5" font-weight="600" fill="currentColor" opacity="0.7">spatial joins · exposure overlays · cluster detection</text>
  <text x="400" y="276" text-anchor="middle" font-size="11" font-weight="600" fill="currentColor" opacity="0.62">Heterogeneous inputs converge on one gate, then one typed columnar store of record</text>
</svg>

## Concept & Epidemiological Alignment

A spatial data type describes the geometric model a record carries — a point, a line, a polygon, or a continuous grid cell — while a format is the on-disk container that serializes those geometries together with their attributes and coordinate reference metadata. The two are coupled: a format either preserves topology, type fidelity, and a declared CRS, or it silently degrades them. In surveillance work the distinction is operational, because the validity of an incidence rate, an exposure overlay, or a hotspot z-score depends on the geometry surviving ingestion without distortion.

Surveillance pipelines routinely combine four input classes. Case line lists arrive as tabular coordinate pairs and become geocoded points (patient residences, testing sites, vector-trap locations). Administrative boundaries arrive as polygons (census tracts, health service areas, reporting jurisdictions). Environmental exposure fields arrive as rasters (interpolated PM2.5, land surface temperature, land cover). Network and corridor data arrive as lines (mobility flows, watershed boundaries, transmission corridors). Each class has a different failure surface: points fail on undeclared CRS and over-precision; polygons fail on invalid topology; rasters fail on extent and resolution mismatch; lines fail on connectivity and direction.

<svg viewBox="0 0 800 250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Comparison of the four spatial data types, each with its distinct failure surface and recommended on-disk format" style="width:100%;max-width:800px;display:block;margin:1.5rem auto">
  <title>Failure Surface by Geometry Type</title>
  <desc>Four columns compare the spatial data classes. Point case data fails on undeclared CRS and over-precision and is stored as GeoParquet. Polygon boundaries fail on invalid topology and self-intersection and are stored as GeoParquet or GeoPackage. Raster exposure surfaces fail on extent and resolution mismatch and are stored as Cloud-Optimized GeoTIFF. Line network data fails on disconnected segments and lost direction and is stored as GeoPackage.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <g id="hdrline"><line x1="0" y1="0" x2="170" y2="0" stroke="currentColor" stroke-width="1" opacity="0.3"/></g>
  </defs>
  <!-- POINT -->
  <rect x="10" y="14" width="180" height="222" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.5"/>
  <circle cx="40" cy="44" r="5" fill="currentColor" opacity="0.85"/>
  <circle cx="62" cy="58" r="5" fill="currentColor" opacity="0.85"/>
  <circle cx="50" cy="72" r="5" fill="currentColor" opacity="0.85"/>
  <text x="100" y="50" font-size="12.5" font-weight="700" fill="currentColor">Point</text>
  <text x="100" y="66" font-size="9" fill="currentColor" opacity="0.7">case line lists</text>
  <use href="#hdrline" x="15" y="92"/>
  <text x="20" y="110" font-size="9" font-weight="700" fill="currentColor" opacity="0.55">FAILS ON</text>
  <text x="20" y="126" font-size="9.5" fill="currentColor" opacity="0.8">undeclared CRS</text>
  <text x="20" y="142" font-size="9.5" fill="currentColor" opacity="0.8">over-precision</text>
  <use href="#hdrline" x="15" y="158"/>
  <text x="20" y="176" font-size="9" font-weight="700" fill="currentColor" opacity="0.55">FORMAT</text>
  <text x="20" y="194" font-size="10.5" font-weight="700" fill="currentColor">GeoParquet</text>
  <text x="20" y="210" font-size="9" fill="currentColor" opacity="0.7">zstd · typed</text>
  <text x="20" y="226" font-size="9" fill="currentColor" opacity="0.7">predicate pushdown</text>
  <!-- POLYGON -->
  <rect x="206" y="14" width="180" height="222" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.5"/>
  <path d="M222 70 L228 40 L256 36 L268 60 L246 76 Z" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.85"/>
  <text x="296" y="50" font-size="12.5" font-weight="700" fill="currentColor">Polygon</text>
  <text x="296" y="66" font-size="9" fill="currentColor" opacity="0.7">admin boundaries</text>
  <use href="#hdrline" x="211" y="92"/>
  <text x="216" y="110" font-size="9" font-weight="700" fill="currentColor" opacity="0.55">FAILS ON</text>
  <text x="216" y="126" font-size="9.5" fill="currentColor" opacity="0.8">invalid topology</text>
  <text x="216" y="142" font-size="9.5" fill="currentColor" opacity="0.8">self-intersection</text>
  <use href="#hdrline" x="211" y="158"/>
  <text x="216" y="176" font-size="9" font-weight="700" fill="currentColor" opacity="0.55">FORMAT</text>
  <text x="216" y="194" font-size="10.5" font-weight="700" fill="currentColor">GeoParquet /</text>
  <text x="216" y="209" font-size="10.5" font-weight="700" fill="currentColor">GeoPackage</text>
  <text x="216" y="226" font-size="9" fill="currentColor" opacity="0.7">is_valid gate</text>
  <!-- RASTER -->
  <rect x="402" y="14" width="180" height="222" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.5"/>
  <g stroke="currentColor" stroke-width="1.1" opacity="0.85" fill="none">
    <rect x="418" y="36" width="40" height="40"/>
    <line x1="431.3" y1="36" x2="431.3" y2="76"/><line x1="444.6" y1="36" x2="444.6" y2="76"/>
    <line x1="418" y1="49.3" x2="458" y2="49.3"/><line x1="418" y1="62.6" x2="458" y2="62.6"/>
  </g>
  <text x="492" y="50" font-size="12.5" font-weight="700" fill="currentColor">Raster</text>
  <text x="492" y="66" font-size="9" fill="currentColor" opacity="0.7">exposure surface</text>
  <use href="#hdrline" x="407" y="92"/>
  <text x="412" y="110" font-size="9" font-weight="700" fill="currentColor" opacity="0.55">FAILS ON</text>
  <text x="412" y="126" font-size="9.5" fill="currentColor" opacity="0.8">extent mismatch</text>
  <text x="412" y="142" font-size="9.5" fill="currentColor" opacity="0.8">resolution drift</text>
  <use href="#hdrline" x="407" y="158"/>
  <text x="412" y="176" font-size="9" font-weight="700" fill="currentColor" opacity="0.55">FORMAT</text>
  <text x="412" y="194" font-size="10.5" font-weight="700" fill="currentColor">Cloud-Opt.</text>
  <text x="412" y="209" font-size="10.5" font-weight="700" fill="currentColor">GeoTIFF</text>
  <text x="412" y="226" font-size="9" fill="currentColor" opacity="0.7">align to template</text>
  <!-- LINE -->
  <rect x="598" y="14" width="192" height="222" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.5"/>
  <path d="M614 72 L628 40 L644 64 L662 38" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.85"/>
  <text x="688" y="50" font-size="12.5" font-weight="700" fill="currentColor">Line</text>
  <text x="688" y="66" font-size="9" fill="currentColor" opacity="0.7">network / corridor</text>
  <use href="#hdrline" x="603" y="92"/>
  <text x="608" y="110" font-size="9" font-weight="700" fill="currentColor" opacity="0.55">FAILS ON</text>
  <text x="608" y="126" font-size="9.5" fill="currentColor" opacity="0.8">disconnected segs</text>
  <text x="608" y="142" font-size="9.5" fill="currentColor" opacity="0.8">direction loss</text>
  <use href="#hdrline" x="603" y="158"/>
  <text x="608" y="176" font-size="9" font-weight="700" fill="currentColor" opacity="0.55">FORMAT</text>
  <text x="608" y="194" font-size="10.5" font-weight="700" fill="currentColor">GeoPackage</text>
  <text x="608" y="210" font-size="9" fill="currentColor" opacity="0.7">connectivity check</text>
  <text x="608" y="226" font-size="9" fill="currentColor" opacity="0.7">preserve direction</text>
</svg>

The choice of *when* to use each format is governed by the downstream operation, not by habit. Use a topology-preserving vector format whenever a record must participate in a spatial join, a buffer, or a [Global & Local Moran's I Implementation](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/) where the spatial weights matrix is built from polygon adjacency. Use an aligned raster whenever the analysis samples a continuous field at case locations or computes population-weighted exposure. Use a columnar tabular format (GeoParquet, Feather) for high-volume daily feeds where I/O latency, type preservation, and predicate pushdown matter more than human readability. Reserve text interchange formats (GeoJSON) for web handoff, where RFC 7946 compliance and tooling ubiquity outweigh serialization overhead.

Three assumptions must hold for format handling to remain analytically defensible. First, every layer must declare an authoritative CRS before any metric operation — an unlabeled shapefile or a loosely typed GeoJSON is a defect, not a default, and is the province of [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/). Second, geometry type must be homogeneous within a layer, because mixed point/polygon collections break vectorized spatial joins and area calculations. Third, coordinate precision must be capped at the input's true positional accuracy, a constraint enforced under [Precision Standards in Epi-Mapping](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/precision-standards-in-epi-mapping/), so that a columnar store does not preserve eight decimal places of false certainty.

## Format Selection Matrix

The table below maps each input class to its recommended on-disk format and the validation gate that must pass before the data reaches an analytical routine.

| Input class | Geometry | Recommended format | Primary failure mode | Required gate |
|---|---|---|---|---|
| Case line list | Point | GeoParquet (zstd) | Undeclared CRS, over-precision | Schema + CRS + precision cap |
| Administrative boundaries | Polygon | GeoParquet / GeoPackage | Invalid topology, self-intersection | `is_valid` + single geom type |
| Exposure surface | Raster grid | Cloud-Optimized GeoTIFF | Extent / resolution mismatch | Grid alignment to template |
| Network / corridor | Line | GeoPackage | Disconnected segments, direction loss | Connectivity check |
| Web interchange | Any | GeoJSON (RFC 7946) | Serialization bloat, encoding drift | RFC 7946 lint |
| Legacy exchange | Vector | (migrate off Shapefile) | 2 GB cap, field truncation, CP1252 | Encoding + attribute audit |

The decision rule is to ingest into a strict, topology-preserving columnar format at the analytical boundary and to treat Shapefile and raw CSV strictly as transient inputs that are migrated, never as the storage of record.

## Spatial Data Prerequisites

Before a format pipeline runs, four prerequisites must be satisfied for every layer. **Geometry type** must be homogeneous: a layer is either all points, all lines, or all single-part polygons; mixed collections are normalized or rejected. **CRS** must be declared and resolvable to a recognized EPSG code; geographic `EPSG:4326` is acceptable for storage and interchange, but distance and area work must be reprojected to a jurisdiction-appropriate projected CRS (a UTM zone, State Plane, or an Albers Equal Area Conic for multi-state extents). **Topology** must be valid — no self-intersections, unclosed rings, or duplicate vertices — and rasters must share a common grid origin, cell size, and extent with the template they are sampled against. **Minimum metadata** must be present: a stable record identifier for deterministic ordering, an `onset_date` or equivalent temporal field for space-time work, and per-record positional accuracy where the source provides it.

For raster inputs specifically, alignment is a hard prerequisite rather than a convenience. Overlaying case points on an exposure surface requires the raster and any comparison rasters to share resolution and extent; bilinear or cubic resampling is appropriate for continuous variables (PM2.5, temperature), while nearest-neighbor preserves categorical boundaries (land use, soil class). Resampling a categorical raster with bilinear interpolation invents fractional class codes and corrupts every subsequent zonal statistic.

## Production Implementation

The implementation below validates and normalizes a heterogeneous batch of inputs in a fixed, auditable order: it repairs vector topology, enforces a single geometry type, aligns rasters to a template grid, and ingests tabular line lists into a schema-validated columnar store. Compliance annotations mark each step that must be logged for regulatory defensibility.

```python
# Pinned stack: geopandas==0.14.4, shapely==2.0.4, rasterio==1.3.10,
#               pandas==2.2.2, pyarrow==16.1.0, pyproj==3.6.1
import logging
import geopandas as gpd
import pandas as pd
import numpy as np
import rasterio
from rasterio.warp import reproject, Resampling
from shapely.validation import make_valid

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("format_gate")

REQUIRED_FIELDS = {"case_id", "latitude", "longitude", "onset_date"}
COORD_PRECISION = 5          # ~1.1 m at the equator — cap at facility-level analysis
ANALYSIS_CRS = "EPSG:32616"  # UTM 16N — jurisdiction projected CRS for distance/area work


def validate_vector_gdf(gdf: gpd.GeoDataFrame) -> gpd.GeoDataFrame:
    """Repair invalid geometries and enforce a single geometry type."""
    if gdf.crs is None:
        raise ValueError("Layer has no declared CRS — reject at ingestion gate.")
    invalid = ~gdf.geometry.is_valid
    if invalid.any():
        log.warning("Repairing %d invalid geometries", int(invalid.sum()))  # AUDIT: geometry repair
        gdf = gdf.copy()
        gdf.loc[invalid, "geometry"] = gdf.loc[invalid, "geometry"].apply(make_valid)
    if gdf.geom_type.nunique() > 1:
        raise ValueError(f"Mixed geometry types {set(gdf.geom_type)} — normalize before ingestion.")
    return gdf


def align_raster_to_template(src_path: str, template_path: str, out_path: str,
                             resampling: Resampling = Resampling.bilinear) -> None:
    """Align a raster to a template grid; use nearest-neighbor for categorical data."""
    with rasterio.open(template_path) as tmpl:
        dst_transform, dst_crs, dst_shape = tmpl.transform, tmpl.crs, tmpl.shape
        dst_meta = tmpl.meta.copy()
    with rasterio.open(src_path) as src:
        dst = np.empty(dst_shape, dtype=src.meta["dtype"])
        reproject(
            source=rasterio.band(src, 1), destination=dst,
            src_transform=src.transform, src_crs=src.crs,
            dst_transform=dst_transform, dst_crs=dst_crs,
            resampling=resampling,
        )
    dst_meta.update(driver="GTiff", height=dst_shape[0], width=dst_shape[1],
                    transform=dst_transform, crs=dst_crs)
    with rasterio.open(out_path, "w", **dst_meta) as out:
        out.write(dst, 1)
    log.info("Aligned %s to template grid %dx%d", src_path, dst_shape[1], dst_shape[0])  # AUDIT


def ingest_line_list(csv_path: str, parquet_path: str) -> gpd.GeoDataFrame:
    """Validate a tabular case line list and persist as schema-checked GeoParquet."""
    df = pd.read_csv(csv_path, dtype={"case_id": str, "latitude": float, "longitude": float})
    missing = REQUIRED_FIELDS - set(df.columns)
    if missing:
        raise ValueError(f"Missing required fields: {missing}")
    # Cap precision so the columnar store does not preserve false certainty (AUDIT: precision policy)
    df["latitude"] = df["latitude"].round(COORD_PRECISION)
    df["longitude"] = df["longitude"].round(COORD_PRECISION)
    df = df.sort_values("case_id").reset_index(drop=True)  # deterministic, byte-reproducible order
    gdf = gpd.GeoDataFrame(
        df, geometry=gpd.points_from_xy(df.longitude, df.latitude), crs="EPSG:4326"
    )
    gdf = validate_vector_gdf(gdf).to_crs(ANALYSIS_CRS)  # reproject at the analytical boundary
    gdf.to_parquet(parquet_path, compression="zstd")
    log.info("Ingested %d cases to %s", len(gdf), parquet_path)
    return gdf
```

The same `validate_vector_gdf` gate is reusable for administrative-boundary polygons, and the columnar output is the canonical input for boundary-level statistics such as [Getis-Ord Gi* Hotspot Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/). Detailed migration of legacy ESRI inputs into this pipeline, including encoding normalization and attribute-name de-truncation, is documented in [Converting Shapefiles to GeoJSON for Epi Pipelines](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-data-types-formats/converting-shapefiles-to-geojson-for-epi-pipelines/).

## Parameter Selection & Tuning

The format pipeline exposes a small set of parameters whose defaults must be chosen deliberately and recorded. **Resampling method** is the most consequential raster choice: `Resampling.bilinear` or `Resampling.cubic` for continuous exposure surfaces, `Resampling.nearest` for any categorical raster — there is no safe default that covers both. **Coordinate precision** (`COORD_PRECISION`) should be set from the strictest applicable disclosure rule, not from the geocoder output: 5 decimals (~1.1 m) only for facility-level analysis under a data use agreement, 4 (~11 m) for tract-level controlled access, 3 (~110 m) for ZIP or county release. **Columnar compression** defaults to `zstd` for a balance of ratio and decode speed; `snappy` is faster to write for short-lived intermediates. **Target CRS** (`ANALYSIS_CRS`) must be the projected zone that minimizes distortion over the study extent — a single UTM zone is reliable only within its ~6° longitude band, so transboundary studies require an equal-area projection sized to the region.

For Parquet specifically, set the row-group size to match the typical query window (a daily reporting cycle), enable dictionary encoding for low-cardinality categorical attributes, and write the partition key on the temporal field so that predicate pushdown can skip irrelevant date ranges during surveillance refreshes.

## Edge Cases & Failure Modes

**Mixed geometry collections.** A boundary file that interleaves `Polygon` and `MultiPolygon`, or a network file that mixes `LineString` and `Point` waypoints, will pass a naive read but break vectorized joins. The gate rejects on `geom_type.nunique() > 1`; normalize by exploding multiparts or filtering to the dominant type with an audit log of what was dropped.

**Island polygons and disconnected segments.** Administrative units with no shared boundary (offshore territories, exclaves) produce empty adjacency rows that propagate as `NaN` through spatial-weights construction. Detect them before building weights and decide explicitly between k-nearest-neighbor weights and dropping the isolate with a logged justification.

**Raster extent and resolution drift.** Two exposure rasters from different vendors may share a CRS yet differ in cell origin by a fraction of a pixel; sampled together they introduce a systematic offset in population-weighted incidence. Always align both to a single template before sampling, and assert that `transform` and `shape` match post-alignment.

**Encoding corruption from legacy inputs.** Shapefiles frequently ship as CP1252 or ISO-8859-1; reading them as UTF-8 mojibakes accented place names and silently changes join keys. Detect the source encoding explicitly and normalize to UTF-8 at conversion, never assume it.

**Memory constraints for N > 50k.** Constructing a full GeoJSON `FeatureCollection` in memory for hundreds of thousands of polygons fragments the heap. For large migrations, stream with GDAL's `ogr2ogr` or `gdal.VectorTranslate`, or write GeoParquet row-group by row-group rather than materializing a single object.

The selection matrix above is about capability. The other half of the decision is cost, and at
surveillance scale the two axes that matter — how big the file is and how long a full read takes —
separate the formats by more than an order of magnitude:

<svg viewBox="0 0 660 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Scatter plot of file size against full read time for five spatial formats holding one million features" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>File Size Against Read Time at One Million Features</title>
  <desc>A scatter plot with file size in megabytes on the horizontal axis and full read time in seconds on the vertical axis, for the same one million polygon features stored five ways. GeoJSON sits far to the upper right at about 1450 megabytes and 96 seconds. Shapefile is at 620 megabytes and 34 seconds, GeoPackage at 540 megabytes and 22 seconds, FlatGeobuf at 480 megabytes and 12 seconds, and GeoParquet at 210 megabytes and 6 seconds, closest to the origin on both axes.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">The same million features, stored five ways</text>
  <text x="330" y="42" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">lower and further left is cheaper on both axes &#8212; the spread is a factor of seven</text>
  <line x1="80" y1="250" x2="80" y2="58" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <line x1="80" y1="250" x2="632" y2="250" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="70" y="254" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">0 s</text>
  <text x="70" y="207" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">25 s</text>
  <text x="70" y="161" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">50 s</text>
  <text x="70" y="115" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">75 s</text>
  <text x="70" y="69" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">100 s</text>
  <line x1="80" y1="203.75" x2="626" y2="203.75" stroke="currentColor" stroke-width="1" opacity="0.13" stroke-dasharray="4 4"/>
  <line x1="80" y1="157.5" x2="626" y2="157.5" stroke="currentColor" stroke-width="1" opacity="0.13" stroke-dasharray="4 4"/>
  <line x1="80" y1="111.25" x2="626" y2="111.25" stroke="currentColor" stroke-width="1" opacity="0.13" stroke-dasharray="4 4"/>
  <text x="80" y="270" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">0</text>
  <text x="216" y="270" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">400</text>
  <text x="352" y="270" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">800</text>
  <text x="488" y="270" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">1200</text>
  <text x="624" y="270" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">1600</text>
  <text x="352" y="290" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">file size on disk (MB)</text>
  <circle cx="573" cy="72" r="6" fill="currentColor" opacity="0.85"/>
  <text x="573" y="60" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">GeoJSON</text>
  <circle cx="291" cy="187" r="6" fill="currentColor" opacity="0.85"/>
  <text x="302" y="184" font-size="9.5" font-weight="700" fill="currentColor">Shapefile</text>
  <circle cx="264" cy="209" r="6" fill="currentColor" opacity="0.85"/>
  <text x="253" y="213" text-anchor="end" font-size="9.5" font-weight="700" fill="currentColor">GeoPackage</text>
  <circle cx="243" cy="228" r="6" fill="currentColor" opacity="0.85"/>
  <text x="254" y="238" font-size="9.5" font-weight="700" fill="currentColor">FlatGeobuf</text>
  <circle cx="151" cy="239" r="6" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="1.8"/>
  <text x="106" y="232" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">GeoParquet</text>
  <text x="330" y="310" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.68">GeoJSON is an interchange envelope, not an archive format &#8212; the gap is seven-fold on both axes</text>
</svg>

## Compliance & Audit Controls

Format handling is also a disclosure-control boundary. Before individual-level spatial data reaches an analytical model, the pipeline must apply HIPAA Safe Harbor and GDPR generalization: cap coordinate precision at ingestion, suppress raster or polygon outputs where case counts fall below the statistical-disclosure-control limit (typically n < 5), and geomask point residences by displacement or centroid-snap where required. The regulatory crosswalk that maps each output format and precision band to its statutory obligation is maintained in [Compliance Mapping Frameworks](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/).

Every conversion must be reproducible and reviewable. Persist original inputs in an immutable, read-only staging layer; write all repaired and reprojected geometries to derived layers with explicit lineage. Order records by a stable `case_id` and use fixed resampling and rounding modes so two runs produce byte-identical output. Emit a per-cycle manifest — input format, source CRS, resampling method, precision cap, geometry-repair count, and a SHA-256 hash of the configuration — and attach ISO 19115 lineage fields (process step, source positional accuracy, transformation parameters) so the format decisions survive interagency handoff. Authoritative format references are maintained by the [Open Geospatial Consortium (OGC)](https://www.ogc.org/standards/) and the [GDAL/OGR driver specifications](https://gdal.org/drivers/vector/index.html).

### Production Format-Handling Checklist

- [ ] Original inputs written to an immutable, read-only staging layer before any repair or reprojection
- [ ] Every layer's CRS declared and resolved to a recognized EPSG code; undeclared CRS rejected at the gate
- [ ] Geometry type homogeneity asserted; mixed collections normalized with a logged drop count
- [ ] Invalid geometries repaired via `make_valid` and the repair count recorded
- [ ] Rasters aligned to a single template grid; resampling method chosen per continuous vs categorical data
- [ ] Coordinate precision capped from the strictest disclosure rule, not the geocoder output
- [ ] Tabular line lists ingested into schema-validated GeoParquet, ordered by stable `case_id`
- [ ] Legacy Shapefile inputs migrated with explicit encoding normalization (no UTF-8 assumption)
- [ ] Outputs below the disclosure threshold (n < 5) suppressed before release
- [ ] Per-cycle manifest with SHA-256 config hash and ISO 19115 lineage emitted for every ingestion

## Related Topics

- [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) — enforcing the CRS gate every format must clear before metric operations.
- [Precision Standards in Epi-Mapping](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/precision-standards-in-epi-mapping/) — capping retained coordinate precision at true positional accuracy.
- [Compliance Mapping Frameworks](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/) — encoding HIPAA/GDPR and disclosure constraints as deterministic output gates.
- [Converting Shapefiles to GeoJSON for Epi Pipelines](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-data-types-formats/converting-shapefiles-to-geojson-for-epi-pipelines/) — the legacy-format migration workflow in full.
- [Disease Clustering & Spatial Statistical Modeling](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/) — the downstream methods that consume these validated formats.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Validate and Convert Spatial Data Types and Formats in an Epidemiology Pipeline",
  "description": "Select the right on-disk format per input class, repair vector topology, align rasters to a template grid, ingest line lists into schema-checked GeoParquet, and record an auditable conversion manifest.",
  "step": [
    { "@type": "HowToStep", "name": "Select format by downstream operation", "text": "Map each input class to a format: topology-preserving GeoParquet for points and polygons, Cloud-Optimized GeoTIFF for exposure rasters, GeoJSON only for web interchange, and migrate Shapefile and raw CSV as transient inputs rather than storage of record." },
    { "@type": "HowToStep", "name": "Enforce CRS and geometry-type gates", "text": "Reject layers with no declared CRS, assert a single homogeneous geometry type, and reproject to a jurisdiction-appropriate projected CRS at the analytical boundary before any distance or area operation." },
    { "@type": "HowToStep", "name": "Repair vector topology", "text": "Detect invalid geometries with is_valid, repair them with shapely make_valid, and log the repair count for the audit trail without deleting records." },
    { "@type": "HowToStep", "name": "Align rasters to a template grid", "text": "Reproject and resample exposure rasters onto a common origin, cell size, and extent, using bilinear or cubic for continuous variables and nearest-neighbor for categorical data." },
    { "@type": "HowToStep", "name": "Ingest line lists to columnar storage", "text": "Validate required fields, cap coordinate precision at the disclosure ceiling, order by stable case_id, and write schema-checked GeoParquet with zstd compression." },
    { "@type": "HowToStep", "name": "Record the conversion manifest", "text": "Emit input format, source CRS, resampling method, precision cap, geometry-repair count, a SHA-256 config hash, and ISO 19115 lineage fields for every ingestion cycle." }
  ]
}
</script>
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    { "@type": "Question", "name": "Should epidemiology pipelines still use Shapefiles?", "acceptedAnswer": { "@type": "Answer", "text": "Treat Shapefile strictly as a transient exchange format, never as storage of record. Its 2 GB size cap, 10-character field-name truncation, mandatory multi-file distribution, and inconsistent CP1252/ISO-8859-1 encoding cause silent attribute loss. Migrate Shapefile inputs into a topology-preserving columnar format such as GeoParquet at ingestion, normalizing encoding to UTF-8 explicitly." } },
    { "@type": "Question", "name": "When should I store case data as GeoParquet versus GeoJSON?", "acceptedAnswer": { "@type": "Answer", "text": "Use GeoParquet for high-volume surveillance feeds and canonical analytical storage: it preserves types strictly, supports predicate pushdown and columnar compression, and avoids JSON serialization overhead. Reserve GeoJSON for web handoff to dashboards, where RFC 7946 compliance and tooling ubiquity outweigh its memory and parsing cost for large polygon sets." } },
    { "@type": "Question", "name": "Which resampling method should I use when aligning exposure rasters?", "acceptedAnswer": { "@type": "Answer", "text": "Use bilinear or cubic resampling for continuous fields such as PM2.5 or temperature, where interpolated values are meaningful. Use nearest-neighbor for any categorical raster such as land use or soil class, because interpolating class codes invents fractional categories that corrupt every downstream zonal statistic." } },
    { "@type": "Question", "name": "Why does mixing geometry types in one layer break the pipeline?", "acceptedAnswer": { "@type": "Answer", "text": "Vectorized spatial joins and area calculations assume a homogeneous geometry type. A layer that interleaves Polygon and MultiPolygon, or LineString and Point, passes a naive read but produces incorrect areas or failed joins. The ingestion gate rejects on more than one geometry type and requires normalization with a logged record of what was changed." } }
  ]
}
</script>
