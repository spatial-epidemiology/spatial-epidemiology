---
title: "Publishing Surveillance Map Products"
description: "The last mile: vector tiles built from suppressed data only, read-only interfaces for partner agencies, automated static exports for recurring reports, and standards metadata that tells a recipient exactly what they received."
slug: "publishing-surveillance-map-products"
type: "topic"
breadcrumb: "Publishing Map Products"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Publishing Surveillance Map Products

This guide is part of the [Surveillance Pipeline Automation & Spatial Data Quality](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/) section. It covers the stage where analysis becomes something other people use — and where every upstream control either holds or is undone.

## Concept & Epidemiological Alignment

Publication is where a surveillance pipeline's responsibilities change shape. Upstream, the concern is correctness: are the counts right, is the cluster real. At publication the concern becomes interpretation and disclosure: will a reader understand what the map shows, and can the published product be combined with anything else to reveal an individual.

Four product types cover most agency needs, and each has a characteristic failure.

**Interactive web maps** built on vector tiles are the most visible product and the most exposed. The failure is publishing geometry or attributes at a finer resolution than the suppression rules permit, because a tile at a high zoom level is effectively a download of the underlying data.

**Partner interfaces** give other agencies programmatic access to the same aggregates. The failure is an interface that allows arbitrary queries, which lets a partner reconstruct suppressed cells through differencing — asking for a county total and every tract but one.

**Static exports** — maps and tables for weekly reports — are the products most often read by decision-makers. The failure is inconsistency: a figure produced by hand each week, with a different classification and a different colour ramp, so that week-over-week comparison is impossible.

**Metadata** accompanies all of them. The failure is its absence, which leaves a recipient unable to tell a suppressed product from an unsuppressed one, or a provisional count from a final one.

The unifying principle is that publication consumes only the output of the suppression stage, never an intermediate. A map service that reads from the analytic archive, however carefully configured, is one misconfiguration away from serving raw counts.

A further reason publication deserves its own discipline is audience. Analysts inside the agency know
that a tract rate is unstable, that the last week is provisional, and that a suppressed area is not
an empty one. A council member, a journalist or a worried resident knows none of that, and will read
the map literally. Every design decision in this topic is partly a decision about what a literal
reading of the product will conclude, and whether that conclusion is one the agency is prepared to
stand behind.


## Product Types and Their Controls

| Product | Built from | Characteristic risk | Control |
|---|---|---|---|
| Vector tile web map | Suppressed aggregates only | Fine geometry at high zoom | Cap maximum zoom to the suppression geography |
| Partner read-only API | Suppressed aggregates only | Differencing across queries | Fixed geographies, no arbitrary filters, rate limits |
| Static report exports | Suppressed aggregates plus templates | Week-to-week inconsistency | Fixed classification breaks and template per product |
| Downloadable tables | Suppressed aggregates | Complementary suppression gaps | Disclosure review of each released table set |
| Standards metadata | Run provenance | Recipient cannot interpret | Lineage, extent, constraints, provisional status |

<svg viewBox="0 0 780 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="All publication channels drawing only from the suppressed output, never from the analytic archive" style="width:100%;max-width:780px;display:block;margin:1.75rem auto">
  <title>One Door Out</title>
  <desc>The analytic archive, containing unsuppressed counts and protected intermediates, sits inside the protected boundary and feeds only the suppression stage. The suppression stage writes a single published store of disclosure-controlled aggregates. Four publication channels — vector tiles, a partner interface, static report exports and downloadable tables — all read from that published store and nothing else. A crossed-out path shows a map service reading directly from the analytic archive, marked as the configuration that must not exist.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Every product reads the suppressed store; nothing reads the archive</text>
  <rect x="30" y="50" width="220" height="220" rx="8" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.7" stroke-dasharray="7 4" opacity="0.8"/>
  <text x="140" y="72" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">protected boundary</text>
  <rect x="56" y="92" width="168" height="56" rx="7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="140" y="116" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Analytic archive</text>
  <text x="140" y="134" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">unsuppressed counts</text>
  <line x1="140" y1="148" x2="140" y2="186" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <rect x="56" y="186" width="168" height="56" rx="7" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="140" y="210" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Suppression stage</text>
  <text x="140" y="228" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">fails closed</text>
  <line x1="224" y1="214" x2="296" y2="214" stroke="currentColor" stroke-width="1.6" opacity="0.65"/>
  <rect x="296" y="180" width="170" height="68" rx="8" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="381" y="206" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Published store</text>
  <text x="381" y="224" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">disclosure-controlled</text>
  <text x="381" y="238" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">aggregates only</text>
  <path d="M466,214 L500,214 L500,76 L530,76" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <path d="M466,214 L500,214 L500,136 L530,136" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <path d="M466,214 L530,214" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <path d="M466,214 L500,214 L500,276 L530,276" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <rect x="530" y="54" width="220" height="44" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <text x="640" y="80" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">Vector tile web map</text>
  <rect x="530" y="114" width="220" height="44" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <text x="640" y="140" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">Partner read-only interface</text>
  <rect x="530" y="192" width="220" height="44" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <text x="640" y="218" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">Static report exports</text>
  <rect x="530" y="254" width="220" height="44" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <text x="640" y="280" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">Downloadable tables</text>
  <text x="140" y="294" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">no product reads the archive</text>
</svg>

## Spatial Data Prerequisites

- **A published store** separate from the analytic archive, written only by the suppression stage.
- **Fixed publication geographies** — the set of area levels at which suppression was applied — with their boundary vintage recorded.
- **Generalised geometry** for web display, simplified to a tolerance appropriate to the maximum zoom, with topology preserved between neighbours.
- **A web-appropriate coordinate reference system** for tiles, applied at the last step so analysis stays in the equal-area working system.
- **Classification breaks fixed per product**, stored as configuration, so a weekly map uses the same legend every week.
- **Provenance for every product** from the run that produced it.

## Production Implementation

The routine below takes suppressed aggregates, generalises geometry with shared-boundary topology, fixes classification, and writes a tile-ready layer with the zoom ceiling that the suppression geography supports.

```python
# Publication-ready layer from suppressed aggregates with a zoom ceiling and fixed breaks.
# Pinned: geopandas==0.14.4, shapely==2.0.4, pandas==2.2.2, numpy==1.26.4
import json
import logging

import numpy as np
import pandas as pd
import geopandas as gpd
import shapely

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("publish.layer")

# The finest geography suppression was applied at decides how far a viewer may zoom.
ZOOM_CEILING = {"county": 9, "tract": 12, "block_group": 13}
SIMPLIFY_M = {"county": 200.0, "tract": 25.0, "block_group": 10.0}


def build_publication_layer(suppressed: pd.DataFrame, boundaries: gpd.GeoDataFrame,
                            level: str, breaks: list[float], provenance: dict,
                            value: str = "rate") -> tuple[gpd.GeoDataFrame, dict]:
    """Join suppressed values to generalised geometry and attach tile metadata."""
    if "suppressed" not in suppressed.columns:
        raise ValueError("input is not the output of the suppression stage")
    if level not in ZOOM_CEILING:
        raise KeyError(f"no publication rules for level {level!r}")

    # Topology-preserving simplification of the whole coverage at once, so shared
    # boundaries stay shared and no slivers open between neighbours.
    b = boundaries.sort_values("geoid").reset_index(drop=True)
    coverage = shapely.coverage_simplify(b.geometry.values, SIMPLIFY_M[level])
    b = b.set_geometry(gpd.GeoSeries(coverage, crs=b.crs))

    layer = b[["geoid", "geometry"]].merge(suppressed, on="geoid", how="left")
    missing = int(layer[value].isna().sum() - layer["suppressed"].fillna(False).sum())
    if missing > 0:
        log.warning("%d areas have no value and are not marked suppressed", missing)

    # Fixed classification: the same breaks every week, never recomputed per run.
    bins = [-np.inf] + list(breaks) + [np.inf]
    layer["class"] = pd.cut(layer[value], bins=bins, labels=False).astype("Int64")
    layer.loc[layer["suppressed"].fillna(False), "class"] = pd.NA

    layer = layer.to_crs("EPSG:3857")           # web display only, at the last step
    meta = {"level": level, "maxzoom": ZOOM_CEILING[level], "minzoom": 4,
            "breaks": breaks, "run_id": provenance["run_id"],
            "config_sha256": provenance["config_sha256"],
            "boundary_vintage": provenance["boundary_vintage"],
            "provisional_after": provenance.get("provisional_from")}
    log.info("publication layer level=%s areas=%d suppressed=%d maxzoom=%d run=%s",
             level, len(layer), int(layer["suppressed"].fillna(False).sum()),
             meta["maxzoom"], meta["run_id"])
    return layer, meta
```

The zoom ceiling is the control most web-map deployments lack. A tile set built to the default maximum zoom lets a viewer inspect geometry at building scale, and if any attribute travels with that geometry — a rate, a flag — the tile set is a download of the data at a resolution the suppression rules never approved. Capping maximum zoom at the level suppression was applied closes that.

Fixed classification breaks are what make the weekly product comparable to itself. Recomputing quantile breaks from each week's data means a county can change colour without changing rate, and readers comparing two weeks draw conclusions from the legend rather than the data.

## Parameter Selection & Tuning

**Simplification tolerance.** Enough to make tiles small and fast; not so much that a reader can no longer recognise their own neighbourhood. Coverage-aware simplification is required, because simplifying polygons one at a time opens slivers between neighbours that look like data gaps.

**Maximum zoom.** Derived from the finest geography suppression was applied to, never from what the tiling tool allows.

**Classification scheme.** Fixed breaks chosen from a long historical window and reviewed annually suit a recurring product. Quantile breaks suit a one-off exploratory map and nothing else.

**Update cadence.** A product updated more often than the counts stabilise will show provisional numbers as though final. Match publication cadence to the reporting-delay tail, and mark provisional periods in both the map and its metadata.

**Partner interface granularity.** Offer the published geographies and nothing else. Every additional filter an interface accepts is a new way to difference two responses.

## Edge Cases & Failure Modes

**Tiles cached by a content delivery network.** A corrected product does not replace tiles already cached at the edge. Version the tile path by run identifier so a correction is a new path rather than an overwrite that some viewers will not see.

**Suppressed areas rendered as zero.** A null rendered with the lowest colour class tells readers the area had no cases. Suppressed areas need their own distinct legend entry.

**Hover tooltips that reveal more than the fill.** A map whose fill shows a rate class and whose tooltip shows the count has published the count. Tooltips carry only what the product is approved to publish.

**Differencing through the partner interface.** A partner requesting the county total and all but one tract recovers the last tract. Complementary suppression must be applied to the whole published set, and the interface must not allow ad hoc geographies.

**Rates on tiny denominators that pass suppression.** A tract with 40 residents and 2 cases passes a
numerator threshold of 1 and displays a rate of 5,000 per 100,000, which dominates the colour ramp
and the reader's attention. Suppression addresses disclosure, not stability. Apply a separate
reliability rule — withhold or flag rates whose denominator or relative standard error falls outside
a stated bound — and give unreliable rates a visual treatment distinct from both suppressed and
reliable ones.

**Accessibility of the map itself.** A choropleth that encodes meaning only in colour excludes readers
with colour vision deficiency and fails on greyscale printouts of the weekly report. Choose ramps that
are distinguishable in luminance, include the value in an accessible table beside the map, and
provide a text description of the main pattern for screen-reader users.

**Static exports built by hand.** A weekly map rebuilt manually drifts in colour, legend and extent. Automate the export from a fixed template, as in [Automating Static Map Exports for Weekly Reports](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/publishing-surveillance-map-products/automating-static-map-exports-for-weekly-reports/).

<svg viewBox="0 0 740 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Quantile breaks recomputed each week changing a county's colour without its rate changing, compared with fixed breaks" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Fixed Breaks Make Weeks Comparable</title>
  <desc>A single county with an unchanged rate across two weeks. Under quantile breaks recomputed from each week's data, the county falls in the middle class one week and the top class the next, because other counties' rates fell and moved the breaks. A reader comparing the maps concludes the county worsened. Under fixed breaks chosen from a long historical window, the county stays in the same class both weeks, and a class change can only mean its own rate changed.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Same rate, different colour — unless the breaks are fixed</text>
  <text x="200" y="58" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Recomputed quantile breaks</text>
  <rect x="70" y="72" width="110" height="80" rx="6" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.4" opacity="0.7"/>
  <text x="125" y="108" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">week 36</text>
  <text x="125" y="126" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">rate 41, middle class</text>
  <rect x="220" y="72" width="110" height="80" rx="6" fill="currentColor" fill-opacity="0.36" stroke="currentColor" stroke-width="1.4" opacity="0.8"/>
  <text x="275" y="108" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">week 37</text>
  <text x="275" y="126" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">rate 41, top class</text>
  <text x="200" y="176" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">looks worse; did not change</text>
  <text x="550" y="58" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Fixed breaks</text>
  <rect x="420" y="72" width="110" height="80" rx="6" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.4" opacity="0.7"/>
  <text x="475" y="108" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">week 36</text>
  <text x="475" y="126" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">rate 41, middle class</text>
  <rect x="570" y="72" width="110" height="80" rx="6" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.4" opacity="0.7"/>
  <text x="625" y="108" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">week 37</text>
  <text x="625" y="126" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">rate 41, middle class</text>
  <text x="550" y="176" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">a colour change means a rate change</text>
  <text x="370" y="226" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">Store the breaks as product configuration, review them annually,</text>
  <text x="370" y="244" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">and never recompute them from the week being mapped</text>
  <text x="370" y="276" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">Quantile breaks belong in one-off exploration, not in a recurring product</text>
</svg>

The reliability rule in that list needs its own visual treatment, distinct from both suppression and ordinary values, so a reader can tell the three states apart at a glance:

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Legend with three distinct treatments for reliable, unreliable and suppressed areas" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Three States, Three Treatments</title>
  <desc>A legend and sample map showing three kinds of area. Reliable rates are drawn with the ordinary colour ramp. Rates that pass suppression but have a small denominator or a large relative standard error are drawn with the same colour but a fine dot overlay, marking them as unstable. Suppressed areas are drawn with diagonal hatching and no colour. The three are visually distinct in greyscale, so a printed report preserves the difference between a withheld value, an unreliable one and a trustworthy one.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Withheld, unstable and reliable must never look alike</text>
  <rect x="60" y="60" width="160" height="110" rx="6" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.3" opacity="0.8"/>
  <text x="140" y="192" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">reliable</text>
  <text x="140" y="208" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">ordinary colour ramp</text>
  <rect x="290" y="60" width="160" height="110" rx="6" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.3" opacity="0.8"/>
  <circle cx="320" cy="84" r="2" fill="currentColor"/><circle cx="350" cy="84" r="2" fill="currentColor"/>
  <circle cx="380" cy="84" r="2" fill="currentColor"/><circle cx="410" cy="84" r="2" fill="currentColor"/>
  <circle cx="335" cy="108" r="2" fill="currentColor"/><circle cx="365" cy="108" r="2" fill="currentColor"/>
  <circle cx="395" cy="108" r="2" fill="currentColor"/><circle cx="425" cy="108" r="2" fill="currentColor"/>
  <circle cx="320" cy="132" r="2" fill="currentColor"/><circle cx="350" cy="132" r="2" fill="currentColor"/>
  <circle cx="380" cy="132" r="2" fill="currentColor"/><circle cx="410" cy="132" r="2" fill="currentColor"/>
  <circle cx="335" cy="156" r="2" fill="currentColor"/><circle cx="365" cy="156" r="2" fill="currentColor"/>
  <circle cx="395" cy="156" r="2" fill="currentColor"/><circle cx="425" cy="156" r="2" fill="currentColor"/>
  <text x="370" y="192" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">unstable</text>
  <text x="370" y="208" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">colour plus dot overlay</text>
  <rect x="520" y="60" width="160" height="110" rx="6" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.8"/>
  <path fill="none" d="M530,160 L570,70 M560,160 L600,70 M590,160 L630,70 M620,160 L660,70" stroke="currentColor" stroke-width="1.2" opacity="0.55"/>
  <text x="600" y="192" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">suppressed</text>
  <text x="600" y="208" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">hatched, no colour</text>
  <text x="370" y="250" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">all three remain distinguishable when the report is printed in greyscale</text>
</svg>

## Compliance & Audit Controls

Every published product must be traceable to a single run, a single suppression pass and a single boundary vintage, and that trace must travel with the product in its metadata. The standards content — lineage, extent, constraints on use, contact and provisional status — is set out in [Documenting a Release With ISO 19115 Metadata](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/publishing-surveillance-map-products/documenting-a-release-with-iso-19115-metadata/).

The publication infrastructure is part of the disclosure perimeter. The web map service, the partner interface and the export job should hold credentials only to the published store, never to the analytic archive, so that no configuration error in those services can expose unsuppressed data. Review the set of released tables as a whole under the disclosure process in [Privacy-Preserving Spatial Analytics](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/) rather than product by product, because differencing attacks combine products.

## Production Implementation Checklist

- [ ] Every publication channel reads only from the published store written by the suppression stage
- [ ] Publication services hold no credentials to the analytic archive
- [ ] Maximum web zoom capped at the finest geography suppression was applied to
- [ ] Geometry generalised with coverage-aware simplification so neighbours stay shared
- [ ] Web projection applied only at the final step; analysis remains in the equal-area system
- [ ] Classification breaks fixed per product, stored as configuration and reviewed on a schedule
- [ ] Suppressed areas given a distinct legend entry and never rendered as zero
- [ ] Tooltips and attributes limited to what the product is approved to publish
- [ ] Partner interface limited to published geographies, with no ad hoc filters and with rate limits
- [ ] Released table set reviewed as a whole for complementary suppression
- [ ] Tile paths versioned by run identifier so corrections are not hidden by caches
- [ ] Provisional periods marked on the map and in the metadata
- [ ] Standards metadata with lineage, extent, constraints and contact attached to every product

## Frequently Asked Questions

**Can the web map read directly from our analysis database with a view that applies suppression?**
It can, and it should not. A view is a configuration, and a single change to it, or a second view created for a different purpose, exposes the archive. A separate published store written only by the suppression stage makes the safe path structural rather than dependent on every future configuration being right.

**Why cap zoom if the data are already aggregated to tracts?**
Because the geometry itself is published at whatever resolution the tiles allow, and some attributes — suppression flags, provisional markers — can still carry information at fine scale. Capping zoom also prevents readers from over-interpreting boundaries, which were never meant to be read at building scale.

**How should a correction to a published map be handled?**
As a new version with its own run identifier, not an overwrite. Publish a correction notice that states what changed and why, keep the superseded version retrievable, and version tile paths so caches cannot keep serving the old product silently.

**What should a partner interface allow?**
Retrieval of the published aggregates at the published geographies for published periods, and nothing else. Arbitrary spatial filters, custom geographies and fine-grained time slicing each create differencing opportunities that the suppression stage never evaluated.

**How often should classification breaks be revisited?**
On a fixed schedule, such as annually, and whenever the distribution of values has moved so far that most areas fall in one class. Record every revision with its date, because a break change is a discontinuity in the product's visual history.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Publish Surveillance Map Products From Suppressed Data",
  "description": "Serve web maps, partner interfaces, static exports and tables only from a suppressed published store, with zoom ceilings, fixed classification, versioned outputs and standards metadata.",
  "step": [
    { "@type": "HowToStep", "name": "Create a separate published store", "text": "Have the suppression stage write disclosure-controlled aggregates to a store that every publication channel reads and that holds nothing else." },
    { "@type": "HowToStep", "name": "Generalise geometry as a coverage", "text": "Simplify boundaries with topology preserved across neighbours and apply the web projection only at the final step." },
    { "@type": "HowToStep", "name": "Cap the zoom level", "text": "Set the maximum web zoom from the finest geography suppression was applied to, rather than from the tiling tool's default." },
    { "@type": "HowToStep", "name": "Fix the classification", "text": "Store classification breaks as product configuration chosen from long history, and give suppressed areas their own legend entry." },
    { "@type": "HowToStep", "name": "Constrain partner access", "text": "Expose only published geographies and periods with no ad hoc filters, and review the released set as a whole for complementary suppression." },
    { "@type": "HowToStep", "name": "Version and document", "text": "Version tile paths and products by run identifier and attach standards metadata stating lineage, extent, constraints and provisional status." }
  ]
}
</script>
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    { "@type": "Question", "name": "Can a web map read from the analysis database through a suppressing view?", "acceptedAnswer": { "@type": "Answer", "text": "It can but should not. A view is a configuration that one change can undo. A separate published store written only by the suppression stage makes the safe path structural rather than dependent on every future configuration." } },
    { "@type": "Question", "name": "Why cap zoom if data are already aggregated to tracts?", "acceptedAnswer": { "@type": "Answer", "text": "Geometry is published at whatever resolution the tiles allow and some attributes still carry information at fine scale. Capping zoom also stops readers over-interpreting boundaries never meant to be read at building scale." } },
    { "@type": "Question", "name": "How should a correction to a published map be handled?", "acceptedAnswer": { "@type": "Answer", "text": "As a new version with its own run identifier rather than an overwrite, with a correction notice stating what changed and why, the superseded version retrievable, and tile paths versioned so caches cannot serve the old product silently." } },
    { "@type": "Question", "name": "What should a partner interface allow?", "acceptedAnswer": { "@type": "Answer", "text": "Retrieval of published aggregates at published geographies for published periods and nothing else. Arbitrary filters, custom geographies and fine time slicing each create differencing opportunities suppression never evaluated." } },
    { "@type": "Question", "name": "How often should classification breaks be revisited?", "acceptedAnswer": { "@type": "Answer", "text": "On a fixed schedule such as annually, and when values have shifted so that most areas share one class. Record each revision with its date, since a break change is a discontinuity in the product's history." } }
  ]
}
</script>

## Related Topics

- [Surveillance Pipeline Automation & Spatial Data Quality](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/) — the parent section and the pipeline this stage completes.
- [Generating Vector Tiles From Suppressed Rate Data](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/publishing-surveillance-map-products/generating-vector-tiles-from-suppressed-rate-data/) — building the web layer with its zoom ceiling.
- [Serving a Read-Only Spatial API for Partner Agencies](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/publishing-surveillance-map-products/serving-a-read-only-spatial-api-for-partner-agencies/) — the partner interface without the differencing hole.
- [Small-Count Cell Suppression in Rate Maps](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/small-count-cell-suppression-in-rate-maps/) — the rules the published store enforces.
