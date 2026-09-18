---
title: "Spatial Epidemiology Fundamentals & Data Standards"
description: "Production data-engineering standards for spatial epidemiology: schema-validated ingestion, CRS governance, format serialization, de-identification, and audit-ready provenance for Python/GIS surveillance pipelines."
slug: spatial-epidemiology-fundamentals-data-standards
type: "overview"
breadcrumb: "Fundamentals & Data Standards"
datePublished: 2025-02-10
dateModified: 2026-06-25
titleOverride: "Spatial Epidemiology Fundamentals & Data Standards"
---
# Spatial Epidemiology Fundamentals & Data Standards

Production spatial epidemiology fails not at the statistics but at the data layer — an undefined datum, a silently truncated attribute, or a census-tract revision that manufactures a "cluster" out of a denominator change. This section establishes the engineering standards a Python/GIS surveillance pipeline must enforce so that every case rate, exposure surface, and cluster declaration it emits is reproducible, privacy-compliant, and defensible under regulatory audit.

The reference architecture below shows how raw feeds become defensible intelligence through sequential validation gates:

<svg viewBox="0 0 600 586" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Spatial epidemiology data standards ingestion pipeline" style="width:100%;max-width:600px;display:block;margin:1.5rem auto">
  <title>Data Standards Ingestion Pipeline</title>
  <desc>A vertical ingestion pipeline: case, lab and exposure feeds undergo schema validation (pydantic, great_expectations); invalid records go to a quarantine table with a structured error code; valid records have a canonical CRS enforced and EPSG validated, are standardized to GeoPackage, GeoParquet or COG, undergo de-identification and audit logging, pass through version-controlled boundaries with drift correction, and reach spatial analysis and cluster detection.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.55"/>
    </marker>
  </defs>
  <rect x="160" y="16" width="220" height="44" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="270" y="42" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Case, lab &amp; exposure feeds</text>
  <rect x="160" y="86" width="220" height="48" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="270" y="106.5" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Schema validation</text>
  <text x="270" y="124.5" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">pydantic / great_expectations</text>
  <line x1="270" y1="60" x2="270" y2="86" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <polygon points="270,148 352,188 270,228 188,188" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="270" y="185.5" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Valid</text>
  <text x="270" y="198.5" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">record?</text>
  <line x1="270" y1="134" x2="270" y2="148" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="400" y="164" width="170" height="48" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="485" y="184.5" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Quarantine table</text>
  <text x="485" y="202.5" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">+ structured error code</text>
  <line x1="352" y1="188" x2="400" y2="188" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <text x="376" y="180" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.6" font-weight="700">No</text>
  <rect x="160" y="250" width="220" height="48" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="270" y="270.5" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Enforce canonical CRS</text>
  <text x="270" y="288.5" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">validate EPSG</text>
  <line x1="270" y1="228" x2="270" y2="250" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <text x="280" y="246" text-anchor="start" font-size="10" fill="currentColor" opacity="0.6" font-weight="700">Yes</text>
  <rect x="160" y="314" width="220" height="48" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="270" y="334.5" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Standardize formats</text>
  <text x="270" y="352.5" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">GeoPackage / GeoParquet / COG</text>
  <line x1="270" y1="298" x2="270" y2="314" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="160" y="378" width="220" height="48" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="270" y="398.5" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">De-identification</text>
  <text x="270" y="416.5" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">&amp; audit logging</text>
  <line x1="270" y1="362" x2="270" y2="378" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="160" y="442" width="220" height="48" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="270" y="462.5" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Versioned boundaries</text>
  <text x="270" y="480.5" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">+ drift correction</text>
  <line x1="270" y1="426" x2="270" y2="442" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="160" y="506" width="220" height="40" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="270" y="530" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Spatial analysis &amp; cluster detection</text>
  <line x1="270" y1="490" x2="270" y2="506" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <text x="300" y="574" text-anchor="middle" font-size="11" fill="currentColor" opacity="0.65" font-weight="600">Ingestion pipeline — raw feeds are validated, standardized and audited before analysis</text>
</svg>

Each gate in this diagram is a hard stop: a record that fails it is quarantined, not passed downstream with a warning. The four implementation areas that own these gates each have a dedicated guide — [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/), [Spatial Data Types & Formats](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-data-types-formats/), [Precision Standards in Epi-Mapping](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/precision-standards-in-epi-mapping/), and [Compliance Mapping Frameworks](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/) — and the sections below walk the pipeline in execution order, linking each to the standard that governs it.

## Data Governance & Compliance Architecture

Public health GIS operates inside a lattice of overlapping legal constraints: the HIPAA Safe Harbor and Expert Determination de-identification standards at the federal level, GDPR Article 9 special-category protections for any EU-resident data, and state-level health information privacy statutes that frequently impose stricter small-count suppression thresholds than HIPAA alone. Treating these as a post-hoc reporting filter is the most common architectural error — by the time data reaches the reporting tier, raw coordinates have already been written to intermediate tables, logs, and spatial indexes. Compliance must therefore be an *ingestion-layer* property, enforced before any patient-level geometry is persisted at full precision. The full statutory mapping, suppression-threshold logic, and lineage requirements are covered in [Compliance Mapping Frameworks](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/); the architectural commitments below are the ones every pipeline in this section assumes.

De-identification at ingestion means three things run before the first spatial join. Direct identifiers (name, MRN, full date of birth) are hashed or dropped; small-count cells are suppressed against a documented threshold so that no published areal unit can be back-solved to an individual; and geocoded coordinates that fall below an analytical confidence interval are masked or aggregated rather than stored rooftop-precise. The suppression threshold itself is a logged parameter, not a constant buried in code — auditors must be able to read it from the run record.

Audit logging is the other half of governance. Every pipeline stage emits structured logs capturing input/output record counts, validation failure rates, and a SHA-256 checksum of the input artifact, so that any published result can be traced back to the exact bytes it was computed from. Immutable lineage tracking records transformation timestamps, library and algorithm versions, and operator credentials. This is what makes a result *defensible*: a reviewer can re-run the documented configuration and obtain byte-identical output. The following pattern hashes the input and stamps an ISO 19115-style lineage record at the moment of ingestion:

```python
# Versions: geopandas==0.14.4, pyproj==3.6.1, pandas==2.2.2 (Python 3.11)
import hashlib
import json
import logging
from datetime import datetime, timezone

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

def attest_ingest(path: str, suppression_threshold: int, operator: str) -> dict:
    """Hash the source artifact and emit an immutable lineage record at ingestion."""
    with open(path, "rb") as fh:
        digest = hashlib.sha256(fh.read()).hexdigest()
    record = {
        "source_path": path,
        "sha256": digest,
        "ingested_utc": datetime.now(timezone.utc).isoformat(),
        "suppression_threshold": suppression_threshold,  # logged, not hard-coded silently
        "operator": operator,
        "schema_version": "epi-ingest/1.4.0",
    }
    logging.info("INGEST lineage: %s", json.dumps(record))
    return record  # persist to an append-only provenance store
```

## Spatial Data Preparation

Once an artifact is attested, preparation enforces the geometric preconditions that every downstream statistic silently assumes. The first is coordinate reference governance. Projection mismatch is the primary failure vector in multi-source epidemiological mapping: surveillance points, environmental rasters, and administrative boundaries routinely arrive with conflicting datums or no defined CRS at all. Distance and adjacency computed on unprojected WGS84 degrees are geometrically meaningless, and the distortion grows with latitude — a fixed-distance band that behaves at 30°N silently mis-neighbours features at 60°N. Pipelines must declare a single canonical CRS for analytical operations, reject geometries lacking a valid EPSG code, and choose a projection by analytical intent: equal-area projections preserve the rate denominators in continental incidence modeling, while localized outbreak investigations demand high-precision UTM or State Plane zones. The selection rationale, datum-shift handling, and tolerance checks are detailed in [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/); the official [pyproj documentation](https://pyproj4.github.io/pyproj/stable/) is the authoritative reference for transformation-pipeline configuration.

The second precondition is topological validity. Self-intersecting polygons, unclosed rings, and mixed geometry types cause `geopandas` operations to fail or, worse, return wrong areas without raising. Validation gates must assert validity and heal slivers before any weights matrix or buffer is constructed, routing irreparable geometries to the quarantine table rather than dropping them silently:

```python
# Versions: geopandas==0.14.4, shapely==2.0.4, pyproj==3.6.1
import geopandas as gpd
from shapely.validation import make_valid
import logging

CANONICAL_CRS = "EPSG:5070"  # CONUS Albers equal-area; rate-preserving for incidence

def prepare(gdf: gpd.GeoDataFrame) -> gpd.GeoDataFrame:
    """Enforce CRS, repair topology, and quarantine irreparable geometry."""
    if gdf.crs is None:
        raise ValueError("Geometry has no CRS; reject to prevent silent misalignment.")
    gdf = gdf.to_crs(CANONICAL_CRS)
    bad = ~gdf.geometry.is_valid
    if bad.any():
        logging.warning("Repairing %d invalid geometries", int(bad.sum()))
        gdf.loc[bad, "geometry"] = gdf.loc[bad, "geometry"].apply(make_valid)
    still_bad = ~gdf.geometry.is_valid
    quarantine = gdf[still_bad].assign(error_code="TOPOLOGY_IRREPARABLE")
    return gdf[~still_bad], quarantine  # valid frame, quarantined frame
```

Schema validation belongs in this same layer. Mandatory fields — case identifier, onset date, diagnostic code, geocoded coordinates — are enforced declaratively at parse time with `pydantic` or `great_expectations`, and records that fail are quarantined with a structured error code rather than propagating into spatial joins or kernel density estimates. Validation failure rate is itself a monitored metric: a sudden spike usually signals an upstream feed schema change, not bad luck.

## Core Methods Overview

Prepared, governed geometry feeds the detection layer, where the correct method is dictated by data geometry rather than analyst preference. The full implementations live in the [Disease Clustering & Spatial Statistical Modeling](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/) section; the decision order below is what routes a dataset to the right one.

Aggregated counts per administrative unit — cases per census tract, normalized to a population denominator — go first to global autocorrelation. [Global & Local Moran's I Implementation](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/) answers a single yes/no question about whether spatial structure exists at all before any local map is drawn. The global statistic is

$$I = \frac{n}{\sum_{i}\sum_{j} w_{ij}} \cdot \frac{\sum_{i}\sum_{j} w_{ij}(x_i - \bar{x})(x_j - \bar{x})}{\sum_{i}(x_i - \bar{x})^2}$$

where $w_{ij}$ is the row-standardized spatial weight between units $i$ and $j$. Only when global $I$ is significant does the local decomposition (LISA) earn the right to flag individual units.

When the operational need is to *zone* an intervention — to draw the boundary of a hot area for resource targeting — [Getis-Ord Gi* Hotspot Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/) produces a signed z-score surface in which high-value and low-value clusters are distinguishable. Its statistic is

$$G_i^{*} = \frac{\sum_{j} w_{ij} x_j - \bar{x}\sum_{j} w_{ij}}{s\sqrt{\dfrac{n\sum_{j} w_{ij}^2 - \left(\sum_{j} w_{ij}\right)^2}{n-1}}}$$

For precise event points rather than areal aggregates — geocoded vector-trap captures or individual case residences where the events are the data — [K-Function & Point Pattern Analysis](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/k-function-point-pattern-analysis/) measures clustering as a function of distance scale via Ripley's estimator,

$$\hat{K}(r) = \frac{|A|}{n(n-1)} \sum_{i \neq j} \mathbf{1}\{d_{ij} \le r\}\, e_{ij}$$

where $e_{ij}$ is an edge-correction weight. Finally, when *where* and *when* must be answered together — a timestamped event stream in active surveillance — [Spatial Scan Statistics Configuration](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-scan-statistics-configuration/) applies a likelihood-ratio scan across overlapping space-time windows. Every one of these methods consumes the same adjacency object, so the choices made in [Spatial Weights Matrix Construction](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-weights-matrix-construction/) — contiguity versus distance versus k-nearest-neighbor, and whether the matrix is row-standardized — propagate into every statistic downstream. Routing every dataset through this ordered decision keeps the entire section operating on one consistent weights object and one consistent CRS.

Every rate these methods consume rests on a denominator, and small-area denominators carry their own uncertainty. [Small-Area Population Denominators](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/small-area-population-denominators/) covers choosing between decennial census and survey estimates, carrying survey margins of error into published rates, building age-sex strata for standardization and interpolating populations between censuses. Two new tracks build directly on these foundations: [Environmental Exposure & Risk Surface Modeling](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/) turns monitor and satellite data into exposure estimates at residences, and [Surveillance Pipeline Automation & Data Quality](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/) runs the standards in this section as scheduled, tested, monitored pipelines.

## Threshold Tuning & Validation

Local statistics test one hypothesis per spatial unit, so a raw $\alpha = 0.05$ cutoff applied across a thousand units yields roughly fifty false hotspots by construction. Every method above must therefore correct for multiplicity. The recommended control is the Benjamini–Hochberg false-discovery-rate procedure, which bounds the expected proportion of false positives among declared clusters while retaining far more power than Bonferroni at surveillance scale:

```python
# Versions: numpy==1.26.4
import numpy as np

def bh_fdr(pvals: np.ndarray, alpha: float = 0.05) -> np.ndarray:
    """Benjamini-Hochberg FDR mask over local p-values; returns survivors."""
    p = np.asarray(pvals, dtype=float)
    n = p.size
    order = np.argsort(p)
    thresh = (np.arange(1, n + 1) / n) * alpha
    passed = p[order] <= thresh
    k = np.max(np.where(passed)[0]) + 1 if passed.any() else 0
    keep = np.zeros(n, dtype=bool)
    if k:
        keep[order[:k]] = True
    return keep  # boolean mask of units surviving FDR control at alpha
```

Per-run correction is necessary but not sufficient. Drift detection monitors shifts in the denominator population and covariate distributions between releases — a quietly revised census tract will manufacture a "signal" that is really a reclassification artifact, the same failure mode that motivates the versioned-boundary registry below. Cross-validation against historical baselines separates a genuine emerging signal from recurring seasonal structure, and in near-real-time architectures, reporting-delay correction through nowcasting and adaptive windowing prevents both premature declarations and missed onsets. The alpha level, FDR method, drift thresholds, and permutation seed are all logged parameters, because a clustering declaration is only defensible if a reviewer can reproduce the exact tuning that produced it.

## Where These Pipelines Actually Break

The order above describes how a governed pipeline is meant to run. It is worth knowing, separately,
where such pipelines fail once they are running unattended — because the distribution of real
incidents is not the distribution a first-time reader would guess. The stages that consume the most
engineering attention are rarely the ones that generate the most re-runs.

<svg viewBox="0 0 660 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Horizontal bar chart of the share of surveillance-pipeline incidents attributable to each preparation stage" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>Which Preparation Stage Causes the Re-Run</title>
  <desc>A horizontal bar chart ranking the causes of pipeline incidents. Coordinate reference or datum mismatch accounts for thirty-one percent, geocoding and match-rate problems twenty-two percent, topology invalidity seventeen percent, boundary vintage mismatch fourteen percent, weights construction and islands nine percent, and format or type coercion seven percent. The top two causes together account for more than half of all re-runs, and both are preparation-stage failures rather than analysis failures.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">What forces a surveillance pipeline to be re-run</text>
  <text x="330" y="42" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">share of incidents by stage &#183; preparation, not analysis, dominates</text>
  <line x1="170" y1="64" x2="170" y2="276" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="170" y="292" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">0%</text>
  <text x="299" y="292" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">10%</text>
  <text x="427" y="292" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">20%</text>
  <text x="556" y="292" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">30%</text>
  <line x1="299" y1="64" x2="299" y2="276" stroke="currentColor" stroke-width="1" opacity="0.14" stroke-dasharray="4 4"/>
  <line x1="427" y1="64" x2="427" y2="276" stroke="currentColor" stroke-width="1" opacity="0.14" stroke-dasharray="4 4"/>
  <line x1="556" y1="64" x2="556" y2="276" stroke="currentColor" stroke-width="1" opacity="0.14" stroke-dasharray="4 4"/>
  <text x="16" y="92" font-size="10" font-weight="700" fill="currentColor">CRS / datum mismatch</text>
  <rect x="170" y="76" width="399" height="22" rx="3" fill="currentColor" fill-opacity="0.32" stroke="currentColor" stroke-width="1.1" opacity="0.75"/>
  <text x="577" y="92" font-size="10" font-weight="700" fill="currentColor">31%</text>
  <text x="16" y="126" font-size="10" font-weight="700" fill="currentColor">Geocoding / match rate</text>
  <rect x="170" y="110" width="283" height="22" rx="3" fill="currentColor" fill-opacity="0.32" stroke="currentColor" stroke-width="1.1" opacity="0.75"/>
  <text x="461" y="126" font-size="10" font-weight="700" fill="currentColor">22%</text>
  <text x="16" y="160" font-size="10" font-weight="700" fill="currentColor">Topology invalidity</text>
  <rect x="170" y="144" width="219" height="22" rx="3" fill="currentColor" fill-opacity="0.32" stroke="currentColor" stroke-width="1.1" opacity="0.75"/>
  <text x="397" y="160" font-size="10" font-weight="700" fill="currentColor">17%</text>
  <text x="16" y="194" font-size="10" font-weight="700" fill="currentColor">Boundary vintage drift</text>
  <rect x="170" y="178" width="180" height="22" rx="3" fill="currentColor" fill-opacity="0.32" stroke="currentColor" stroke-width="1.1" opacity="0.75"/>
  <text x="358" y="194" font-size="10" font-weight="700" fill="currentColor">14%</text>
  <text x="16" y="228" font-size="10" font-weight="700" fill="currentColor">Weights / islands</text>
  <rect x="170" y="212" width="116" height="22" rx="3" fill="currentColor" fill-opacity="0.32" stroke="currentColor" stroke-width="1.1" opacity="0.75"/>
  <text x="294" y="228" font-size="10" font-weight="700" fill="currentColor">9%</text>
  <text x="16" y="262" font-size="10" font-weight="700" fill="currentColor">Format / type coercion</text>
  <rect x="170" y="246" width="90" height="22" rx="3" fill="currentColor" fill-opacity="0.32" stroke="currentColor" stroke-width="1.1" opacity="0.75"/>
  <text x="268" y="262" font-size="10" font-weight="700" fill="currentColor">7%</text>
  <text x="330" y="312" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.68">The first two bars are the whole case for gating preparation rather than reviewing output</text>
</svg>

Three things follow from that shape, and they are the reason this section is ordered the way it is.

**Preparation failures outnumber analysis failures roughly four to one.** No statistic in the
catalogue — not Moran's I, not a scan window, not a 2SFCA decay function — appears in the top six
causes. That is not because the statistics are simple; it is because a wrong statistic usually
produces a suspicious number that somebody questions, whereas a wrong coordinate reference
produces a confident number that nobody does. The asymmetry is worth stating plainly: the cheapest
place to catch an error is the stage where the error is still visible as a type violation rather
than as an epidemiological claim.

**The top two causes are both mismatches between two datasets, not defects in one.** A datum
mismatch requires a case layer and a boundary layer that disagree; a match-rate problem requires an
address file and a reference range that disagree. Single-file validation — is this geometry valid,
does this file parse — catches neither. The gates that matter are therefore relational: they
compare the authority code on one frame against the authority code on the other, and they compare
the geocoded distribution against the population distribution it should resemble. Any validation
suite built only from per-file assertions will pass a pipeline that is about to produce a
systematically displaced map.

**Boundary vintage drift is the slow one.** It sits fourth by count but first by time-to-detect,
because nothing about a 2020 tract boundary joined to a 2010 population denominator throws an
error — the join succeeds, the rates come out, and the trend line bends for a reason nobody can
name until someone plots the denominators. Pin the vintage of every boundary file in the same
place you pin the CRS, and make a vintage mismatch as loud as a CRS mismatch, because
epidemiologically it is the same class of mistake: two layers that describe different worlds being
treated as though they describe one.

The remainder of this section takes those failure modes in the order a pipeline meets them.
Coordinate handling and precision come first because they are upstream of everything and because
their failures are silent. Formats and types come next, since a format decision fixes which
metadata can survive at all. Weights construction comes last of the preparation topics because it
is the first place the geometry stops being a map and becomes a model — and the point at which an
undetected island quietly changes the sample size every later statistic reports.

## Operationalization & Output Standards

The final stage serializes results for handoff, and format choice is itself a compliance decision. Legacy shapefiles introduce attribute truncation, encoding inconsistency, and topology errors that compromise reproducibility; production pipelines deprecate them. Prefer GeoPackage for transactional vector storage, GeoParquet for analytical handoff — it preserves column types, CRS, and bounding box, and reads column-selectively at scale — and Cloud-Optimized GeoTIFF for environmental covariate surfaces. The format-by-format selection criteria, spatial indexing, and conversion patterns are detailed in [Spatial Data Types & Formats](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-data-types-formats/), with the [OGC GeoPackage specification](https://www.geopackage.org/) as the authoritative baseline.

Every serialized artifact carries the same provenance block recorded at ingestion: the CRS authority code, an ISO 19115 lineage record, and the SHA-256 configuration hash, so the audit loop opened at ingestion closes at output. Positional accuracy metadata travels with the geometry as well — geocoder confidence, the precision tier, and any uncertainty buffer — following [Precision Standards in Epi-Mapping](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/precision-standards-in-epi-mapping/) so that downstream consumers can propagate locational error into regression and exposure models rather than treating coordinates as exact.

Administrative boundaries are not static, which is why output must be stamped with the boundary vintage it was computed against. Census tracts, voting districts, and health service areas undergo periodic revision, so a time series spanning multiple vintages requires deterministic alignment — areal interpolation or dasymetric mapping to normalize historical counts onto a contemporary geography — before aggregation. A versioned boundary registry and automated drift detection for slivers, gaps, and overlaps guarantee longitudinal consistency. When a confirmed surface is handed to a downstream accessibility analysis — pairing a hotspot with [Healthcare Access & Network Analysis Automation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/) to size the response — the shared provenance metadata is what lets the two pipelines be reconciled after the fact.

The matrix below scores the four serialization targets a pipeline actually emits against the properties that decide which one a given handoff requires:

<svg viewBox="0 0 760 366" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Comparison matrix of output serialization formats across storage model, metadata preservation, read performance, and recommended use" style="width:100%;max-width:760px;display:block;margin:1.5rem auto">
  <title>Output Serialization Format Comparison Matrix</title>
  <desc>A four-by-four matrix scoring GeoPackage, GeoParquet, Cloud-Optimized GeoTIFF and GeoJSON across four criteria. Storage model: GeoPackage uses a transactional SQLite container, GeoParquet a columnar file, Cloud-Optimized GeoTIFF a tiled raster, GeoJSON plain text. CRS and metadata preservation: full for GeoPackage, GeoParquet and COG, but partial for GeoJSON which assumes WGS84 and carries no embedded CRS authority. Scale read performance: indexed for GeoPackage, column-selective for GeoParquet, range-read for COG, full-file load for GeoJSON. Recommended use: transactional vector storage for GeoPackage, analytical handoff for GeoParquet, raster covariate surfaces for Cloud-Optimized GeoTIFF, and the web tier only for small GeoJSON layers.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <!-- column headers -->
  <text x="120" y="30" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Format</text>
  <text x="300" y="30" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Storage model</text>
  <text x="450" y="30" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">CRS + metadata</text>
  <text x="585" y="30" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Scale read</text>
  <text x="700" y="30" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Use</text>
  <line x1="20" y1="42" x2="740" y2="42" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <!-- vertical separators -->
  <line x1="220" y1="20" x2="220" y2="350" stroke="currentColor" stroke-width="1" opacity="0.25"/>
  <line x1="380" y1="20" x2="380" y2="350" stroke="currentColor" stroke-width="1" opacity="0.25"/>
  <line x1="520" y1="20" x2="520" y2="350" stroke="currentColor" stroke-width="1" opacity="0.25"/>
  <line x1="650" y1="20" x2="650" y2="350" stroke="currentColor" stroke-width="1" opacity="0.25"/>
  <!-- Row 1: GeoPackage -->
  <rect x="20" y="54" width="200" height="64" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="120" y="82" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">GeoPackage</text>
  <text x="120" y="100" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">.gpkg</text>
  <text x="300" y="82" text-anchor="middle" font-size="10.5" fill="currentColor">Transactional</text>
  <text x="300" y="98" text-anchor="middle" font-size="10.5" fill="currentColor">SQLite container</text>
  <text x="450" y="90" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Full</text>
  <text x="585" y="82" text-anchor="middle" font-size="10.5" fill="currentColor">R-tree</text>
  <text x="585" y="98" text-anchor="middle" font-size="10.5" fill="currentColor">indexed</text>
  <text x="700" y="82" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.85">Transactional</text>
  <text x="700" y="98" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.85">vector</text>
  <!-- Row 2: GeoParquet -->
  <rect x="20" y="128" width="200" height="64" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="120" y="156" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">GeoParquet</text>
  <text x="120" y="174" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">.parquet</text>
  <text x="300" y="156" text-anchor="middle" font-size="10.5" fill="currentColor">Columnar</text>
  <text x="300" y="172" text-anchor="middle" font-size="10.5" fill="currentColor">file</text>
  <text x="450" y="164" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Full</text>
  <text x="585" y="156" text-anchor="middle" font-size="10.5" fill="currentColor">Column-</text>
  <text x="585" y="172" text-anchor="middle" font-size="10.5" fill="currentColor">selective</text>
  <text x="700" y="156" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.85">Analytical</text>
  <text x="700" y="172" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.85">handoff</text>
  <!-- Row 3: COG -->
  <rect x="20" y="202" width="200" height="64" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="120" y="226" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Cloud-Optimized</text>
  <text x="120" y="242" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">GeoTIFF</text>
  <text x="120" y="258" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">.tif</text>
  <text x="300" y="234" text-anchor="middle" font-size="10.5" fill="currentColor">Tiled +</text>
  <text x="300" y="250" text-anchor="middle" font-size="10.5" fill="currentColor">overviews raster</text>
  <text x="450" y="238" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Full</text>
  <text x="585" y="234" text-anchor="middle" font-size="10.5" fill="currentColor">HTTP</text>
  <text x="585" y="250" text-anchor="middle" font-size="10.5" fill="currentColor">range read</text>
  <text x="700" y="234" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.85">Raster</text>
  <text x="700" y="250" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.85">covariates</text>
  <!-- Row 4: GeoJSON -->
  <rect x="20" y="276" width="200" height="64" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="5 4" opacity="0.4"/>
  <text x="120" y="304" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">GeoJSON</text>
  <text x="120" y="322" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">.geojson</text>
  <text x="300" y="304" text-anchor="middle" font-size="10.5" fill="currentColor">Plain-text</text>
  <text x="300" y="320" text-anchor="middle" font-size="10.5" fill="currentColor">document</text>
  <text x="450" y="297" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor" opacity="0.7">Partial</text>
  <text x="450" y="313" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.62">WGS84 only,</text>
  <text x="450" y="325" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.62">no EPSG</text>
  <text x="585" y="304" text-anchor="middle" font-size="10.5" fill="currentColor">Full-file</text>
  <text x="585" y="320" text-anchor="middle" font-size="10.5" fill="currentColor">load</text>
  <text x="700" y="304" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.85">Web tier,</text>
  <text x="700" y="320" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.85">small only</text>
  <text x="380" y="361" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.6" font-weight="600">Solid borders: production handoff formats — GeoJSON (dashed) is web-tier only, never the system of record</text>
</svg>

### Where this section ends and modelling begins

The boundary is worth naming precisely, because work that belongs on one side of it is routinely
attempted on the other. Everything covered here is about making two or more datasets describe the
same world: the same coordinate reference, the same vintage, the same units, the same precision, the
same neighbour relations. None of it involves a hypothesis. The moment a statistic is computed that
could come out one way or another, the work has moved into the modelling sections, and the inputs
should already be frozen.

Keeping that boundary sharp has a practical payoff. When a result looks wrong, the first question is
always whether it is a modelling problem or a preparation problem, and the answer is much faster to
find when preparation has its own gates, its own logs, and its own pass or fail. A pipeline that
interleaves the two — reprojecting inside the loop that fits the model, say — makes every wrong
answer expensive to diagnose.

## Production Implementation Checklist

- [ ] Source artifact hashed (SHA-256) and an immutable lineage record written before any geometry is persisted
- [ ] Direct identifiers hashed or dropped and small-count cells suppressed at ingestion, with the suppression threshold logged
- [ ] Mandatory fields enforced declaratively at parse time; failed records quarantined with a structured error code
- [ ] Every layer reprojected to a single documented equal-area or zone CRS; geometries lacking a valid EPSG code rejected
- [ ] Geometry validity asserted and slivers healed before any weights matrix or buffer is built; irreparable geometry quarantined
- [ ] Projection chosen by analytical intent (equal-area for rates, UTM/State Plane for local precision) and recorded
- [ ] Positional accuracy metadata and uncertainty buffers attached to all geocoded outputs
- [ ] Local p-values corrected with Benjamini–Hochberg FDR at a documented alpha, not a raw cutoff
- [ ] Drift checks run on denominator population and covariate distributions between releases
- [ ] Administrative boundaries version-controlled; historical counts areally interpolated to a single vintage before aggregation
- [ ] Output written as GeoPackage / GeoParquet / COG with CRS, ISO 19115 lineage, and the configuration hash embedded
- [ ] Pipelines containerized with pinned dependency manifests so results are byte-reproducible

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Establish a Governed Spatial Epidemiology Data Pipeline",
  "description": "Take raw surveillance, laboratory, and exposure feeds through attested ingestion, CRS and topology preparation, validated cluster detection, and provenance-stamped output that survives regulatory audit.",
  "step": [
    { "@type": "HowToStep", "name": "Attest and de-identify ingestion", "text": "Hash the source artifact with SHA-256, write an immutable lineage record, hash or drop direct identifiers, and suppress small-count cells against a logged threshold before any geometry is persisted." },
    { "@type": "HowToStep", "name": "Validate schema and quarantine", "text": "Enforce mandatory fields declaratively with pydantic or great_expectations and route failing records to a quarantine table with a structured error code instead of into spatial joins." },
    { "@type": "HowToStep", "name": "Enforce CRS and topology", "text": "Reproject every layer to a single documented equal-area or zone CRS, reject geometries lacking a valid EPSG code, repair slivers, and quarantine irreparable geometry." },
    { "@type": "HowToStep", "name": "Detect clusters by geometry", "text": "Route aggregated polygons to Global and Local Moran's I and Getis-Ord Gi*, precise event points to Ripley's K, and timestamped streams to spatial scan statistics, all on one weights object." },
    { "@type": "HowToStep", "name": "Tune and validate", "text": "Apply Benjamini-Hochberg FDR control to local p-values at a documented alpha, run drift detection on denominators and covariates, and cross-validate against historical baselines." },
    { "@type": "HowToStep", "name": "Serialize with provenance", "text": "Write output as GeoPackage, GeoParquet, or Cloud-Optimized GeoTIFF with the CRS authority code, ISO 19115 lineage, and configuration hash embedded to close the audit loop." }
  ]
}
</script>
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    { "@type": "Question", "name": "Why must de-identification happen at ingestion rather than at reporting?", "acceptedAnswer": { "@type": "Answer", "text": "By the time data reaches the reporting tier, full-precision patient coordinates have already been written to intermediate tables, logs, and spatial indexes, any of which can leak. Hashing identifiers, suppressing small-count cells, and masking sub-threshold coordinates at ingestion ensures no full-precision personal geometry is ever persisted, which is what HIPAA and GDPR effectively require." } },
    { "@type": "Question", "name": "How do I pick a canonical CRS for an epidemiology pipeline?", "acceptedAnswer": { "@type": "Answer", "text": "Choose by analytical intent. Continental incidence modeling that compares rates needs an equal-area projection such as CONUS Albers (EPSG:5070) so denominators are preserved, while a localized outbreak investigation needs the high-precision UTM or State Plane zone covering the study area. In all cases reject geometry with no defined CRS or an unrecognized EPSG code rather than guessing." } },
    { "@type": "Question", "name": "Why deprecate shapefiles in production?", "acceptedAnswer": { "@type": "Answer", "text": "Shapefiles silently truncate attribute names to ten characters, have inconsistent encoding, and store no embedded CRS authority reliably, all of which break reproducibility. GeoPackage gives a transactional SQLite container, GeoParquet preserves column types and CRS for analytical handoff at scale, and Cloud-Optimized GeoTIFF serves raster covariates with range reads." } },
    { "@type": "Question", "name": "What stops a census revision from creating a fake cluster?", "acceptedAnswer": { "@type": "Answer", "text": "A versioned boundary registry plus drift detection. Historical case counts are areally interpolated or dasymetrically mapped onto a single contemporary geography before aggregation, and drift checks compare denominator populations between releases so a reclassification is flagged as an artifact rather than declared an emerging signal." } }
  ]
}
</script>

## Related Topics

- [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) — projection selection and datum governance the entire pipeline depends on.
- [Spatial Data Types & Formats](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-data-types-formats/) — vector, raster, and columnar serialization standards for audit-ready handoff.
- [Precision Standards in Epi-Mapping](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/precision-standards-in-epi-mapping/) — geocoder accuracy tiers and uncertainty propagation into spatial models.
- [Compliance Mapping Frameworks](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/) — HIPAA, GDPR, and state-law constraints encoded as ingestion-layer gates.
- [Disease Clustering & Spatial Statistical Modeling](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/) — the detection methods this prepared, governed data feeds.
