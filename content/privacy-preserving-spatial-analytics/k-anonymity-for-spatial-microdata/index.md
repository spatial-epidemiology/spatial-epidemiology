---
title: "Spatial K-Anonymity for Health Microdata"
description: "Achieve spatial k-anonymity for released health microdata: population-at-risk denominators, achieved-k measurement, adaptive areal aggregation, greedy neighbor merging, and audit controls in Python."
slug: "k-anonymity-for-spatial-microdata"
type: "guide"
breadcrumb: "Spatial K-Anonymity"
datePublished: "2026-07-13"
dateModified: "2026-07-13"
titleOverride: "Spatial K-Anonymity for Health Microdata"
---
# Spatial K-Anonymity for Health Microdata

Part of the [Privacy-Preserving Spatial Analytics](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/) section, this guide shows how to make every released health record spatially indistinguishable from at least $k-1$ others against a real population-at-risk denominator, then hold that guarantee under audit. Spatial k-anonymity is the disclosure-control property that keeps a case map from re-identifying a patient through the sheer sparseness of the place they live, and it is the pivot on which almost every downstream release decision in a surveillance program turns.

The property sounds like ordinary tabular k-anonymity, but the denominator is different and that difference is the whole subject. In a table, a record is $k$-anonymous when its quasi-identifier tuple is shared by at least $k$ rows *in the release*. In space, the anonymity set is not "other released records" — it is the **population at risk** that occupies the same generalized geography. A census block with one reported case but four thousand residents is safe; a census block with one reported case and eleven residents is a near-certain re-identification regardless of how many other cases appear elsewhere in the file. Getting this denominator right is what separates a defensible spatial release from one that merely looks aggregated.

## Concept & Epidemiological Alignment

Formally, let a released record be assigned to a generalized areal unit $u$ drawn from a partition of the study region. Let $P_c$ be the population-at-risk in an atomic population cell $c$ (a census block, a dasymetric grid cell, or a modeled residential surface). The **achieved k** of unit $u$ is the population that shares that geography:

$$k_u = \sum_{c \,\in\, u} P_c$$

A release satisfies spatial k-anonymity at level $k_{\min}$ when every unit that carries at least one released record clears the threshold:

$$k_u \ge k_{\min} \quad \forall\, u : n_u \ge 1$$

where $n_u$ is the case count assigned to $u$. The contrast with tabular k-anonymity is precise. Tabular k counts *records that look alike*; spatial k counts *people who could plausibly be the record's subject*. Two records in the same block are not each other's anonymity set — the residents of the block are. This is why a file can be tabularly k-anonymous on ZIP-code and age and still be spatially disclosive: the ZIP centroid may sit in a hamlet of forty people.

The population-at-risk denominator must match the case definition, not just total population. If you are releasing pediatric asthma admissions, the anonymity set is the child population of the unit, not everyone in it. Using resident totals where the at-risk group is a small stratum overstates $k_u$ and quietly under-protects the release. The same logic that drives a rate's denominator drives its privacy denominator; they should be the same layer.

<svg viewBox="0 0 640 500" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Decision flow for enforcing spatial k-anonymity by measuring achieved k and greedily merging units below the threshold" style="width:100%;max-width:640px;display:block;margin:1.5rem auto">
  <title>Spatial K-Anonymity Enforcement Loop</title>
  <desc>A vertical decision flow. Case records joined to a population basis feed a step that computes the achieved k per areal unit as the summed population at risk. A decision tests whether achieved k clears the minimum threshold. If not, the unit is merged with its lowest-k contiguous neighbor and the achieved k is recomputed. If it clears, the generalized unit is released with a suppression report. An immutable disclosure-control log spans the whole process, recording the threshold, population source, merge order, and suppressed unit identifiers.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="ka-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <rect x="200" y="24" width="240" height="54" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="320" y="48" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Case records +</text>
  <text x="320" y="64" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">population basis</text>
  <line x1="320" y1="78" x2="320" y2="104" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#ka-arr)"/>
  <rect x="200" y="104" width="240" height="54" rx="7" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="320" y="127" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Compute achieved k per unit</text>
  <text x="320" y="144" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">k_u = sum of P_c over its cells</text>
  <line x1="320" y1="158" x2="320" y2="174" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#ka-arr)"/>
  <polygon points="320,174 415,220 320,266 225,220" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.55"/>
  <text x="320" y="216" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">k_u &#8805; k_min?</text>
  <text x="320" y="232" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">disclosure threshold</text>
  <line x1="225" y1="220" x2="182" y2="220" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#ka-arr)"/>
  <text x="203" y="212" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">no</text>
  <rect x="22" y="191" width="160" height="58" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="102" y="214" text-anchor="middle" font-size="9.8" font-weight="700" fill="currentColor">Merge with lowest-k</text>
  <text x="102" y="230" text-anchor="middle" font-size="9.8" font-weight="700" fill="currentColor">contiguous neighbor</text>
  <path d="M102,191 L102,131 L200,131" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.45" stroke-dasharray="5 4" marker-end="url(#ka-arr)"/>
  <text x="140" y="124" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.65">re-check</text>
  <line x1="320" y1="266" x2="320" y2="300" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#ka-arr)"/>
  <text x="333" y="286" text-anchor="start" font-size="9" fill="currentColor" opacity="0.7">yes</text>
  <rect x="200" y="300" width="240" height="54" rx="7" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.7"/>
  <text x="320" y="323" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Release generalized unit</text>
  <text x="320" y="340" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">+ suppression report</text>
  <rect x="20" y="384" width="600" height="52" rx="8" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.3" stroke-dasharray="6 4" opacity="0.6"/>
  <text x="320" y="406" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Immutable disclosure-control log</text>
  <text x="320" y="423" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">k_min &#183; population source &#183; merge order &#183; suppressed unit IDs</text>
  <text x="320" y="462" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.65">Achieved k is recomputed after every merge until every released unit clears k_min</text>
</svg>

Spatial k-anonymity does not stand alone; it is the measurement layer that other privacy methods aim at. [Geographic masking techniques](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/geographic-masking-techniques/) perturb point locations to raise the effective anonymity set, but a mask is only trustworthy once its achieved $k$ has been measured against a population basis — displacement without a denominator is theater. Likewise, [dasymetric population suppression](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/) removes cells whose case counts are too small to publish; k-anonymity supplies the population-side test that tells suppression which cells are genuinely re-identifying rather than merely low-count. The three methods share one currency: a defensible count of who lives where.

## Method-Selection Table

There are two structurally different ways to reach $k_{\min}$, and the choice is driven by what you are releasing and how much geographic resolution downstream users need.

| Situation | Recommended approach | What it preserves | What it costs |
|---|---|---|---|
| Areal counts per small unit, moderate sparsity | Adaptive areal aggregation (merge sub-threshold units into neighbors) | Contiguity and exhaustive coverage; every resident stays mapped | Coarser boundaries in sparse areas; irregular unit sizes |
| Point releases, mostly dense study area | Spatial generalization (snap points to the smallest unit reaching $k$) | Point-level detail where density allows | Heterogeneous precision across the map |
| Rare disease, extreme sparsity | Aggregation with a minimum case count *and* $k_{\min}$ | A releasable rate everywhere | Large regions; loss of fine spatial signal |
| Address points that must stay points | Geomasking, then validate achieved $k$ | Visual point pattern | Requires re-measurement; not exhaustive |
| Highly skewed at-risk stratum | Stratum-specific denominator + aggregation | Correct anonymity set for the subgroup | More units fall below threshold |

Adaptive areal aggregation is the workhorse for count data because it is exhaustive: every unit ends up in exactly one released region, so no resident silently disappears. Spatial generalization suits point releases where you want to keep resolution wherever the population supports it. Rare-disease cells almost always need the joint constraint — a region can clear a population threshold and still expose a single case, so the case count is a separate gate.

## Spatial Data Prerequisites

Achieved-$k$ measurement is only as trustworthy as the population layer under it, so the prerequisites are strict. Every layer — cases, population, and any ancillary surface — must share one projected CRS chosen for area fidelity; population summed across a distorted projection is a distorted denominator. Follow the canonical [coordinate reference systems for public health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) guidance and reproject before any spatial join or area computation. For U.S. national work, EPSG:5070 (CONUS Albers Equal Area) keeps block populations comparable across the map.

Minimum state before the pipeline runs:

- **Population basis** at finer resolution than the release units — census blocks or a modeled residential grid — carrying the at-risk count that matches the case definition, not just total residents.
- **Stable unit identifiers** (GEOID or equivalent) on both cases and units, so joins are deterministic and merge order is reproducible.
- **Valid, single-typed geometries** with no slivers; a fractured boundary reads as a missing adjacency and blocks a legitimate merge.
- **A declared $k_{\min}$** and, for rare disease, a minimum case count, both drawn from written policy rather than convenience.

```python
# Deterministic join of case counts to a population basis, with achieved-k per unit.
# Pinned: geopandas==0.14.4, pyproj==3.6.1, numpy==1.26.4
import logging
import numpy as np
import geopandas as gpd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("spatial_k")

EQUAL_AREA = "EPSG:5070"  # CONUS Albers — area-faithful denominators

def build_units_with_k(units_path, pop_path, geoid="geoid",
                       pop_field="pop_at_risk", case_field="cases"):
    """Return release units carrying achieved k (population at risk) and case counts."""
    units = gpd.read_file(units_path)
    pop = gpd.read_file(pop_path)
    for name, gdf in (("units", units), ("population", pop)):
        if gdf.crs is None:
            raise ValueError(f"{name} layer has no CRS; refuse to guess a denominator.")
    units = units.to_crs(EQUAL_AREA)
    pop = pop.to_crs(EQUAL_AREA)

    # Population cells are assigned to the unit that contains their representative point,
    # so every person is counted once (exhaustive, non-overlapping).
    pop["geometry"] = pop.representative_point()
    joined = gpd.sjoin(pop, units[[geoid, "geometry"]], predicate="within", how="inner")
    k_by_unit = joined.groupby(geoid)[pop_field].sum()

    units = units.set_index(geoid)
    units["achieved_k"] = k_by_unit.reindex(units.index).fillna(0.0)
    if case_field not in units.columns:
        units[case_field] = 0
    units = units.sort_index().reset_index()  # stable order => reproducible merges
    log.info("units=%d min_k=%.0f median_k=%.0f",
             len(units), units["achieved_k"].min(), units["achieved_k"].median())
    return units
```

## Production Implementation: Adaptive Areal Aggregation

The core operation is a greedy contiguity merge: repeatedly take the unit with the lowest achieved $k$ that still violates the threshold, fold it into the neighbor that best absorbs it, recompute, and continue until no violating unit remains. Contiguity comes from a spatial weights object; building it correctly is its own discipline, covered in [spatial weights matrix construction](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-weights-matrix-construction/). The merge target should be the *lowest-k eligible neighbor*, which pulls two weak units together rather than diluting a healthy one, and ties must break on the stable identifier so the result is deterministic.

```python
# Greedy contiguity merge to enforce spatial k-anonymity on areal counts.
# Pinned: geopandas==0.14.4, libpysal==4.12.1, numpy==1.26.4
import logging
import numpy as np
import geopandas as gpd
from libpysal.weights import Queen

log = logging.getLogger("spatial_k.merge")

def enforce_k_anonymity(units, k_min, geoid="geoid",
                        k_field="achieved_k", case_field="cases", min_cases=0):
    """
    Merge sub-threshold units into contiguous neighbors until every unit with at
    least one case satisfies achieved_k >= k_min (and cases >= min_cases if set).
    Returns (regions_gdf, merge_log). Deterministic: ties break on stable geoid.
    """
    units = units.sort_values(geoid).reset_index(drop=True)
    # region label per unit; merged units share a label
    units["region"] = units[geoid].astype(str)
    merge_log = []

    def region_frame():
        agg = units.dissolve(
            by="region",
            aggfunc={k_field: "sum", case_field: "sum"},
        )
        return agg

    while True:
        regions = region_frame()
        violating = regions[
            (regions[case_field] >= 1)
            & ((regions[k_field] < k_min) | (regions[case_field] < min_cases))
        ]
        if violating.empty:
            break
        # weakest region first — lowest population at risk, ties by label
        target = violating.sort_values([k_field, case_field]).index[0]

        # rebuild contiguity on current regions and find eligible neighbors
        w = Queen.from_dataframe(regions.reset_index(), ids=list(regions.index))
        neighbors = w.neighbors.get(target, [])
        if not neighbors:
            log.warning("region %s has no contiguous neighbor; flag for manual review", target)
            merge_log.append({"region": str(target), "action": "isolated_no_merge"})
            # remove from consideration by marking it suppressed downstream
            units.loc[units["region"] == target, "region"] = f"__suppressed__{target}"
            continue
        # merge into the neighbor with the smallest achieved k (join two weak units)
        best = min(sorted(neighbors), key=lambda n: (regions.loc[n, k_field], str(n)))
        units.loc[units["region"] == target, "region"] = str(best)
        merge_log.append({
            "from": str(target), "into": str(best),
            "k_after": float(regions.loc[best, k_field] + regions.loc[target, k_field]),
        })
        log.info("merged region %s into %s", target, best)

    regions = region_frame().reset_index()
    log.info("aggregation complete: regions=%d min_k=%.0f suppressed=%d",
             len(regions), regions[k_field].min(),
             units["region"].str.startswith("__suppressed__").sum())
    return regions, merge_log
```

The loop is intentionally naive about performance and strict about correctness: it recomputes contiguity each iteration so a freshly merged region's adjacency is always current, and it never imputes. A unit that cannot reach a neighbor — an island, or a hole left by upstream suppression — is flagged rather than silently attached to a distant region, because attaching non-contiguous units would fabricate a geography that does not exist on the ground.

Spatial k-anonymity for areal data is achieved by coarsening geography until every published unit
clears the threshold, and the coarsening is not uniform — it eats the map from the sparse end
inward:

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A tract layer progressively merged until every published unit meets a minimum population, showing the rural units merging into large composites while urban units stay intact" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>What the Map Looks Like After Enforcing k</title>
  <desc>Two versions of the same county. On the left, the original twenty-four tracts, several of which fall below the minimum population. On the right, after enforcing the threshold: the eleven urban tracts are unchanged because they already cleared it, while the thirteen rural tracts have merged into four large composite units. The published geography now has two very different effective resolutions, and any rate comparison across them is comparing units of incomparable size.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Enforcing k leaves one map with two resolutions</text>
  <text x="170" y="56" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">24 source tracts</text>
  <text x="520" y="56" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">after merging to k</text>
  <rect x="60" y="70" width="55" height="42" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1" opacity="0.6"/><rect x="115" y="70" width="55" height="42" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1" opacity="0.6"/><rect x="170" y="70" width="55" height="42" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1" opacity="0.6"/><rect x="225" y="70" width="55" height="42" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1" opacity="0.6"/>
  <rect x="60" y="112" width="55" height="42" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1" opacity="0.6"/><rect x="115" y="112" width="55" height="42" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1" opacity="0.6"/><rect x="170" y="112" width="55" height="42" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1" opacity="0.6"/><rect x="225" y="112" width="55" height="42" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1" opacity="0.6"/>
  <rect x="60" y="154" width="55" height="42" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1" opacity="0.6"/><rect x="115" y="154" width="55" height="42" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1" opacity="0.6"/><rect x="170" y="154" width="55" height="42" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1" opacity="0.6"/><rect x="225" y="154" width="55" height="42" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1" opacity="0.6"/>
  <rect x="60" y="196" width="55" height="42" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1" opacity="0.6"/><rect x="115" y="196" width="55" height="42" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1" opacity="0.6"/><rect x="170" y="196" width="55" height="42" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1" opacity="0.6"/><rect x="225" y="196" width="55" height="42" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1" opacity="0.6"/>
  <rect x="410" y="70" width="55" height="42" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1" opacity="0.6"/><rect x="465" y="70" width="55" height="42" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1" opacity="0.6"/><rect x="520" y="70" width="55" height="42" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1" opacity="0.6"/>
  <rect x="410" y="112" width="55" height="42" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1" opacity="0.6"/><rect x="465" y="112" width="55" height="42" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1" opacity="0.6"/><rect x="520" y="112" width="55" height="42" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1" opacity="0.6"/>
  <rect x="410" y="154" width="55" height="42" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1" opacity="0.6"/><rect x="465" y="154" width="55" height="42" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1" opacity="0.6"/>
  <rect x="410" y="196" width="55" height="42" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1" opacity="0.6"/>
  <rect x="575" y="70" width="55" height="84" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="2" opacity="0.85"/>
  <rect x="520" y="154" width="110" height="42" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="2" opacity="0.85"/>
  <rect x="465" y="196" width="110" height="42" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="2" opacity="0.85"/>
  <rect x="575" y="196" width="55" height="42" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="2" opacity="0.85"/>
  <text x="170" y="262" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">13 tracts below the minimum</text>
  <text x="520" y="262" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">11 unchanged + 4 composites</text>
  <text x="350" y="288" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Publish the unit population alongside the rate, or readers will compare a block to a region</text>
</svg>

## Parameter Selection & Tuning

Two parameters dominate the outcome, and both must be justified in writing rather than defaulted.

**Choice of $k_{\min}$.** The threshold encodes your tolerance for re-identification risk. Common statistical-agency practice sits at $k = 5$ for general small-area releases and rises to $k = 11$ or higher for sensitive conditions, reflecting the intuition that a larger anonymity set is harder to unwind with an external register. Higher $k$ means coarser maps; the sensitivity of the condition, not the convenience of the analyst, should set it. Run the aggregation across $k \in \{5, 11, 25\}$ and report how many units survive at native resolution under each — that curve is the honest cost statement for a coarser threshold.

**Population source.** The denominator can be decennial census blocks, annual small-area estimates, or a dasymetric residential surface. Each choice moves $k_u$. Census blocks are authoritative but age between counts; a block that housed four thousand people in 2020 may be a demolished lot today, which *understates* real population and over-suppresses. Model-based estimates are current but carry their own error, which can *overstate* $k$ and under-protect. Whatever you pick, pin its vintage in the audit record, because two runs on different population vintages are not comparable and a reviewer must know which denominator produced the release.

A useful diagnostic is the achieved-$k$ distribution before and after aggregation. If many units trail off below $k < 20$ before merging, expect heavy aggregation and a coarse map; if only a handful violate, the release keeps most of its resolution.

```python
# Disclosure-risk summary before releasing.
# Pinned: numpy==1.26.4
import numpy as np

def disclosure_risk_report(regions, k_min, k_field="achieved_k", case_field="cases"):
    carrying = regions[regions[case_field] >= 1]
    k = carrying[k_field].to_numpy(float)
    report = {
        "regions_with_cases": int(len(carrying)),
        "min_achieved_k": float(np.min(k)) if k.size else None,
        "violations": int(np.sum(k < k_min)),          # must be zero to release
        "p05_achieved_k": float(np.percentile(k, 5)) if k.size else None,
        "unique_case_regions": int(np.sum(carrying[case_field] == 1)),
    }
    assert report["violations"] == 0, "k-anonymity violated; do not release"
    return report
```

## Edge Cases & Failure Modes

- **Rural sparsity.** In frontier counties, a single unit can be below $k_{\min}$ even after several merges, producing a region the size of a small state. That is the correct behavior, not a bug: the alternative is disclosure. Report the maximum region area so downstream users understand the resolution they are actually getting.
- **Rare disease.** A region can clear a population threshold while still containing exactly one case, and a lone case in a well-populated region is still a potential re-identification if the condition is distinctive. This is why the case-count gate (`min_cases`) is independent of the population gate; the deep dive in [adaptive areal aggregation for rare-disease counts](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/k-anonymity-for-spatial-microdata/adaptive-areal-aggregation-for-rare-disease-counts/) treats the joint constraint in full.
- **Boundary effects.** Units at the edge of the study frame have fewer neighbors to merge with, so they aggregate into larger regions than interior units of the same density. Pad the population layer one ring beyond the reporting boundary so edge units have realistic neighbors, then clip released regions back to the reporting area only at output.
- **Point releases in low density.** Publishing a case *point* — even a jittered one — can violate k-anonymity where population thins out, because the disc that actually contains $k$ people may be far larger than the jitter radius. That failure and its fix are the subject of [enforcing spatial k-anonymity on case-point releases](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/k-anonymity-for-spatial-microdata/enforcing-spatial-k-anonymity-on-case-point-releases/).
- **Stale population layer.** A census-block denominator years past its count date can both over- and under-protect in different places; treat vintage as a first-class parameter, not a footnote.

Merging must be deterministic, because the same threshold applied twice with different tie-breaking
produces different published geographies for the same underlying data:

<svg viewBox="0 0 700 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Two merge orders producing different composite units from the same input tracts, and the deterministic rule that resolves it" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>The Same Threshold, Two Different Published Maps</title>
  <desc>The same four sub-threshold tracts merged in two different orders. Processing them in file order pairs the first with the second and the third with the fourth. Processing them in a different order pairs the second with the third and leaves the first and fourth as a disconnected pair. Both satisfy the threshold and they are different maps. The fix is a deterministic rule: sort candidates by a stable identifier, always absorb into the neighbour with the smallest population that clears the threshold, and record the rule with the output.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Both maps clear the threshold; only one of them is reproducible</text>
  <text x="170" y="56" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">merge order A</text>
  <text x="520" y="56" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">merge order B</text>
  <rect x="60" y="70" width="70" height="50" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.1" opacity="0.6"/><text x="95" y="100" text-anchor="middle" font-size="10" fill="currentColor">T1</text>
  <rect x="130" y="70" width="70" height="50" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.1" opacity="0.6"/><text x="165" y="100" text-anchor="middle" font-size="10" fill="currentColor">T2</text>
  <rect x="200" y="70" width="70" height="50" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.1" opacity="0.6"/><text x="235" y="100" text-anchor="middle" font-size="10" fill="currentColor">T3</text>
  <rect x="270" y="70" width="70" height="50" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.1" opacity="0.6"/><text x="305" y="100" text-anchor="middle" font-size="10" fill="currentColor">T4</text>
  <rect x="60" y="70" width="140" height="50" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.9"/>
  <rect x="200" y="70" width="140" height="50" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.9"/>
  <text x="200" y="142" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">(T1+T2), (T3+T4)</text>
  <rect x="410" y="70" width="70" height="50" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.1" opacity="0.6"/><text x="445" y="100" text-anchor="middle" font-size="10" fill="currentColor">T1</text>
  <rect x="480" y="70" width="70" height="50" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.1" opacity="0.6"/><text x="515" y="100" text-anchor="middle" font-size="10" fill="currentColor">T2</text>
  <rect x="550" y="70" width="70" height="50" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.1" opacity="0.6"/><text x="585" y="100" text-anchor="middle" font-size="10" fill="currentColor">T3</text>
  <rect x="620" y="70" width="70" height="50" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.1" opacity="0.6"/><text x="655" y="100" text-anchor="middle" font-size="10" fill="currentColor">T4</text>
  <rect x="480" y="70" width="140" height="50" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.9"/>
  <text x="550" y="142" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">(T2+T3), T1 and T4 orphaned</text>
  <rect x="60" y="166" width="580" height="62" rx="8" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.7" opacity="0.75"/>
  <text x="350" y="190" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">The deterministic rule</text>
  <text x="350" y="210" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">sort candidates by stable GEOID &#183; absorb into the smallest neighbour that clears k &#183; record the rule</text>
  <text x="350" y="256" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Without it, re-running last year's pipeline produces a map that does not match last year's report</text>
</svg>

## Compliance & Audit Controls

A k-anonymized release is defensible only if a reviewer can reconstruct exactly how it was produced. The audit record for one run is small and non-negotiable: the $k_{\min}$ (and any minimum case count), the population layer identity and vintage, the CRS authority code, the full ordered merge log, the list of suppressed or isolated units, and pinned library versions. The merge log matters more than it looks — because the greedy algorithm is order-dependent, the sequence of merges *is* the method, and a run without it cannot be reproduced.

```python
# Bind an audit record to every released artifact.
# Pinned: geopandas==0.14.4, pyproj==3.6.1
import hashlib, json, datetime as dt

def write_release(regions, merge_log, config, path):
    payload = {
        "k_min": config["k_min"],
        "min_cases": config.get("min_cases", 0),
        "population_source": config["population_source"],   # e.g. "census_block_2020"
        "crs_authority": regions.crs.to_authority()[1],
        "n_regions": int(len(regions)),
        "merge_events": merge_log,
        "generated_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
    }
    payload["config_sha256"] = hashlib.sha256(
        json.dumps({k: payload[k] for k in ("k_min", "min_cases", "population_source")},
                   sort_keys=True).encode()
    ).hexdigest()
    regions.to_parquet(path, index=False, schema_metadata={
        "disclosure_control": json.dumps(payload),
    })
    return payload
```

Two governance rules close the loop. First, suppression and merging are release-blocking assertions, not warnings: `disclosure_risk_report` must show zero violations before an artifact is written, so a non-conforming region halts the pipeline instead of leaking. Second, the population vintage and $k_{\min}$ travel *with* the file, because a region map is meaningless — and potentially disclosive — if a later consumer reinterprets it against a different denominator.

## Production Implementation Checklist

- [ ] All layers reprojected to one equal-area CRS before any population sum
- [ ] Population basis matches the case definition's at-risk stratum, not just total residents
- [ ] Population vintage recorded in the audit block
- [ ] $k_{\min}$ (and minimum case count for rare disease) set from written policy
- [ ] Achieved $k$ computed by exhaustive, non-overlapping assignment of population cells
- [ ] Greedy merge deterministic; ties broken on stable identifier; merge order logged
- [ ] Non-contiguous / isolated units flagged for review, never attached to distant regions
- [ ] Boundary padding applied; regions clipped to reporting area at output only
- [ ] `disclosure_risk_report` shows zero violations as a release-blocking assertion
- [ ] Config hash, merge log, and population source embedded in the output artifact

## Frequently Asked Questions

**How is spatial k-anonymity different from ordinary k-anonymity?**
The anonymity set is the population at risk sharing the generalized geography, not the count of released records that look alike. A file can be tabularly k-anonymous on quasi-identifiers and still be spatially disclosive because a ZIP or block centroid lands in a tiny population.

**What population should the denominator use?**
The at-risk stratum that matches the case definition. Releasing a childhood condition means the child population is the anonymity set; using total residents overstates achieved $k$ and under-protects the release.

**What value of k should I choose?**
There is no universal number. Statistical agencies commonly use $k = 5$ for general small-area releases and raise it to $k = 11$ or more for sensitive conditions. Higher $k$ yields coarser maps, so set it from the sensitivity of the condition and report the resolution cost.

**Why merge into the lowest-k neighbor instead of the largest?**
Folding a weak unit into another weak unit consolidates two problems into one solution and preserves resolution elsewhere. Merging into an already-large region wastes the neighbor's capacity and coarsens the map faster than necessary.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Enforce Spatial K-Anonymity on Health Microdata",
  "description": "Measure achieved spatial k against a population-at-risk denominator and greedily merge sub-threshold areal units until every released unit clears the disclosure threshold.",
  "step": [
    { "@type": "HowToStep", "name": "Harmonize layers", "text": "Reproject cases, population, and ancillary layers to one equal-area CRS so summed denominators are area-faithful." },
    { "@type": "HowToStep", "name": "Compute achieved k", "text": "Assign each population-at-risk cell to exactly one release unit and sum its population to obtain achieved k per unit." },
    { "@type": "HowToStep", "name": "Set thresholds", "text": "Choose k_min and, for rare disease, a minimum case count from written policy, matching the population denominator to the case definition." },
    { "@type": "HowToStep", "name": "Greedily aggregate", "text": "Repeatedly merge the lowest-k violating unit into its lowest-k contiguous neighbor, recomputing achieved k after each merge, until no unit with a case violates the threshold." },
    { "@type": "HowToStep", "name": "Audit and release", "text": "Assert zero disclosure violations, embed the k_min, population vintage, merge log, and config hash in the output, then release." }
  ]
}
</script>
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    { "@type": "Question", "name": "How is spatial k-anonymity different from ordinary k-anonymity?", "acceptedAnswer": { "@type": "Answer", "text": "The anonymity set is the population at risk sharing the generalized geography, not the count of released records that look alike. A file can be tabularly k-anonymous on quasi-identifiers and still be spatially disclosive because a ZIP or block centroid lands in a tiny population." } },
    { "@type": "Question", "name": "What population should the denominator use?", "acceptedAnswer": { "@type": "Answer", "text": "The at-risk stratum that matches the case definition. Releasing a childhood condition means the child population is the anonymity set; using total residents overstates achieved k and under-protects the release." } },
    { "@type": "Question", "name": "What value of k should I choose?", "acceptedAnswer": { "@type": "Answer", "text": "There is no universal number. Statistical agencies commonly use k=5 for general small-area releases and raise it to k=11 or more for sensitive conditions. Higher k yields coarser maps, so set it from the sensitivity of the condition and report the resolution cost." } },
    { "@type": "Question", "name": "Why merge into the lowest-k neighbor instead of the largest?", "acceptedAnswer": { "@type": "Answer", "text": "Folding a weak unit into another weak unit consolidates two problems into one solution and preserves resolution elsewhere. Merging into an already-large region wastes the neighbor's capacity and coarsens the map faster than necessary." } }
  ]
}
</script>

## Related Topics

- [Geographic Masking Techniques](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/geographic-masking-techniques/) — perturbs point locations; k-anonymity supplies the population test that certifies a mask.
- [Dasymetric Population Suppression](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/) — the count-side control that pairs with the population-side test described here.
- [Enforcing Spatial K-Anonymity on Case-Point Releases](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/k-anonymity-for-spatial-microdata/enforcing-spatial-k-anonymity-on-case-point-releases/) — the point-release variant where jitter alone is not enough.
- [Adaptive Areal Aggregation for Rare-Disease Counts](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/k-anonymity-for-spatial-microdata/adaptive-areal-aggregation-for-rare-disease-counts/) — the joint population-and-case-count constraint in depth.
- [Spatial Weights Matrix Construction](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-weights-matrix-construction/) — the contiguity object the greedy merge depends on.
