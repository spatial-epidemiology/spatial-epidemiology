---
titleOverride: "Spatial Scan Statistics Configuration"
---
# Spatial Scan Statistics Configuration: Production-Grade Implementation for Public Health Surveillance

This guide is part of [Disease Clustering & Spatial Statistical Modeling](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/), and covers how to configure, run, and audit the spatial and space-time scan statistic (the Kulldorff scan, implemented in SaTScan) so a surveillance team can answer one question with a defensible answer: *where — and when — is the single most likely disease cluster, given a null of spatial randomness?* The operational purpose is to convert raw case, control, and population-at-risk tables into a reproducible likelihood-ratio screen whose every threshold, seed, and parameter file is version-locked and audit-ready.

<svg viewBox="0 0 780 182" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Five-stage spatial scan statistics configuration pipeline" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Spatial Scan Statistics Configuration Pipeline</title>
  <desc>Five stages connected left to right: Prepare data and validate CRS, Isolate configuration parameters (model, window, baseline), Run the scan (SaTScan likelihood ratio), Apply Monte Carlo significance and Gumbel correction, and Export validated clusters with an audit log.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.55"/>
    </marker>
  </defs>
  <rect x="8" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="74" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Prepare Data</text>
  <text x="74" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">validate CRS,</text>
  <text x="74" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">aggregate units</text>
  <rect x="166" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="232" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Configure</text>
  <text x="232" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">model, window,</text>
  <text x="232" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">baseline</text>
  <line x1="142" y1="73" x2="164" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="324" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="390" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Run Scan</text>
  <text x="390" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">SaTScan</text>
  <text x="390" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">likelihood ratio</text>
  <line x1="300" y1="73" x2="322" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="482" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="548" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Significance</text>
  <text x="548" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">Monte Carlo,</text>
  <text x="548" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">Gumbel</text>
  <line x1="458" y1="73" x2="480" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="640" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="706" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Export Clusters</text>
  <text x="706" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">validated +</text>
  <text x="706" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">audit log</text>
  <line x1="616" y1="73" x2="638" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <text x="390" y="168" text-anchor="middle" font-size="11" font-weight="600" fill="currentColor" opacity="0.65">Scan configuration — parameters are isolated and version-locked before each significance run</text>
</svg>

## Concept & Epidemiological Alignment

The scan statistic moves a variable-radius window across the study region, and for each candidate window tests whether the risk inside the window differs from the risk outside. Unlike fixed-neighborhood local statistics such as [Getis-Ord Gi* Hotspot Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/), which evaluate each areal unit against a global mean, the scan dynamically resizes circular (or elliptical) windows to *maximize* a likelihood ratio and then reports the single window — the most likely cluster — with the strongest evidence of elevated risk. Because that maximization is itself a multiple-comparisons problem, significance is calibrated by Monte Carlo simulation rather than read off a closed-form distribution.

For a Poisson model, each candidate window $Z$ is scored by the log likelihood ratio against a null of constant risk:

$$\text{LLR}(Z) = c_Z \ln\!\left(\frac{c_Z}{e_Z}\right) + (C - c_Z)\ln\!\left(\frac{C - c_Z}{C - e_Z}\right)\;\;\text{when}\;\; \frac{c_Z}{e_Z} > \frac{C - c_Z}{C - e_Z}$$

where $c_Z$ is the observed case count inside the window, $e_Z$ the count expected under the null given the population at risk, and $C$ the total cases. The window maximizing $\text{LLR}(Z)$ is the candidate cluster; its p-value is the rank of its statistic among the maxima from many random reshufflings of case labels.

Three assumptions must hold before a scan result is epidemiologically defensible:

- **The baseline encodes risk, not just counts.** $e_Z$ must come from a population-at-risk layer (or a covariate-adjusted expectation), or the scan reports population density as "clustering." Where age or sex strongly modify risk, supply an indirectly standardized expected count rather than crude population.
- **Spatial support is discrete and topologically sound.** The scan needs case, control, and population tabulated against the same location IDs and coordinates. Mixing tract centroids with raw geocodes corrupts both the window geometry and the denominator.
- **The window shape matches the plausible cluster geometry.** Circular windows recover compact clusters; elongated transmission corridors (a river, a road) need elliptical windows or a flexibly-shaped scan, or they are truncated below detection.

## Method Selection

| Surveillance question | Preferred method | Why not the scan statistic |
| --- | --- | --- |
| Where *and when* is the single most likely cluster, scanning many windows? | **Spatial / space-time scan statistic** | — |
| Which fixed areal units are significant high/low intensity? | [Getis-Ord Gi* Hotspot Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/) | The scan reports clusters, not a per-unit z-score surface. |
| Does *any* global clustering exist before localizing? | [Global & Local Moran's I Implementation](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/) | The scan always returns a most-likely window even when global signal is weak. |
| At *what distance scale* do raw point events cluster? | [K-Function & Point Pattern Analysis](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/k-function-point-pattern-analysis/) | The scan fixes a maximum window size; it does not profile clustering across a continuum of scales. |

A common production pattern confirms global autocorrelation with [Moran's I](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/) first, then runs the scan only when global signal is present — this avoids over-interpreting the most-likely window when the region is, in fact, spatially random. For retrospective historical reviews with a temporal baseline, the configuration specializes in [Configuring SaTScan for Retrospective Cluster Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-scan-statistics-configuration/configuring-satscan-for-retrospective-cluster-detection/).

The scan operates by centering candidate circular (or elliptical) windows on every location and expanding each radius up to the configured `MaxSpatialSize` ceiling. For each window the engine computes a likelihood ratio comparing observed-versus-expected counts inside the window against the remainder; the window maximizing this ratio becomes the *most likely cluster*. Monte Carlo replicates then reshuffle case labels under the null to calibrate a p-value. The `MaxSpatialSize` ceiling is the single most consequential parameter: set it too wide and the maximizing window engulfs unrelated background, diluting the signal; set it too tight and a genuine cluster is truncated below detection.

<svg viewBox="0 0 780 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="How the spatial scan window grows around a candidate location and selects the most likely cluster by likelihood ratio" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Scanning Window Mechanism and Likelihood Ratio Selection</title>
  <desc>A map of case and control points overlaid with three concentric candidate circular windows of increasing radius centered on one location. A small window captures few cases, a mid-sized window captures a dense excess of cases and yields the maximum likelihood ratio (the most likely cluster), and an oversized window dilutes the signal by absorbing background. A side panel shows the likelihood ratio peaking at the mid radius and the MaxSpatialSize ceiling cutting off larger windows.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="scan-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <!-- map panel -->
  <rect x="8" y="34" width="430" height="234" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.35"/>
  <text x="20" y="26" font-size="12" font-weight="700" fill="currentColor">Candidate windows sweep every location</text>
  <!-- background control points -->
  <g fill="currentColor" opacity="0.3">
    <circle cx="60" cy="80" r="3"/><circle cx="110" cy="60" r="3"/><circle cx="160" cy="90" r="3"/>
    <circle cx="380" cy="70" r="3"/><circle cx="410" cy="120" r="3"/><circle cx="70" cy="200" r="3"/>
    <circle cx="120" cy="240" r="3"/><circle cx="360" cy="220" r="3"/><circle cx="400" cy="250" r="3"/>
    <circle cx="300" cy="60" r="3"/><circle cx="40" cy="140" r="3"/><circle cx="410" cy="180" r="3"/>
    <circle cx="330" cy="250" r="3"/><circle cx="90" cy="120" r="3"/>
  </g>
  <!-- excess cases clustered around the centre -->
  <g fill="currentColor">
    <circle cx="225" cy="150" r="3.6"/><circle cx="245" cy="138" r="3.6"/><circle cx="210" cy="165" r="3.6"/>
    <circle cx="240" cy="170" r="3.6"/><circle cx="258" cy="158" r="3.6"/><circle cx="218" cy="140" r="3.6"/>
    <circle cx="200" cy="150" r="3.6"/><circle cx="255" cy="175" r="3.6"/><circle cx="232" cy="155" r="3.6"/>
    <circle cx="270" cy="148" r="3.6"/>
  </g>
  <!-- candidate windows centred on cluster -->
  <circle cx="232" cy="155" r="28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="4 3" opacity="0.55"/>
  <circle cx="232" cy="155" r="55" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.95"/>
  <circle cx="232" cy="155" r="92" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2 4" opacity="0.4"/>
  <circle cx="232" cy="155" r="2.5" fill="currentColor"/>
  <text x="232" y="100" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">small: too few</text>
  <text x="232" y="218" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">most likely cluster</text>
  <text x="232" y="258" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.6">oversized: dilutes signal</text>
  <!-- legend -->
  <circle cx="300" cy="118" r="3.6" fill="currentColor"/><text x="310" y="121" font-size="9.5" fill="currentColor" opacity="0.8">case</text>
  <circle cx="345" cy="118" r="3" fill="currentColor" opacity="0.3"/><text x="354" y="121" font-size="9.5" fill="currentColor" opacity="0.6">control</text>
  <!-- likelihood ratio panel -->
  <rect x="462" y="34" width="310" height="234" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.35"/>
  <text x="474" y="26" font-size="12" font-weight="700" fill="currentColor">Likelihood ratio vs. window radius</text>
  <!-- axes -->
  <line x1="500" y1="240" x2="752" y2="240" stroke="currentColor" stroke-width="1.3" opacity="0.6" marker-end="url(#scan-arr)"/>
  <line x1="500" y1="240" x2="500" y2="60" stroke="currentColor" stroke-width="1.3" opacity="0.6" marker-end="url(#scan-arr)"/>
  <text x="752" y="258" text-anchor="end" font-size="9.5" fill="currentColor" opacity="0.7">radius</text>
  <text x="494" y="64" text-anchor="end" font-size="9.5" fill="currentColor" opacity="0.7">LR</text>
  <!-- curve: rises to a peak then falls -->
  <path d="M500,232 C540,228 560,120 600,98 C625,84 640,96 660,150 C685,212 720,228 740,232" fill="none" stroke="currentColor" stroke-width="2.2" opacity="0.9"/>
  <!-- peak marker -->
  <circle cx="612" cy="92" r="4" fill="currentColor"/>
  <line x1="612" y1="92" x2="612" y2="240" stroke="currentColor" stroke-width="1" stroke-dasharray="3 3" opacity="0.5"/>
  <text x="612" y="84" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">peak = selected window</text>
  <!-- MaxSpatialSize ceiling -->
  <line x1="690" y1="60" x2="690" y2="240" stroke="currentColor" stroke-width="1.6" stroke-dasharray="5 4" opacity="0.7"/>
  <text x="690" y="54" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">MaxSpatialSize</text>
  <text x="700" y="160" text-anchor="end" font-size="9" fill="currentColor" opacity="0.55">windows beyond</text>
  <text x="700" y="174" text-anchor="end" font-size="9" fill="currentColor" opacity="0.55">ceiling not tested</text>
  <text x="390" y="290" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.65">The radius maximizing LR below the MaxSpatialSize cap defines the candidate cluster, then validated by Monte Carlo</text>
</svg>

## Spatial Data Prerequisites

Configuration failures frequently originate upstream from topological inconsistencies or misaligned population denominators, so the prerequisites are non-negotiable before a single window is scored:

- **Geometry type.** The scan consumes location *points* (centroids or geocodes) plus three aligned tables — cases (`.cas`), population (`.pop`), and coordinates (`.geo`) — all keyed on the same stable location ID. Polygon inputs must be reduced to a representative point with a documented rule (population-weighted centroid preferred over geometric centroid).
- **CRS projection.** Project case, control, and population-at-risk coordinates to a single area-preserving or distance-preserving CRS (for example a UTM zone, EPSG:326xx) before centroid extraction, following the canonical [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) selection rules. Cartesian coordinates feed SaTScan's `CoordinatesType=0`; latitude/longitude feed `CoordinatesType=1` and trigger great-circle distances.
- **Topology checks.** Reject empty or invalid geometries, assert one coordinate per location ID, and cross-validate population extents against official census boundaries so the denominator covers exactly the case support — no leakage, no gaps.
- **Minimum sample size.** With very few cases the maximizing window is unstable and Monte Carlo cannot resolve small p-values ($p_{\min} = 1/(n_{\text{sims}}+1)$). Pool reporting periods or coarsen the support rather than scanning a near-empty surface.
- **Covariate / baseline requirements.** Supply an expected-count or population denominator that reflects risk. Where age or sex modify incidence, pass an indirectly standardized expected count so a hotspot reflects elevated *risk* rather than an elevated *denominator*.

When processing protected health information, geomasking, coordinate jittering, or k-anonymity aggregation must precede statistical ingestion, and the disclosure parameters must be recorded with the run per the site's [Compliance Mapping Frameworks](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/).

## Production Implementation

The following pipeline enforces CRS alignment, deterministic seed fixation, configuration hashing, and parameter-file generation. SaTScan reads every input path and setting from a single parameter file (`.prm`); the executable is invoked with that file path as its sole positional argument. Geometry validation and tabulation use the project's standard Python GIS stack.

```python
# geopandas==0.14.4  pyproj==3.6.1  shapely==2.0.4  pandas==2.2.2  (Python 3.11)
# SaTScan >= 10.1 CLI on PATH (https://www.satscan.org)
import hashlib
import json
import logging
import subprocess
from pathlib import Path

import geopandas as gpd
import pandas as pd

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(asctime)s %(message)s")
log = logging.getLogger("scan")

TARGET_CRS = "EPSG:32618"  # UTM 18N — distance-preserving for the study extent


def validate_inputs(cases_gdf: gpd.GeoDataFrame, pop_gdf: gpd.GeoDataFrame,
                    crs: str = TARGET_CRS) -> tuple[gpd.GeoDataFrame, gpd.GeoDataFrame]:
    """Enforce CRS alignment and topological soundness before tabulation."""
    out = []
    for gdf, name in ((cases_gdf, "cases"), (pop_gdf, "pop")):
        if gdf.crs is None:
            raise ValueError(f"{name} layer has no CRS; refusing to assume one.")
        if str(gdf.crs) != crs:
            log.info("Reprojecting %s from %s to %s", name, gdf.crs, crs)
            gdf = gdf.to_crs(crs)
        if gdf.geometry.is_empty.any() or (~gdf.geometry.is_valid).any():
            raise ValueError(f"Empty or invalid geometries detected in {name} layer.")
        # one coordinate per stable location id (deterministic ordering)
        gdf = gdf.sort_values("id").reset_index(drop=True)
        out.append(gdf)
    return tuple(out)


def config_digest(config: dict) -> str:
    """SHA-256 of the canonicalized configuration for the audit trail."""
    payload = json.dumps(config, sort_keys=True, separators=(",", ":")).encode()
    return hashlib.sha256(payload).hexdigest()


def generate_satscan_prm(config: dict, data_dir: Path, output_dir: Path) -> Path:
    """
    Write a SaTScan-compatible .prm parameter file. SaTScan reads all settings
    from this file; data file paths are declared within it.
    Full parameter reference: https://www.satscan.org/techdoc.html
    """
    prm_file = output_dir / "scan_config.prm"
    cases_file = data_dir / "cases.cas"
    pop_file = data_dir / "pop.pop"
    coords_file = data_dir / "coords.geo"
    results_file = output_dir / "results"

    prm_content = f"""
[Input]
CaseFile={cases_file}
PopulationFile={pop_file}
CoordinatesFile={coords_file}
CoordinatesType=1

[Analysis]
AnalysisType=1
ModelType={config['model_type']}
ScanAreas=1

[Output]
ResultsFile={results_file}

[Spatial]
MaxSpatialSizeInPopulationAtRisk={config['max_spatial_size']}

[Temporal]
MaxTemporalSizeInterpretation=0
MaxTemporalSize={config.get('max_temporal_size', 0)}

[Inference]
MonteCarloReps={config['permutations']}
RandomSeed={config['seed']}
""".strip()

    prm_file.write_text(prm_content)
    return prm_file


def run_scan(config: dict, data_dir: Path, output_dir: Path) -> str:
    """Execute the SaTScan CLI and capture exit code, with the config hash logged."""
    output_dir.mkdir(parents=True, exist_ok=True)
    digest = config_digest(config)
    log.info("Run config SHA-256: %s", digest)
    (output_dir / "config.audit.json").write_text(
        json.dumps({"config": config, "config_sha256": digest}, indent=2)
    )

    prm_file = generate_satscan_prm(config, data_dir, output_dir)
    cmd = ["satscan", str(prm_file)]  # SaTScan CLI: satscan <parameter_file>
    log.info("Executing: %s", " ".join(cmd))
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        log.error("SaTScan failed: %s", result.stderr)
        raise RuntimeError("Statistical engine execution failed.")
    log.info("Scan completed. Parsing outputs (.col / .txt) ...")
    return result.stdout


if __name__ == "__main__":
    CONFIG = {
        "model_type": 0,          # 0 = Discrete Poisson; 1 = Bernoulli; 2 = space-time permutation
        "max_spatial_size": 0.25,  # fraction of population at risk (cap the maximizing window)
        "max_temporal_size": 14,   # days (0 = purely spatial scan)
        "permutations": 9999,      # p_min = 1/(reps+1); 999 to screen, 9999 for p<0.001
        "seed": 42,                # fixed seed = reproducible Monte Carlo envelope
        "crs": TARGET_CRS,
    }

    cases = gpd.read_file("data/cases.geojson")
    pop = gpd.read_file("data/pop_at_risk.geojson")
    cases, pop = validate_inputs(cases, pop, CONFIG["crs"])

    # Export to SaTScan-compatible tabular formats (space-delimited, no header)
    cases[["id", "case_count", "date"]].to_csv(
        "data/cases.cas", index=False, sep=" ", header=False
    )                                   # .cas: <location_id> <cases> <date>
    pop[["id", "population", "year"]].to_csv(
        "data/pop.pop", index=False, sep=" ", header=False
    )                                   # .pop: <location_id> <population> <year>
    cases[["id", "lat", "lon"]].drop_duplicates("id").to_csv(
        "data/coords.geo", index=False, sep=" ", header=False
    )                                   # .geo: <location_id> <latitude> <longitude>

    run_scan(CONFIG, Path("data"), Path("output"))
```

## Parameter Selection & Tuning

Four interdependent controls govern statistical power, computational cost, and defensibility. Tune them deliberately and log every value.

- **Maximum spatial cluster size (`MaxSpatialSize`).** Conventionally capped at 50% of the population at risk to keep clusters epidemiologically plausible and the search tractable. For rare-disease surveillance or fine-grained administrative units, lower it to 10–25% to prevent over-smoothing and preserve localized signal — this is the parameter that most often flips a verdict.
- **Likelihood model (`ModelType`).** Match the data structure: **Discrete Poisson** for counts against a population denominator, **Bernoulli** for case-control point data, **space-time permutation** when only cases (no denominator) are available and an expected count is derived internally from the case margins. The wrong model silently mis-specifies $e_Z$.
- **Temporal window.** For a space-time scan, the temporal cap (commonly ≤ 50% of the study period, or a fixed operational horizon such as 14 days for prospective surveillance) bounds how long any detected window may persist. Setting it to zero collapses to a purely spatial scan.
- **Monte Carlo replications and significance threshold.** Use 999 to screen and 9999 when a candidate sits near the threshold and a defensible $p < 0.001$ is required; the smallest attainable p-value is $1/(n_{\text{sims}}+1)$. **Always fix the random seed** so the simulated envelope — and therefore the reported p-value — is byte-reproducible.
- **Multiplicity beyond the primary cluster.** The most-likely cluster's p-value is already corrected for the scan's multiple-window search. Secondary clusters reported by SaTScan carry their own Gumbel-approximated or Monte Carlo p-values; treat them as a ranked candidate list and apply an explicit false-discovery-rate cut if many secondary windows are acted on operationally, rather than reading each at an uncorrected α.

## Edge Cases & Failure Modes

- **Population heterogeneity masquerading as clustering.** A Poisson scan with a flat or stale denominator reports dense population as elevated risk. Refresh the population layer and standardize the expected count before trusting any window.
- **Island and disconnected support.** Locations with no neighbors within the maximum window, or multipart catchments (archipelagos, exclaves), distort circular windows. Use a non-Euclidean neighbor file or analyze components separately when inter-component distance is operationally meaningless.
- **Zero-inflation and sparse counts.** Many zero-count locations widen the simulated maxima until nothing is significant. Pool periods, coarsen support, or move to the space-time permutation model, which tolerates sparse case-only data better than a denominator-hungry Poisson run.
- **Transboundary CRS drift.** Mixing UTM zones or feeding unprojected coordinates into a Cartesian scan silently corrupts distances and window radii. Reproject everything to one CRS and assert the authority code at ingestion.
- **Memory and runtime for large $N$.** Window enumeration over many locations with high replication is costly; above ~50k locations, restrict `MaxSpatialSize`, reduce candidate centroids by aggregating to a coarser support, or partition the extent — and budget runtime linearly in `MonteCarloReps`.
- **Reporting lag in prospective runs.** Delayed case confirmation thins recent intervals and biases the temporal window. Apply a guard interval or time-adjusted baseline so clustering is not declared on an artifact of staggered laboratory turnaround.

## Compliance & Audit Controls

Every run must be reproducible by a reviewer who holds only the inputs and the recorded configuration. Sort locations by a stable `id` so any tie-breaking is byte-reproducible, pin the `RandomSeed` so the Monte Carlo envelope is identical on re-run, and attest the configuration with a SHA-256 hash (as `config_digest` does above). Version-control the generated `.prm` file alongside the code. Serialize outputs — the most-likely and secondary cluster geometries, observed/expected counts, log-likelihood ratios, relative risks, p-values, and the temporal window — into GeoJSON or GeoParquet with the CRS authority code, the model type, `MaxSpatialSize`, replication count, seed, the geomasking disclosure threshold applied at ingestion, an execution timestamp, and pinned library and SaTScan versions. Emit the metadata block with ISO 19115 lineage fields so the result survives interagency exchange and regulatory review. Real-time deployments add incremental window updates and lag mitigation, but the core configuration stays anchored to these reproducible baselines.

<svg viewBox="0 0 780 384" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Annotated scan output record schema grouped into statistical, provenance, and privacy field blocks" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Auditable Scan Output Record Schema</title>
  <desc>A serialized scan result record split into three field groups. The statistical block holds most_likely_cluster geometry, secondary_clusters, observed and expected counts, log-likelihood ratio, relative_risk, p_value, and temporal_window. The provenance block holds crs, model_type, max_spatial_size, mc_reps, seed, config_sha256, satscan_version, and lib_versions. The privacy block holds the disclosure_threshold applied at ingestion. Together the three blocks make every reported cluster reproducible by a reviewer holding only the inputs and this record.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <!-- header -->
  <rect x="248" y="8" width="284" height="30" rx="6" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.6"/>
  <text x="390" y="28" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">scan_result record (GeoJSON / GeoParquet)</text>
  <line x1="390" y1="38" x2="390" y2="54" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <line x1="138" y1="54" x2="642" y2="54" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <line x1="138" y1="54" x2="138" y2="70" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <line x1="390" y1="54" x2="390" y2="70" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <line x1="642" y1="54" x2="642" y2="70" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <!-- statistical block -->
  <rect x="14" y="70" width="248" height="296" rx="8" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="138" y="90" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Statistical result</text>
  <text x="138" y="105" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.6">what the scan found</text>
  <g font-size="10" fill="currentColor" opacity="0.85" font-family="monospace">
    <text x="30" y="132">most_likely_cluster  geom</text>
    <text x="30" y="156">secondary_clusters[]</text>
    <text x="30" y="180">observed / expected</text>
    <text x="30" y="204">log_likelihood_ratio</text>
    <text x="30" y="228">relative_risk</text>
    <text x="30" y="252">p_value</text>
    <text x="30" y="276">temporal_window</text>
  </g>
  <line x1="30" y1="292" x2="246" y2="292" stroke="currentColor" stroke-width="1" stroke-dasharray="2 3" opacity="0.4"/>
  <text x="30" y="312" font-size="9" fill="currentColor" opacity="0.6">p-value is Monte-Carlo-</text>
  <text x="30" y="325" font-size="9" fill="currentColor" opacity="0.6">calibrated; secondary windows</text>
  <text x="30" y="338" font-size="9" fill="currentColor" opacity="0.6">carry Gumbel p-values and</text>
  <text x="30" y="351" font-size="9" fill="currentColor" opacity="0.6">need an explicit FDR cut.</text>
  <!-- provenance block -->
  <rect x="270" y="70" width="248" height="296" rx="8" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="394" y="90" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Provenance / reproducibility</text>
  <text x="394" y="105" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.6">how to re-run it byte-for-byte</text>
  <g font-size="10" fill="currentColor" opacity="0.85" font-family="monospace">
    <text x="286" y="132">crs (EPSG authority)</text>
    <text x="286" y="156">model_type</text>
    <text x="286" y="180">max_spatial_size</text>
    <text x="286" y="204">mc_reps</text>
    <text x="286" y="228">seed</text>
    <text x="286" y="252">config_sha256</text>
    <text x="286" y="276">satscan_version</text>
    <text x="286" y="300">lib_versions</text>
  </g>
  <line x1="286" y1="316" x2="502" y2="316" stroke="currentColor" stroke-width="1" stroke-dasharray="2 3" opacity="0.4"/>
  <text x="286" y="336" font-size="9" fill="currentColor" opacity="0.6">seed + config_sha256 make</text>
  <text x="286" y="349" font-size="9" fill="currentColor" opacity="0.6">the envelope reproducible.</text>
  <!-- privacy block -->
  <rect x="526" y="70" width="240" height="296" rx="8" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="646" y="90" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Privacy / disclosure</text>
  <text x="646" y="105" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.6">what was masked at ingestion</text>
  <g font-size="10" fill="currentColor" opacity="0.85" font-family="monospace">
    <text x="542" y="132">disclosure_threshold</text>
    <text x="542" y="156">geomask_rule</text>
    <text x="542" y="180">k_anonymity_level</text>
  </g>
  <line x1="542" y1="196" x2="750" y2="196" stroke="currentColor" stroke-width="1" stroke-dasharray="2 3" opacity="0.4"/>
  <text x="542" y="216" font-size="9" fill="currentColor" opacity="0.6">recorded before statistical</text>
  <text x="542" y="229" font-size="9" fill="currentColor" opacity="0.6">ingestion, per the site's</text>
  <text x="542" y="242" font-size="9" fill="currentColor" opacity="0.6">compliance mapping; carried</text>
  <text x="542" y="255" font-size="9" fill="currentColor" opacity="0.6">into ISO 19115 lineage.</text>
  <text x="646" y="300" text-anchor="middle" font-size="9.5" font-weight="600" fill="currentColor" opacity="0.7">+ ISO 19115</text>
  <text x="646" y="314" text-anchor="middle" font-size="9.5" font-weight="600" fill="currentColor" opacity="0.7">lineage block</text>
  <text x="646" y="338" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.55">survives interagency</text>
  <text x="646" y="351" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.55">exchange + review</text>
  <text x="390" y="380" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.65">One serialized record per run — statistical finding, full provenance, and disclosure controls travel together</text>
</svg>

Deploying scan statistics in public health operations demands rigorous spatial preprocessing, model-matched parameterization, and audit-ready pipelines. Combined with complementary spatial statistics and automated validation, the configured scan provides a scalable, defensible foundation for prospective outbreak detection and retrospective cluster investigation.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Configure and Run a Spatial Scan Statistic for Disease Surveillance",
  "description": "Validate and project case, control, and population layers, select a likelihood model and window caps, generate a SaTScan parameter file, run the scan with a fixed Monte Carlo seed, and record an auditable, version-locked result.",
  "step": [
    { "@type": "HowToStep", "name": "Validate and project", "text": "Reproject case, control, and population-at-risk layers to a single distance-preserving CRS, assert one coordinate per stable location ID, and reject empty or invalid geometries before tabulation." },
    { "@type": "HowToStep", "name": "Choose the likelihood model", "text": "Use Discrete Poisson for counts against a population denominator, Bernoulli for case-control point data, or the space-time permutation model when only case data are available." },
    { "@type": "HowToStep", "name": "Set window caps", "text": "Cap the maximum spatial cluster size at 10 to 50 percent of the population at risk and set the temporal window for space-time runs, balancing epidemiological plausibility against the risk of truncating a real cluster." },
    { "@type": "HowToStep", "name": "Generate the parameter file and run", "text": "Write a version-controlled SaTScan .prm file declaring all inputs and settings, then invoke the SaTScan CLI with that file path as its sole argument." },
    { "@type": "HowToStep", "name": "Calibrate significance and record provenance", "text": "Use 999 to 9999 Monte Carlo replications with a fixed random seed to calibrate p-values, then serialize the most-likely and secondary clusters with the CRS, model type, seed, and a SHA-256 configuration hash." }
  ]
}
</script>
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    { "@type": "Question", "name": "How do I choose the maximum spatial cluster size?", "acceptedAnswer": { "@type": "Answer", "text": "The maximum window is conventionally capped at 50 percent of the population at risk. For rare diseases or fine-grained units, lower it to 10 to 25 percent to avoid over-smoothing. Setting it too wide lets the maximizing window absorb background and dilute the signal; setting it too tight truncates a genuine cluster below detection." } },
    { "@type": "Question", "name": "Which likelihood model should I use?", "acceptedAnswer": { "@type": "Answer", "text": "Use the Discrete Poisson model for case counts against a population denominator, the Bernoulli model for case-control point data, and the space-time permutation model when only case data are available and an expected count must be derived internally. Matching the model to the data structure is what makes the expected count correct." } },
    { "@type": "Question", "name": "Why must the Monte Carlo seed be fixed?", "acceptedAnswer": { "@type": "Answer", "text": "Significance is calibrated by reshuffling case labels under the null, so the reported p-value depends on the random sequence. Fixing the RandomSeed makes the simulated envelope and the p-value byte-reproducible on re-run, which is required for regulatory audit. The smallest attainable p-value is one over the number of replications plus one." } },
    { "@type": "Question", "name": "How is the scan statistic different from Getis-Ord Gi*?", "acceptedAnswer": { "@type": "Answer", "text": "Getis-Ord Gi* tests each fixed areal unit against a global mean and returns a per-unit z-score surface. The scan statistic resizes circular or elliptical windows to maximize a likelihood ratio and reports the single most likely cluster with a Monte-Carlo-calibrated p-value, jointly answering where and, in space-time mode, when." } }
  ]
}
</script>

## Related Topics

- [Disease Clustering & Spatial Statistical Modeling](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/) — the parent overview tying these methods into one surveillance pipeline.
- [Getis-Ord Gi* Hotspot Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/) — fixed-neighborhood z-score surfaces for intervention zoning.
- [Global & Local Moran's I Implementation](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/) — global autocorrelation screen to run before localizing.
- [K-Function & Point Pattern Analysis](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/k-function-point-pattern-analysis/) — scale-resolved clustering on raw event points.
- [Configuring SaTScan for Retrospective Cluster Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-scan-statistics-configuration/configuring-satscan-for-retrospective-cluster-detection/) — historical-baseline parameterization of this same engine.
- [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) — projection selection the window geometry depends on.
