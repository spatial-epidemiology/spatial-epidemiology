# Building a HIPAA-Compliant Spatial Metadata Schema

This guide solves one narrow operational problem: turning the HIPAA Privacy Rule's geographic-identifier limits into a *machine-enforceable* metadata schema that travels with every geospatial asset, so a non-compliant export is blocked at the pipeline gate rather than discovered in an audit. It is part of [Compliance Mapping Frameworks](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/), within the broader [Spatial Epidemiology Fundamentals & Data Standards](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/) section.

## Problem Context & Constraints

The naive approach is to attach a free-text `.xml` or `README` describing how a dataset was de-identified, then trust analysts to read it. This fails for the exact scenario public health GIS teams face: pipelines that ingest patient-level coordinates, facility service areas, and census-derived boundaries, then re-aggregate, reproject, and jitter them across many runs. Free-text documentation drifts out of sync the moment a coordinate transformation, an aggregation threshold, or a boundary vintage changes and nobody re-types the prose. The result is a dataset that *looks* documented but is silently non-compliant.

The constraint that breaks the default approach is that HIPAA's geographic rule is not a single flag — it is a set of interacting numeric conditions. The Safe Harbor method ([HHS de-identification guidance](https://www.hhs.gov/hipaa/for-professionals/special-topics/de-identification/index.html)) removes all geographic subdivisions smaller than a state, with one carve-out: the first three digits of a ZIP code may remain *only* when every ZIP3 sharing those digits has a combined population greater than 20,000 (otherwise the leading digits are zeroed). Encoding that as prose is unverifiable. Encoding it as metadata fields — `aggregation_unit`, `population_threshold_applied`, `boundary_source_version`, `coordinate_precision` — lets a validator answer "is this asset releasable?" deterministically.

Three specific conditions make a free-text schema unsafe here:

- **Vintage coupling.** A ZIP3 population check is only valid against a named demographic vintage (2020 decennial vs. a later ACS 5-year estimate). The threshold result and the source vintage must be stored together or the check is unauditable.
- **Method ambiguity.** Truncating coordinates to three decimals (~111 m) is *not* the same control as additive jitter, yet both are loosely called "fuzzing." Conflating them invalidates downstream spatial-regression assumptions, so the method has to be an enumerated, not free-text, value.
- **Provenance binding.** The geometry that ships and the configuration that produced it can diverge across re-runs. Without a hash binding the two, "this is the certified output" is an unverifiable claim.

The fix is to treat spatial metadata as a first-class, version-controlled data product with a controlled vocabulary, and to validate it in code at every pipeline stage.

<svg viewBox="0 0 640 520" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Lifecycle of a HIPAA-compliant spatial asset from ingest through validation gate to certified export" style="width:100%;max-width:640px;display:block;margin:1.5rem auto">
  <title>HIPAA Spatial Metadata Lifecycle and Validation Gate</title>
  <desc>A spatial asset moves top to bottom: ingest of patient-level coordinates, de-identification by Safe Harbor, spatial aggregation, or coordinate jitter, then a controlled-vocabulary metadata schema is attached recording method, aggregation unit, boundary vintage, precision, CRS authority and audit hash. A validation gate runs three checks — JSON Schema, CRS alignment, and audit-hash match — and either emits a certified export or, on any failure, rejects the asset and writes an audit-log line.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="hm-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.55"/>
    </marker>
  </defs>
  <!-- Ingest -->
  <rect x="200" y="16" width="240" height="46" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="320" y="38" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Ingest</text>
  <text x="320" y="54" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">patient-level coordinates · service areas</text>
  <line x1="320" y1="62" x2="320" y2="84" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#hm-arr)"/>
  <!-- De-identify (three methods) -->
  <rect x="40" y="84" width="560" height="74" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="320" y="104" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">De-identify  (upstream — this step does not de-identify)</text>
  <rect x="58" y="116" width="166" height="32" rx="5" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.4"/>
  <text x="141" y="136" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.82">Safe Harbor</text>
  <rect x="237" y="116" width="166" height="32" rx="5" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.4"/>
  <text x="320" y="136" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.82">Spatial aggregation</text>
  <rect x="416" y="116" width="166" height="32" rx="5" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.4"/>
  <text x="499" y="136" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.82">Jitter / truncation</text>
  <line x1="320" y1="158" x2="320" y2="180" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#hm-arr)"/>
  <!-- Attach metadata schema -->
  <rect x="120" y="180" width="400" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="320" y="200" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Attach controlled-vocabulary metadata</text>
  <text x="320" y="219" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">deidentification_method · aggregation_unit</text>
  <text x="320" y="234" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">boundary_source_version · coordinate_precision · crs_authority</text>
  <text x="320" y="249" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">population_threshold_applied · audit_hash</text>
  <line x1="320" y1="258" x2="320" y2="280" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#hm-arr)"/>
  <!-- Validation gate -->
  <rect x="90" y="280" width="460" height="92" rx="7" fill="none" stroke="currentColor" stroke-width="2" opacity="0.6"/>
  <text x="320" y="300" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Validation gate  (enforce_hipaa_metadata)</text>
  <rect x="108" y="314" width="134" height="44" rx="5" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.45"/>
  <text x="175" y="332" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">JSON Schema</text>
  <text x="175" y="347" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">vocabulary</text>
  <rect x="253" y="314" width="134" height="44" rx="5" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.45"/>
  <text x="320" y="332" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">CRS alignment</text>
  <text x="320" y="347" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">geometry = declared</text>
  <rect x="398" y="314" width="134" height="44" rx="5" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.45"/>
  <text x="465" y="332" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Audit hash</text>
  <text x="465" y="347" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">config = on disk</text>
  <!-- Pass branch -->
  <line x1="200" y1="372" x2="200" y2="430" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#hm-arr)"/>
  <text x="210" y="402" text-anchor="start" font-size="10" font-weight="700" fill="currentColor" opacity="0.6">all pass</text>
  <rect x="60" y="430" width="280" height="62" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="200" y="452" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Certified export</text>
  <text x="200" y="470" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">status = CERTIFIED, metadata travels</text>
  <text x="200" y="484" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">with the asset</text>
  <!-- Fail branch -->
  <line x1="440" y1="372" x2="440" y2="430" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#hm-arr)"/>
  <text x="450" y="402" text-anchor="start" font-size="10" font-weight="700" fill="currentColor" opacity="0.6">any fail</text>
  <rect x="360" y="430" width="240" height="62" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="5 3" opacity="0.5"/>
  <text x="480" y="452" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Reject + log</text>
  <text x="480" y="470" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">raise before export,</text>
  <text x="480" y="484" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">write audit-trail line</text>
  <text x="320" y="512" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.65" font-weight="600">Non-compliance is blocked at the pipeline gate, not discovered in an audit</text>
</svg>

The schema extends the structural slots of ISO 19115-2 and FGDC CSDGM but replaces their free-text geographic elements with enumerated fields. Core fields:

- `deidentification_method`: `SAFE_HARBOR`, `EXPERT_DETERMINATION`, `SPATIAL_AGGREGATION`, `COORDINATE_JITTER`, `COORDINATE_TRUNCATION`
- `aggregation_unit`: `CENSUS_TRACT_2020`, `ZIP3`, `COUNTY`, `STATE`
- `boundary_source_version`: TIGER/Line release date or state GIS portal version
- `coordinate_precision`: integer decimal places retained post-processing
- `population_threshold_applied`: object holding the boolean result, the numeric threshold (`20000`), and the demographic vintage it was checked against
- `crs_authority`: a valid EPSG code string (e.g. `"EPSG:4326"`)
- `audit_hash`: SHA-256 digest of the processing-pipeline configuration
- `processing_timestamp`, `operator_id`, `compliance_certification_status`

Before writing the validator it helps to see the whole record at once, because its four blocks
answer four different reviewer questions and each block is useless without the others:

<svg viewBox="0 0 700 340" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The spatial metadata record laid out as four field groups: identity, geometry, de-identification and provenance" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Anatomy of the Spatial Metadata Record</title>
  <desc>One JSON record drawn as an outer card containing four field groups. Identity holds dataset_id, publisher and release_date. Geometry holds aggregation_unit, crs_authority_code and min_population_observed. De-identification holds method, precision_places and k_threshold. Provenance holds config_sha256, code_version and approver. Each group answers a different reviewer question: what is this, what shape is it, what was done to it, and who can be held to it.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">One record, four reviewer questions</text>
  <rect x="30" y="40" width="640" height="256" rx="10" fill="currentColor" fill-opacity="0.04" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="350" y="62" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor" opacity="0.8">spatial_metadata.json</text>
  <rect x="48" y="74" width="292" height="100" rx="7" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.45"/>
  <text x="64" y="96" font-size="10.5" font-weight="700" fill="currentColor">Identity &#8212; what is this?</text>
  <text x="64" y="118" font-size="9" fill="currentColor" opacity="0.8">dataset_id</text>
  <text x="64" y="136" font-size="9" fill="currentColor" opacity="0.8">publisher</text>
  <text x="64" y="154" font-size="9" fill="currentColor" opacity="0.8">release_date</text>
  <rect x="360" y="74" width="292" height="100" rx="7" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.45"/>
  <text x="376" y="96" font-size="10.5" font-weight="700" fill="currentColor">Geometry &#8212; what shape?</text>
  <text x="376" y="118" font-size="9" fill="currentColor" opacity="0.8">aggregation_unit</text>
  <text x="376" y="136" font-size="9" fill="currentColor" opacity="0.8">crs_authority_code</text>
  <text x="376" y="154" font-size="9" fill="currentColor" opacity="0.8">min_population_observed</text>
  <rect x="48" y="184" width="292" height="100" rx="7" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.6" opacity="0.6"/>
  <text x="64" y="206" font-size="10.5" font-weight="700" fill="currentColor">De-identification &#8212; what was done?</text>
  <text x="64" y="228" font-size="9" fill="currentColor" opacity="0.8">method (controlled vocabulary)</text>
  <text x="64" y="246" font-size="9" fill="currentColor" opacity="0.8">precision_places</text>
  <text x="64" y="264" font-size="9" fill="currentColor" opacity="0.8">k_threshold</text>
  <rect x="360" y="184" width="292" height="100" rx="7" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.6" opacity="0.6"/>
  <text x="376" y="206" font-size="10.5" font-weight="700" fill="currentColor">Provenance &#8212; who answers for it?</text>
  <text x="376" y="228" font-size="9" fill="currentColor" opacity="0.8">config_sha256</text>
  <text x="376" y="246" font-size="9" fill="currentColor" opacity="0.8">code_version</text>
  <text x="376" y="264" font-size="9" fill="currentColor" opacity="0.8">approver</text>
  <text x="350" y="318" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.7">Drop any one block and the other three stop being evidence &#8212; the record is only defensible whole</text>
</svg>

## Prerequisites

```python
# Python 3.11+
# geopandas==1.0.1
# pyproj==3.6.1
# jsonschema==4.23.0
# shapely==2.0.6   (transitive via geopandas; pinned for topology determinism)
#
# Input state required before this step runs:
#   - The GeoDataFrame has an explicitly assigned CRS (never None) and geometry
#     already aggregated to the unit named in metadata['aggregation_unit'].
#   - Coordinates already de-identified by the declared method; this step CERTIFIES,
#     it does not de-identify.
#   - The pipeline configuration that produced the geometry is serialized to a stable,
#     byte-deterministic file (sorted keys) so its SHA-256 hash is reproducible.
```

The single most consequential prerequisite is that the geometry handed to this step is *already* at the aggregation unit it claims. Validation certifies the declaration; it cannot retroactively coarsen point-level data. Enforce a canonical [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) before any of this runs, because a CRS mismatch silently corrupts the `coordinate_precision` interpretation (six decimals means ~0.1 m in degrees but ~1 µm in metres).

## Step-by-Step Solution

The schema is a `jsonschema` document; the gate validates the metadata against it, confirms the declared CRS matches the geometry, and confirms the audit hash matches the configuration that is actually on disk. Any failure raises before export, leaving an audit-trail log line.

```python
import logging
import hashlib
from pathlib import Path

import geopandas as gpd
import jsonschema
import pyproj

logging.basicConfig(format="%(asctime)s %(levelname)s %(message)s", level=logging.INFO)
log = logging.getLogger("hipaa_meta")

# Controlled-vocabulary JSON Schema for HIPAA spatial metadata.
HIPAA_META_SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "required": [
        "deidentification_method", "aggregation_unit", "boundary_source_version",
        "coordinate_precision", "population_threshold_applied", "crs_authority",
        "audit_hash", "processing_timestamp", "operator_id",
        "compliance_certification_status",
    ],
    "properties": {
        "deidentification_method": {"enum": [
            "SAFE_HARBOR", "EXPERT_DETERMINATION", "SPATIAL_AGGREGATION",
            "COORDINATE_JITTER", "COORDINATE_TRUNCATION",
        ]},
        "aggregation_unit": {"enum": ["CENSUS_TRACT_2020", "ZIP3", "COUNTY", "STATE"]},
        "boundary_source_version": {"type": "string", "minLength": 1},
        "coordinate_precision": {"type": "integer", "minimum": 0, "maximum": 6},
        "population_threshold_applied": {
            "type": "object",
            "additionalProperties": False,
            "required": ["applied", "threshold_value", "demographic_vintage"],
            "properties": {
                "applied": {"type": "boolean"},
                "threshold_value": {"type": "integer"},
                "demographic_vintage": {"type": "string"},  # e.g. "CENSUS_2020"
            },
        },
        "crs_authority": {"type": "string", "pattern": "^EPSG:\\d{4,5}$"},
        "audit_hash": {"type": "string", "pattern": "^[a-f0-9]{64}$"},
        "processing_timestamp": {"type": "string", "format": "date-time"},
        "operator_id": {"type": "string", "minLength": 1},
        "compliance_certification_status": {"enum": ["PENDING", "CERTIFIED", "REVOKED"]},
    },
}


def validate_crs_alignment(gdf: gpd.GeoDataFrame, declared_epsg: str) -> bool:
    """Verify the GeoDataFrame CRS matches the metadata declaration exactly."""
    if gdf.crs is None:
        raise ValueError("GeoDataFrame lacks an assigned CRS; cannot certify.")
    declared = pyproj.CRS.from_string(declared_epsg)
    actual = pyproj.CRS.from_epsg(gdf.crs.to_epsg())
    return declared.equals(actual)


def compute_pipeline_hash(config_path: Path) -> str:
    """SHA-256 of the byte-deterministic pipeline configuration file."""
    sha256 = hashlib.sha256()
    with open(config_path, "rb") as f:
        for chunk in iter(lambda: f.read(4096), b""):
            sha256.update(chunk)
    return sha256.hexdigest()


def enforce_hipaa_metadata(
    gdf: gpd.GeoDataFrame, metadata: dict, config_path: Path
) -> gpd.GeoDataFrame:
    """Certify schema, CRS alignment, ZIP3 threshold, and audit hash before export."""
    jsonschema.validate(instance=metadata, schema=HIPAA_META_SCHEMA)

    # ZIP3 retention is only lawful when the 20,000-population check was applied.
    if metadata["aggregation_unit"] == "ZIP3":
        thr = metadata["population_threshold_applied"]
        if not thr["applied"] or thr["threshold_value"] < 20000:
            raise ValueError(
                "ZIP3 retained without a >=20,000 population check; Safe Harbor violated."
            )
        log.info("ZIP3 threshold OK (vintage=%s)", thr["demographic_vintage"])

    if not validate_crs_alignment(gdf, metadata["crs_authority"]):
        raise ValueError("CRS mismatch between geometry and metadata declaration.")

    expected = compute_pipeline_hash(config_path)
    if metadata["audit_hash"] != expected:
        raise ValueError(
            f"Audit hash mismatch: metadata={metadata['audit_hash'][:12]}… "
            f"config={expected[:12]}… (config changed since certification)."
        )

    if metadata["compliance_certification_status"] != "CERTIFIED":
        raise ValueError(
            f"Status is {metadata['compliance_certification_status']}, not CERTIFIED; "
            "export blocked."
        )

    log.info(
        "CERTIFIED export: method=%s unit=%s crs=%s operator=%s",
        metadata["deidentification_method"], metadata["aggregation_unit"],
        metadata["crs_authority"], metadata["operator_id"],
    )
    return gdf
```

Wired into a CI job or a `pre-commit` hook, `enforce_hipaa_metadata` blocks any merge or export whose metadata fails the schema, whose CRS drifts from the declaration, or whose configuration hash no longer matches the geometry. The `jsonschema` validator enforces the controlled vocabulary so an analyst cannot invent a new `deidentification_method` string; the hash binds the shipped geometry to the exact configuration that produced it.

## Validation & Edge Cases

Three failure modes recur in production public health data; each surfaces as a specific raised error or log line.

- **Boundary vintage drift.** A dataset aggregated to 2010 tracts but declaring `CENSUS_TRACT_2020` will pass the schema (the string is well-formed) yet misalign on every spatial join. The schema alone cannot catch this, so add a pre-ingestion boundary-hash check that compares the geometry's tract IDs against the declared vintage's released ID set, and fail before processing:

  ```text
  2026-06-25 09:14:02 ERROR boundary vintage mismatch:
    142 tract IDs absent from CENSUS_TRACT_2020 release (likely 2010 vintage)
  ```

- **CRS round-trip ambiguity.** `pyproj.CRS.from_epsg(gdf.crs.to_epsg())` returns `None` for a custom or compound CRS that has no clean EPSG code (common when state-plane data is mixed with WGS84). The `to_epsg()` call returns `None` and `from_epsg(None)` raises — treat that as a hard reject, not a warning, because an unresolvable authority means the `coordinate_precision` field has no fixed physical meaning.

- **ZIP3 threshold left unevaluated.** The most dangerous case is `"applied": false` slipping through on a ZIP3 dataset. The guard in `enforce_hipaa_metadata` raises `ZIP3 retained without a >=20,000 population check`, which is the line a reviewer should grep audit logs for. Hardcoding `threshold_value: 20000` without recording `demographic_vintage` is also rejected by the schema's `required` list — the vintage is mandatory precisely because the same ZIP3 can cross the 20,000 line between decennial and ACS estimates.

The record earns its keep in one specific situation: a reviewer arriving months later with a
published layer and a question. Every field above exists so that the walk backwards terminates:

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A reviewer walking backwards from a published layer through the metadata record, configuration hash, source extract and collection authority" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>The Reviewer's Walk Backwards From a Published Layer</title>
  <desc>A horizontal spine with five stations read from right to left. Starting at the published layer, the reviewer moves to the attached metadata record, then to the configuration hash that identifies the exact parameters, then to the source extract those parameters were applied to, and finally to the collection authority under which the source was gathered. Each hop is answered by a specific field of the record, and a missing field ends the walk with an unanswerable question.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="rev-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">A reviewer reads the pipeline backwards</text>
  <text x="350" y="42" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">each hop is answered by one field; a missing field ends the walk</text>
  <line x1="632" y1="150" x2="72" y2="150" stroke="currentColor" stroke-width="1.6" opacity="0.55" marker-end="url(#rev-arr)"/>
  <circle cx="620" cy="150" r="8" fill="currentColor" fill-opacity="0.25" stroke="currentColor" stroke-width="1.6"/>
  <circle cx="490" cy="150" r="8" fill="currentColor" fill-opacity="0.25" stroke="currentColor" stroke-width="1.6"/>
  <circle cx="360" cy="150" r="8" fill="currentColor" fill-opacity="0.25" stroke="currentColor" stroke-width="1.6"/>
  <circle cx="230" cy="150" r="8" fill="currentColor" fill-opacity="0.25" stroke="currentColor" stroke-width="1.6"/>
  <circle cx="100" cy="150" r="8" fill="currentColor" fill-opacity="0.25" stroke="currentColor" stroke-width="1.6"/>
  <text x="620" y="118" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Published layer</text>
  <text x="620" y="102" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">the artefact in hand</text>
  <text x="490" y="182" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Metadata record</text>
  <text x="490" y="198" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">dataset_id, method</text>
  <text x="360" y="118" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Config hash</text>
  <text x="360" y="102" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">config_sha256</text>
  <text x="230" y="182" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Source extract</text>
  <text x="230" y="198" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">code_version, run date</text>
  <text x="100" y="118" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Authority</text>
  <text x="100" y="102" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">approver, statute</text>
  <text x="350" y="248" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">&#8220;Why is this cell suppressed?&#8221; is answerable in four hops &#8212; or not at all</text>
  <text x="350" y="272" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.62">The schema exists to make the fourth hop land on a name and a date, not on a shrug</text>
</svg>

## Compliance Notes

For regulatory defensibility, four metadata values must be logged on every certified export and retained alongside the dataset:

- `audit_hash` — the SHA-256 that ties geometry to its pipeline configuration; this is the artifact that proves the released file was not hand-edited after certification.
- `population_threshold_applied.demographic_vintage` — names the population source behind the ZIP3 decision, so the check can be reconstructed years later.
- `operator_id` and `processing_timestamp` — establish *who* certified and *when*, the minimum chain-of-custody for an audit response.
- `compliance_certification_status` transitions — `PENDING → CERTIFIED → REVOKED` should be append-only in your registry; a `REVOKED` record must never be silently deleted, since revocation history is itself evidence.

Keep these enumerations mapped to ISO 19115-2 XML elements in your data catalog so the assets stay discoverable and the controlled vocabulary survives export to interagency partners. This same audit-hash discipline underpins the reproducible-pipeline expectations across [Compliance Mapping Frameworks](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/).

## FAQ

### Does attaching this schema make a dataset de-identified?

No. The schema *certifies and documents* de-identification that has already happened upstream. If the geometry handed to `enforce_hipaa_metadata` is still point-level, validation will pass on a well-formed declaration while the data remains identifiable. De-identify first (aggregate, truncate, or apply expert determination), then certify.

### Can I keep the first three ZIP code digits under Safe Harbor?

Only when every ZIP3 sharing those digits has a combined population over 20,000; otherwise the leading digits must be set to `000`. The `population_threshold_applied` field records both that the check ran and which demographic vintage it ran against, because the same ZIP3 can cross the 20,000 line between the decennial census and a later ACS estimate.

### Why store the pipeline configuration hash instead of just a version number?

A version number can be incremented without the underlying configuration actually matching the shipped geometry. The SHA-256 in `audit_hash` is recomputed from the configuration file on disk at export time and compared, so a hash mismatch deterministically catches any drift between "what we certified" and "what we are releasing."

### Coordinate truncation versus jitter — why are they separate enum values?

Truncating to three decimals snaps every point onto a fixed ~111 m grid, which is reversible structure; additive jitter perturbs each point by a random offset. They have different re-identification risk profiles and different effects on spatial-regression assumptions, so conflating them under one label would make a downstream analyst's risk assessment wrong. The enum forces an explicit, auditable choice.

## Related Topics

- [Compliance Mapping Frameworks](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/) — the parent section covering regulatory architecture, validation gates, and audit logging end to end.
- [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) — enforce canonical CRS state before `coordinate_precision` can be interpreted.
- [Precision Standards in Epi Mapping](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/precision-standards-in-epi-mapping/) — how coordinate-precision and rounding tolerances are chosen and defended.
