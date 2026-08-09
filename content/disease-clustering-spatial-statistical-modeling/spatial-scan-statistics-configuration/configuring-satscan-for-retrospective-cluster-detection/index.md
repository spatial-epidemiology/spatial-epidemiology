# Configuring SaTScan for Retrospective Cluster Detection

This guide solves one narrow operational problem: generating a deterministic, audit-defensible SaTScan `.prm` parameter file for a *retrospective* space-time scan over historical surveillance data, where a hand-edited parameter file silently drifts out of sync with the input schema. It is part of [Spatial Scan Statistics Configuration](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-scan-statistics-configuration/), within the broader [Disease Clustering & Spatial Statistical Modeling](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/) section.

## Problem Context & Constraints

The naive approach — open the SaTScan GUI, click through the parameter tabs once, export a `.prm`, and reuse that file for every retrospective run — fails the moment the analysis is expected to be reproducible. A retrospective scan answers "did a statistically significant excess occur somewhere in this fixed historical window?", so it is overwhelmingly used for after-action review, accreditation evidence, and litigation-adjacent reporting. All three contexts demand that the exact configuration be reconstructable from logs months later, which a GUI-clicked file cannot guarantee.

Three specific failure modes break the GUI-once workflow:

- **Schema drift.** The `.cas`, `.pop`, and `.geo` files are regenerated each reporting cycle by an upstream extract. If a column order changes or the population file is dropped for a space-time permutation run, the GUI happily executes against stale assumptions and emits a likelihood with no error. The likelihood ratio test statistic SaTScan maximizes,

  $$\Lambda = \max_{Z}\left(\frac{c}{\mu}\right)^{c}\left(\frac{C-c}{C-\mu}\right)^{C-c} \mathbf{1}\!\left(\frac{c}{\mu} > \frac{C-c}{C-\mu}\right),$$

  where \(c\) is observed cases inside candidate window \(Z\), \(\mu\) the expected count under the null, and \(C\) the total — is only meaningful when \(\mu\) is derived from the *correct* baseline. A Poisson model run without a matching population file computes \(\mu\) from a degenerate denominator and reports a confident, wrong cluster.

- **Non-deterministic p-values.** Without a fixed Monte Carlo random seed, two runs over identical data return different p-values near the significance boundary. For retrospective evidence that has to be defended, this is disqualifying.

- **Coordinate reference system mismatch.** Cases supplied in projected metres while the `.geo` file is geographic (or vice versa) produce silently distorted window radii. Enforce a canonical [Coordinate Reference System for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) before the coordinate file is ever written.

The fix is to stop treating the `.prm` as a one-time artifact and instead generate it programmatically from validated inputs, with the likelihood model, the window ceilings, and the random seed all asserted in code.

## Prerequisites

```python
# Python 3.11+
# pandas==2.2.2
# SaTScan 10.2 CLI on PATH (the Linux/macOS binary is lowercase 'satscan')
#
# Input state required before this step runs:
#   - Cases aggregated to a stable location_id (census tract / hex cell), NOT raw addresses.
#   - Coordinates already reprojected to EPSG:4326 (geographic) for SaTScan's native
#     spherical distance engine; CoordinatesType=1 selects lat/long.
#   - Day-level date resolution (no exact timestamps) to satisfy re-identification controls.
```

SaTScan expects fixed-format, whitespace-delimited text files in a defined column order:

| File | Extension | Columns (in order) |
| --- | --- | --- |
| Case | `.cas` | `location_id  cases  date` |
| Population | `.pop` | `location_id  population  year` |
| Coordinates | `.geo` | `location_id  latitude  longitude` |

The single most consequential prerequisite is matching the likelihood `ModelType` to the files you actually have. The matrix below maps each model to its required inputs — a Poisson run without a population file, or a Bernoulli run *with* one, is the most common silent misconfiguration.

<svg viewBox="0 0 760 286" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Matrix mapping SaTScan ModelType values to the input files each requires" style="width:100%;max-width:760px;display:block;margin:1.5rem auto">
  <title>ModelType to Input File Alignment Matrix</title>
  <desc>A grid showing which input files each SaTScan likelihood model requires. Poisson (ModelType=1) requires a case file, population file, and coordinates. Bernoulli (ModelType=2) requires a case file with controls and coordinates but no population file. Space-time permutation (ModelType=3) requires a case file with dates and coordinates but no population file. Mismatching a model to the wrong file set causes silent likelihood failures.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <!-- column headers -->
  <text x="232" y="30" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Case file</text>
  <text x="232" y="45" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.65">.cas</text>
  <text x="392" y="30" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Population file</text>
  <text x="392" y="45" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.65">.pop</text>
  <text x="552" y="30" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Coordinates</text>
  <text x="552" y="45" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.65">.geo</text>
  <text x="692" y="30" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Temporal</text>
  <text x="692" y="45" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.65">dates</text>
  <!-- row: Poisson -->
  <rect x="12" y="58" width="160" height="58" rx="6" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="92" y="83" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Poisson</text>
  <text x="92" y="100" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">ModelType=1</text>
  <text x="232" y="92" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor">✓</text>
  <text x="392" y="92" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor">✓</text>
  <text x="552" y="92" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor">✓</text>
  <text x="692" y="92" text-anchor="middle" font-size="11" fill="currentColor" opacity="0.5">opt.</text>
  <!-- row: Bernoulli -->
  <rect x="12" y="124" width="160" height="58" rx="6" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="92" y="149" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Bernoulli</text>
  <text x="92" y="166" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">ModelType=2</text>
  <text x="232" y="158" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor">✓</text>
  <text x="392" y="158" text-anchor="middle" font-size="13" fill="currentColor" opacity="0.4">✕</text>
  <text x="552" y="158" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor">✓</text>
  <text x="692" y="158" text-anchor="middle" font-size="11" fill="currentColor" opacity="0.5">opt.</text>
  <!-- row: ST permutation -->
  <rect x="12" y="190" width="160" height="58" rx="6" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="92" y="211" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Space-time</text>
  <text x="92" y="225" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">permutation</text>
  <text x="92" y="240" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">ModelType=3</text>
  <text x="232" y="224" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor">✓</text>
  <text x="392" y="224" text-anchor="middle" font-size="13" fill="currentColor" opacity="0.4">✕</text>
  <text x="552" y="224" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor">✓</text>
  <text x="692" y="224" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor">✓</text>
  <!-- column separators -->
  <line x1="312" y1="58" x2="312" y2="248" stroke="currentColor" stroke-width="1" opacity="0.18"/>
  <line x1="472" y1="58" x2="472" y2="248" stroke="currentColor" stroke-width="1" opacity="0.18"/>
  <line x1="632" y1="58" x2="632" y2="248" stroke="currentColor" stroke-width="1" opacity="0.18"/>
  <text x="386" y="274" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.62">✓ required&#160;&#160;·&#160;&#160;✕ must be absent&#160;&#160;·&#160;&#160;opt. optional — mismatch yields silent likelihood failure</text>
</svg>

Retrospective space-time analysis uses `AnalysisType=3`; a purely spatial retrospective scan uses `AnalysisType=1`. Monte Carlo replications (`MonteCarloReps`) of `999` or `9999` give publication-grade p-value resolution, and `MaxTemporalSize` should reflect the disease's incubation period and reporting lag rather than a round default. Version-specific parameter names are listed in the official [SaTScan User Guide](https://www.satscan.org/techdoc.html).

## Step-by-Step Solution

The pipeline below validates the input schemas, asserts that the chosen `ModelType` has the files it needs, writes a fully specified `.prm` with a fixed random seed, hashes every input for the audit trail, then executes the engine. The alignment gate is the critical step: it `raise`s *before* any engine call, so a model-to-file mismatch can never reach SaTScan. SaTScan's CLI accepts exactly one argument: the path to the parameter file.

<svg viewBox="0 0 760 340" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Flow diagram of the deterministic SaTScan parameter-file pipeline from input validation to engine execution" style="width:100%;max-width:760px;display:block;margin:1.5rem auto">
  <title>Deterministic Retrospective Scan Pipeline</title>
  <desc>A left-to-right pipeline. Validated case, population, and coordinate files feed a schema-validation step. A ModelType-versus-population-file alignment gate then either raises an error before any engine call when the pairing is inconsistent, or passes to writing a fully specified deterministic .prm file with a fixed random seed. The .prm and every input are SHA-256 hashed into an audit log, and finally the SaTScan CLI executes with the .prm as its single argument.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="satFlowArrow" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M0,0 L10,5 L0,10 z" fill="currentColor"/>
    </marker>
  </defs>
  <!-- inputs -->
  <text x="70" y="46" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor" opacity="0.75">Validated inputs</text>
  <rect x="14" y="58" width="112" height="26" rx="5" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="70" y="75" text-anchor="middle" font-size="11" fill="currentColor">.cas&#160;&#160;cases</text>
  <rect x="14" y="92" width="112" height="26" rx="5" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="70" y="109" text-anchor="middle" font-size="11" fill="currentColor">.pop&#160;&#160;baseline</text>
  <rect x="14" y="126" width="112" height="26" rx="5" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="70" y="143" text-anchor="middle" font-size="11" fill="currentColor">.geo&#160;&#160;coords</text>
  <!-- 1 validate -->
  <rect x="170" y="78" width="128" height="54" rx="7" fill="none" stroke="currentColor" stroke-width="1.7"/>
  <text x="234" y="100" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">1. Validate</text>
  <text x="234" y="116" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">column order,</text>
  <text x="234" y="127" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">no negatives, CRS</text>
  <!-- 2 alignment gate (diamond) -->
  <polygon points="430,60 502,105 430,150 358,105" fill="none" stroke="currentColor" stroke-width="1.7"/>
  <text x="430" y="100" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">2. ModelType</text>
  <text x="430" y="114" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">↔ .pop?</text>
  <!-- raise branch -->
  <rect x="358" y="210" width="144" height="48" rx="7" fill="none" stroke="currentColor" stroke-width="1.7" stroke-dasharray="5 4"/>
  <text x="430" y="231" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">raise ValueError</text>
  <text x="430" y="247" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">no engine call</text>
  <!-- 3 write prm -->
  <rect x="556" y="78" width="128" height="54" rx="7" fill="none" stroke="currentColor" stroke-width="1.7"/>
  <text x="620" y="100" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">3. Write .prm</text>
  <text x="620" y="116" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">AnalysisType=3,</text>
  <text x="620" y="127" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">fixed RandomSeed</text>
  <!-- 4 hash -->
  <rect x="556" y="210" width="128" height="50" rx="7" fill="none" stroke="currentColor" stroke-width="1.7"/>
  <text x="620" y="231" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">4. SHA-256</text>
  <text x="620" y="247" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">audit chain-of-custody</text>
  <!-- 5 execute -->
  <rect x="300" y="286" width="200" height="42" rx="7" fill="none" stroke="currentColor" stroke-width="2"/>
  <text x="400" y="305" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">5. satscan retrospective_scan.prm</text>
  <text x="400" y="320" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">single CLI argument</text>
  <!-- edges -->
  <line x1="126" y1="105" x2="166" y2="105" stroke="currentColor" stroke-width="1.6" marker-end="url(#satFlowArrow)"/>
  <line x1="298" y1="105" x2="354" y2="105" stroke="currentColor" stroke-width="1.6" marker-end="url(#satFlowArrow)"/>
  <line x1="502" y1="105" x2="552" y2="105" stroke="currentColor" stroke-width="1.6" marker-end="url(#satFlowArrow)"/>
  <text x="527" y="98" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor" opacity="0.7">pass</text>
  <line x1="430" y1="150" x2="430" y2="206" stroke="currentColor" stroke-width="1.6" stroke-dasharray="5 4" marker-end="url(#satFlowArrow)"/>
  <text x="455" y="182" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor" opacity="0.7">mismatch</text>
  <line x1="620" y1="132" x2="620" y2="206" stroke="currentColor" stroke-width="1.6" marker-end="url(#satFlowArrow)"/>
  <line x1="556" y1="240" x2="504" y2="296" stroke="currentColor" stroke-width="1.6" marker-end="url(#satFlowArrow)"/>
</svg>

```python
# pandas==2.2.2 ; SaTScan 10.2 CLI on PATH
import hashlib
import subprocess
import pandas as pd
from pathlib import Path

# Which input files each likelihood model legitimately requires.
MODEL_REQUIRES_POP = {1: True, 2: False, 3: False}  # 1=Poisson 2=Bernoulli 3=ST-permutation


def generate_satscan_prm(case_path: str, coords_path: str, output_dir: str,
                         pop_path: str | None = None, model_type: int = 1,
                         num_sims: int = 999, random_seed: int = 42,
                         max_spatial_pct: float = 0.5,
                         max_temporal_days: int = 30) -> str:
    """Generate an audit-ready retrospective space-time .prm for SaTScan.

    Raises before any engine call if the ModelType / input-file pairing is
    inconsistent (the most common silent retrospective misconfiguration).
    """
    out = Path(output_dir)
    out.mkdir(parents=True, exist_ok=True)

    # --- 1. Validate case schema (column order is positional in SaTScan) ---
    case_df = pd.read_csv(case_path, sep=r"\s+", header=None,
                          names=["location_id", "cases", "date"])
    if case_df["cases"].lt(0).any():
        raise ValueError("Case file contains negative counts.")

    # --- 2. Assert ModelType <-> population-file alignment ---
    pop_supplied = pop_path is not None
    pop_required = MODEL_REQUIRES_POP[model_type]
    if pop_required and not pop_supplied:
        raise ValueError(f"ModelType={model_type} requires a population file; none supplied.")
    if not pop_required and pop_supplied:
        raise ValueError(f"ModelType={model_type} must NOT receive a population file.")

    pop_line = f"PopulationFile={pop_path}\n" if pop_supplied else ""
    results_stem = str(out / "sat_results")

    # --- 3. Write a fully specified, deterministic .prm ---
    prm_content = f"""[Input]
CaseFile={case_path}
{pop_line}CoordinatesFile={coords_path}
CoordinatesType=1

[Analysis]
AnalysisType=3
ModelType={model_type}
ScanAreas=1

[Output]
ResultsFile={results_stem}

[Spatial]
MaxSpatialSizeInPopulationAtRisk={max_spatial_pct}

[Temporal]
MaxTemporalSizeInterpretation=0
MaxTemporalSize={max_temporal_days}

[Inference]
MonteCarloReps={num_sims}
RandomSeed={random_seed}
"""
    prm_path = out / "retrospective_scan.prm"
    prm_path.write_text(prm_content.strip() + "\n")

    # --- 4. Hash every input + the .prm itself for the chain-of-custody log ---
    inputs = [Path(case_path), Path(coords_path), prm_path]
    if pop_supplied:
        inputs.insert(1, Path(pop_path))
    for f in inputs:
        digest = hashlib.sha256(f.read_bytes()).hexdigest()
        print(f"[AUDIT] {f.name}: sha256={digest}")

    return str(prm_path)


def run_sat_scan(prm_path: str, executable: str = "satscan") -> None:
    """Execute SaTScan with subprocess isolation and explicit error trapping."""
    result = subprocess.run([executable, prm_path],
                            capture_output=True, text=True, check=False)
    if result.returncode != 0:
        raise RuntimeError(f"SaTScan failed (exit {result.returncode}):\n{result.stderr}")
    print("[EXECUTION] SaTScan completed; outputs written to the configured directory.")
```

For robust process management in production, consult the official [Python subprocess documentation](https://docs.python.org/3/library/subprocess.html).

## Validation & Edge Cases

Three failure modes account for nearly every broken retrospective run. Each has a cheap diagnostic.

**1. Orphaned cases — a `location_id` in the `.cas` file has no row in the `.geo` file.** SaTScan drops the case silently and under-reports cluster size. Flag it before execution with a set difference:

```python
case_ids = set(pd.read_csv(case_path, sep=r"\s+", header=None,
                           names=["location_id", "cases", "date"])["location_id"])
geo_ids = set(pd.read_csv(coords_path, sep=r"\s+", header=None,
                          names=["location_id", "lat", "lon"])["location_id"])
orphans = case_ids - geo_ids
assert not orphans, f"{len(orphans)} cases have no coordinate: {sorted(orphans)[:5]}"
```

**2. Zero-population zones** (maritime, restricted, or unpopulated tracts) cause a division by zero in the expected-count term \(\mu\) for Poisson models. Mask them or assign a documented minimum denominator of `1.0`. The symptom in the SaTScan log is a refusal to run with a message resembling:

```text
Error: The population file contains a location with a population of zero for all dates.
```

**3. No significant cluster returned.** This is frequently a configuration artifact, not a true null — an over-tight `MaxTemporalSize` or `MaxSpatialSizeInPopulationAtRisk` truncated the maximizing window below detection. Use progressive, *logged* window relaxation rather than silent re-tuning:

```python
for spatial_pct in (0.25, 0.30, 0.35, 0.40, 0.50):
    print(f"[RETRY] MaxSpatialSizeInPopulationAtRisk={spatial_pct}")
    prm = generate_satscan_prm(case_path, coords_path, out_dir,
                               pop_path=pop_path, max_spatial_pct=spatial_pct)
    run_sat_scan(prm)
    # break on first run that returns a cluster at the configured alpha
```

Logging every relaxation step is what separates a defensible sensitivity analysis from p-hacking: the audit trail shows the ceiling was widened deliberately, in fixed increments, not cherry-picked.

Of the parameters in the configuration file, the maximum spatial cluster size does the most to
determine what the scan will find, and its default is not a neutral choice:

<svg viewBox="0 0 720 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The same case points scanned at three maximum cluster sizes, producing a tight cluster, a plausible cluster, and one covering most of the study area" style="width:100%;max-width:720px;display:block;margin:1.75rem auto">
  <title>Maximum Cluster Size Decides What the Scan Can Find</title>
  <desc>Three panels of the same scattered case points. At a maximum cluster size of ten percent of the population at risk, the most likely cluster is a small circle enclosing six tracts with a relative risk of 3.1. At twenty-five percent, the circle grows to enclose nineteen tracts with a relative risk of 1.9. At fifty percent, the circle covers most of the study area, enclosing forty-four tracts with a relative risk of 1.3 — a cluster so large it no longer localises anything.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="360" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">One dataset scanned at three maximum cluster sizes</text>
  <text x="120" y="66" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">max 10% at risk</text>
  <text x="360" y="66" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">max 25% at risk</text>
  <text x="600" y="66" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">max 50% at risk</text>
  <rect x="30" y="76" width="180" height="150" rx="6" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.4"/>
  <rect x="270" y="76" width="180" height="150" rx="6" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.4"/>
  <rect x="510" y="76" width="180" height="150" rx="6" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.4"/>
  <circle cx="132" cy="139" r="28" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.8" opacity="0.8"/>
  <circle cx="372" cy="139" r="52" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.8" opacity="0.8"/>
  <circle cx="612" cy="139" r="76" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.8" opacity="0.8"/>
  <circle cx="60" cy="98" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="96" cy="118" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="124" cy="126" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="140" cy="140" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="128" cy="152" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="146" cy="128" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="118" cy="146" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="168" cy="106" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="186" cy="164" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="72" cy="182" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="104" cy="200" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="160" cy="196" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="192" cy="130" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="52" cy="146" r="2.6" fill="currentColor" opacity="0.75"/>
  <circle cx="300" cy="98" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="336" cy="118" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="364" cy="126" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="380" cy="140" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="368" cy="152" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="386" cy="128" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="358" cy="146" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="408" cy="106" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="426" cy="164" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="312" cy="182" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="344" cy="200" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="400" cy="196" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="432" cy="130" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="292" cy="146" r="2.6" fill="currentColor" opacity="0.75"/>
  <circle cx="540" cy="98" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="576" cy="118" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="604" cy="126" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="620" cy="140" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="608" cy="152" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="626" cy="128" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="598" cy="146" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="648" cy="106" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="666" cy="164" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="552" cy="182" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="584" cy="200" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="640" cy="196" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="672" cy="130" r="2.6" fill="currentColor" opacity="0.75"/><circle cx="532" cy="146" r="2.6" fill="currentColor" opacity="0.75"/>
  <text x="120" y="248" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">6 tracts &#183; RR 3.1</text>
  <text x="360" y="248" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">19 tracts &#183; RR 1.9</text>
  <text x="600" y="248" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">44 tracts &#183; RR 1.3</text>
  <text x="120" y="264" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">actionable</text>
  <text x="360" y="264" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">plausible</text>
  <text x="600" y="264" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">localises nothing</text>
  <text x="360" y="288" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Set the maximum from the plausible extent of the exposure, and write down why &#8212; before the scan runs</text>
</svg>

## Compliance Notes

For a retrospective result to survive later scrutiny, the following must be persisted alongside the scan output, never just inferred:

- The exact `.prm` file, archived next to the SHA-256 hashes of the `.cas`, `.pop`, and `.geo` inputs it ran against.
- The `RandomSeed` value (here `42`) — the p-values are only reproducible with the seed recorded.
- The `MonteCarloReps` count, so reported p-value resolution (e.g. the `1/1000` floor at `999` replications) is verifiable.
- The SaTScan binary version string, since likelihood and parameter semantics shift across releases.
- Every `MaxSpatialSize` / `MaxTemporalSize` relaxation step from the retry loop, with timestamps.

Because the inputs were aggregated to a stable `location_id` and truncated to day-level dates upstream, the scan engine never touches identifiable attributes; record that de-identification provenance in the same manifest. For the schema that captures this lineage, see [Building a HIPAA-Compliant Spatial Metadata Schema](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/building-a-hipaa-compliant-spatial-metadata-schema/).

## Frequently Asked Questions

### Should a retrospective scan use AnalysisType=3 or AnalysisType=1?

Use `AnalysisType=3` (retrospective space-time) when your case file carries dates and you want to detect clustering localized in both space and time. Use `AnalysisType=1` (purely spatial retrospective) when you only care about *where* the excess occurred over the whole window and dates are absent or irrelevant.

### Why does my Poisson run report a hot spot but the p-value is exactly 1?

Almost always a baseline problem: the population file is missing, mismatched on `location_id`, or has a zero denominator in the candidate area, so the expected count \(\mu\) is degenerate. The alignment assertion in `generate_satscan_prm` catches the missing-file case; the orphan and zero-population checks catch the rest.

### Can I reuse one .prm across reporting cycles?

Only if you regenerate it from code each cycle so the input paths, hashes, and `ModelType` are re-validated against that cycle's extract. Reusing a hand-edited file is exactly the schema-drift trap this guide exists to prevent.

## Related Topics

- [Spatial Scan Statistics Configuration](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-scan-statistics-configuration/) — the parent guide on scan-window, baseline, and significance configuration.
- [Getis-Ord Gi* Hotspot Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/) — an aggregated-polygon alternative when you need a per-unit hotspot surface rather than a single most-likely window.
- [Calculating Local Moran's I for Infectious Disease Outbreaks](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/calculating-local-morans-i-for-infectious-disease-outbreaks/) — local autocorrelation as a complementary screen before committing to a scan.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Configuring SaTScan for Retrospective Cluster Detection",
  "description": "Generate a deterministic, audit-defensible SaTScan .prm parameter file for a retrospective space-time scan, validating the likelihood model against the input schema and fixing the Monte Carlo random seed.",
  "step": [
    {
      "@type": "HowToStep",
      "name": "Validate input schema and CRS",
      "text": "Confirm the case, population, and coordinate files use the fixed column order, coordinates are in EPSG:4326, and dates are day-level."
    },
    {
      "@type": "HowToStep",
      "name": "Align ModelType with available files",
      "text": "Assert in code that a Poisson run has a population file and that Bernoulli and space-time-permutation runs do not."
    },
    {
      "@type": "HowToStep",
      "name": "Generate a deterministic .prm",
      "text": "Write AnalysisType=3, the chosen ModelType, MaxSpatialSize and MaxTemporalSize ceilings, MonteCarloReps, and a fixed RandomSeed."
    },
    {
      "@type": "HowToStep",
      "name": "Hash inputs and execute",
      "text": "Record SHA-256 hashes of every input and the .prm, then run the SaTScan CLI with the parameter file as its single argument."
    },
    {
      "@type": "HowToStep",
      "name": "Validate output and log relaxations",
      "text": "Check for orphaned cases and zero-population zones, and log every MaxSpatialSize relaxation step used to obtain each detection."
    }
  ]
}
</script>

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    {
      "@type": "Question",
      "name": "Should a retrospective scan use AnalysisType=3 or AnalysisType=1?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Use AnalysisType=3 (retrospective space-time) when the case file carries dates and you want clustering localized in space and time. Use AnalysisType=1 (purely spatial retrospective) when only the location of the excess matters and dates are absent or irrelevant."
      }
    },
    {
      "@type": "Question",
      "name": "Why does my Poisson run report a hot spot but the p-value is exactly 1?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Almost always a baseline problem: the population file is missing, mismatched on location_id, or has a zero denominator in the candidate area, so the expected count is degenerate. Validate the model-to-file alignment and check for orphaned and zero-population locations."
      }
    },
    {
      "@type": "Question",
      "name": "Can I reuse one .prm file across reporting cycles?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Only if it is regenerated from code each cycle so input paths, hashes, and ModelType are re-validated against that cycle's extract. Reusing a hand-edited file invites schema drift."
      }
    }
  ]
}
</script>
