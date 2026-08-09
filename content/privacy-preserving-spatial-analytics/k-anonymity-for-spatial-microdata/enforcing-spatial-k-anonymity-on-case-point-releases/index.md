---
title: "Enforcing Spatial K-Anonymity on Case-Point Releases"
description: "Publishing case points, even jittered, can violate k-anonymity in low-density areas. Compute the smallest disc reaching k per point, snap unreachable points to a coarser geography, and emit a suppression report."
slug: "enforcing-spatial-k-anonymity-on-case-point-releases"
type: "article"
breadcrumb: "Case-Point Releases"
datePublished: "2026-07-13"
dateModified: "2026-07-13"
titleOverride: "Enforcing Spatial K-Anonymity on Case-Point Releases"
---
# Enforcing Spatial K-Anonymity on Case-Point Releases

Publishing a case-point map can silently violate k-anonymity in low-density areas even after coordinates are jittered, because the disc that actually contains $k$ people may dwarf the jitter radius. This guide, part of [spatial k-anonymity for health microdata](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/k-anonymity-for-spatial-microdata/), computes the smallest population-bearing disc around each point, keeps points whose disc stays tight, and snaps the rest to a coarser geography with a suppression report you can defend.

## Problem Context & Constraints

The naive point release — take each case, add a random offset of a few hundred metres, plot it — feels private because the marker no longer sits on the patient's roof. But privacy is not measured in metres of displacement; it is measured in *people*. A 250 m jitter around an address in a dense urban block might enclose two thousand residents, comfortably anonymous. The identical jitter around a farmhouse might enclose four. The offset is the same; the anonymity set differs by three orders of magnitude, and only the second case is a re-identification waiting to happen.

Three constraints make point releases harder than areal counts:

- **Jitter radius and anonymity set are decoupled.** A fixed displacement gives a fixed *geometric* uncertainty but a wildly variable *population* uncertainty. Uniform jitter under-protects exactly where protection matters most — the sparse periphery — and over-protects the dense core where it is least needed.
- **Density varies continuously across one map.** A single global radius cannot be correct everywhere. The radius that reaches $k$ people is a property of the location, so it must be computed per point, not assumed.
- **Points that cannot be protected must not be dropped.** A case that fails the test still happened; deleting it biases the surface toward densely populated places. The correct move is to *coarsen* its geography — represent it as a larger unit — not to erase it.

The fix replaces a global jitter with a per-point, population-aware rule: grow a disc around each point until it holds $k$ people, and if that disc is unacceptably large, stop representing the case as a point and aggregate it up to a unit that clears the threshold. This is a natural companion to [donut geomasking for patient address points](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/geographic-masking-techniques/donut-geomasking-for-patient-address-points/), which controls *where* a displaced point lands; here we decide *whether a point may be published at all*.

<svg viewBox="0 0 680 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Comparison of a case point in a dense area whose k-reaching disc is small versus a sparse area whose disc is too large and must be snapped to a coarser unit" style="width:100%;max-width:680px;display:block;margin:1.5rem auto">
  <title>Population-Aware Disc: Keep or Snap</title>
  <desc>Two panels. In the dense-area panel, a case point sits inside a small dashed disc that already encloses k residents, so it is released as a masked point with its precision retained. In the sparse-area panel, the disc needed to enclose k residents is far larger and exceeds the maximum allowed radius, so the case is snapped to a coarser unit such as a census tract. The lesson is that point precision is kept only where the surrounding population supports k.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="cp-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <text x="340" y="22" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Reaching k people around a case point — keep or snap</text>
  <line x1="340" y1="36" x2="340" y2="300" stroke="currentColor" stroke-width="1" opacity="0.22"/>
  <text x="170" y="56" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Dense area</text>
  <circle cx="170" cy="152" r="52" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.3" stroke-dasharray="4 4"/>
  <circle cx="150" cy="132" r="3.5" fill="currentColor" opacity="0.6"/>
  <circle cx="188" cy="140" r="3.5" fill="currentColor" opacity="0.6"/>
  <circle cx="160" cy="176" r="3.5" fill="currentColor" opacity="0.6"/>
  <circle cx="194" cy="168" r="3.5" fill="currentColor" opacity="0.6"/>
  <circle cx="142" cy="160" r="3.5" fill="currentColor" opacity="0.6"/>
  <circle cx="178" cy="124" r="3.5" fill="currentColor" opacity="0.6"/>
  <circle cx="170" cy="152" r="6" fill="none" stroke="currentColor" stroke-width="2"/>
  <text x="170" y="230" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">k people within a small</text>
  <text x="170" y="244" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">radius r_i</text>
  <rect x="95" y="258" width="150" height="44" rx="7" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.7"/>
  <text x="170" y="280" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Release masked point</text>
  <text x="170" y="295" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">precision retained</text>
  <text x="505" y="56" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Sparse area</text>
  <circle cx="505" cy="150" r="92" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.3" stroke-dasharray="4 4"/>
  <circle cx="470" cy="120" r="3.5" fill="currentColor" opacity="0.6"/>
  <circle cx="548" cy="178" r="3.5" fill="currentColor" opacity="0.6"/>
  <circle cx="505" cy="96" r="3.5" fill="currentColor" opacity="0.6"/>
  <circle cx="560" cy="130" r="3.5" fill="currentColor" opacity="0.6"/>
  <circle cx="505" cy="150" r="6" fill="none" stroke="currentColor" stroke-width="2"/>
  <text x="505" y="256" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">r_i exceeds the r_max limit</text>
  <rect x="430" y="268" width="150" height="44" rx="7" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.7"/>
  <text x="505" y="290" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Snap to coarse unit</text>
  <text x="505" y="305" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">e.g. census tract</text>
  <text x="340" y="360" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.65">Point precision is kept where population supports k; sparse points snap to a coarser geography</text>
</svg>

For point releases the attacker's method is worth stating explicitly, because the defence has to be
sized against it rather than against an intuition:

<svg viewBox="0 0 700 290" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The re-identification chain from a released case point through an address register and a public record to a named individual" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>The Chain an Attacker Actually Follows</title>
  <desc>Four steps. A released case point carrying a diagnosis and a date is matched against a commercial address register to yield a shortlist of candidate households. Public records — a property database, an electoral roll, a social media post — narrow the shortlist further. When the shortlist reaches one, the case is named. Spatial k-anonymity attacks the second step by guaranteeing that the shortlist starts at a minimum size, which is the only step in the chain the data holder controls.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="ek-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">You control exactly one link in this chain</text>
  <rect x="16" y="70" width="146" height="70" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="89" y="96" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Released point</text>
  <text x="89" y="114" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">diagnosis + date</text>
  <text x="89" y="128" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">+ a coordinate</text>
  <rect x="192" y="70" width="146" height="70" rx="7" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.9" opacity="0.8"/>
  <text x="265" y="96" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Candidate households</text>
  <text x="265" y="114" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">address register join</text>
  <text x="265" y="128" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">this is where k lives</text>
  <rect x="368" y="70" width="146" height="70" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="441" y="96" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Public records</text>
  <text x="441" y="114" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">property, electoral roll,</text>
  <text x="441" y="128" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">social media</text>
  <rect x="544" y="70" width="146" height="70" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="5 3" opacity="0.7"/>
  <text x="617" y="104" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">A named person</text>
  <text x="617" y="122" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">shortlist of one</text>
  <line x1="162" y1="105" x2="190" y2="105" stroke="currentColor" stroke-width="1.4" opacity="0.6" marker-end="url(#ek-arr)"/>
  <line x1="338" y1="105" x2="366" y2="105" stroke="currentColor" stroke-width="1.4" opacity="0.6" marker-end="url(#ek-arr)"/>
  <line x1="514" y1="105" x2="542" y2="105" stroke="currentColor" stroke-width="1.4" opacity="0.6" marker-end="url(#ek-arr)"/>
  <text x="265" y="176" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">k = 25 here</text>
  <text x="441" y="176" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.8">may cut it to 3</text>
  <text x="617" y="176" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.8">or to 1</text>
  <text x="350" y="216" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Set k against how far the later steps can narrow it, not against how safe 25 sounds</text>
  <text x="350" y="240" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.75">for a rare diagnosis in a small town, the later steps are extremely effective</text>
  <text x="350" y="268" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.68">which is why the threshold is a function of the disease as well as the geography</text>
</svg>

## Prerequisites

Pin the stack so the smallest-disc computation and the resulting release are reproducible:

- `python` 3.11
- `geopandas` 0.14.4 (pulls `shapely` 2.0.x, `pyproj` 3.6.x)
- `numpy` 1.26.4, `scipy` 1.13.1 — `cKDTree` for radius queries

Input state assumed below:

- **Case points** as a point `GeoDataFrame` with stable, non-patient identifiers and a defined CRS.
- **Population basis** as blocks (or a raster converted to weighted centroids) carrying the at-risk count matching the case definition — the same denominator discipline the parent section insists on.
- **CRS:** one projected, area-appropriate CRS for *all* layers so a radius is measured in metres. Reproject before any distance query; getting WGS84 and a metric grid aligned first is covered in [coordinate reference systems for public health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/).
- **A declared $k_{\min}$ and a maximum acceptable radius $r_{\max}$**, both from written policy. $r_{\max}$ is the line past which a "point" is too vague to be worth publishing as a point.

## Step-by-Step Solution

For each case point, sort nearby population cells by distance, accumulate their at-risk population outward, and record $r_i$ as the radius at which the running total first reaches $k_{\min}$. If $r_i \le r_{\max}$ the point is releasable (optionally masked within $r_i$); if $r_i > r_{\max}$ the case is snapped to the coarse unit that contains it. Every decision is logged, and a suppression report tallies what was coarsened.

```python
# Per-point smallest-disc-to-k, with snap-to-coarse fallback and a suppression report.
# python 3.11
# geopandas==0.14.4  shapely==2.0.4  pyproj==3.6.1
# numpy==1.26.4      scipy==1.13.1
import logging
import numpy as np
import geopandas as gpd
from scipy.spatial import cKDTree

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("k_point")

EQUAL_AREA = "EPSG:5070"  # metric, area-faithful — radii are in metres

def smallest_disc_radius(case_xy, pop_tree, pop_xy, pop_at_risk, k_min, r_hard=50_000):
    """
    Radius at which cumulative at-risk population around a case first reaches k_min.
    Queries neighbors out to a hard cap; returns np.inf if k_min is unreachable.
    """
    # candidate cells within the hard cap, nearest first
    idx = pop_tree.query_ball_point(case_xy, r=r_hard)
    if not idx:
        return np.inf
    d = np.linalg.norm(pop_xy[idx] - case_xy, axis=1)
    order = np.argsort(d, kind="stable")           # deterministic ordering
    cum = np.cumsum(pop_at_risk[idx][order])
    reach = np.searchsorted(cum, k_min)             # first index where cum >= k_min
    if reach >= len(cum):
        return np.inf                               # not enough people even at the cap
    return float(d[order][reach])

def enforce_point_k(cases, pop, coarse, k_min, r_max, geoid="geoid",
                    pop_field="pop_at_risk", coarse_id="tract_id"):
    """
    cases : point GeoDataFrame (release candidates)
    pop   : population basis (points or block centroids) with pop_field
    coarse: coarse polygons (e.g. tracts) with coarse_id — the snap target
    Returns (released_points, aggregated_report).
    """
    for name, gdf in (("cases", cases), ("pop", pop), ("coarse", coarse)):
        if gdf.crs is None:
            raise ValueError(f"{name} has no CRS; refuse to measure radii on undefined units.")
    cases = cases.to_crs(EQUAL_AREA).sort_values(geoid).reset_index(drop=True)
    pop = pop.to_crs(EQUAL_AREA)
    coarse = coarse.to_crs(EQUAL_AREA)

    pop_xy = np.column_stack([pop.geometry.x, pop.geometry.y])
    pop_pts = pop[pop_field].to_numpy(float)
    tree = cKDTree(pop_xy)

    radii, keep_mask = [], []
    for _, row in cases.iterrows():
        cxy = np.array([row.geometry.x, row.geometry.y])
        r_i = smallest_disc_radius(cxy, tree, pop_xy, pop_pts, k_min)
        radii.append(r_i)
        keep_mask.append(r_i <= r_max)              # releasable as a point?
    cases["disc_radius_m"] = radii
    cases["releasable"] = keep_mask

    released = cases[cases["releasable"]].copy()
    to_snap = cases[~cases["releasable"]].copy()

    # snap unreachable cases to the coarse unit that contains them, then count per unit
    if len(to_snap):
        snapped = gpd.sjoin(to_snap, coarse[[coarse_id, "geometry"]],
                            predicate="within", how="left")
        report = (snapped.groupby(coarse_id)
                         .size().rename("aggregated_cases").reset_index())
    else:
        report = coarse[[coarse_id]].iloc[0:0].assign(aggregated_cases=0)

    log.info("released_points=%d snapped_cases=%d coarse_units=%d k_min=%d r_max=%.0fm",
             len(released), len(to_snap), report.shape[0], k_min, r_max)
    return released, report
```

The contract mirrors the areal case: nothing is deleted and nothing is imputed. A point that clears $r_{\max}$ is published (optionally after masking anywhere inside its own $r_i$, which is guaranteed anonymous by construction); a point that fails is represented honestly as a coarse-unit count. The `disc_radius_m` column is retained because it *is* the achieved-privacy measurement — a reviewer can confirm the guarantee from the output alone.

## Validation & Edge Cases

A released layer needs three assertions before it leaves the pipeline.

**1. Minimum-k assertion on released points.** By construction every released point had $r_i \le r_{\max}$, but a bug in the population join can quietly zero the denominator. Re-derive the enclosed population for a sample and assert it clears the threshold:

```python
def assert_min_k(released, pop, k_min, pop_field="pop_at_risk"):
    tree = cKDTree(np.column_stack([pop.geometry.x, pop.geometry.y]))
    pop_pts = pop[pop_field].to_numpy(float)
    worst = np.inf
    for _, row in released.iterrows():
        idx = tree.query_ball_point([row.geometry.x, row.geometry.y], r=row["disc_radius_m"] + 1)
        worst = min(worst, float(pop_pts[idx].sum()))
    assert worst >= k_min, f"released point below k_min: enclosed pop {worst:.0f} < {k_min}"
    return worst
```

**2. Count of aggregated points reconciles.** Released points plus snapped cases must equal the input count exactly — a mismatch means a case fell through a null join and vanished:

```text
INFO enforce_point_k: released_points=4127 snapped_cases=619 coarse_units=88 k_min=5 r_max=2000m
```

```python
assert len(released) + int(report["aggregated_cases"].sum()) == len(cases), \
    "case accounting mismatch: a point was dropped, not coarsened"
```

**3. Snap target actually contains the point.** A left join to coarse polygons produces null `tract_id` for any case that falls in a gap between polygons (a coastline sliver, a boundary crack). Those nulls must be caught and routed to review, never released as an unlabeled aggregate. A wall of nulls almost always signals a CRS mismatch or an incomplete coarse layer rather than genuinely off-map cases.

Two further failure modes recur in practice. First, an unreachable $k_{\min}$ returns $r_i = \infty$ — the case sits in a region so sparse that even the hard query cap holds fewer than $k$ people; these must snap to coarse geography and, if the coarse unit itself is below threshold, escalate to the areal aggregation in the parent guide. Second, clustered cases inflate false confidence: two cases at the same address each individually reach $k$, but publishing both points at once narrows the joint anonymity set, so co-located cases should share one masked location or be aggregated together.

Enforcement is a loop rather than a single pass, and the loop needs a termination guarantee or a
handful of records will drive it forever:

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The enforcement loop that re-masks records failing the k test, with an escape hatch after a bounded number of attempts" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>The Enforcement Loop and Its Escape Hatch</title>
  <desc>Case points are masked, then every record's achieved spatial k is measured. Records at or above the threshold pass to the release. Records below it are re-masked with a larger radius and measured again. An attempt counter bounds the loop: after three attempts a record that still fails is withdrawn from the point release and routed to an areal aggregate instead, so a single isolated farmhouse cannot spin the loop indefinitely or force an ever-growing radius on the rest of the file.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="lp-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Re-masking is a bounded loop, never an open one</text>
  <rect x="20" y="80" width="130" height="56" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="85" y="106" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Mask points</text>
  <text x="85" y="122" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">radius r</text>
  <line x1="150" y1="108" x2="184" y2="108" stroke="currentColor" stroke-width="1.4" opacity="0.6" marker-end="url(#lp-arr)"/>
  <rect x="186" y="80" width="140" height="56" rx="7" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.8" opacity="0.75"/>
  <text x="256" y="106" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Measure achieved k</text>
  <text x="256" y="122" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">per record</text>
  <line x1="326" y1="108" x2="360" y2="108" stroke="currentColor" stroke-width="1.4" opacity="0.6" marker-end="url(#lp-arr)"/>
  <path d="M430,80 L490,108 L430,136 L370,108 Z" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.6"/>
  <text x="430" y="105" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">k &#8805; 25?</text>
  <text x="430" y="120" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">attempts &lt; 3?</text>
  <line x1="490" y1="108" x2="530" y2="108" stroke="currentColor" stroke-width="1.4" opacity="0.6" marker-end="url(#lp-arr)"/>
  <text x="510" y="100" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor" opacity="0.75">pass</text>
  <rect x="532" y="80" width="148" height="56" rx="7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="606" y="106" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Point release</text>
  <text x="606" y="122" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">with achieved k attached</text>
  <path d="M430,136 L430,172 L256,172 L256,138" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55" stroke-dasharray="5 3" marker-end="url(#lp-arr)"/>
  <text x="343" y="188" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor" opacity="0.8">re-mask at 1.5&#215; r, attempts + 1</text>
  <path d="M430,136 L430,214 L606,214 L606,222" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#lp-arr)"/>
  <text x="520" y="208" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor" opacity="0.8">still failing after 3</text>
  <rect x="516" y="224" width="180" height="48" rx="7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="5 3" opacity="0.7"/>
  <text x="606" y="246" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Areal aggregate instead</text>
  <text x="606" y="262" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">withdrawn from the point file</text>
  <text x="256" y="252" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.72">Without the counter, one isolated farmhouse</text>
  <text x="256" y="268" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.72">grows the radius for the entire file</text>
</svg>

## Compliance Notes

Three artifacts make a point release defensible:

- **The per-point radius, retained in the output.** `disc_radius_m` is the auditable proof that each published point met the population threshold; it lets a reviewer reconstruct the guarantee without re-running the whole pipeline, and because it varies per point it also documents where the map is precise and where it is deliberately vague.
- **The suppression report.** The count of cases snapped to each coarse unit is the record of *what was not published as a point*. That tally is the difference between an honest release and one that quietly biases toward dense areas by deleting sparse cases.
- **Pinned parameters and vintage.** Store $k_{\min}$, $r_{\max}$, the population layer identity and vintage, and library versions alongside the release. Two runs under different $r_{\max}$ values are different disclosure decisions and must not be compared as if equivalent.

Once a masked point layer exists, close the loop by re-measuring it: the achieved anonymity of the final map should be confirmed with the same population-based test used across this section, as detailed in [validating geomasks with spatial k-anonymity](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/geographic-masking-techniques/validating-geomasks-with-spatial-k-anonymity/). A mask you have not validated against a denominator is an assumption, not a guarantee.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Enforce Spatial K-Anonymity on Case-Point Releases",
  "description": "Compute the smallest population-bearing disc around each case point, release points whose disc stays within a maximum radius, and snap the rest to a coarser geography with a suppression report.",
  "step": [
    { "@type": "HowToStep", "name": "Harmonize to a metric CRS", "text": "Reproject case points, population basis, and coarse polygons to one equal-area CRS so disc radii are measured in metres." },
    { "@type": "HowToStep", "name": "Compute the smallest disc per point", "text": "Sort nearby population cells by distance and accumulate at-risk population until it reaches k_min, recording that radius as r_i." },
    { "@type": "HowToStep", "name": "Keep or snap", "text": "Release points whose r_i is within r_max; snap points that exceed r_max to the coarse unit that contains them." },
    { "@type": "HowToStep", "name": "Validate", "text": "Assert the minimum enclosed population clears k_min, reconcile released plus snapped equals input count, and confirm every snap target contains its point." },
    { "@type": "HowToStep", "name": "Report and log", "text": "Emit the released layer with per-point radii and a suppression report of cases aggregated per coarse unit, then pin k_min, r_max, and population vintage." }
  ]
}
</script>

## Related Topics

- [Spatial K-Anonymity for Health Microdata](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/k-anonymity-for-spatial-microdata/) — the parent guide and the areal-count counterpart to this point-release method.
- [Donut Geomasking for Patient Address Points](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/geographic-masking-techniques/donut-geomasking-for-patient-address-points/) — controls where a displaced point lands within the anonymous disc.
- [Validating Geomasks with Spatial K-Anonymity](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/geographic-masking-techniques/validating-geomasks-with-spatial-k-anonymity/) — re-measures the achieved anonymity of the released point layer.
