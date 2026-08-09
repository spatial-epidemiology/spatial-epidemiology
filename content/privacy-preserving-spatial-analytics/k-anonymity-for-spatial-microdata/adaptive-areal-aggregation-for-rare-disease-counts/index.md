---
title: "Adaptive Areal Aggregation for Rare-Disease Counts"
description: "Fixed census-tract reporting leaves rare-disease cells below threshold. Grow contiguous regions with libpysal weights until each meets a minimum population and case count, deterministically and auditable."
slug: "adaptive-areal-aggregation-for-rare-disease-counts"
type: "article"
breadcrumb: "Adaptive Areal Aggregation"
datePublished: "2026-07-13"
dateModified: "2026-07-13"
titleOverride: "Adaptive Areal Aggregation for Rare-Disease Counts"
---
# Adaptive Areal Aggregation for Rare-Disease Counts

Fixed census-tract reporting leaves most rare-disease cells below a publishable threshold, so a region-growing merge that absorbs contiguous neighbors until each region meets both a minimum population and a minimum case count is the defensible alternative. This guide, part of [spatial k-anonymity for health microdata](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/k-anonymity-for-spatial-microdata/), builds that aggregation with `libpysal` contiguity weights, keeps every region connected, and orders the whole procedure deterministically so a reviewer can reproduce it exactly.

## Problem Context & Constraints

Report a rare disease at fixed census-tract resolution and the map is mostly holes. A condition with a national incidence of a few per hundred thousand produces tracts of zero, one, or two cases almost everywhere; publish those counts and you have released a near-unique record for every non-zero tract. Suppressing all the small cells — the reflex response — turns the map into Swiss cheese and destroys the very spatial signal the release was meant to carry. Neither raw publication nor blanket suppression is acceptable.

The joint nature of the constraint is what makes rare-disease aggregation distinct from ordinary small-area work:

- **Population alone is not enough.** A region can hold fifty thousand residents and still contain exactly one case. A lone case in a large region is still a potential re-identification when the condition is distinctive, so the case count is an independent gate that population size cannot satisfy.
- **Case count alone is not enough.** A region can accumulate five cases while covering so few residents that each case is nearly identifiable. Both floors — minimum at-risk population for k-anonymity and minimum case count for cell safety — must hold simultaneously.
- **Contiguity is mandatory.** Merging a sparse tract with a distant populous one to hit the thresholds fabricates a geography no epidemiologist can interpret; regions must be spatially connected to remain meaningful on a map and defensible in review.

The tool for this is region-growing — the same family as the Max-P regionalization problem, which partitions areal units into the largest number of contiguous regions each satisfying a floor constraint. A full Max-P solve is combinatorial; in production a greedy contiguity merge driven by [spatial weights matrix construction](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-weights-matrix-construction/) gives a deterministic, auditable approximation that clears both floors while keeping regions connected. It pairs naturally with [dasymetric population suppression](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/): suppression removes cells that cannot be published, and adaptive aggregation grows what remains into publishable regions.

<svg viewBox="0 0 720 226" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Three stages of region growing where a sub-threshold seed absorbs contiguous neighbors until it meets both the minimum case count and minimum population" style="width:100%;max-width:720px;display:block;margin:1.5rem auto">
  <title>Region Growing to a Joint Threshold</title>
  <desc>Three stages left to right. Stage one is a single tract with one case and 380 residents, below threshold. Stage two adds one contiguous neighbor, reaching three cases and 1,200 residents, still below threshold. Stage three has grown to a two-by-two block of four contiguous tracts totaling five cases and 5,400 residents, which meets both the minimum case count of five and the minimum population, so growth stops.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="aa-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <text x="360" y="22" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">A region grows until it clears both floors</text>
  <rect x="90" y="60" width="44" height="44" rx="4" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.5"/>
  <text x="112" y="87" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">1</text>
  <text x="112" y="132" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">cases 1 &#183; pop 380</text>
  <text x="112" y="147" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.6">below threshold</text>
  <line x1="150" y1="82" x2="196" y2="82" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#aa-arr)"/>
  <text x="173" y="74" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.65">+neighbor</text>
  <rect x="228" y="60" width="44" height="44" rx="4" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.5"/>
  <text x="250" y="87" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">1</text>
  <rect x="272" y="60" width="44" height="44" rx="4" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.5"/>
  <text x="294" y="87" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">2</text>
  <text x="272" y="132" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">cases 3 &#183; pop 1,200</text>
  <text x="272" y="147" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.6">still below</text>
  <line x1="332" y1="82" x2="378" y2="82" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#aa-arr)"/>
  <text x="355" y="74" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.65">+neighbors</text>
  <rect x="452" y="48" width="44" height="44" rx="4" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.6"/>
  <text x="474" y="75" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">1</text>
  <rect x="496" y="48" width="44" height="44" rx="4" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.6"/>
  <text x="518" y="75" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">2</text>
  <rect x="452" y="92" width="44" height="44" rx="4" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.6"/>
  <text x="474" y="119" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">1</text>
  <rect x="496" y="92" width="44" height="44" rx="4" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.6"/>
  <text x="518" y="119" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">1</text>
  <text x="496" y="162" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">cases 5 &#183; pop 5,400</text>
  <text x="496" y="177" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">meets min_cases &amp; min_pop</text>
  <text x="360" y="205" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.65">Growth absorbs contiguous neighbors deterministically, then stops the moment both floors are met</text>
</svg>

Two floors have to be cleared at once, and a region that clears one can sit far below the other,
which is why growth stops on the later of the two rather than the first:

<svg viewBox="0 0 660 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Case count and population rising as neighbours are absorbed, showing that the two thresholds are met at different steps" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>The Two Floors Are Not Cleared at the Same Step</title>
  <desc>Two rising step curves as a region absorbs neighbours one at a time. The population floor of five thousand is met at step three. The case-count floor of five is not met until step five, because the absorbed tracts have low incidence. Growth must therefore continue to step five, and a rule that stopped at the population floor would have released a region with only three cases in it.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Stop on the later floor, not the first one you happen to clear</text>
  <line x1="80" y1="236" x2="80" y2="54" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="80" y1="236" x2="620" y2="236" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="80" y1="140" x2="612" y2="140" stroke="currentColor" stroke-width="1.4" opacity="0.55" stroke-dasharray="6 4"/>
  <text x="90" y="133" font-size="9" font-weight="700" fill="currentColor" opacity="0.85">population floor 5,000</text>
  <line x1="80" y1="96" x2="612" y2="96" stroke="currentColor" stroke-width="1.4" opacity="0.55" stroke-dasharray="2 3"/>
  <text x="90" y="89" font-size="9" font-weight="700" fill="currentColor" opacity="0.85">case floor 5</text>
  <path d="M110,222 L170,222 L170,196 L230,196 L230,158 L290,158 L290,120 L350,120 L350,108 L410,108 L410,88 L470,88 L470,76 L530,76" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.9"/>
  <path d="M110,230 L170,230 L170,224 L230,224 L230,216 L290,216 L290,200 L350,200 L350,166 L410,166 L410,92 L470,92 L470,80 L530,80" fill="none" stroke="currentColor" stroke-width="1.9" opacity="0.6" stroke-dasharray="7 4"/>
  <text x="546" y="72" font-size="9.5" font-weight="700" fill="currentColor">population</text>
  <text x="546" y="90" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.75">cases</text>
  <circle cx="290" cy="120" r="5" fill="currentColor" opacity="0.9"/>
  <text x="290" y="112" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">pop OK</text>
  <circle cx="410" cy="92" r="5" fill="currentColor" opacity="0.9"/>
  <text x="410" y="66" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">both OK &#8212; stop here</text>
  <text x="110" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">seed</text>
  <text x="230" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">+2</text>
  <text x="350" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">+4</text>
  <text x="470" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">+6</text>
  <text x="330" y="276" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">neighbours absorbed</text>
  <text x="330" y="294" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.7">A rare disease clears the population floor long before the case floor &#8212; that gap is the whole method</text>
</svg>

## Prerequisites

Pin the stack so region labels and merge order are reproducible across reviewers:

- `python` 3.11
- `geopandas` 0.14.4 (pulls `shapely` 2.0.x, `pyproj` 3.6.x)
- `libpysal` 4.12.1 — contiguity weights
- `numpy` 1.26.4

Input state assumed below:

- **Tract polygons** with a stable identifier (`geoid`), an at-risk population field, and a rare-disease case count, all in one projected CRS so any area or adjacency logic is geometrically sound.
- **Valid, single-typed geometries** with clean shared boundaries; a sliver that splits an edge drops a real adjacency and can strand a tract that should have merged.
- **Two written thresholds** — `min_pop` for k-anonymity and `min_cases` for cell safety — plus a rule that ties break on the stable identifier so the result is deterministic.

## Step-by-Step Solution

Build Queen contiguity from the tracts, then grow regions greedily: process seed tracts in ascending identifier order, and while a seed's region falls short of either floor, absorb the contiguous neighboring region that best strengthens it, breaking ties on the identifier. Because both the seed order and the tie-break are fixed, the same input always yields the same regionalization.

```python
# Deterministic region-growing merge to a joint population + case-count floor.
# Pinned: geopandas==0.14.4, libpysal==4.12.1, numpy==1.26.4
import logging
import geopandas as gpd
from libpysal.weights import Queen

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("adaptive_agg")

def grow_regions(tracts, *, min_pop, min_cases, geoid="geoid",
                 pop_field="pop_at_risk", case_field="cases"):
    """
    Grow contiguous regions until each meets BOTH min_pop and min_cases.
    Deterministic: seeds processed by ascending geoid; ties break on geoid.
    Returns (labels_by_geoid, merge_log).
    """
    tracts = tracts.sort_values(geoid).reset_index(drop=True)
    ids = list(tracts[geoid].astype(str))
    w = Queen.from_dataframe(tracts, ids=ids)              # contiguity graph

    pop = dict(zip(ids, tracts[pop_field].astype(float)))
    cases = dict(zip(ids, tracts[case_field].astype(float)))
    region = {u: u for u in ids}                            # each tract seeds its own region
    members = {u: [u] for u in ids}
    merge_log = []

    def stats(r):
        return (sum(pop[m] for m in members[r]),
                sum(cases[m] for m in members[r]))

    def meets(r):
        p, c = stats(r)
        return p >= min_pop and c >= min_cases

    for seed in ids:                                        # ascending, stable order
        r = region[seed]
        while not meets(r):
            # regions contiguous to r (across any member boundary), excluding r itself
            adj = set()
            for m in members[r]:
                for nb in w.neighbors[m]:
                    if region[nb] != r:
                        adj.add(region[nb])
            if not adj:
                log.warning("region %s isolated below threshold; flag for review", r)
                merge_log.append({"region": r, "action": "isolated_below_threshold"})
                break
            # prefer the weakest contiguous region (lowest pop), tie-break on id
            target = min(adj, key=lambda rr: (stats(rr)[0], rr))
            # fold target into r, keeping the lexicographically smaller label as canonical
            keep, drop = sorted((r, target))
            members[keep].extend(members[drop])
            for m in members[drop]:
                region[m] = keep
            members.pop(drop, None)
            r = keep
            merge_log.append({"kept": keep, "absorbed": drop,
                              "pop": stats(keep)[0], "cases": stats(keep)[1]})
            log.info("region %s absorbed %s -> pop=%.0f cases=%.0f",
                     keep, drop, *stats(keep))

    log.info("regionalization complete: regions=%d from tracts=%d",
             len(set(region.values())), len(ids))
    return region, merge_log

def dissolve_to_regions(tracts, region, geoid="geoid",
                        pop_field="pop_at_risk", case_field="cases"):
    """Materialize region polygons with summed population and cases."""
    tracts = tracts.copy()
    tracts["region"] = tracts[geoid].astype(str).map(region)
    regions = tracts.dissolve(by="region",
                              aggfunc={pop_field: "sum", case_field: "sum"})
    return regions.reset_index()
```

The greedy rule folds each undersized region into its weakest contiguous neighbor, which consolidates two fragile areas rather than diluting a healthy one, and it always keeps the lexicographically smaller identifier as the region label so the output naming is itself deterministic. A region with no contiguous neighbor — an island, or a tract fully enclosed by already-suppressed cells — is flagged rather than force-merged, because inventing a non-adjacent link would produce a region that does not exist on the ground.

## Validation & Edge Cases

Three assertions must pass before any regionalized layer is released.

**1. Every region meets both floors.** This is the whole point of the exercise, so it is a release-blocking check, not a warning:

```python
def assert_thresholds(regions, min_pop, min_cases,
                      pop_field="pop_at_risk", case_field="cases"):
    bad = regions[(regions[pop_field] < min_pop) | (regions[case_field] < min_cases)]
    assert bad.empty, f"{len(bad)} regions below a floor; do not release"
    return True
```

If `bad` is non-empty it is almost always an isolated region flagged during growth; those must be resolved by policy — merged across a non-contiguity exception with explicit sign-off, or suppressed entirely — never quietly published.

**2. Contiguity is preserved.** Each dissolved region must be a single connected polygon. A `MultiPolygon` with disjoint parts means a merge jumped a gap and the region is not actually connected:

```python
from shapely.geometry import MultiPolygon

def assert_contiguous(regions):
    for _, row in regions.iterrows():
        g = row.geometry
        parts = len(g.geoms) if isinstance(g, MultiPolygon) else 1
        assert parts == 1, f"region {row['region']} is disconnected ({parts} parts)"
    return True
```

```text
INFO adaptive_agg: regionalization complete: regions=142 from tracts=1174
```

A legitimate exception is genuine archipelago geography, where a single administrative region really does span islands; handle those with an explicit allow-list keyed on the identifier rather than by loosening the global check.

**3. Deterministic ordering holds.** Re-run the growth on the same input and the `region` mapping must be identical. Because seeds are processed in ascending `geoid` order and ties break on the identifier, two runs — or two analysts — produce byte-identical labels. Sorting the input on `geoid` before anything else is what guarantees this; skip it and the Queen graph's neighbor order can drift and quietly change which weak neighbor gets absorbed first.

A subtler failure mode is threshold interaction: setting `min_cases` high relative to disease rarity forces enormous regions that swallow whole counties, erasing spatial signal. If the regionalization collapses to a handful of giant regions, the thresholds are fighting the data — revisit whether the case-count floor is proportionate to the condition's incidence before accepting a map that says almost nothing.

Region growing terminates in one of three states, and only one of them is a clean release, so all
three have to be represented in the output rather than silently collapsed:

<svg viewBox="0 0 700 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Three possible terminal states of region growing and the output each one must produce" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>The Three Ways Region Growing Can End</title>
  <desc>Three terminal states. Success: both floors are met and the composite region is released with its component identifiers and its achieved counts. Exhausted: the region has absorbed every contiguous neighbour available and still falls short, so it must be suppressed and reported as suppressed rather than dropped. Over-grown: both floors are met only after the region has crossed a jurisdictional boundary or exceeded the maximum permitted extent, which invalidates the unit for reporting even though the counts are adequate.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Three terminal states, three different records</text>
  <rect x="20" y="54" width="206" height="164" rx="8" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.7" opacity="0.75"/>
  <text x="123" y="80" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Success</text>
  <text x="123" y="104" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">both floors met</text>
  <text x="123" y="124" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">release the composite with</text>
  <text x="123" y="138" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">component GEOIDs and</text>
  <text x="123" y="152" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">achieved counts attached</text>
  <text x="123" y="180" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">status = released</text>
  <rect x="246" y="54" width="206" height="164" rx="8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="5 3" opacity="0.7"/>
  <text x="349" y="80" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Exhausted</text>
  <text x="349" y="104" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">no neighbours left</text>
  <text x="349" y="124" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">suppress, and record that</text>
  <text x="349" y="138" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">it was suppressed &#8212; a row</text>
  <text x="349" y="152" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">that is absent is unauditable</text>
  <text x="349" y="180" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">status = suppressed</text>
  <rect x="472" y="54" width="206" height="164" rx="8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="5 3" opacity="0.7"/>
  <text x="575" y="80" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Over-grown</text>
  <text x="575" y="104" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">floors met, extent invalid</text>
  <text x="575" y="124" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">crossed a jurisdiction or</text>
  <text x="575" y="138" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">exceeded max extent &#8212; the</text>
  <text x="575" y="152" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">counts are fine, the unit is not</text>
  <text x="575" y="180" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">status = rejected</text>
  <text x="350" y="248" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Every input unit must appear in the output under exactly one of these three statuses</text>
  <text x="350" y="268" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">the row count reconciling to the input is the control that catches a silently dropped region</text>
</svg>

## Compliance Notes

Three artifacts make an adaptive aggregation defensible under review:

- **The thresholds, logged with the release.** Record `min_pop` and `min_cases` in the audit block; a region map is uninterpretable — and potentially disclosive — if a later consumer does not know which floors it was built to clear. Log them as structured fields, not prose.
- **The ordered merge log.** Because the greedy growth is order-dependent, the sequence of absorptions *is* the method. Persisting `merge_log` alongside the pinned seed-ordering rule lets a reviewer replay the exact regionalization; without it the output cannot be reproduced.
- **Isolated-region disposition.** Every region flagged as isolated-below-threshold must have a recorded resolution — merged by exception, or suppressed — so the file carries no silently under-protected region. That disposition list is the auditable record of the hard cases the automation could not resolve on its own.

Bind the thresholds and library versions to the output with a configuration hash, and treat the threshold-passing assertion as a gate that halts the pipeline on failure rather than a check that merely logs. A rare-disease map is one of the highest-risk releases a program produces; the audit trail is what lets it withstand the scrutiny that risk invites.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Adaptively Aggregate Rare-Disease Counts to a Joint Threshold",
  "description": "Grow contiguous regions from census tracts using libpysal weights until each region meets both a minimum population and a minimum case count, deterministically and with a full audit trail.",
  "step": [
    { "@type": "HowToStep", "name": "Prepare tracts", "text": "Sort tracts by stable identifier in one projected CRS with valid geometries, an at-risk population field, and a rare-disease case count." },
    { "@type": "HowToStep", "name": "Build contiguity weights", "text": "Construct Queen contiguity weights with libpysal so region growth follows real spatial adjacency." },
    { "@type": "HowToStep", "name": "Grow regions greedily", "text": "Process seeds in ascending identifier order and absorb the weakest contiguous neighboring region until both the population and case-count floors are met, breaking ties on the identifier." },
    { "@type": "HowToStep", "name": "Validate", "text": "Assert every region meets both floors, each dissolved region is a single connected polygon, and re-running yields identical labels." },
    { "@type": "HowToStep", "name": "Log and release", "text": "Persist the thresholds, ordered merge log, and isolated-region dispositions, hash the config, and gate release on the threshold assertion." }
  ]
}
</script>

## Related Topics

- [Spatial K-Anonymity for Health Microdata](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/k-anonymity-for-spatial-microdata/) — the parent guide covering achieved-k measurement and the population denominator this method enforces.
- [Dasymetric Population Suppression](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/) — removes unpublishable cells before aggregation grows the remainder into releasable regions.
- [Spatial Weights Matrix Construction](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-weights-matrix-construction/) — the contiguity weights that drive the region-growing merge.
