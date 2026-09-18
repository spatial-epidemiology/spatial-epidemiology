---
title: "Linking Case Addresses to Public Water System Boundaries"
description: "Service area boundaries overlap, disagree with each other and often do not exist. A join that resolves overlaps deterministically, records the assignment confidence per record, and refuses to guess where the data will not support it."
slug: "linking-case-addresses-to-public-water-system-boundaries"
type: "howto"
breadcrumb: "Water System Join"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Linking Case Addresses to Public Water System Boundaries

This guide, part of [Hazard Proximity & Drinking Water Metrics](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/hazard-proximity-and-water-quality/), covers the join that sits under every drinking water epidemiology study: deciding which regulated system, if any, supplied the water at a case address.

## Problem Context & Constraints

A point-in-polygon join looks like the whole task and is the easy part. The difficulties are in the boundary data.

**Boundaries overlap.** A wholesale system's service area frequently contains the retail systems that purchase from it, so an address falls inside two or three polygons that are all correct. A naive join returns whichever row the spatial index yielded first, which is arbitrary and irreproducible across library versions.

**Boundaries are approximate.** Many published service areas are drawn from billing ZIP codes, from parcel lists of unknown vintage, or from a utility's own sketch. A point-in-polygon test against such a polygon returns a crisp answer from a fuzzy input, and the crispness is misleading near edges.

**Boundaries are missing.** For large parts of many states no digitised service area exists at all. Addresses there are not unserved; they are unmapped, and treating a missing boundary as "on a private well" converts a data gap into an exposure classification.

The constraint that makes this tractable is to treat the join as producing an assignment *plus a confidence*, rather than a bare system identifier. Downstream analyses can then restrict by confidence, and the fraction of records at each level becomes a reportable property of the study rather than an invisible assumption.

<svg viewBox="0 0 780 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="An address falling inside a wholesale area and a retail area simultaneously, and the resolution rule that picks the retail system" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Overlapping Service Areas and the Resolution Rule</title>
  <desc>A large wholesale system service area containing two smaller retail service areas, with a gap between them that belongs to the wholesaler directly. Three addresses are marked: one inside a retail area and therefore inside two polygons, one in the gap and therefore inside only the wholesale area, and one outside every polygon. The resolution rule assigns the first address to the retail system because it is the smaller and more specific polygon, the second to the wholesale system directly, and the third to no system with a confidence flag rather than to a private well.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Inside two polygons is the normal case, not an error</text>
  <rect x="60" y="52" width="480" height="212" rx="8" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.8" opacity="0.7"/>
  <text x="74" y="72" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">wholesale system service area</text>
  <rect x="92" y="94" width="180" height="146" rx="6" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.4" opacity="0.7"/>
  <text x="182" y="114" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">retail system A</text>
  <rect x="330" y="94" width="180" height="146" rx="6" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.4" opacity="0.7"/>
  <text x="420" y="114" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">retail system B</text>
  <circle cx="160" cy="178" r="5" fill="currentColor"/>
  <text x="172" y="182" font-size="9" fill="currentColor" opacity="0.85">in two polygons</text>
  <circle cx="300" cy="178" r="5" fill="currentColor"/>
  <text x="290" y="200" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.85">wholesale only</text>
  <circle cx="606" cy="178" r="5" fill="currentColor"/>
  <text x="618" y="182" font-size="9" fill="currentColor" opacity="0.85">outside everything</text>
  <rect x="566" y="212" width="196" height="76" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 3" opacity="0.6"/>
  <text x="664" y="234" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">unmapped, not unserved</text>
  <text x="664" y="252" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">assign no system and flag</text>
  <text x="664" y="270" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">never infer a private well</text>
  <text x="390" y="304" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">Rule: smallest containing polygon wins, ties broken on a stable system identifier</text>
</svg>

## Prerequisites

- `python` 3.11
- `geopandas` 0.14.4, `pandas` 2.2.2, `numpy` 1.26.4
- Service area polygons with a system identifier, a system type (community, wholesale, transient) and a boundary provenance attribute where available
- Geocoded case addresses with a match type
- A purchase relationship table where wholesale supply is to be traced

## Step-by-Step Solution

Join, resolve overlaps by the smallest containing polygon, and emit a confidence level per record derived from both the geocode quality and the boundary provenance.

```python
# Deterministic address-to-water-system join with a per-record confidence.
# Pinned: geopandas==0.14.4, pandas==2.2.2, numpy==1.26.4
import logging

import numpy as np
import pandas as pd
import geopandas as gpd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("water.join")

GOOD_GEOCODES = {"rooftop", "parcel"}
GOOD_BOUNDARIES = {"surveyed", "parcel_derived"}
EDGE_BUFFER_M = 150      # a match this close to a boundary is not confident


def assign_water_system(cases: gpd.GeoDataFrame, systems: gpd.GeoDataFrame,
                        geocode_col: str = "geocode_match",
                        provenance_col: str = "boundary_provenance") -> pd.DataFrame:
    """Assign each address to a system, resolving overlaps and grading confidence."""
    if cases.crs != systems.crs or cases.crs.is_geographic:
        raise ValueError("both layers must share one projected metric CRS")
    cases = cases.sort_values("study_id").reset_index(drop=True)
    sys_ = systems.copy()
    sys_["poly_area"] = sys_.geometry.area

    hits = gpd.sjoin(cases[["study_id", geocode_col, "geometry"]],
                     sys_[["pwsid", "system_type", provenance_col,
                           "poly_area", "geometry"]],
                     how="left", predicate="within")

    # Overlap resolution: the SMALLEST containing polygon is the most specific
    # supplier. Ties break on the system identifier so the result is stable.
    hits = hits.sort_values(["study_id", "poly_area", "pwsid"])
    n_multi = int((hits.groupby("study_id").size() > 1).sum())
    chosen = hits.groupby("study_id", as_index=False).first()

    # Distance to the boundary of the chosen polygon: an address 20 m inside an
    # approximate line is not confidently inside it.
    geom = cases.set_index("study_id").geometry
    edge_dist = []
    sys_by_id = sys_.set_index("pwsid").geometry
    for rec in chosen.itertuples():
        if not isinstance(rec.pwsid, str):
            edge_dist.append(np.nan)
            continue
        edge_dist.append(float(geom.loc[rec.study_id].distance(
            sys_by_id.loc[rec.pwsid].boundary)))
    chosen["dist_to_boundary_m"] = edge_dist

    def grade(r):
        if not isinstance(r.pwsid, str):
            return "unassigned"
        if (r._asdict()[geocode_col] in GOOD_GEOCODES
                and r._asdict()[provenance_col] in GOOD_BOUNDARIES
                and (r.dist_to_boundary_m or 0) >= EDGE_BUFFER_M):
            return "high"
        if r._asdict()[geocode_col] in GOOD_GEOCODES:
            return "medium"
        return "low"

    chosen["assignment_confidence"] = [grade(r) for r in chosen.itertuples()]
    counts = chosen["assignment_confidence"].value_counts().to_dict()
    log.info("water system join: %d addresses, %d fell in multiple polygons, "
             "confidence=%s", len(chosen), n_multi, counts)
    return chosen[["study_id", "pwsid", "system_type", "dist_to_boundary_m",
                   "assignment_confidence"]]


def trace_purchases(assigned: pd.DataFrame, purchases: pd.DataFrame,
                    max_depth: int = 3) -> pd.DataFrame:
    """Follow seller relationships so a household inherits its wholesaler too.

    purchases: buyer_pwsid, seller_pwsid
    """
    chain = {r.buyer_pwsid: r.seller_pwsid for r in purchases.itertuples()}
    out = []
    for rec in assigned.itertuples():
        ids, cur, depth = [rec.pwsid], rec.pwsid, 0
        while cur in chain and depth < max_depth:
            cur = chain[cur]
            if cur in ids:                    # a reported cycle; stop and flag
                log.warning("purchase cycle at %s — chain truncated", cur)
                break
            ids.append(cur)
            depth += 1
        out.append({"study_id": rec.study_id, "pwsid_chain": ids,
                    "chain_depth": len(ids) - 1})
    df = pd.DataFrame(out)
    log.info("purchase tracing: median chain depth=%.0f, %d with a wholesaler",
             df["chain_depth"].median(), int((df["chain_depth"] > 0).sum()))
    return df
```

Resolving overlaps by smallest containing polygon is a rule, not a heuristic: the retail system that directly bills a household is the more specific supplier, and it is the one whose distribution-system violations — lead and copper, disinfection byproducts — describe the water at the tap. The wholesaler is reached separately through the purchase chain, which is why both are kept.

The distance-to-boundary check is what converts a crisp join into an honest one. An address 20 m inside an approximately drawn boundary is not confidently inside it, and grading those to medium confidence lets a sensitivity analysis exclude them without discarding the whole dataset.

<svg viewBox="0 0 720 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Confidence grading combining geocode quality and boundary provenance into three levels" style="width:100%;max-width:720px;display:block;margin:1.75rem auto">
  <title>Two Inputs Decide the Assignment Confidence</title>
  <desc>A grid with geocode quality on one axis and boundary provenance on the other. A rooftop or parcel geocode combined with a surveyed or parcel-derived boundary, and comfortably away from the boundary line, gives high confidence. A good geocode with an approximate boundary gives medium confidence, as does a good geocode close to a boundary line. A coarse geocode gives low confidence regardless of boundary quality, because the address could be on either side. The grid shows that the weaker of the two inputs sets the grade.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="360" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">The weaker input sets the grade, and the grade travels with the record</text>
  <line x1="150" y1="240" x2="150" y2="50" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="150" y1="240" x2="650" y2="240" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <rect x="166" y="64" width="228" height="80" rx="6" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.5" opacity="0.75"/>
  <text x="280" y="98" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">high</text>
  <text x="280" y="120" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">and not near a boundary line</text>
  <rect x="406" y="64" width="228" height="80" rx="6" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <text x="520" y="98" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">medium</text>
  <text x="520" y="120" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">boundary is a sketch</text>
  <rect x="166" y="156" width="468" height="68" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 3" opacity="0.6"/>
  <text x="400" y="184" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">low</text>
  <text x="400" y="206" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">a coarse geocode could be on either side of any boundary</text>
  <text x="280" y="260" text-anchor="middle" font-size="9.5" font-weight="600" fill="currentColor" opacity="0.75">surveyed or parcel-derived boundary</text>
  <text x="520" y="260" text-anchor="middle" font-size="9.5" font-weight="600" fill="currentColor" opacity="0.75">approximate boundary</text>
  <text x="134" y="104" text-anchor="middle" font-size="9.5" font-weight="600" fill="currentColor" opacity="0.75" transform="rotate(-90 134 104)">rooftop or parcel</text>
  <text x="134" y="190" text-anchor="middle" font-size="9.5" font-weight="600" fill="currentColor" opacity="0.75" transform="rotate(-90 134 190)">coarse geocode</text>
  <text x="360" y="288" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">Report the share at each grade; restricting to high confidence is a valid sensitivity analysis</text>
</svg>

## Validation & Edge Cases

**Addresses in a gap between adjacent systems.** Real service areas tessellate imperfectly, leaving slivers. An address in a sliver is almost certainly served by one of the neighbours; assign to the nearest system within a stated distance and grade it low, rather than declaring it unassigned.

**Systems with multiple disjoint polygons.** A utility may serve several separate towns under one identifier. The join handles it naturally, but area-based overlap resolution can then pick a large multipart wholesale polygon over a small retail one. Compare the area of the specific part, not the multipart total.

**Purchase cycles.** Reciprocal supply agreements produce loops in the purchase table. Cap the traversal depth and log the cycle rather than looping forever.

**Boundary vintage against case date.** Service areas expand. A 2024 boundary applied to a 2011 case can place a household inside a system it did not join until 2018. Where dated boundaries exist, use them; where not, record the vintage mismatch.

**Apartment and mobile-home park addresses.** A large building or park is frequently served through
a single master meter, and in some states the park itself is a regulated system with its own
identifier. A join against the surrounding municipal boundary then assigns the wrong supplier to
every household in it. Where a master-metered system exists in the registry, its polygon is often
tiny or absent, so check the registry by name as well as by geometry for known multi-unit addresses.

**Systems that changed identifier.** Consolidations and transfers reissue system identifiers, so a
violation history keyed to an old identifier will not join to a boundary keyed to the new one.
Maintain an identifier crosswalk with effective dates, and report how many records were matched
through it rather than directly.

**Assuming unassigned means private well.** This is the most consequential error in the whole join. Unassigned means unmapped. Where private well reliance is the exposure of interest, it needs its own evidence — a survey, a state well registry, a modelled estimate — and its uncertainty reported separately.

```text
INFO water.join water system join: 51204 addresses, 18886 fell in multiple polygons, confidence={'high': 29118, 'medium': 12904, 'low': 6141, 'unassigned': 3041}
INFO water.join purchase tracing: median chain depth=0, 14220 with a wholesaler
```

The sliver case in that list arises wherever two utilities digitised their shared boundary separately, and the nearest-system rule handles it without inventing a well:

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="An address in a sliver between two adjacent service areas assigned to the nearest one at low confidence" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>An Address in the Gap Between Two Utilities</title>
  <desc>Two adjacent water system service areas whose shared boundary was digitised separately, leaving a thin sliver between them that belongs to neither polygon. An address falls in the sliver. A point-in-polygon join assigns it to no system, which a naive rule would treat as a private well. The correct handling assigns it to the nearest system within a stated distance, grades the assignment low confidence, and records the distance, so the record stays in the analysis without being mistaken for an unregulated supply.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">In the gap is not the same as off the network</text>
  <rect x="60" y="56" width="240" height="180" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.5" opacity="0.75"/>
  <text x="180" y="146" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">system A</text>
  <rect x="312" y="56" width="240" height="180" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.5" opacity="0.75"/>
  <text x="432" y="146" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">system B</text>
  <circle cx="305" cy="110" r="5" fill="currentColor"/>
  <text x="305" y="94" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">address in sliver</text>
  <rect x="580" y="70" width="140" height="56" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 3" opacity="0.6"/>
  <text x="650" y="94" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">naive: no system</text>
  <text x="650" y="112" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">called a well, wrongly</text>
  <rect x="580" y="160" width="140" height="56" rx="7" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.7" opacity="0.85"/>
  <text x="650" y="184" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">nearest: system A</text>
  <text x="650" y="202" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">low confidence, 4 m</text>
  <text x="370" y="266" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">assign to the nearest system within a stated distance, grade it low, record the distance</text>
</svg>

## Compliance Notes

Record the boundary dataset identifier and vintage, the provenance attribute definitions, the overlap resolution rule, the edge buffer distance, the confidence grading rules, the counts at each confidence level, the purchase table source and the traversal depth cap.

The join runs inside the protected environment because it consumes case addresses; the output is keyed by study identifier and carries a system identifier, which is not itself identifying. Report the confidence distribution in any publication, and run the primary analysis restricted to high-confidence assignments as a sensitivity check. A water-quality association that appears only when low-confidence assignments are included is describing the geocoding, not the water.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Join Case Addresses to Public Water System Service Areas With Graded Confidence",
  "description": "Resolve overlapping service area polygons deterministically, grade each assignment by geocode quality and boundary provenance, and trace wholesale purchase relationships.",
  "step": [
    { "@type": "HowToStep", "name": "Align the layers", "text": "Project addresses and service area polygons to one metric coordinate reference system and sort addresses on a stable key for determinism." },
    { "@type": "HowToStep", "name": "Resolve overlaps by specificity", "text": "Where an address falls in several polygons, assign the smallest containing polygon, comparing the area of the specific part rather than a multipart total." },
    { "@type": "HowToStep", "name": "Measure distance to the boundary", "text": "Compute how far the address sits inside the chosen polygon, since a match close to an approximately drawn line is not a confident one." },
    { "@type": "HowToStep", "name": "Grade the assignment", "text": "Combine geocode match type, boundary provenance and edge distance into a confidence level that travels with every record." },
    { "@type": "HowToStep", "name": "Trace purchases", "text": "Follow seller relationships to a capped depth so a household inherits its wholesaler's treatment record as well as its retailer's distribution record." },
    { "@type": "HowToStep", "name": "Never infer a private well", "text": "Treat an unassigned address as unmapped rather than unserved, and require separate evidence before classifying a household as well-supplied." }
  ]
}
</script>

## Related Topics

- [Hazard Proximity & Drinking Water Metrics](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/hazard-proximity-and-water-quality/) — the parent guide and the metrics this join feeds.
- [Modeling Private Well Reliance in Rural Counties](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/hazard-proximity-and-water-quality/modeling-private-well-reliance-in-rural-counties/) — the separate evidence needed before classifying a household as well-supplied.
- [Aggregating Water Quality Violations to Service Areas](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/hazard-proximity-and-water-quality/aggregating-water-quality-violations-to-service-areas/) — turning the assigned system into an exposure value.
