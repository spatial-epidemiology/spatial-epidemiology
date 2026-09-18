---
title: "Validating and Repairing Invalid Polygon Geometry"
description: "Self-intersections, unclosed rings, duplicate vertices and holes outside shells arrive in health boundary files from editing and format conversion. Diagnosing each class, choosing between make_valid, buffer(0) and manual repair, and verifying the repair did not change the area it describes."
slug: "validating-and-repairing-invalid-polygon-geometry"
type: "howto"
breadcrumb: "Repairing Invalid Polygons"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Validating and Repairing Invalid Polygon Geometry

This guide, part of [Spatial Data Types & Formats in Production Epidemiology Pipelines](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-data-types-formats/), is about the repair itself: what each class of invalid polygon looks like, which repair method suits it, and how to confirm the repaired shape still describes the area the data belong to.

## Problem Context & Constraints

Invalid polygons enter health data from ordinary processes. A service area traced by hand crosses its own boundary where two tracing passes met. A format conversion drops the closing vertex of a ring. A simplification step collapses a narrow peninsula into a bow-tie. A hole digitised as a separate polygon ends up outside its shell after a coordinate transformation.

Most spatial libraries will refuse to overlay an invalid polygon, which is the good case. The bad case is an operation that accepts it and returns something plausible and wrong: an area computed as the signed sum of two lobes that partially cancel, a point-in-polygon test that flips at a self-intersection, a union that silently drops a lobe.

The standard repair tools do not all behave the same way. `make_valid` restructures the geometry to a valid one that covers the same point set, which for a bow-tie means a multipolygon of two triangles — correct, but now a different geometry type. The older `buffer(0)` trick also produces a valid result but chooses which lobes to keep by winding order, and can delete half a bow-tie outright. Manual repair — re-digitising — is the only method that recovers the intended shape, and is only practical for a few features.

The constraint that ties this together is that a repair must be verified, not assumed: compare the repaired area to the original, and review any feature whose area changed by more than a small tolerance.

<svg viewBox="0 0 780 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Four classes of invalid polygon and how each is typically introduced" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Four Classes of Invalid Polygon</title>
  <desc>Four panels. A bow-tie self-intersection, typically introduced by simplification collapsing a narrow neck. An unclosed ring whose last vertex does not return to its first, typically from a lossy format conversion. A hole lying outside its shell, typically after separate transformation of rings. A ring with a repeated spike vertex producing a zero-width excursion, typically from snapping. Each panel names the introducing process and the repair method that suits it.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Each class has a typical cause and a suitable repair</text>
  <rect x="20" y="46" width="180" height="210" rx="7" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <text x="110" y="66" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Bow-tie</text>
  <path d="M50,90 L170,170 L170,90 L50,170 Z" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.5" opacity="0.8"/>
  <text x="110" y="200" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.8">from simplification</text>
  <text x="110" y="226" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor">make_valid, then review</text>
  <rect x="210" y="46" width="180" height="210" rx="7" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <text x="300" y="66" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Unclosed ring</text>
  <path d="M240,170 L240,90 L360,90 L360,170 L262,170" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.8"/>
  <circle cx="240" cy="170" r="4" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <circle cx="262" cy="170" r="4" fill="currentColor"/>
  <text x="300" y="200" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.8">from format conversion</text>
  <text x="300" y="226" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor">close the ring</text>
  <rect x="400" y="46" width="180" height="210" rx="7" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <text x="490" y="66" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Hole outside shell</text>
  <rect x="420" y="96" width="90" height="80" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.5" opacity="0.8"/>
  <rect x="530" y="118" width="36" height="36" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="3 2" opacity="0.8"/>
  <text x="490" y="200" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.8">from ring-by-ring transforms</text>
  <text x="490" y="226" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor">rebuild from source</text>
  <rect x="590" y="46" width="170" height="210" rx="7" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <text x="675" y="66" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Spike</text>
  <path d="M615,170 L615,96 L680,96 L680,130 L740,110 L680,130 L735,130 L735,170 Z" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.5" opacity="0.8"/>
  <text x="675" y="200" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.8">from snapping</text>
  <text x="675" y="226" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor">remove repeated points</text>
  <text x="390" y="282" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">diagnose the class before choosing the repair; one tool does not fit all four</text>
</svg>

## Prerequisites

- `python` 3.11
- `shapely` 2.0.4, `geopandas` 0.14.4, `pandas` 2.2.2
- The layer in a projected metric coordinate reference system, so area comparisons are meaningful
- A tolerance for acceptable area change, declared in advance
- Access to the original source for features whose automatic repair fails review

## Step-by-Step Solution

Classify each invalid feature by its validity reason, apply the repair suited to that class, keep only the geometry type the layer expects, and compare areas before and after.

```python
# Classify, repair and verify invalid polygons.
# Pinned: shapely==2.0.4, geopandas==0.14.4, pandas==2.2.2
import logging
import re

import pandas as pd
import geopandas as gpd
import shapely
from shapely.validation import explain_validity, make_valid

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("geometry.repair")

AREA_TOLERANCE = 0.005     # repairs changing area by more than 0.5% need review


def classify(gdf: gpd.GeoDataFrame, id_col: str = "geoid") -> pd.DataFrame:
    bad = gdf[~gdf.geometry.is_valid]
    reasons = bad.geometry.map(explain_validity)
    cls = reasons.str.extract(r"^([A-Za-z ]+)")[0].str.strip()
    out = pd.DataFrame({id_col: bad[id_col], "reason": reasons, "class": cls})
    log.info("invalid features by class: %s", out["class"].value_counts().to_dict())
    return out


def _areal_only(geom):
    """make_valid may return a collection with lines or points; keep areal parts."""
    parts = [g for g in getattr(geom, "geoms", [geom])
             if g.geom_type in ("Polygon", "MultiPolygon") and not g.is_empty]
    return shapely.union_all(parts) if parts else shapely.Polygon()


def repair(gdf: gpd.GeoDataFrame, id_col: str = "geoid") -> tuple[gpd.GeoDataFrame, pd.DataFrame]:
    g = gdf.copy()
    before = g.geometry.area
    mask = ~g.geometry.is_valid
    # Repeated vertices and spikes first: cheap and shape-preserving.
    g.loc[mask, "geometry"] = shapely.remove_repeated_points(g.loc[mask, "geometry"].values)
    still = ~g.geometry.is_valid
    g.loc[still, "geometry"] = g.loc[still, "geometry"].map(make_valid).map(_areal_only)
    after = g.geometry.area
    change = ((after - before).abs() / before.where(before > 0)).fillna(0.0)
    report = pd.DataFrame({id_col: g[id_col], "repaired": mask.values,
                           "area_before": before, "area_after": after,
                           "area_change_frac": change})
    report = report[report["repaired"]]
    review = report[report["area_change_frac"] > AREA_TOLERANCE]
    log.info("repaired %d features; %d changed area by more than %.1f%% and need review",
             len(report), len(review), 100 * AREA_TOLERANCE)
    still_bad = int((~g.geometry.is_valid).sum())
    if still_bad:
        log.error("%d features remain invalid after repair", still_bad)
    return g, report
```

Removing repeated points before calling `make_valid` is a small ordering choice with a large effect. Many invalidities are spikes and duplicate vertices introduced by snapping, and removing them fixes the geometry without restructuring it. Calling `make_valid` first would also produce a valid result, but sometimes by splitting the polygon at the spike, which changes the topology for no reason.

Keeping only the areal parts after `make_valid` matters because the function is allowed to return a geometry collection containing lines or points where a polygon collapsed to zero width. A layer of tract polygons should contain polygons; a stray line segment in the geometry column will break an overlay later in a confusing way.

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A bow-tie polygon repaired by make_valid into two triangles and by buffer zero into one" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Two Repairs, Two Different Answers</title>
  <desc>The same bow-tie polygon repaired two ways. The make_valid repair returns a multipolygon of both triangles, preserving the full point set the original covered, with total area equal to the sum of both lobes. The buffer-zero repair resolves the self-intersection by winding order and returns only one triangle, discarding the other lobe and roughly half the area. Both results are valid; only one of them still describes the whole area the data refer to, which is why the area comparison is essential.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Both repairs are valid; only one keeps the whole area</text>
  <rect x="30" y="50" width="210" height="180" rx="7" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <text x="135" y="70" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Original bow-tie</text>
  <path d="M70,96 L200,190 L200,96 L70,190 Z" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.5" opacity="0.8"/>
  <text x="135" y="216" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">invalid</text>
  <rect x="265" y="50" width="210" height="180" rx="7" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="370" y="70" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">make_valid</text>
  <path d="M305,96 L370,143 L305,190 Z" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.5" opacity="0.85"/>
  <path d="M435,96 L370,143 L435,190 Z" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.5" opacity="0.85"/>
  <text x="370" y="216" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">two triangles, full area</text>
  <rect x="500" y="50" width="210" height="180" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="6 4" opacity="0.6"/>
  <text x="605" y="70" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">buffer(0)</text>
  <path d="M540,96 L605,143 L540,190 Z" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.5" opacity="0.85"/>
  <path d="M670,96 L605,143 L670,190 Z" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.5"/>
  <text x="605" y="216" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">one lobe dropped</text>
  <text x="370" y="262" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">compare area before and after every repair, whichever tool you use</text>
</svg>

## Validation & Edge Cases

**A repaired geometry of a different type.** A polygon that `make_valid` returns as a multipolygon changes the layer's geometry type. Most downstream code handles multipolygons, but a format or database column typed as single polygons will reject them. Promote the whole column to multipolygon rather than forcing a single part.

**Repairs that pass area review but move boundaries.** A spike removal can leave area nearly unchanged while moving a shared boundary, opening a sliver against the neighbouring polygon. After repairing an areal layer that is meant to tile the study area, re-run the tessellation check from [Writing Geometry Validity Assertions for a Pipeline](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/spatial-data-quality-monitoring/writing-geometry-validity-assertions-for-a-pipeline/).

**Repair order that depends on input order.** Running `make_valid` over features in whatever order a
file delivers them is deterministic per feature, but a later dissolve or union across repaired
features is not always order-independent at the vertex level. Sort on a stable identifier before
repairing and before any operation that combines features, so a re-run produces byte-identical
geometry.

**Multipart features split by repair.** A bow-tie tract repaired into two triangles is still one
tract with one identifier and one population. Keep it as a single multipolygon row; exploding it into
two rows duplicates the identifier and doubles the denominator in any join that follows.

**Topology across the whole layer.** Repairing polygons one at a time can leave shared edges no longer
shared, because each feature's repair is computed independently. For a tessellating layer, a
coverage-aware cleaning step after repair restores the shared edges and should be the last geometry
operation before the layer is published to the pipeline.

**Features that remain invalid.** Some pathological geometries survive every automatic repair. Those must be re-sourced or re-digitised; excluding them silently drops their cases from every aggregation.

**Repairing the published file instead of the source.** A repair applied downstream is lost when the source is refreshed. Report persistent invalidity to the producer and repair at ingestion with a recorded rule, so the same repair recurs deterministically on every refresh.

**Invalid geometry that is intentional.** Very occasionally a layer encodes something as a degenerate shape deliberately — a zero-area placeholder for an area with no mapped extent. Check the documentation before repairing, and exclude such features explicitly rather than turning them into something they were not meant to be.

```text
INFO geometry.repair invalid features by class: {'Self-intersection': 11, 'Ring Self-intersection': 4, 'Too few points in geometry component': 2}
INFO geometry.repair repaired 17 features; 3 changed area by more than 0.5% and need review
```

The three features flagged for review are exactly the ones worth a human look: most often bow-ties where one lobe is a real part of the area and the other is a digitising error, and only the person reviewing can tell which. Their review outcome — accept, manually correct, or re-source — belongs in the repair record alongside the automatic results.

<svg viewBox="0 0 740 260" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Repair workflow routing features by area change to automatic acceptance or human review" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Route Repairs by How Much They Changed</title>
  <desc>A workflow in which every repaired feature's area change is compared with a tolerance. Features whose area changed less than the tolerance are accepted automatically and logged. Features exceeding it are routed to human review, where each is accepted, manually corrected or sent back to the data producer for re-sourcing. Features that remain invalid after automatic repair go directly to re-sourcing. The outcome of every route is recorded so the same decisions recur on the next refresh.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Automatic repair for the small changes, a person for the large ones</text>
  <rect x="30" y="100" width="160" height="56" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="110" y="124" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">repaired feature</text>
  <text x="110" y="142" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">area change measured</text>
  <rect x="250" y="46" width="200" height="50" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="350" y="68" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">under tolerance</text>
  <text x="350" y="86" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">accept and log</text>
  <rect x="250" y="120" width="200" height="50" rx="8" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="350" y="142" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">over tolerance</text>
  <text x="350" y="160" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">human review</text>
  <rect x="250" y="194" width="200" height="50" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 3" opacity="0.6"/>
  <text x="350" y="216" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">still invalid</text>
  <text x="350" y="234" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">re-source</text>
  <path d="M190,128 L220,128 L220,71 L250,71" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <line x1="190" y1="145" x2="250" y2="145" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <path d="M190,150 L220,150 L220,219 L250,219" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <rect x="520" y="120" width="190" height="50" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="615" y="142" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">accept · correct · re-source</text>
  <text x="615" y="160" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">decision recorded</text>
  <line x1="450" y1="145" x2="520" y2="145" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
</svg>

## Compliance Notes

Record for each repaired feature its identifier, the invalidity reason, the repair method, the area before and after, and — for features over tolerance — the review outcome and reviewer role. Record the tolerance and the repair order as configuration.

Where repaired geometry is used to publish counts or rates, state in the product metadata that the source boundaries were repaired, how many features were affected, and by what method. A partner comparing your figures with their own will otherwise see small discrepancies at exactly the repaired features and have no way to explain them.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Validate and Repair Invalid Polygons in Health Boundary Data",
  "description": "Classify invalid polygons by reason, apply shape-preserving fixes before restructuring ones, keep only areal parts, and verify each repair by comparing area before and after.",
  "step": [
    { "@type": "HowToStep", "name": "Work in a metric system", "text": "Project the layer to a metric coordinate reference system so that area comparisons before and after repair are meaningful." },
    { "@type": "HowToStep", "name": "Classify the invalidity", "text": "Record the validity reason for each invalid feature and group them into classes such as self-intersection, unclosed ring and repeated points." },
    { "@type": "HowToStep", "name": "Apply cheap fixes first", "text": "Remove repeated points and spikes before any restructuring repair, since this often fixes the geometry without changing its topology." },
    { "@type": "HowToStep", "name": "Restructure what remains", "text": "Apply make_valid to features still invalid and keep only the polygonal parts of the result." },
    { "@type": "HowToStep", "name": "Compare areas", "text": "Compute the fractional area change for every repaired feature and route those over a declared tolerance to human review." },
    { "@type": "HowToStep", "name": "Record and report", "text": "Log each repair with method, area change and review outcome, and report persistent invalidity to the data producer." }
  ]
}
</script>

## Related Topics

- [Spatial Data Types & Formats in Production Epidemiology Pipelines](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-data-types-formats/) — the parent guide on formats and geometry types.
- [Writing Geometry Validity Assertions for a Pipeline](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/spatial-data-quality-monitoring/writing-geometry-validity-assertions-for-a-pipeline/) — detecting invalidity automatically on every run.
- [Handling Island Polygons in Spatial Weights](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-weights-matrix-construction/handling-island-polygons-in-spatial-weights/) — where a bow-tie's false island does its damage.
