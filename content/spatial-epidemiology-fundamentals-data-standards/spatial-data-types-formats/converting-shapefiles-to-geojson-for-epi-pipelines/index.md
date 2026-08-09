---
title: "Converting Shapefiles to GeoJSON for Epi Pipelines"
description: "A production-grade Python recipe for converting legacy ESRI Shapefiles to RFC 7946 GeoJSON in epidemiology pipelines: datum-verified CRS alignment, geometry repair, deterministic precision truncation, PHI-safe attribute sanitization, and an audit trail."
slug: converting-shapefiles-to-geojson-for-epi-pipelines
type: "article"
breadcrumb: "Converting Shapefiles to GeoJSON"
datePublished: 2025-03-04
dateModified: 2026-06-25
titleOverride: "Converting Shapefiles to GeoJSON for Epi Pipelines"
---
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Article",
      "headline": "Converting Shapefiles to GeoJSON for Epi Pipelines",
      "description": "A production-grade Python recipe for converting legacy ESRI Shapefiles to RFC 7946 GeoJSON in epidemiology pipelines: datum-verified CRS alignment, geometry repair, deterministic precision truncation, PHI-safe attribute sanitization, and an audit trail.",
      "datePublished": "2025-03-04",
      "dateModified": "2026-06-25",
      "author": {"@type": "Organization", "name": "Spatial Epidemiology"},
      "publisher": {"@type": "Organization", "name": "Spatial Epidemiology"},
      "mainEntityOfPage": "https://spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-data-types-formats/converting-shapefiles-to-geojson-for-epi-pipelines/"
    },
    {
      "@type": "BreadcrumbList",
      "itemListElement": [
        {"@type": "ListItem", "position": 1, "name": "Spatial Epidemiology Fundamentals & Data Standards", "item": "https://spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/"},
        {"@type": "ListItem", "position": 2, "name": "Spatial Data Types & Formats", "item": "https://spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-data-types-formats/"},
        {"@type": "ListItem", "position": 3, "name": "Converting Shapefiles to GeoJSON", "item": "https://spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-data-types-formats/converting-shapefiles-to-geojson-for-epi-pipelines/"}
      ]
    },
    {
      "@type": "HowTo",
      "name": "Convert a legacy Shapefile to privacy-safe RFC 7946 GeoJSON",
      "description": "Deterministic, audit-ready conversion of an ESRI Shapefile to GeoJSON for an epidemiology pipeline.",
      "step": [
        {"@type": "HowToStep", "name": "Verify datum and align CRS", "text": "Read the source .prj, confirm the datum, and reproject to EPSG:4326 with pyproj-backed transformation, validating coordinate bounds."},
        {"@type": "HowToStep", "name": "Repair geometry", "text": "Detect invalid geometries and apply make_valid(), then drop null and empty features before serialization."},
        {"@type": "HowToStep", "name": "Truncate coordinate precision", "text": "Round coordinates to six decimals (~0.11 m) after transformation and repair to avoid snapping artifacts."},
        {"@type": "HowToStep", "name": "Sanitize attributes", "text": "Drop or hash PHI columns, standardize field names to snake_case, and log every transformation."},
        {"@type": "HowToStep", "name": "Serialize compliant GeoJSON", "text": "Emit minified RFC 7946 GeoJSON with the bbox member stripped and write a configuration manifest for audit."}
      ]
    },
    {
      "@type": "FAQPage",
      "mainEntity": [
        {
          "@type": "Question",
          "name": "Why must CRS alignment happen before precision truncation?",
          "acceptedAnswer": {"@type": "Answer", "text": "Reprojecting after rounding propagates the rounding error through the datum transform, and rounding projected meters then reprojecting to degrees can snap vertices off their true position. Transform to EPSG:4326 first, repair geometry, then truncate to six decimals so the final precision is expressed in the target CRS."}
        },
        {
          "@type": "Question",
          "name": "Does truncating coordinates to six decimals satisfy de-identification rules?",
          "acceptedAnswer": {"@type": "Answer", "text": "Six decimals is ~0.11 m at the equator, which is finer than any de-identification threshold and still encodes a residence. Truncation controls payload size and float noise but is not a privacy control on its own; PHI suppression and aggregation must be enforced separately at the attribute and geometry level."}
        },
        {
          "@type": "Question",
          "name": "What happens to Z and M coordinates from legacy survey shapefiles?",
          "acceptedAnswer": {"@type": "Answer", "text": "RFC 7946 permits an optional altitude but most web consumers ignore it and choke on M values. Force geometries to 2D with shapely's force_2d before serialization to guarantee interoperability."}
        }
      ]
    }
  ]
}
</script>

# Converting Shapefiles to GeoJSON for Epi Pipelines

This guide is part of [Spatial Data Types & Formats](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-data-types-formats/), and it solves one narrow operational problem: turning a legacy ESRI Shapefile into RFC 7946 GeoJSON that a surveillance dashboard or web map can consume without silently corrupting geometry, drifting coordinates, or leaking protected health information (PHI).

## Problem Context & Constraints

Legacy ESRI Shapefiles persist in public health data exchanges because agency GIS workflows, state health-department portals, and federal boundary releases were standardized on the format decades ago. But modern syndromic surveillance dashboards, real-time case feeds, and interoperable web mapping stacks require strict GeoJSON. The naive export path — `ogr2ogr in.shp out.geojson` or a one-line `gpd.read_file(...).to_file(...)` — fails in this exact scenario for four compounding reasons:

- **The Shapefile carries no opinion about its target CRS.** A blind export writes whatever the source `.prj` declares. [RFC 7946](https://datatracker.ietf.org/doc/html/rfc7946) mandates WGS 84 (`EPSG:4326`) with longitude-latitude ordering; a UTM, State Plane, or custom health-district grid that survives export will render in the Gulf of Guinea, not the county it describes.
- **Legacy geometries are routinely invalid.** Self-intersecting polygons, unclosed rings, and reversed winding orders pass quietly through a default export and then break spatial joins, weights-matrix construction, and hotspot routines downstream.
- **Float noise becomes a payload and a privacy problem.** Source coordinates often carry 10–15 decimals; serialized verbatim they bloat the file and encode a household to sub-millimeter precision.
- **The attribute table ships PHI as-is.** Patient identifiers, exact addresses, and free-text clinical notes ride along in the `.dbf` unless they are explicitly dropped.

A defensible converter therefore applies each safeguard in a fixed, auditable order rather than trusting the driver's defaults. The same ordering discipline governs the broader [Spatial Epidemiology Fundamentals & Data Standards](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/) layer this page sits under.

<svg viewBox="0 0 938 182" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Six-stage shapefile to GeoJSON conversion pipeline" style="width:100%;max-width:938px;display:block;margin:1.5rem auto">
  <title>Shapefile to GeoJSON Conversion Pipeline</title>
  <desc>Six stages connected left to right: Read legacy shapefile (.shp / .prj), Verify datum and align CRS to EPSG:4326, Validate and repair geometry (make_valid), Truncate coordinates to 6 decimals, Sanitize attributes (drop PHI, snake_case), and Serialize compliant GeoJSON.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.55"/>
    </marker>
  </defs>
  <rect x="8" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="74" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Read Shapefile</text>
  <text x="74" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">.shp / .prj</text>
  <text x="74" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">legacy input</text>
  <rect x="166" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="232" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Align CRS</text>
  <text x="232" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">verify datum,</text>
  <text x="232" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">EPSG:4326</text>
  <line x1="142" y1="73" x2="164" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="324" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="390" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Repair Geometry</text>
  <text x="390" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">make_valid,</text>
  <text x="390" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">fix rings</text>
  <line x1="300" y1="73" x2="322" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="482" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="548" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Truncate Coords</text>
  <text x="548" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">6 decimals</text>
  <text x="548" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">~0.11 m</text>
  <line x1="458" y1="73" x2="480" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="640" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="706" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Sanitize Attrs</text>
  <text x="706" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">drop PHI,</text>
  <text x="706" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">snake_case</text>
  <line x1="616" y1="73" x2="638" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="798" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="864" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Serialize</text>
  <text x="864" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">compliant</text>
  <text x="864" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">GeoJSON</text>
  <line x1="774" y1="73" x2="796" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <text x="469" y="168" text-anchor="middle" font-size="11" font-weight="600" fill="currentColor" opacity="0.65">Conversion pipeline — a legacy shapefile becomes a privacy-safe, CRS-aligned GeoJSON</text>
</svg>

The stage order is load-bearing: CRS alignment must precede precision truncation (see the [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) constraints), and geometry repair must precede truncation so that rounding never re-introduces a self-intersection on an already-valid ring.

<svg viewBox="0 0 940 286" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Why the conversion order is fixed: aligning CRS and repairing geometry must both happen before coordinate truncation" style="width:100%;max-width:940px;display:block;margin:1.5rem auto">
  <title>Why the Conversion Order Cannot Be Swapped</title>
  <desc>Two ordering rules shown as correct-versus-broken pairs. Rule one: aligning CRS to EPSG:4326 before truncating coordinates keeps precision expressed in degrees, whereas truncating projected meters first then reprojecting snaps vertices off their true position. Rule two: repairing geometry before truncating keeps rings valid, whereas truncating an unrepaired ring lets rounding re-introduce a self-intersection.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="ord-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <text x="20" y="24" font-size="12.5" font-weight="700" fill="currentColor">Rule 1 — align CRS before you truncate</text>
  <g transform="translate(0,38)">
    <rect x="20" y="0" width="118" height="48" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
    <text x="79" y="22" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Align CRS</text>
    <text x="79" y="37" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">→ EPSG:4326</text>
    <line x1="138" y1="24" x2="166" y2="24" stroke="currentColor" stroke-width="1.3" opacity="0.55" marker-end="url(#ord-arr)"/>
    <rect x="168" y="0" width="118" height="48" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
    <text x="227" y="22" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Truncate</text>
    <text x="227" y="37" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">6 dp in degrees</text>
    <text x="370" y="20" font-size="11" font-weight="700" fill="currentColor">✓ precision is in the target CRS</text>
    <text x="370" y="38" font-size="9.5" fill="currentColor" opacity="0.72">~0.11 m, vertices stay on position</text>
  </g>
  <g transform="translate(0,98)">
    <rect x="20" y="0" width="118" height="48" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 4" opacity="0.5"/>
    <text x="79" y="22" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Truncate</text>
    <text x="79" y="37" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">round meters</text>
    <line x1="138" y1="24" x2="166" y2="24" stroke="currentColor" stroke-width="1.3" stroke-dasharray="5 4" opacity="0.5" marker-end="url(#ord-arr)"/>
    <rect x="168" y="0" width="118" height="48" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 4" opacity="0.5"/>
    <text x="227" y="22" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Reproject</text>
    <text x="227" y="37" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">→ degrees</text>
    <text x="370" y="20" font-size="11" font-weight="700" fill="currentColor">✗ rounding error rides the datum transform</text>
    <text x="370" y="38" font-size="9.5" fill="currentColor" opacity="0.72">vertices snap off their true location</text>
  </g>
  <line x1="20" y1="166" x2="920" y2="166" stroke="currentColor" stroke-width="1" opacity="0.2"/>
  <text x="20" y="190" font-size="12.5" font-weight="700" fill="currentColor">Rule 2 — repair geometry before you truncate</text>
  <g transform="translate(0,204)">
    <rect x="20" y="0" width="118" height="48" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
    <text x="79" y="22" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">make_valid</text>
    <text x="79" y="37" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">ring is valid</text>
    <line x1="138" y1="24" x2="166" y2="24" stroke="currentColor" stroke-width="1.3" opacity="0.55" marker-end="url(#ord-arr)"/>
    <rect x="168" y="0" width="118" height="48" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
    <text x="227" y="22" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Truncate</text>
    <text x="227" y="37" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">stays valid</text>
    <text x="370" y="20" font-size="11" font-weight="700" fill="currentColor">✓ no self-intersection re-introduced</text>
    <text x="370" y="38" font-size="9.5" fill="currentColor" opacity="0.72">downstream spatial joins hold</text>
  </g>
  <g transform="translate(0,260)">
    <text x="20" y="14" font-size="9.5" fill="currentColor" opacity="0.7">Truncating an unrepaired ring lets rounding collapse near-coincident vertices into a fresh self-intersection.</text>
  </g>
</svg>

## Prerequisites

Pin the GIS stack so the conversion is reproducible across CI runners and analyst laptops:

```text
# requirements.txt (pinned)
geopandas==1.0.1
shapely==2.0.6     # provides make_valid + force_2d
pyproj==3.6.1      # backs the datum transform
numpy==2.1.1
```

Input requirements for the converter below:

- A complete Shapefile sidecar set — `.shp`, `.shx`, `.dbf`, and crucially `.prj`. A missing `.prj` means the source CRS is undeclared and the run must abort rather than guess.
- A known list of PHI/PII column names for the source schema (for example `patient_id`, `street_address`, `dob`, `mrn`). This list is the de-identification contract and is logged with the run.
- Target CRS fixed to `EPSG:4326` for RFC 7946 conformance; precision fixed by policy (six decimals here, but configurable to align with [Precision Standards in Epi-Mapping](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/precision-standards-in-epi-mapping/)).

## Step-by-Step Solution

The implementation enforces datum-verified CRS alignment, geometry repair, post-transform precision truncation, and attribute sanitization, and it emits a manifest for the audit trail. It is designed for headless execution and CI/CD integration.

```python
# Python 3.11 · geopandas==1.0.1 · shapely==2.0.6 · pyproj==3.6.1
import logging
import json
import re
import hashlib
from datetime import datetime, timezone
from typing import Optional, List
import geopandas as gpd
from shapely import force_2d
from shapely.validation import make_valid
from shapely.ops import transform

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(message)s",
)


def _round_coords(geom, precision: int = 6):
    """Recursively round every coordinate in a Shapely geometry."""
    def _round_xy(x, y, z=None):
        rounded = (round(x, precision), round(y, precision))
        return rounded if z is None else (*rounded, round(z, precision))
    return transform(_round_xy, geom)


def _sanitize_columns(gdf: gpd.GeoDataFrame, pii_columns: List[str]) -> gpd.GeoDataFrame:
    """Drop PHI/PII columns, then standardize remaining field names to snake_case."""
    drop_cols = [c for c in pii_columns if c in gdf.columns]
    if drop_cols:
        logging.info("Dropping PHI/PII columns: %s", drop_cols)
        gdf = gdf.drop(columns=drop_cols)
    gdf.columns = [re.sub(r"[^a-z0-9_]+", "_", c.lower()).strip("_") for c in gdf.columns]
    return gdf


def convert_shapefile_to_geojson(
    shp_path: str,
    out_path: str,
    pii_columns: List[str],
    target_crs: str = "EPSG:4326",
    precision: int = 6,
    drop_null_geoms: bool = True,
) -> dict:
    """Deterministic Shapefile -> RFC 7946 GeoJSON converter for epi pipelines.

    Order is fixed and audited: CRS align -> repair -> 2D -> truncate -> sanitize.
    Returns an audit manifest describing the transformations applied.
    """
    manifest = {"source": shp_path, "target_crs": target_crs, "precision": precision}

    logging.info("Loading shapefile: %s", shp_path)
    gdf = gpd.read_file(shp_path, encoding="utf-8")

    # Deterministic ordering: sort by a stable key so reruns are byte-identical.
    sort_key = "FID" if "FID" in gdf.columns else gdf.columns[0]
    gdf = gdf.sort_values(by=sort_key, kind="mergesort").reset_index(drop=True)

    # 1. CRS verification & datum-aware transformation.
    if gdf.crs is None:
        raise ValueError("Source .prj is missing — CRS undeclared. Abort, do not guess.")
    manifest["source_crs"] = gdf.crs.to_string()
    logging.info("Source CRS: %s | Target CRS: %s", manifest["source_crs"], target_crs)
    if str(gdf.crs) != target_crs:
        gdf = gdf.to_crs(target_crs)  # pyproj selects the datum transform pipeline
        logging.info("CRS transformation applied via pyproj.")
    minx, miny, maxx, maxy = gdf.total_bounds
    if minx < -180 or maxx > 180 or miny < -90 or maxy > 90:
        raise ValueError(f"Post-transform bounds out of WGS84 range: {gdf.total_bounds}")

    # 2. Geometry validation & repair (BEFORE truncation).
    invalid_mask = ~gdf.geometry.is_valid
    manifest["repaired_geometries"] = int(invalid_mask.sum())
    if invalid_mask.any():
        logging.warning("Repairing %d invalid geometries.", invalid_mask.sum())
        gdf.loc[invalid_mask, "geometry"] = gdf.loc[invalid_mask, "geometry"].apply(make_valid)
    if drop_null_geoms:
        null_mask = gdf.geometry.is_empty | gdf.geometry.isna()
        manifest["dropped_null_geometries"] = int(null_mask.sum())
        if null_mask.any():
            logging.info("Dropping %d null/empty geometries.", null_mask.sum())
            gdf = gdf[~null_mask].copy()

    # 3. Force 2D, then truncate precision (post-transform, post-repair).
    gdf["geometry"] = gdf.geometry.apply(force_2d)
    logging.info("Truncating coordinates to %d decimal places.", precision)
    gdf["geometry"] = gdf.geometry.apply(lambda g: _round_coords(g, precision))

    # 4. Attribute sanitization (the de-identification contract).
    manifest["dropped_pii_columns"] = [c for c in pii_columns if c in gdf.columns]
    gdf = _sanitize_columns(gdf, pii_columns)

    # 5. Serialization — minified RFC 7946, bbox stripped.
    geojson_dict = json.loads(gdf.to_json())
    geojson_dict.pop("bbox", None)
    payload = json.dumps(geojson_dict, separators=(",", ":"), ensure_ascii=False)
    with open(out_path, "w", encoding="utf-8") as f:
        f.write(payload)

    manifest["feature_count"] = len(geojson_dict["features"])
    manifest["output_sha256"] = hashlib.sha256(payload.encode("utf-8")).hexdigest()
    manifest["completed_utc"] = datetime.now(timezone.utc).isoformat()
    with open(out_path + ".manifest.json", "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

    logging.info("Conversion complete. Features: %d | sha256: %s",
                 manifest["feature_count"], manifest["output_sha256"][:12])
    return manifest
```

The `force_2d` call strips Z/M dimensions that legacy survey shapefiles carry; the `encoding="utf-8"` read prevents mojibake in non-English jurisdictional names; and the SHA-256 of the serialized payload is the reproducibility anchor an auditor replays against.

## Validation & Edge Cases

Three failure modes recur in real agency data. Each has a deterministic diagnostic.

**1. Undeclared source CRS.** A `.prj`-less Shapefile reads with `gdf.crs is None`, and the converter aborts rather than emitting silently wrong coordinates:

```text
ValueError: Source .prj is missing — CRS undeclared. Abort, do not guess.
```

**2. Coordinates outside WGS84 bounds after transform.** A mislabeled `.prj` (for example a State Plane file tagged as `EPSG:4326`) survives `to_crs()` and then trips the bounds gate, surfacing the error before serialization rather than on a broken map:

```text
ValueError: Post-transform bounds out of WGS84 range: [ 1320544.2  442118.9  1402887.5  501233.0 ]
```

**3. Duplicate features after repair.** `make_valid()` can split a self-touching polygon into a `MultiPolygon`, and overlapping administrative boundaries can produce coincident features. When aggregation is required, dissolve on the stable identifier after the repair stage:

```python
# Collapse repaired multi-parts back to one feature per administrative unit.
gdf = gdf.explode(index_parts=False).dissolve(by="geoid").reset_index()
assert gdf["geoid"].is_unique, "Duplicate GEOIDs survived dissolve — inspect input overlaps."
```

A fourth quieter case: date fields. Shapefiles store dates as strings or integers; convert them to ISO 8601 before serialization so temporal joins in downstream syndromic feeds stay consistent.

The round trip is where the losses become visible, and they are not symmetric: converting back
does not restore what the first hop discarded.

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A shapefile converted to GeoJSON and back, listing what each hop discards" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>The Round Trip Is Not Lossless in Either Direction</title>
  <desc>Three boxes in a row: the original shapefile, the GeoJSON produced from it, and a shapefile regenerated from that GeoJSON. The first hop discards the .prj coordinate reference in favour of CRS84, coerces date fields to strings, and normalises multipart geometry. The second hop truncates field names to ten characters, drops records with null geometry, and re-guesses attribute types from their values. Geometry coordinates survive both hops; almost nothing else does.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="rt-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">What survives a shapefile round trip</text>
  <text x="350" y="42" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">geometry coordinates survive both hops &#8212; the metadata that made them interpretable does not</text>
  <rect x="30" y="90" width="170" height="90" rx="8" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.55"/>
  <text x="115" y="122" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">counties.shp</text>
  <text x="115" y="142" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">.prj + .dbf types</text>
  <text x="115" y="158" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">multipart, nulls</text>
  <rect x="265" y="90" width="170" height="90" rx="8" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.8" opacity="0.7"/>
  <text x="350" y="122" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">counties.geojson</text>
  <text x="350" y="142" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">CRS84 by definition</text>
  <text x="350" y="158" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">JSON scalar types only</text>
  <rect x="500" y="90" width="170" height="90" rx="8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="5 3" opacity="0.55"/>
  <text x="585" y="122" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">counties_rt.shp</text>
  <text x="585" y="142" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">not the file you started</text>
  <text x="585" y="158" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">with, despite the name</text>
  <line x1="200" y1="135" x2="263" y2="135" stroke="currentColor" stroke-width="1.5" opacity="0.55" marker-end="url(#rt-arr)"/>
  <line x1="435" y1="135" x2="498" y2="135" stroke="currentColor" stroke-width="1.5" opacity="0.55" marker-end="url(#rt-arr)"/>
  <text x="232" y="212" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">&#8722; .prj &#8594; CRS84</text>
  <text x="232" y="228" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">&#8722; dates &#8594; strings</text>
  <text x="232" y="244" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">&#8722; multipart normalised</text>
  <text x="467" y="212" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">&#8722; names cut to 10 chars</text>
  <text x="467" y="228" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">&#8722; null geometry dropped</text>
  <text x="467" y="244" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">&#8722; types re-guessed</text>
  <text x="350" y="278" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.7">Convert once, in one direction, and keep the original &#8212; a round trip is a rewrite, not a copy</text>
</svg>

## Compliance Notes

For regulatory defensibility, the manifest emitted alongside the GeoJSON must persist, at minimum: `source_crs` and `target_crs` (proves the declared datum transform), `precision` (proves the coordinate resolution policy that governs de-identification headroom), `dropped_pii_columns` (the executed de-identification contract), `repaired_geometries` and `dropped_null_geometries` (proves no silent data loss), and `output_sha256` with `completed_utc` (proves byte-level reproducibility). Sorting by a stable key before processing guarantees that an auditor replaying the run obtains an identical hash.

Note the boundary of what truncation buys you: six decimals (~0.11 m) is a payload and float-noise control, not a privacy threshold — it still encodes a residence. Coordinate-level suppression and aggregation are governed separately by the [Compliance Mapping Frameworks](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/) gates, which decide whether a geometry is releasable at all before this converter ever runs.

## Related Topics

- [Spatial Data Types & Formats](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-data-types-formats/) — the parent guide on format selection, validation, and conversion standards.
- [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) — datum and projection enforcement that the CRS-alignment stage depends on.
- [Precision Standards in Epi-Mapping](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/precision-standards-in-epi-mapping/) — deterministic coordinate rounding and tolerance policy behind the truncation stage.
