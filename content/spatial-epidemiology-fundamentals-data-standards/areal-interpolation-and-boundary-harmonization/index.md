---
title: "Areal Interpolation & Boundary Harmonization"
description: "Moving counts and rates between incompatible geographies without inventing data — areal, population-weighted and dasymetric methods, boundary-vintage crosswalks, and the error budget each one carries."
slug: "areal-interpolation-and-boundary-harmonization"
type: "topic"
breadcrumb: "Areal Interpolation"
datePublished: "2026-08-09"
dateModified: "2026-08-09"
---
# Areal Interpolation & Boundary Harmonization

Health data arrives on the geography whoever collected it happened to use, and almost never on the geography the analysis needs. This guide is part of [Spatial Epidemiology Fundamentals & Data Standards](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/), and it covers how to move counts and rates between incompatible areal units, how to reconcile the same nominal geography across vintages, and how to state the error each transfer introduces instead of losing it.

## Concept & Epidemiological Alignment

Areal interpolation is the transfer of an attribute from a set of **source zones**, where it was measured, to a set of **target zones**, where it is needed. Cases reported by ZIP code and denominators published by census tract is the canonical example; a 2010-vintage boundary file joined to 2020 population is another, and it is more dangerous because the join succeeds.

Every method answers the same question — how much of the source zone's total belongs to each piece of it — and they differ only in what evidence they use to answer it. Simple **areal weighting** uses land area, which assumes population is uniform inside the source zone. **Population-weighted** interpolation uses a finer population layer, usually blocks, which assumes the finer layer is right. **Dasymetric** methods use ancillary land-use or building data to redistribute before weighting, which assumes the ancillary layer is current and correctly classified. Accuracy rises across that list, and so does the number of assumptions that can be wrong.

Three constraints govern whether any of them is epidemiologically defensible:

- **Counts are interpolable; rates are not.** Transfer the numerator and the denominator separately and divide afterwards. Interpolating a rate directly weights each source zone equally regardless of its population, which is wrong in the specific direction that makes small rural zones dominate.
- **Interpolation cannot create information.** A count moved from a ZIP to five tracts carries no more spatial detail than it had; it has been spread according to an assumption. The tract-level numbers that result look precise and are not, and any downstream cluster test will treat them as though they were measured.
- **The transfer must conserve the total.** The sum of the target values has to equal the source total exactly, or the interpolation has invented or destroyed cases. This is the same conservation discipline that governs [Dasymetric Population Suppression](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/), and it is checkable in one line.

<svg viewBox="0 0 700 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="One source zone count distributed across four target zones by area weighting and by population weighting, giving very different answers" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Area Weighting Against Population Weighting on One Zone</title>
  <desc>A source zone holding 80 cases overlaps four target tracts. Under area weighting, the cases are split in proportion to overlapping land area, giving 30, 22, 18 and 10. Under population weighting using block-level population, the same overlap gives 8, 12, 44 and 16, because most of the population lives in the third tract while most of the land lies in the first. Both distributions sum to 80; only one of them is about people.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Same 80 cases, same overlap, two very different answers</text>
  <text x="170" y="54" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">by land area</text>
  <text x="520" y="54" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">by block population</text>
  <rect x="30" y="66" width="130" height="90" fill="currentColor" fill-opacity="0.34" stroke="currentColor" stroke-width="1.3" opacity="0.8"/>
  <text x="95" y="106" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">30</text>
  <text x="95" y="124" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.8">38% of area</text>
  <rect x="160" y="66" width="100" height="90" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.3" opacity="0.8"/>
  <text x="210" y="106" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">22</text>
  <text x="210" y="124" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.8">27%</text>
  <rect x="30" y="156" width="130" height="70" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.3" opacity="0.8"/>
  <text x="95" y="192" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">18</text>
  <text x="95" y="210" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.8">23%</text>
  <rect x="160" y="156" width="100" height="70" fill="currentColor" fill-opacity="0.13" stroke="currentColor" stroke-width="1.3" opacity="0.8"/>
  <text x="210" y="192" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">10</text>
  <text x="210" y="210" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.8">12%</text>
  <rect x="380" y="66" width="130" height="90" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.3" opacity="0.8"/>
  <text x="445" y="106" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">8</text>
  <text x="445" y="124" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.8">10% of people</text>
  <rect x="510" y="66" width="100" height="90" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.3" opacity="0.8"/>
  <text x="560" y="106" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">12</text>
  <text x="560" y="124" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.8">15%</text>
  <rect x="380" y="156" width="130" height="70" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="1.6" opacity="0.85"/>
  <text x="445" y="192" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">44</text>
  <text x="445" y="210" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.8">55%</text>
  <rect x="510" y="156" width="100" height="70" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.3" opacity="0.8"/>
  <text x="560" y="192" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">16</text>
  <text x="560" y="210" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.8">20%</text>
  <text x="170" y="252" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">&#931; = 80</text>
  <text x="520" y="252" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">&#931; = 80</text>
  <text x="350" y="284" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">The top-left tract is mostly farmland; area weighting hands it nearly four times its share of cases</text>
  <text x="350" y="304" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.62">Conservation holds in both panels, which is why conservation alone is not a validity check</text>
</svg>

That last line is worth dwelling on. Conservation is necessary and nowhere near sufficient: an interpolation can distribute a total perfectly and still be entirely wrong about where the people are. The conservation check catches arithmetic errors; only the choice of weighting layer addresses the substantive question.

## Method-Selection Table

| Method | Weight | Assumes | Use when |
|---|---|---|---|
| Areal weighting | overlap area | population is uniform in the source zone | source zones are small and homogeneous |
| Population weighting | block or block-group population | the finer population layer is accurate | a census population layer is available — the usual default |
| Dasymetric | population restricted to habitable land | land-use classification is current | large source zones with substantial uninhabited area |
| Target-density weighting | a correlated variable on the target zones | the correlate genuinely predicts the attribute | housing units or road density are available and the attribute tracks them |
| Point reallocation | the underlying point locations | you still hold the points | the aggregation was yours to begin with — always prefer this |

The last row is the one most often forgotten. If the agency holds the geocoded points, no interpolation is needed at all: re-aggregate the points to the target geography and the transfer is exact. Interpolation is a repair for data received already aggregated, and reaching for it when the points are on disk imports error for no reason.

## Spatial Data Prerequisites

- **Both geographies in one metric CRS**, since every method computes areas. Follow [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) and use an equal-area projection so the weights are not latitude-dependent.
- **Valid, non-overlapping source zones.** Overlapping sources double count; slivers between them lose cases. Run `make_valid` and check that the source union covers the target union.
- **A weighting layer whose vintage matches the source data.** A 2020 block population layer applied to 2015 counts assigns cases to subdivisions that did not exist yet.
- **A stable identifier on both sides**, so the crosswalk is reproducible and joinable rather than positional.

## Production Implementation

```python
# Population-weighted areal interpolation with a conservation gate.
# Pinned: geopandas==1.0.1, pandas==2.2.2, numpy==1.26.4, shapely==2.0.6
import logging
import numpy as np
import pandas as pd
import geopandas as gpd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("interp.areal")

EQUAL_AREA = "EPSG:5070"


def build_crosswalk(source: gpd.GeoDataFrame, target: gpd.GeoDataFrame,
                    weights: gpd.GeoDataFrame, weight_col: str,
                    src_id: str = "src_id", tgt_id: str = "tgt_id") -> pd.DataFrame:
    """Fraction of each source zone's weight that falls in each target zone.

    `weights` is a fine population layer (blocks). Its centroids are assigned to
    source and target zones, and the crosswalk is the cross-tabulation of weight.
    Using centroids rather than areal overlap keeps each block whole, which avoids
    splitting an indivisible population unit across a boundary."""
    for name, gdf in (("source", source), ("target", target), ("weights", weights)):
        if gdf.crs is None:
            raise ValueError(f"{name} has no CRS; refusing to guess")
    s = source.to_crs(EQUAL_AREA)
    t = target.to_crs(EQUAL_AREA)
    w = weights.to_crs(EQUAL_AREA).copy()
    w["geometry"] = w.geometry.representative_point()

    w = gpd.sjoin(w, s[[src_id, "geometry"]], how="left", predicate="within").drop(columns="index_right")
    w = gpd.sjoin(w, t[[tgt_id, "geometry"]], how="left", predicate="within").drop(columns="index_right")

    orphan = w[src_id].isna().sum()
    if orphan:
        log.warning("%d weight units fell outside every source zone", int(orphan))

    cw = (w.dropna(subset=[src_id, tgt_id])
            .groupby([src_id, tgt_id])[weight_col].sum().reset_index())
    totals = cw.groupby(src_id)[weight_col].transform("sum")
    cw["frac"] = np.where(totals > 0, cw[weight_col] / totals, 0.0)
    log.info("crosswalk: %d source zones -> %d target zones, %d pairs",
             cw[src_id].nunique(), cw[tgt_id].nunique(), len(cw))
    return cw[[src_id, tgt_id, "frac"]]


def interpolate_counts(counts: pd.DataFrame, crosswalk: pd.DataFrame,
                       value_cols: list[str], src_id: str = "src_id",
                       tgt_id: str = "tgt_id", tol: float = 1e-6) -> pd.DataFrame:
    """Apply the crosswalk to one or more COUNT columns, then verify conservation."""
    m = crosswalk.merge(counts, on=src_id, how="left")
    for c in value_cols:
        m[c] = m[c].fillna(0.0) * m["frac"]
    out = m.groupby(tgt_id)[value_cols].sum().reset_index()

    for c in value_cols:
        src_total, tgt_total = counts[c].sum(), out[c].sum()
        drift = abs(src_total - tgt_total)
        log.info("%s: source %.4f -> target %.4f (drift %.2e)", c, src_total, tgt_total, drift)
        if drift > tol * max(1.0, abs(src_total)):
            raise AssertionError(
                f"conservation failed for {c}: {src_total} != {tgt_total}. "
                "A source zone has no weight, or the source union does not cover the target.")
    return out
```

The `raise` on conservation failure is deliberate. The most common cause is a source zone containing no population blocks — an industrial ZIP, a water-only polygon — whose cases therefore have nowhere to go. Silently returning a smaller total turns that into a rate error nobody sees; failing loudly turns it into a five-minute investigation.

## Parameter Selection & Tuning

- **Choose the weighting layer by what the attribute is about.** Cases of a childhood condition are better weighted by under-18 population than by total population; occupational exposures by workplace counts rather than residence. The default of total population is a default, not a rule.
- **Prefer centroid assignment to areal overlap for the weighting layer.** Splitting a census block across a boundary distributes an indivisible population unit, and block centroids are published precisely so that this is unnecessary.
- **Set the conservation tolerance in absolute terms for counts** and relative terms for continuous quantities. Counts should conserve to floating-point noise; anything larger is a bug.
- **Decide whether to round.** Fractional cases are correct for further arithmetic and absurd in a published table. Round at the last step, using a largest-remainder method so the rounded values still sum to the original total.

## Edge Cases & Failure Modes

**Source zones with zero weight.** A ZIP consisting of an airport has no residential population and may still report cases — staff, travellers. Population weighting cannot place them. Either fall back to area weighting for those zones, with a flag, or exclude them and report the exclusion.

**Target zones straddling the source union boundary.** A target tract half outside the study area receives only the cases from the covered half, and its rate is computed against its whole population. Clip the targets to the source union, or compute rates only on fully covered targets.

**Nested versus crossing geographies.** ZIP codes and census tracts cross; counties and tracts nest. Where the relationship is nesting, interpolation reduces to aggregation and is exact, so check for nesting before reaching for a crosswalk.

**Small numbers.** Interpolating a count of 3 across five targets produces five fractional values between 0.2 and 1.4, none of which is a case. The result is arithmetically fine and epidemiologically meaningless, and it will interact badly with the suppression rules in [Small-Count Cell Suppression in Rate Maps](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/small-count-cell-suppression-in-rate-maps/).

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Interpolation error rising as the source zone grows relative to the target zone" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Error Grows With the Size Ratio, Not the Method</title>
  <desc>Median absolute error in interpolated tract counts plotted against the ratio of source zone area to target zone area, for three methods. All three are near zero when source and target are similar in size. Area weighting degrades fastest, reaching about thirty-one percent error at a ratio of twenty. Population weighting reaches about fourteen percent and dasymetric about nine percent at the same ratio. The message is that no method rescues a transfer from a very coarse source.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">No method rescues a transfer from a very coarse source</text>
  <rect x="89" y="52" width="1.6" height="184" fill="currentColor" opacity="0.55"/>
  <rect x="90" y="235" width="560" height="1.6" fill="currentColor" opacity="0.55"/>
  <text x="80" y="240" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">0%</text>
  <text x="80" y="150" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">20%</text>
  <text x="80" y="60" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">40%</text>
  <text x="48" y="146" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor" transform="rotate(-90 48 146)">median error</text>
  <path d="M100,232 L190,206 L280,178 L370,152 L460,128 L550,108 L630,96" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.9"/>
  <path d="M100,233 L190,222 L280,208 L370,192 L460,178 L550,166 L630,158" fill="none" stroke="currentColor" stroke-width="2" opacity="0.7" stroke-dasharray="7 4"/>
  <path d="M100,234 L190,228 L280,220 L370,210 L460,200 L550,190 L630,184" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.6" stroke-dasharray="2 3"/>
  <text x="560" y="86" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">area weighting</text>
  <text x="566" y="150" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.8">population weighting</text>
  <text x="560" y="200" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.75">dasymetric</text>
  <text x="100" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">1&#215;</text>
  <text x="370" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">10&#215;</text>
  <text x="630" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">20&#215;</text>
  <text x="350" y="276" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">source zone area &#247; target zone area</text>
  <text x="350" y="294" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.68">Above about 5&#215;, publish on the source geography instead and say why</text>
</svg>

The record that makes a transfer auditable is short, and it is worth being explicit about its four parts:

<svg viewBox="0 0 700 260" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The four items that make an interpolation reproducible: the crosswalk fractions with stable source and target identifiers, the weighting layer identity and vintage, the method name" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>What the Crosswalk Record Has to Contain</title>
  <desc>The four items that make an interpolation reproducible: the crosswalk fractions with stable source and target identifiers, the weighting layer identity and vintage, the method name with its parameters, and the conservation residual. Each is small, all four together are the only way to reproduce, revise or reverse the transfer, and none can be reconstructed from the interpolated values alone.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Four items, none reconstructable from the output</text>
  <rect x="20" y="52" width="156" height="130" rx="8" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.7" opacity="0.8"/>
  <text x="98" y="78" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Crosswalk</text>
  <text x="98" y="104" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">src_id, tgt_id, frac</text>
  <text x="98" y="124" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">one row per pair</text>
  <text x="98" y="152" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">the analysis itself</text>
  <rect x="192" y="52" width="156" height="130" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <text x="270" y="78" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Weighting layer</text>
  <text x="270" y="104" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">identity + vintage</text>
  <text x="270" y="124" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">blocks, 2020</text>
  <text x="270" y="152" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">decides the answer</text>
  <rect x="364" y="52" width="156" height="130" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <text x="442" y="78" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Method</text>
  <text x="442" y="104" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">name + parameters</text>
  <text x="442" y="124" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">population-weighted</text>
  <text x="442" y="152" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">what to compare against</text>
  <rect x="536" y="52" width="144" height="130" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <text x="608" y="78" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Residual</text>
  <text x="608" y="104" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">conservation check</text>
  <text x="608" y="124" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">4.2e&#8722;12</text>
  <text x="608" y="152" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">drift detector</text>
  <text x="350" y="216" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Persist all four with the output, keyed by run signature</text>
  <text x="350" y="240" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.75">regenerating the crosswalk later from re-downloaded boundaries will not reproduce it</text>
</svg>

## Compliance & Audit Controls

- **Persist the crosswalk, not just the result.** The fractions are the analysis; regenerating them later from a changed boundary file will not reproduce the published numbers.
- **Record the weighting layer and its vintage** in the run metadata beside the CRS, since it determines the answer as much as the method does.
- **Label interpolated columns as interpolated.** A tract count that was measured and one that was distributed must not share a column name, because a downstream analyst cannot tell them apart and will treat both as observed.
- **Re-run disclosure review after interpolation.** Splitting a count across targets creates new small cells that did not exist in the source, and the suppression decision has to be made on the published geography.
- **State the size ratio.** If the source zones average more than about five times the target zones, say so next to the map; it is the single number that most constrains how much the result should be trusted.

## When Not to Interpolate

The strongest recommendation in this whole topic is negative, and it is worth stating on its own
because it is the option most often skipped. In several common situations the correct action is to
publish on the geography the data arrived on and explain why.

**When the size ratio is extreme.** Above roughly five source zones per target zone, the transfer
distributes an assumption rather than moving information, and the resulting fine-grained map has
the visual authority of measurement with none of its content. Publishing the coarse map and saying
"this is the resolution the data supports" is both more honest and, in practice, more persuasive to
a reviewer than a smooth surface nobody can defend.

**When the target analysis is a cluster test.** Interpolated values within one source zone are
perfectly correlated by construction, so any neighbour-based statistic computed on them will find
structure that the interpolation put there. If the analysis plan ends in a hotspot map, either
obtain the data at the analysis geography or change the analysis.

**When the counts are small.** A count of three distributed across five targets produces five
fractions, none of which is a case, and the arithmetic that follows — rates, thresholds,
suppression decisions — treats those fractions as though they were observations. Aggregate up
instead of splitting down.

**When the point data exists somewhere.** This is the most frequent case and the easiest to miss,
because the aggregated file is the one that arrived and the point file is one department away.
Asking costs an email; interpolating costs an assumption that then travels through every downstream
product.

A useful discipline is to record, in the analysis plan, the condition under which interpolation
would be abandoned — the size ratio, the count floor, the validation misplacement share — before
any transfer is run. Deciding afterwards that the result is good enough is not a decision; it is a
description of what happened.

## Implementation Checklist

- [ ] Point-level data checked for first — interpolation used only on already-aggregated inputs
- [ ] Source and target reprojected to a common equal-area CRS before any area computation
- [ ] Source geometry validated and confirmed non-overlapping; source union covers the targets
- [ ] Numerator and denominator interpolated separately; rates computed after transfer
- [ ] Weighting layer vintage matched to the source data vintage and logged
- [ ] Conservation asserted to floating-point tolerance, with a raise rather than a warning
- [ ] Zero-weight source zones detected and handled by a documented fallback
- [ ] Crosswalk fractions persisted alongside the output, with a stable identifier on both sides
- [ ] Interpolated columns named so they cannot be mistaken for measured ones
- [ ] Source-to-target size ratio computed and published with the result

## FAQ

**Can I interpolate a rate directly if I have no denominator?**
Only as a last resort, and it must be labelled. Interpolating a rate treats every part of the source zone as equally populated, which is the assumption population weighting exists to avoid. If the denominator is genuinely unavailable, an area-weighted rate transfer is defensible for display and not for analysis.

**Is dasymetric interpolation always better?**
It is better when the ancillary layer is current and correctly classified, and worse when it is not, because a misclassified land-use polygon moves population confidently in the wrong direction. Its advantage over population weighting is also small when the source zones are already small.

**How do I interpolate between two geographies that both changed?**
Do it in two steps through a common fine layer — usually blocks — rather than directly. A direct crosswalk between two moved geographies compounds two sets of assumptions in a way that cannot be diagnosed afterwards.

**What if the source zones overlap?**
Then they are not a partition and no crosswalk is valid. Resolve the overlap first, either by taking a hierarchy of precedence or by treating the overlap as its own source zone with an apportioned count.

## Recording a Transfer So Somebody Can Undo It

Interpolation is one of the few preparation steps that cannot be reversed from its output alone, so
the record has to carry enough to reconstruct it. Four items suffice, and all four are cheap to
persist at the moment the transfer runs: the crosswalk fractions with source and target identifiers,
the weighting layer's identity and vintage, the method name and any parameters it took, and the
conservation check's residual. With those, a later analyst can reproduce the numbers exactly, apply
a different method to the same sources, or roll the transfer back to publish on the source
geography. Without them, the interpolated values are a dead end, and the most common consequence is
that the whole transfer is redone from scratch against a boundary file that has since changed.

## Related Topics

- [Spatial Epidemiology Fundamentals & Data Standards](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/) — the parent section covering the preparation pipeline this step belongs to.
- [Geocoding Quality & Address Standardization](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/geocoding-quality-and-address-standardization/) — where to check before interpolating, since points make the transfer exact.
- [Spatial Weights Matrix Construction for Public Health Surveillance](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-weights-matrix-construction/) — the next step for interpolated areal data, and the one most sensitive to invented precision.
- [Dasymetric Population Suppression](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/) — the same redistribution machinery applied to disclosure control.
- [Precision Standards in Epi-Mapping](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/precision-standards-in-epi-mapping/) — how to avoid claiming more resolution than a transfer supports.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    { "@type": "Question", "name": "Can a rate be areally interpolated directly?", "acceptedAnswer": { "@type": "Answer", "text": "Only as a labelled last resort. Interpolating a rate treats every part of the source zone as equally populated. Transfer the numerator and denominator separately and divide afterwards whenever a denominator exists." } },
    { "@type": "Question", "name": "Is dasymetric interpolation always more accurate?", "acceptedAnswer": { "@type": "Answer", "text": "No. It is more accurate when the ancillary land-use layer is current and correctly classified, and worse when it is not, because a misclassified polygon moves population confidently in the wrong direction." } },
    { "@type": "Question", "name": "How do I interpolate between two geographies that have both changed?", "acceptedAnswer": { "@type": "Answer", "text": "Route the transfer through a common fine layer such as census blocks in two steps, rather than building a direct crosswalk, which compounds two sets of assumptions undiagnosably." } },
    { "@type": "Question", "name": "What if the source zones overlap?", "acceptedAnswer": { "@type": "Answer", "text": "Then they are not a partition and no crosswalk is valid. Resolve the overlap by precedence or by treating the overlapping area as its own source zone with an apportioned count." } }
  ]
}
</script>
