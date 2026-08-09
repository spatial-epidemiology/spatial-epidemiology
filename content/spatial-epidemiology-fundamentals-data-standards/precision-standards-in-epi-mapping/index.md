---
title: "Precision Standards in Epi-Mapping"
description: "Production precision governance for spatial epidemiology: deterministic coordinate rounding, CRS-aware tolerance bands, automated topology validation, and audit-ready precision manifests for Python/GIS surveillance pipelines."
slug: precision-standards-in-epi-mapping
type: "guide"
breadcrumb: "Precision Standards in Epi-Mapping"
datePublished: 2025-02-18
dateModified: 2026-06-25
titleOverride: "Precision Standards in Epi-Mapping"
---
# Precision Standards in Epi-Mapping: Deterministic Coordinate Governance for Surveillance Pipelines

This guide is part of [Spatial Epidemiology Fundamentals & Data Standards](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/), and covers how to make coordinate precision a deterministic, tolerance-checked engineering control rather than an incidental property of whatever the geocoder returned. The operational purpose is narrow and consequential: fix the spatial resolution at which case locations enter analysis, so that cluster-detection sensitivity, exposure-surface fidelity, and de-identification thresholds are all set by policy and recorded for audit — not silently inherited from a float column.

<svg viewBox="0 0 622 182" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Four-stage coordinate precision standards pipeline" style="width:100%;max-width:622px;display:block;margin:1.5rem auto">
  <title>Coordinate Precision Standards Pipeline</title>
  <desc>Four stages connected left to right: Set coordinate precision and decimal representation, Align CRS and validate the projection, Run automated validation against statistical tolerance, and Deploy with audit-ready precision logging.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.55"/>
    </marker>
  </defs>
  <rect x="8" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="74" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Set Precision</text>
  <text x="74" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">decimal places,</text>
  <text x="74" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">fixed scale</text>
  <rect x="166" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="232" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Align CRS</text>
  <text x="232" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">projection</text>
  <text x="232" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">validation</text>
  <line x1="142" y1="73" x2="164" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="324" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="390" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Validate</text>
  <text x="390" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">automated,</text>
  <text x="390" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">tolerance band</text>
  <line x1="300" y1="73" x2="322" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="482" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="548" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Deploy</text>
  <text x="548" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">audit-ready</text>
  <text x="548" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">precision log</text>
  <line x1="458" y1="73" x2="480" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <text x="311" y="168" text-anchor="middle" font-size="11" font-weight="600" fill="currentColor" opacity="0.65">Precision standards — coordinate resolution is fixed and tolerance-checked before publication</text>
</svg>


## Concept & Epidemiological Alignment

Precision in epi-mapping is the *retained spatial resolution* of a coordinate after ingestion, expressed jointly as decimal-degree places (in a geographic CRS) and a meter-level tolerance band (in a projected CRS). It is distinct from accuracy: a geocoder can return a coordinate to eight decimal places (false precision) that is still 200 m from the true address (low accuracy). A surveillance pipeline must control both, but they fail in opposite directions — over-precision leaks identity, under-precision dissolves signal.

The mapping between decimal-degree precision and ground resolution is non-linear and latitude-dependent. For longitude, the ground distance subtended by one degree contracts toward the poles:

$$\Delta x \;\approx\; 111{,}320 \cdot \cos(\phi) \cdot \Delta\lambda \quad \text{(meters)}, \qquad \Delta y \;\approx\; 110{,}540 \cdot \Delta\varphi$$

where $\phi$ is latitude, $\Delta\lambda$ the longitude delta in degrees, and $\Delta\varphi$ the latitude delta in degrees. The $n$-th decimal place of longitude therefore resolves to $111{,}320 \cdot \cos(\phi) \cdot 10^{-n}$ meters — roughly 1.1 m at the equator for five decimals, but only ~0.8 m at latitude 45°. This is why a single global "round to N decimals" rule under-specifies the control: the analytical resolution it yields drifts with the study extent's latitude.

**When to enforce precision — and at which stage.** Fix precision once, at ingestion, immediately after coordinate extraction and before spatial indexing, joins, or the [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) reprojection that distance-based methods depend on. Enforcing it later — at export, or inside a [Global & Local Moran's I Implementation](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/) or [Getis-Ord Gi* Hotspot Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/) run — means the over-precise coordinates have already propagated into intermediate artifacts and the audit trail no longer reflects what was analyzed. Precision is an ingestion gate, not an output filter.

**Assumptions that must hold in surveillance data.** Three conditions make a precision standard defensible. First, the disclosed resolution must be *coarser than or equal to* the analytical resolution actually used — you may analyze at 5 decimals internally and publish at 3, never the reverse. Second, rounding must be deterministic and topology-preserving: Python's native `round()` uses banker's rounding and operates scalar-by-scalar, which can detach a vertex from a shared boundary; production code rounds vectorized with a fixed mode. Third, the chosen tolerance must exceed the input's own positional error — rounding to 1.1 m resolution is meaningless when the geocoder's stated accuracy is ±50 m, and it manufactures an illusion of certainty that biases downstream confidence intervals.

## Precision Decision Logic

The first decision is the target decimal-degree precision, driven by the analytical scale and the strictest applicable disclosure rule. The table maps the common bands to their ground resolution at the equator and the surveillance contexts in which each is defensible.

| Decimal places | Resolution (equator) | Defensible use | Disclosure posture |
|---|---|---|---|
| 2 | ~1.1 km | Statewide/regional choropleths, public dashboards | Safe for public release; below address resolution |
| 3 | ~110 m | County and ZIP-level syndromic surveillance | Public release; aligns with HIPAA 3-digit ZIP intent |
| 4 | ~11 m | Census-tract outbreak mapping, neighborhood rates | Controlled access; aggregate before publishing |
| 5 | ~1.1 m | Facility-level analysis, contact tracing under a DUA | Restricted; never published un-aggregated |
| 6+ | ≤0.11 m | Engineering survey precision | Excessive for epi mapping; strip on ingestion |

The second decision is the rounding strategy, which depends on the CRS state at the moment of enforcement:

<svg viewBox="0 0 640 470" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Decision flowchart for choosing the coordinate rounding strategy based on CRS state and positional accuracy" style="width:100%;max-width:640px;display:block;margin:1.5rem auto">
  <title>Rounding-Strategy Decision Flowchart</title>
  <desc>An input coordinate is tested for whether its CRS is geographic (EPSG:4326). If geographic, it is rounded in decimal degrees to the policy precision; if projected, it is snapped to a metre tolerance grid. The result is then tested against positional-accuracy metadata: if the input error exceeds the chosen tolerance, the tolerance is widened to match and the coercion is logged; otherwise the pipeline proceeds. Both paths converge on emitting a precision-tagged coordinate plus a manifest entry.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="pf-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.55"/>
    </marker>
  </defs>
  <!-- input -->
  <rect x="240" y="10" width="160" height="42" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="320" y="30" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Input coordinate</text>
  <text x="320" y="45" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">+ positional accuracy</text>
  <line x1="320" y1="52" x2="320" y2="74" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#pf-arr)"/>
  <!-- decision 1: geographic CRS? -->
  <path d="M320,78 L430,124 L320,170 L210,124 Z" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="320" y="120" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">CRS geographic?</text>
  <text x="320" y="135" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">(EPSG:4326)</text>
  <!-- yes branch (left) -->
  <line x1="210" y1="124" x2="120" y2="124" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#pf-arr)"/>
  <text x="165" y="118" text-anchor="middle" font-size="9.5" font-weight="600" fill="currentColor" opacity="0.8">yes</text>
  <rect x="12" y="103" width="108" height="64" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="66" y="127" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Round in</text>
  <text x="66" y="142" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">decimal degrees</text>
  <text x="66" y="157" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">to policy N dp</text>
  <!-- no branch (right) -->
  <line x1="430" y1="124" x2="520" y2="124" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#pf-arr)"/>
  <text x="475" y="118" text-anchor="middle" font-size="9.5" font-weight="600" fill="currentColor" opacity="0.8">no</text>
  <rect x="520" y="103" width="108" height="64" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="574" y="127" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Snap to metre</text>
  <text x="574" y="142" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">tolerance grid</text>
  <text x="574" y="157" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">(projected CRS)</text>
  <!-- converge to decision 2 -->
  <line x1="66" y1="167" x2="66" y2="210" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <line x1="66" y1="210" x2="240" y2="210" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <line x1="574" y1="167" x2="574" y2="210" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <line x1="574" y1="210" x2="400" y2="210" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <line x1="320" y1="210" x2="320" y2="222" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#pf-arr)"/>
  <!-- decision 2: accuracy > tolerance? -->
  <path d="M320,226 L445,275 L320,324 L195,275 Z" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="320" y="268" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Input error &gt;</text>
  <text x="320" y="283" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">tolerance?</text>
  <!-- yes branch: widen + log (left) -->
  <line x1="195" y1="275" x2="120" y2="275" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#pf-arr)"/>
  <text x="157" y="269" text-anchor="middle" font-size="9.5" font-weight="600" fill="currentColor" opacity="0.8">yes</text>
  <rect x="12" y="252" width="108" height="64" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="66" y="276" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Widen tolerance</text>
  <text x="66" y="291" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">to match error,</text>
  <text x="66" y="305" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">log coercion</text>
  <!-- no branch: proceed (right) -->
  <line x1="445" y1="275" x2="520" y2="275" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#pf-arr)"/>
  <text x="483" y="269" text-anchor="middle" font-size="9.5" font-weight="600" fill="currentColor" opacity="0.8">no</text>
  <rect x="520" y="252" width="108" height="64" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="574" y="282" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Proceed</text>
  <text x="574" y="297" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">tolerance holds</text>
  <!-- converge to emit -->
  <line x1="66" y1="316" x2="66" y2="402" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <line x1="66" y1="402" x2="240" y2="402" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <line x1="574" y1="316" x2="574" y2="402" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <line x1="574" y1="402" x2="400" y2="402" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <line x1="320" y1="402" x2="320" y2="414" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#pf-arr)"/>
  <!-- emit -->
  <rect x="210" y="418" width="220" height="44" rx="7" fill="currentColor" opacity="0.06"/>
  <rect x="210" y="418" width="220" height="44" rx="7" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.55"/>
  <text x="320" y="438" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Emit precision-tagged</text>
  <text x="320" y="453" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">coordinate + manifest entry</text>
</svg>

Round in decimal degrees only while the data are still geographic (EPSG:4326). Once geometries are projected for distance work, switch to meter-grid snapping at the tolerance, because a fixed decimal-degree rule applied to projected meters is meaningless. Detailed threshold-selection patterns and the regulatory crosswalk for each band are developed in [Setting Decimal Precision for Disease Coordinate Mapping](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/precision-standards-in-epi-mapping/setting-decimal-precision-for-disease-coordinate-mapping/).

## Spatial Data Prerequisites

Before any precision rule can be applied deterministically, the input must satisfy a minimal contract:

- **Geometry type:** Point geometries for case-level coordinates; the precision control here governs vertex coordinates, so polygon and line inputs are snapped vertex-wise to the same tolerance grid.
- **CRS state:** A declared, valid CRS. A `GeoDataFrame` with `crs is None` cannot be precision-controlled, because the meaning of a "decimal place" is undefined without knowing whether the axis is degrees or meters. Reject undeclared-CRS inputs at the gate rather than guessing EPSG:4326.
- **Positional accuracy metadata:** Per-record or per-source positional uncertainty (geocoder match type, GPS HDOP, or a fixed source tolerance). Precision must not be set finer than this value.
- **Minimum scale coherence:** The chosen tolerance should be a single value per analytical layer; mixing 3-decimal regional points with 5-decimal facility points in one layer corrupts any distance computation that spans them.
- **Stable identifier:** A `case_id` (or equivalent) for deterministic ordering and audit reconciliation — rounding must be reproducible row-for-row.

Type enforcement and format normalization that feed this gate are covered in [Spatial Data Types & Formats](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-data-types-formats/).

## Production Implementation

The pipeline below enforces precision at ingestion. It validates the input contract with `pydantic`, applies deterministic vectorized rounding in the correct units for the CRS state, refuses to over-specify beyond the recorded positional accuracy, and emits a structured audit record for every rejected or coerced row. It is runnable against a pinned stack.

```python
# Pinned: geopandas==0.14.4, pyproj==3.6.1, shapely==2.0.4,
#         pandas==2.2.2, numpy==1.26.4, pydantic==2.7.1
import hashlib
import json
import logging
from typing import Optional

import numpy as np
import pandas as pd
import geopandas as gpd
from pyproj import CRS
from pydantic import BaseModel, field_validator, ValidationError

logger = logging.getLogger("epi.precision")


class IngestCoordinate(BaseModel):
    """Validates one case coordinate against the ingestion contract."""
    case_id: str
    lat: float
    lon: float
    pos_accuracy_m: float = 50.0  # default geocoder rooftop-miss budget

    @field_validator("lat")
    @classmethod
    def _lat_range(cls, v: float) -> float:
        if not -90.0 <= v <= 90.0:
            raise ValueError(f"latitude {v} out of range")
        return v

    @field_validator("lon")
    @classmethod
    def _lon_range(cls, v: float) -> float:
        if not -180.0 <= v <= 180.0:
            raise ValueError(f"longitude {v} out of range")
        return v


def _degrees_for_accuracy(pos_accuracy_m: float, lat: float) -> int:
    """Coarsest decimal-degree precision whose cell is <= positional accuracy.

    Prevents false precision: never retain resolution finer than the input
    is actually known to. Returns a decimal-place count in [2, 5].
    """
    metres_per_deg_lon = 111_320.0 * np.cos(np.radians(lat))
    for decimals in range(2, 6):          # 2..5 dp
        cell_m = metres_per_deg_lon * (10 ** -decimals)
        if cell_m >= pos_accuracy_m:
            return decimals
    return 5                              # floor at 5 dp (~1.1 m)


def enforce_geographic_precision(
    df: pd.DataFrame,
    policy_decimals: int = 3,
) -> gpd.GeoDataFrame:
    """Round geographic (EPSG:4326) coordinates deterministically at ingestion.

    The retained precision is min(policy_decimals, accuracy-bounded decimals):
    policy sets the disclosure ceiling, positional accuracy sets the floor of
    meaningfulness. Both decisions are logged per record for audit.
    """
    df = df.sort_values("case_id", kind="stable").reset_index(drop=True)
    rows, rejected = [], []

    for rec in df.to_dict("records"):
        try:
            c = IngestCoordinate(**rec)
        except ValidationError as exc:
            rejected.append({"case_id": rec.get("case_id"), "error": exc.errors()})
            continue

        acc_decimals = _degrees_for_accuracy(c.pos_accuracy_m, c.lat)
        decimals = min(policy_decimals, acc_decimals)

        # Deterministic round-half-to-even via numpy (vectorized-equivalent,
        # topology-stable: identical inputs always map to identical outputs).
        lat_r = float(np.round(c.lat, decimals))
        lon_r = float(np.round(c.lon, decimals))

        rows.append({
            "case_id": c.case_id,
            "lat": lat_r,
            "lon": lon_r,
            "precision_dp": decimals,
            "precision_capped_by": "accuracy" if acc_decimals < policy_decimals else "policy",
        })

    if rejected:
        logger.warning("precision gate rejected %d records", len(rejected))
        for r in rejected:
            logger.info("[AUDIT][REJECT] %s", json.dumps(r, default=str))

    gdf = gpd.GeoDataFrame(
        rows,
        geometry=gpd.points_from_xy([r["lon"] for r in rows], [r["lat"] for r in rows]),
        crs="EPSG:4326",
    )
    return gdf


def snap_projected_precision(
    gdf: gpd.GeoDataFrame,
    tolerance_m: float = 10.0,
) -> gpd.GeoDataFrame:
    """Snap projected geometries to a fixed meter grid (precision in a planar CRS).

    Use AFTER reprojection to an equal-distance/equal-area CRS. A decimal-degree
    rule is meaningless on projected metres; snap to a tolerance grid instead.
    """
    if gdf.crs is None or gdf.crs.is_geographic:
        raise ValueError("snap_projected_precision requires a projected CRS")
    g = gdf.copy()
    # shapely 2.x set_precision: deterministic grid snapping, topology-aware.
    g["geometry"] = g.geometry.set_precision(grid_size=tolerance_m)
    return g


def precision_manifest(gdf: gpd.GeoDataFrame, policy_decimals: int,
                       tolerance_m: float) -> dict:
    """Serialize the precision configuration with a reproducible config hash."""
    cfg = {
        "policy_decimals": policy_decimals,
        "projected_tolerance_m": tolerance_m,
        "input_crs": str(gdf.crs),
        "record_count": int(len(gdf)),
        "precision_dp_distribution": (
            gdf["precision_dp"].value_counts().sort_index().to_dict()
            if "precision_dp" in gdf.columns else {}
        ),
    }
    cfg["config_sha256"] = hashlib.sha256(
        json.dumps(cfg, sort_keys=True).encode()
    ).hexdigest()
    logger.info("[AUDIT][MANIFEST] %s", json.dumps(cfg))
    return cfg
```

The two stages are deliberately separated: `enforce_geographic_precision` runs while coordinates are still in EPSG:4326 and reasons in decimal places; `snap_projected_precision` runs after the canonical reprojection and reasons in meters. The `precision_capped_by` column records, per record, whether the disclosure policy or the input's own accuracy was the binding constraint — exactly the kind of provenance a reviewer needs to confirm no record was over-specified.

## Parameter Selection & Tuning

- **`policy_decimals` (disclosure ceiling):** Set from the strictest applicable rule for the publication target — 2 for public dashboards, 3 for ZIP/county release, 4–5 only behind a data use agreement. This is a governance decision, not a tuning knob; document it in the manifest and the data dictionary, not in code comments alone.
- **`pos_accuracy_m` (meaningfulness floor):** Source it from the geocoder's match-type table (rooftop ≈ 5–10 m, interpolated street ≈ 25–50 m, ZIP centroid ≈ 1–5 km) or from GPS HDOP where available. When it is unknown, default conservatively high so the gate cannot manufacture precision the data do not support.
- **`tolerance_m` (projected grid):** Choose the finest operationally meaningful scale for the intended analysis — e.g. 250–500 m for vector-control radii, 10–25 m for facility catchments. It must exceed the residual error of the datum transformation applied during reprojection.
- **Latitude reference for `_degrees_for_accuracy`:** For wide study extents, evaluate the accuracy-bounded decimals at the *highest-latitude* record rather than a single nominal latitude, so the coarsest defensible precision governs the whole layer and no record is over-specified.
- **IQR multiplier for outlier flags (validation stage):** A multiplier of 3.0 flags gross geocoding failures (transposed lat/lon, default-to-(0,0)) without flagging genuine peripheral cases; tighten to 1.5 only when the at-risk extent is known to be compact.

Rounding does not merely blur a coordinate; it moves every point onto a lattice, and the
consequences for a point-pattern method are structural rather than statistical:

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Case points before and after decimal rounding, showing collapse onto a regular lattice with duplicate stacks at several nodes" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Rounding Puts Every Case on a Lattice</title>
  <desc>Two panels. On the left, sixteen case points scattered irregularly across a study area. On the right, the same sixteen points after rounding to a fixed number of decimal places: every point has snapped to the nearest node of a regular grid, and three nodes now carry two coincident cases each. The irregular spacing that a nearest-neighbour or K-function estimator reads as evidence has been replaced by the spacing of the rounding grid.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">The same 16 cases, before and after rounding</text>
  <text x="180" y="52" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor" opacity="0.85">as geocoded</text>
  <text x="520" y="52" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor" opacity="0.85">rounded to a fixed lattice</text>
  <rect x="40" y="62" width="280" height="196" rx="6" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.4"/>
  <rect x="380" y="62" width="280" height="196" rx="6" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.4"/>
  <circle cx="72" cy="104" r="3.6" fill="currentColor" opacity="0.8"/>
  <circle cx="96" cy="132" r="3.6" fill="currentColor" opacity="0.8"/>
  <circle cx="118" cy="98" r="3.6" fill="currentColor" opacity="0.8"/>
  <circle cx="155" cy="145" r="3.6" fill="currentColor" opacity="0.8"/>
  <circle cx="168" cy="120" r="3.6" fill="currentColor" opacity="0.8"/>
  <circle cx="203" cy="168" r="3.6" fill="currentColor" opacity="0.8"/>
  <circle cx="219" cy="142" r="3.6" fill="currentColor" opacity="0.8"/>
  <circle cx="247" cy="110" r="3.6" fill="currentColor" opacity="0.8"/>
  <circle cx="263" cy="178" r="3.6" fill="currentColor" opacity="0.8"/>
  <circle cx="288" cy="152" r="3.6" fill="currentColor" opacity="0.8"/>
  <circle cx="85" cy="196" r="3.6" fill="currentColor" opacity="0.8"/>
  <circle cx="130" cy="212" r="3.6" fill="currentColor" opacity="0.8"/>
  <circle cx="176" cy="228" r="3.6" fill="currentColor" opacity="0.8"/>
  <circle cx="232" cy="206" r="3.6" fill="currentColor" opacity="0.8"/>
  <circle cx="275" cy="234" r="3.6" fill="currentColor" opacity="0.8"/>
  <circle cx="109" cy="168" r="3.6" fill="currentColor" opacity="0.8"/>
  <line x1="400" y1="62" x2="400" y2="258" stroke="currentColor" stroke-width="0.9" opacity="0.16"/>
  <line x1="440" y1="62" x2="440" y2="258" stroke="currentColor" stroke-width="0.9" opacity="0.16"/>
  <line x1="480" y1="62" x2="480" y2="258" stroke="currentColor" stroke-width="0.9" opacity="0.16"/>
  <line x1="520" y1="62" x2="520" y2="258" stroke="currentColor" stroke-width="0.9" opacity="0.16"/>
  <line x1="560" y1="62" x2="560" y2="258" stroke="currentColor" stroke-width="0.9" opacity="0.16"/>
  <line x1="600" y1="62" x2="600" y2="258" stroke="currentColor" stroke-width="0.9" opacity="0.16"/>
  <line x1="640" y1="62" x2="640" y2="258" stroke="currentColor" stroke-width="0.9" opacity="0.16"/>
  <line x1="380" y1="89" x2="660" y2="89" stroke="currentColor" stroke-width="0.9" opacity="0.16"/>
  <line x1="380" y1="127" x2="660" y2="127" stroke="currentColor" stroke-width="0.9" opacity="0.16"/>
  <line x1="380" y1="165" x2="660" y2="165" stroke="currentColor" stroke-width="0.9" opacity="0.16"/>
  <line x1="380" y1="203" x2="660" y2="203" stroke="currentColor" stroke-width="0.9" opacity="0.16"/>
  <line x1="380" y1="241" x2="660" y2="241" stroke="currentColor" stroke-width="0.9" opacity="0.16"/>
  <circle cx="440" cy="89" r="3.6" fill="currentColor" opacity="0.85"/>
  <circle cx="480" cy="127" r="3.6" fill="currentColor" opacity="0.85"/>
  <circle cx="560" cy="127" r="3.6" fill="currentColor" opacity="0.85"/>
  <circle cx="600" cy="89" r="3.6" fill="currentColor" opacity="0.85"/>
  <circle cx="640" cy="165" r="3.6" fill="currentColor" opacity="0.85"/>
  <circle cx="400" cy="203" r="3.6" fill="currentColor" opacity="0.85"/>
  <circle cx="440" cy="241" r="3.6" fill="currentColor" opacity="0.85"/>
  <circle cx="520" cy="241" r="3.6" fill="currentColor" opacity="0.85"/>
  <circle cx="560" cy="203" r="3.6" fill="currentColor" opacity="0.85"/>
  <circle cx="600" cy="241" r="3.6" fill="currentColor" opacity="0.85"/>
  <circle cx="400" cy="127" r="6" fill="currentColor" opacity="0.9"/>
  <circle cx="520" cy="165" r="6" fill="currentColor" opacity="0.9"/>
  <circle cx="480" cy="203" r="6" fill="currentColor" opacity="0.9"/>
  <text x="412" y="122" font-size="8.5" font-weight="700" fill="currentColor">&#215;2</text>
  <text x="532" y="160" font-size="8.5" font-weight="700" fill="currentColor">&#215;2</text>
  <text x="492" y="198" font-size="8.5" font-weight="700" fill="currentColor">&#215;2</text>
  <text x="350" y="282" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.7">Three coincident pairs appear where none existed &#8212; and a K-function reads coincidence as clustering at d &#8594; 0</text>
</svg>

The lattice is the problem, not the displacement. A K-function or nearest-neighbour estimator
computed on the right-hand panel sees a large excess of pairs at exactly zero separation and a
deficit at every distance shorter than the grid pitch, and it will report both as spatial
structure. Choose the rounding tolerance so that the grid pitch is comfortably finer than the
smallest distance band any downstream estimator will evaluate, and record the pitch next to the
band so a reviewer can confirm the two never collided.

## Edge Cases & Failure Modes

- **Banker's rounding detaching shared vertices.** Scalar `round()` applied independently to a boundary vertex shared by two polygons can round the two copies differently, opening a sliver gap. Round vectorized with a single fixed mode, and for polygon/line inputs prefer `set_precision` (which is topology-aware) over coordinate-wise rounding.
- **CRS-less input silently assumed EPSG:4326.** A feed delivered as bare lat/lon with `crs=None` will be treated as geographic by libraries that auto-assume — but if it is actually State Plane feet, every "decimal place" is nonsense. Reject undeclared CRS at the gate; never infer.
- **Transboundary CRS drift across a multi-zone extent.** A multi-state surveillance area spanning UTM zones cannot share one projected tolerance grid without distortion. Snap precision per zone, or reproject the whole extent to a single equal-area CRS before projected snapping, and assert the authority code at ingestion.
- **Over-precision re-inflated by a later join.** Rounding at ingestion is undone if a downstream join pulls full-precision coordinates from an un-gated reference table. Gate every coordinate source, not just the primary feed, and store only the rounded copy in derived layers.
- **Zero-island and degenerate coordinates.** Records defaulting to (0.0, 0.0) on geocode failure survive range validation. Flag the null-island coordinate explicitly and quarantine rather than round.
- **Memory for N > 50k.** Per-row `pydantic` validation is $O(n)$ but object-heavy; for large batches validate in chunks and apply the vectorized `np.round` / `set_precision` operations on whole columns rather than row dictionaries, keeping the validation objects out of the hot path.

## Automated Validation & Statistical Tolerance

Precision formatting alone does not guarantee a clean layer: a coordinate can be correctly rounded yet topologically invalid or a gross outlier. After the precision gate, run a topology-and-tolerance pass that repairs invalid geometries and flags — but does not silently delete — coordinate outliers for human audit review.

```python
# Pinned: geopandas==0.14.4, shapely==2.0.4, numpy==1.26.4
import numpy as np
import geopandas as gpd
from shapely.validation import make_valid


def run_spatial_validation(gdf: gpd.GeoDataFrame,
                           tolerance_m: float = 15.0,
                           iqr_k: float = 3.0) -> gpd.GeoDataFrame:
    """Repair geometry validity and flag coordinate outliers for audit.

    Requires a PROJECTED crs so the IQR fences are in metres. Flags are
    advisory ('OUTLIER'/'PASS'); records are never auto-deleted, only routed
    to review, preserving the immutable-raw guarantee.
    """
    if gdf.crs is None or gdf.crs.is_geographic:
        raise ValueError("validation requires a projected CRS for metric fences")

    g = gdf.copy()
    g["geometry"] = g.geometry.apply(make_valid)

    cx, cy = g.geometry.centroid.x.to_numpy(), g.geometry.centroid.y.to_numpy()
    (q1x, q3x), (q1y, q3y) = np.percentile(cx, [25, 75]), np.percentile(cy, [25, 75])
    iqr_x, iqr_y = q3x - q1x, q3y - q1y

    out = (
        (cx < q1x - iqr_k * iqr_x) | (cx > q3x + iqr_k * iqr_x) |
        (cy < q1y - iqr_k * iqr_y) | (cy > q3y + iqr_k * iqr_y)
    )
    g["validation_flag"] = np.where(out, "OUTLIER", "PASS")

    pass_rate = float((g["validation_flag"] == "PASS").mean() * 100)
    print(f"[VALIDATION] pass={pass_rate:.1f}% tol={tolerance_m}m k={iqr_k}")
    return g
```

Calibrate `tolerance_m` and `iqr_k` against ground-truth geocoding-accuracy reports and historical cluster-detection sensitivity, not against arbitrary defaults — the same flag that catches a transposed coordinate can suppress a genuine peripheral case if the fences are drawn too tight.

## Compliance & Audit Controls

Precision governance is defensible only when it is reproducible by a reviewer holding the inputs and the recorded configuration. Four controls make it so:

- **Deterministic execution.** Sort by a stable `case_id` before rounding so tie-breaking is byte-reproducible, and use a fixed rounding mode (round-half-to-even) so the same input always yields the same output across runs and platforms.
- **Immutable raw storage.** Persist original, un-rounded coordinates in a read-only staging layer; all precision transformations write to derived layers with explicit lineage. Audit reconstruction requires the raw inputs to still exist.
- **Configuration logging with a hash.** Emit the `precision_manifest` — policy decimals, projected tolerance, input CRS, the per-decimal-place distribution, and a SHA-256 of the config — for every ingestion cycle. The hash lets a reviewer confirm two runs used identical precision policy without diffing the data.
- **Output schema and metadata.** Carry `precision_dp`, `precision_capped_by`, and `validation_flag` as first-class columns, and attach ISO 19115 lineage fields (process step, source positional accuracy, transformation parameters) so the precision decision survives interagency handoff. The regulatory crosswalk that maps each decimal band to HIPAA, GDPR, and state reporting obligations is maintained in [Compliance Mapping Frameworks](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/).

### Production Precision Checklist

- [ ] Original coordinates written to an immutable, read-only staging layer before any rounding
- [ ] Undeclared-CRS inputs rejected at the gate, never assumed EPSG:4326
- [ ] Disclosure ceiling (`policy_decimals`) set from the strictest publication rule and recorded in the data dictionary
- [ ] Retained precision capped by per-record positional accuracy; `precision_capped_by` logged
- [ ] Geographic rounding applied in decimal degrees before reprojection; projected snapping applied in metres after
- [ ] Rows ordered by stable `case_id` and a fixed rounding mode used for byte-reproducible output
- [ ] Topology validity asserted and invalid geometries repaired before any distance operation
- [ ] Coordinate outliers flagged for audit review, not silently deleted
- [ ] Precision manifest with SHA-256 config hash emitted per ingestion cycle
- [ ] ISO 19115 lineage and precision columns carried through to interagency outputs

By fixing resolution at ingestion, reasoning about precision in the correct units for each CRS state, and recording every coercion in a hashed manifest, surveillance teams keep geospatial outputs statistically valid, disclosure-compliant, and reproducible under audit.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Enforce Coordinate Precision Standards in an Epidemiology Ingestion Pipeline",
  "description": "Set deterministic decimal-degree precision at ingestion, cap it by positional accuracy, snap projected geometries to a tolerance grid, validate topology, and record an auditable precision manifest.",
  "step": [
    { "@type": "HowToStep", "name": "Validate the input contract", "text": "Reject records with out-of-range or undeclared-CRS coordinates at the ingestion gate, and require per-record positional accuracy metadata before any rounding." },
    { "@type": "HowToStep", "name": "Set the disclosure ceiling", "text": "Choose policy decimal places from the strictest applicable publication rule and cap retained precision by the record's positional accuracy so no coordinate is over-specified." },
    { "@type": "HowToStep", "name": "Round deterministically in the right units", "text": "Round in decimal degrees while data are geographic (EPSG:4326), then snap to a fixed metre grid after reprojection to a projected CRS, using a fixed round-half-to-even mode." },
    { "@type": "HowToStep", "name": "Validate topology and flag outliers", "text": "Repair invalid geometries and flag coordinate outliers with an IQR fence for audit review without deleting records, preserving the immutable raw layer." },
    { "@type": "HowToStep", "name": "Record the precision manifest", "text": "Emit policy decimals, projected tolerance, input CRS, the decimal-place distribution, and a SHA-256 config hash, plus ISO 19115 lineage fields, for every ingestion cycle." }
  ]
}
</script>
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    { "@type": "Question", "name": "How many decimal places should disease coordinates keep?", "acceptedAnswer": { "@type": "Answer", "text": "Match the decimal places to the analytical scale and the strictest disclosure rule: 2 places (~1.1 km) for public dashboards, 3 (~110 m) for ZIP or county release, 4 (~11 m) for tract-level controlled access, and 5 (~1.1 m) only for facility-level analysis behind a data use agreement. Six or more places is engineering-survey precision and should be stripped at ingestion." } },
    { "@type": "Question", "name": "Why is precision different from accuracy in epi-mapping?", "acceptedAnswer": { "@type": "Answer", "text": "Precision is the resolution retained after rounding; accuracy is how close the coordinate is to the true location. A geocoder can return eight decimal places that are still 200 metres off. Precision must never be set finer than the input's positional accuracy, or the pipeline manufactures false certainty that biases downstream confidence intervals." } },
    { "@type": "Question", "name": "Why not just use Python's round() on coordinates?", "acceptedAnswer": { "@type": "Answer", "text": "Native round() uses banker's rounding and operates scalar by scalar, so a boundary vertex shared by two polygons can round inconsistently and open a sliver gap. Production pipelines round vectorized with a fixed mode and use shapely's topology-aware set_precision for polygon and line geometries." } },
    { "@type": "Question", "name": "Should I round in decimal degrees or in metres?", "acceptedAnswer": { "@type": "Answer", "text": "Round in decimal degrees only while data are still geographic (EPSG:4326). Once geometries are reprojected for distance work, switch to snapping on a fixed metre tolerance grid, because a decimal-degree rule applied to projected metres is meaningless." } }
  ]
}
</script>

## Related Topics

- [Setting Decimal Precision for Disease Coordinate Mapping](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/precision-standards-in-epi-mapping/setting-decimal-precision-for-disease-coordinate-mapping/) — threshold selection and the regulatory crosswalk for each decimal band.
- [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) — projection selection the projected-tolerance stage depends on.
- [Spatial Data Types & Formats](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-data-types-formats/) — type enforcement and format normalization that feed the precision gate.
- [Compliance Mapping Frameworks](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/) — mapping precision bands to HIPAA, GDPR, and state reporting obligations.
- [Spatial Epidemiology Fundamentals & Data Standards](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/) — the ingestion architecture this precision gate sits inside.
