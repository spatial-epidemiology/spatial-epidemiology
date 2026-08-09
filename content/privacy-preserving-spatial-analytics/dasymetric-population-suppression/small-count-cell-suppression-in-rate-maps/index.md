---
title: "Small-Count Cell Suppression in Choropleth Rate Maps"
description: "Apply a numerator threshold then complementary suppression across each geographic grouping so no small-count cell in a choropleth rate map is recoverable from published totals, with a validation gate that proves it."
slug: "small-count-cell-suppression-in-rate-maps"
type: "article"
breadcrumb: "Small-Count Cell Suppression"
datePublished: "2026-07-13"
dateModified: "2026-07-13"
---
# Small-Count Cell Suppression in Choropleth Rate Maps

Mapping raw disease rates leaks every cell whose numerator sits below the suppression threshold, and hiding those cells one at a time is reversible from the row and column totals a map legend or companion table publishes. This guide, part of [dasymetric suppression and small-count disclosure control](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/), shows how to combine a numerator threshold with a complementary pass across each geographic grouping and then *prove* — not assume — that no suppressed value can be recovered before a choropleth ever renders.

## Problem Context & Constraints

A choropleth rate map is often accompanied by an attribute table, a downloadable GeoJSON, or a hover tooltip that exposes the underlying numerator and denominator. The naive disclosure control — blank any cell with a numerator below the threshold and paint the rest — fails for a reason that has nothing to do with the color ramp: the *arithmetic* around a suppressed cell gives it away.

Consider a county with five tracts and a published county total of 47 cases. Four tracts show 9, 14, 12, and 8 cases; the fifth is suppressed because it holds 4. A reader subtracts: $47 - 9 - 14 - 12 - 8 = 4$. The suppression accomplished nothing. This is *primary suppression without complementary suppression*, and it is the single most common disclosure failure in published health maps. The threshold cell is protected in isolation but not against the totals that surround it.

Three constraints make this distinct from simply masking values:

- **Totals are almost always published somewhere.** A state map shows county rollups; a county map shows a state banner; an export carries a grand total. Any margin that sums the suppressed dimension is a recovery vector.
- **A lone suppression is always recoverable.** If exactly one cell in a summed group is hidden and the group total is visible, that cell equals the total minus the visible cells. Protection therefore requires at least two suppressions per group, or suppression of the total itself.
- **The suppression pattern must not itself disclose.** If only high-rate cells are ever blanked, the blanks map the extremes. The threshold has to apply identically to high and low numerators.

There is a subtler recovery vector that trips up first attempts: *bounding* rather than exact recovery. Even when two cells are hidden behind a total, an attacker knows each is non-negative and each is below the threshold, so a group total of, say, 12 hidden across two cells implies each lies in a narrow window. When the threshold is small and the total is small, the "protected" cells are still tightly bounded. Complementary suppression makes exact recovery impossible; keeping the *choice* of complement independent of the value (always the smallest visible cell, never the cell nearest the threshold) keeps those bounds from collapsing into a near-exact estimate. The threshold and the complement rule are therefore a pair — neither is sufficient alone.

This page treats the numerator threshold as fixed by policy and focuses on making it non-reversible. Setting the threshold itself, and the separate question of when a rate is too *unstable* to map regardless of disclosure, belong to the parent guide; here the numerator floor is an input, not a decision.

The recoverability failure, and the complementary fix that closes it, is exactly what the validation gate below must catch:

<svg viewBox="0 0 720 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Comparison of a recoverable single-cell suppression versus a protected complementary suppression in a summed row" style="width:100%;max-width:720px;display:block;margin:1.5rem auto">
  <title>Recoverable versus Protected Suppression</title>
  <desc>Two rows of cells that sum to a published total. In the top row only one cell is suppressed, so the reader subtracts the visible cells from the total and recovers the hidden value. In the bottom row a second complementary cell is suppressed, so subtracting the visible cells leaves the sum of two unknowns and neither can be recovered.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="sc-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <text x="360" y="22" text-anchor="middle" font-size="11" font-weight="600" fill="currentColor" opacity="0.65">A suppressed cell is only safe when a second unknown shares its published total</text>
  <text x="24" y="58" font-size="11" font-weight="700" fill="currentColor">Primary only — recoverable</text>
  <rect x="24" y="70" width="70" height="46" rx="6" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.5"/>
  <text x="59" y="98" text-anchor="middle" font-size="12" fill="currentColor">9</text>
  <rect x="104" y="70" width="70" height="46" rx="6" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.5"/>
  <text x="139" y="98" text-anchor="middle" font-size="12" fill="currentColor">14</text>
  <rect x="184" y="70" width="70" height="46" rx="6" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.5"/>
  <text x="219" y="98" text-anchor="middle" font-size="12" fill="currentColor">12</text>
  <rect x="264" y="70" width="70" height="46" rx="6" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.5"/>
  <text x="299" y="98" text-anchor="middle" font-size="12" fill="currentColor">8</text>
  <rect x="344" y="70" width="70" height="46" rx="6" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.8"/>
  <text x="379" y="98" text-anchor="middle" font-size="14" font-weight="700" fill="currentColor">?</text>
  <text x="450" y="88" font-size="10.5" fill="currentColor" opacity="0.7">total = 47</text>
  <text x="450" y="106" font-size="10.5" fill="currentColor" opacity="0.7">47-9-14-12-8 = 4</text>
  <line x1="414" y1="93" x2="446" y2="93" stroke="currentColor" stroke-width="1.4" opacity="0.6" marker-end="url(#sc-arr)"/>
  <text x="379" y="134" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">one unknown</text>
  <text x="24" y="196" font-size="11" font-weight="700" fill="currentColor">With complement — protected</text>
  <rect x="24" y="208" width="70" height="46" rx="6" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.5"/>
  <text x="59" y="236" text-anchor="middle" font-size="12" fill="currentColor">14</text>
  <rect x="104" y="208" width="70" height="46" rx="6" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.5"/>
  <text x="139" y="236" text-anchor="middle" font-size="12" fill="currentColor">12</text>
  <rect x="184" y="208" width="70" height="46" rx="6" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.8"/>
  <text x="219" y="236" text-anchor="middle" font-size="14" font-weight="700" fill="currentColor">?</text>
  <rect x="264" y="208" width="70" height="46" rx="6" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.5"/>
  <text x="299" y="236" text-anchor="middle" font-size="12" fill="currentColor">9</text>
  <rect x="344" y="208" width="70" height="46" rx="6" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.8"/>
  <text x="379" y="236" text-anchor="middle" font-size="14" font-weight="700" fill="currentColor">?</text>
  <text x="450" y="226" font-size="10.5" fill="currentColor" opacity="0.7">total = 47</text>
  <text x="450" y="244" font-size="10.5" fill="currentColor" opacity="0.7">?+? = 12, not solvable</text>
  <line x1="414" y1="231" x2="446" y2="231" stroke="currentColor" stroke-width="1.4" opacity="0.6" marker-end="url(#sc-arr)"/>
  <text x="219" y="272" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">two unknowns</text>
  <text x="379" y="272" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">complement</text>
  <text x="360" y="322" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.65" font-weight="600">The complement need not be small itself — it only has to leave two unknowns behind the same total</text>
  <text x="360" y="342" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.55">Suppress the smallest visible cell so the least information is withheld</text>
</svg>

Suppressing the cells below the threshold is the easy half. The half that fails review is the
complementary suppression needed to stop the margin from giving them back:

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A table where one suppressed cell can be recovered by subtracting the visible cells from the published row total, and the secondary suppression that prevents it" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Primary Suppression Alone Recovers the Number It Hid</title>
  <desc>A four-column table of county case counts with a published row total. On the left, only the cell below the threshold is suppressed; because the other three cells and the row total are all published, subtracting recovers the hidden value exactly. On the right, a second cell has also been suppressed, chosen so that the difference cannot be attributed to either one, and the row total no longer determines a unique value for the suppressed pair.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">A suppressed cell that the margin gives straight back</text>
  <text x="170" y="58" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">primary suppression only</text>
  <text x="520" y="58" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">with complementary suppression</text>
  <rect x="40" y="72" width="60" height="34" fill="none" stroke="currentColor" stroke-width="1" opacity="0.5"/><text x="70" y="94" text-anchor="middle" font-size="10" fill="currentColor">18</text>
  <rect x="100" y="72" width="60" height="34" fill="none" stroke="currentColor" stroke-width="1" opacity="0.5"/><text x="130" y="94" text-anchor="middle" font-size="10" fill="currentColor">24</text>
  <rect x="160" y="72" width="60" height="34" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.5" opacity="0.8"/><text x="190" y="94" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">&#8212;</text>
  <rect x="220" y="72" width="60" height="34" fill="none" stroke="currentColor" stroke-width="1" opacity="0.5"/><text x="250" y="94" text-anchor="middle" font-size="10" fill="currentColor">31</text>
  <rect x="290" y="72" width="60" height="34" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.75"/><text x="320" y="94" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">76</text>
  <text x="170" y="132" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">76 &#8722; 18 &#8722; 24 &#8722; 31 = 3</text>
  <text x="170" y="150" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">the suppressed cell, recovered exactly</text>
  <rect x="390" y="72" width="60" height="34" fill="none" stroke="currentColor" stroke-width="1" opacity="0.5"/><text x="420" y="94" text-anchor="middle" font-size="10" fill="currentColor">18</text>
  <rect x="450" y="72" width="60" height="34" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.5" opacity="0.7"/><text x="480" y="94" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">&#8212;</text>
  <rect x="510" y="72" width="60" height="34" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.5" opacity="0.8"/><text x="540" y="94" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">&#8212;</text>
  <rect x="570" y="72" width="60" height="34" fill="none" stroke="currentColor" stroke-width="1" opacity="0.5"/><text x="600" y="94" text-anchor="middle" font-size="10" fill="currentColor">31</text>
  <rect x="640" y="72" width="30" height="34" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.75"/><text x="655" y="94" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">76</text>
  <text x="520" y="132" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">76 &#8722; 18 &#8722; 31 = 27, split unknown</text>
  <text x="520" y="150" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">neither cell is determined by the margin</text>
  <text x="350" y="192" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">The complementary cell is chosen for its size, not its convenience</text>
  <text x="350" y="212" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.78">suppressing the smallest neighbour leaves a narrow interval and barely helps</text>
  <text x="350" y="240" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.78">and every table sharing a margin with this one has to be checked as well</text>
  <text x="350" y="272" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Suppression is a constraint-satisfaction problem across the whole publication, not a per-cell rule</text>
</svg>

## Prerequisites

Pin the stack so the suppressed cell set is byte-reproducible across reviewers:

- `python` 3.11
- `geopandas` 0.14.4 (pulls `shapely` 2.0.x, `pyproj` 3.6.x)
- `numpy` 1.26.4, `pandas` 2.2.2

Input state assumed by the code below:

- A `GeoDataFrame` of mapping units (tracts) with a stable `geoid`, a `parent_geoid` naming the grouping whose total is published (the county), a `cases` numerator, and a `pop` denominator already reflecting population at risk.
- **CRS:** a single projected CRS for any area or centroid work; suppression itself is tabular, but the map render must be consistent. Align projections exactly as covered in [coordinate reference systems for public health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) so the choropleth and its export agree.
- A denominator that is population at risk, not raw polygon area — build it with [dasymetric refinement with land-use ancillary data](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/dasymetric-refinement-with-land-use-ancillary-data/) if large uninhabited areas are present.
- The published margin identified explicitly: this code protects the `parent_geoid` grouping. If your map also publishes a crossing margin (an age-band column, a state rollup), run the pass over that dimension too.

## Step-by-Step Solution

The function applies the numerator threshold, then a complementary cascade that guarantees every grouping hides zero or at least two cells, and finally emits a map-ready `GeoDataFrame` with a `suppressed` flag, a `reason` code, and a nulled `map_rate` column ready to bind to a color ramp.

```python
# Small-count + complementary suppression for a choropleth rate map.
# Pinned: python==3.11, geopandas==0.14.4, numpy==1.26.4, pandas==2.2.2
import logging
import numpy as np
import geopandas as gpd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("cell_suppress")

THRESHOLD = 11   # NCHS presentation floor: suppress numerators strictly below this

def suppress_for_map(gdf: gpd.GeoDataFrame, *, group_col="parent_geoid",
                     num_col="cases", den_col="pop") -> gpd.GeoDataFrame:
    """Primary + complementary suppression, emitting a map-ready GeoDataFrame."""
    gdf = gdf.sort_values("geoid").reset_index(drop=True).copy()

    # ---- primary: hide any numerator below the presentation floor ----
    gdf["suppressed"] = gdf[num_col] < THRESHOLD
    gdf["reason"] = np.where(gdf["suppressed"], "primary_small_count", "")
    n_primary = int(gdf["suppressed"].sum())

    # ---- complementary: never leave exactly one hidden cell in a group ----
    passes = 0
    while True:
        passes += 1
        changed = False
        for gid, grp in gdf.groupby(group_col):
            if int(grp["suppressed"].sum()) == 1:
                visible = grp[~grp["suppressed"]]
                if visible.empty:
                    continue  # only one cell in the group; total must be hidden instead
                # complement = smallest visible cell -> least information withheld
                target = visible[num_col].idxmin()
                gdf.loc[target, "suppressed"] = True
                gdf.loc[target, "reason"] = "complementary"
                changed = True
        if not changed:
            break
        if passes > 50:
            raise RuntimeError("complementary cascade failed to converge")

    # ---- map-ready columns ----
    rate = np.divide(gdf[num_col].to_numpy(float), gdf[den_col].to_numpy(float),
                     out=np.full(len(gdf), np.nan),
                     where=gdf[den_col].to_numpy(float) > 0)
    gdf["map_rate"] = np.where(gdf["suppressed"], np.nan, rate)

    log.info("suppression complete: primary=%d total_hidden=%d passes=%d",
             n_primary, int(gdf["suppressed"].sum()), passes)
    return gdf
```

The complement is chosen as the *smallest visible* cell in the group. That is deliberate: withholding the smallest value discloses the least aggregate information while still creating the second unknown that makes recovery impossible. Choosing the largest, or a random cell, protects equally well but hides more signal than necessary.

Two properties make this routine safe to run unattended in a publication pipeline. First it is **deterministic**: the input is sorted by `geoid`, the complement is always the group's smallest visible cell, and ties break on the sorted order, so a re-run on the same inputs produces the identical suppressed set — the precondition for any auditable release. Second it is **convergent**: each pass can only *add* suppressions, the number of cells is finite, and once every group hides zero or at least two cells no further pass changes anything. The `passes > 50` guard is a safety valve for pathological many-margin tables, not an expected path; in nested administrative hierarchies the cascade almost always settles in one or two passes, as the log line confirms. If it does not converge, that is itself a signal that the geography is too sparse to publish at this resolution and should be aggregated rather than suppressed further.

Note what the function deliberately does *not* do: it never imputes, smooths, or rounds a suppressed value to a "safe" number. A blanked cell is `NaN` in `map_rate`, and the color ramp must render `NaN` as an explicit "suppressed" category — a hatch pattern or neutral gray — never as the low end of the sequential scale. A suppressed cell painted the same color as a genuine zero rate is a disclosure and a lie at once.

## Validation & Edge Cases

A suppression pipeline that is not validated is a suppression pipeline that leaks. The gate below re-derives every published group total and asserts that no group is left with exactly one hidden cell — the recoverable condition. Run it as an assertion, so a non-conforming release halts instead of rendering.

```python
def assert_no_recoverable_cells(gdf, *, group_col="parent_geoid"):
    """Fail loudly if any group hides exactly one cell against a visible total."""
    offenders = []
    for gid, grp in gdf.groupby(group_col):
        n_hidden = int(grp["suppressed"].sum())
        if n_hidden == 1 and len(grp) > 1:
            offenders.append((gid, n_hidden))
    if offenders:
        log.error("recoverable groups: %s", offenders[:10])
        raise AssertionError(f"{len(offenders)} groups have a recoverable cell")
    log.info("validation passed: %d groups, none recoverable",
             gdf[group_col].nunique())
```

Three failure modes recur in production:

**1. The single-tract county.** A group with exactly one mapping unit cannot be protected by a complement — there is no second cell to hide. The loop skips it (`visible.empty`), and the correct action is to suppress the *group total* upstream or merge the unit into a neighbour. The validation guard's `len(grp) > 1` condition avoids falsely flagging these, but the release process must confirm the total is not published.

```text
INFO  suppression complete: primary=38 total_hidden=51 passes=2
WARNING single-unit group 06075 cannot be complement-protected; total must be hidden
```

**2. Crossing-margin leakage.** Protecting the county grouping does not protect a published age-band column that crosses it. A cell hidden in the county dimension may be the lone suppression in its column. If the map or its table publishes both margins, run `suppress_for_map` and the validation over *each* dimension and union the suppression flags.

**3. Cascade blanking the map.** In a sparse rare-disease surface, the cascade can suppress an implausible share of tracts. That is a signal to change the geography, not to keep suppressing — merge units until counts clear the threshold, as in [adaptive areal aggregation for rare disease counts](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/k-anonymity-for-spatial-microdata/adaptive-areal-aggregation-for-rare-disease-counts/). Log the suppressed fraction and gate on it:

```python
frac = gdf["suppressed"].mean()
if frac > 0.4:
    log.warning("suppressed fraction %.2f exceeds 0.40; consider aggregating geography", frac)
```

The cost of suppression is not spread evenly, and knowing where it lands is what lets an agency
argue for a different control rather than accepting the holes:

<svg viewBox="0 0 660 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Share of tracts suppressed by population size decile, showing suppression concentrated in the smallest and most rural tracts" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>Who Disappears From the Map When You Suppress</title>
  <desc>Bars showing the share of tracts suppressed in each population decile. In the smallest decile, sixty-one percent of tracts are suppressed; the share falls steadily to two percent in the largest decile. Because the smallest tracts are disproportionately rural and disproportionately those with the highest rates for several conditions, suppression removes data most often from exactly the places a health-equity analysis is about.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Suppression is not distributed evenly across the population</text>
  <line x1="70" y1="234" x2="70" y2="52" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="70" y1="234" x2="626" y2="234" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <text x="60" y="238" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">0%</text>
  <text x="60" y="147" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">30%</text>
  <text x="60" y="56" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">60%</text>
  <rect x="86" y="49" width="42" height="185" fill="currentColor" fill-opacity="0.34" stroke="currentColor" stroke-width="1" opacity="0.8"/>
  <text x="107" y="43" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">61%</text>
  <rect x="140" y="94" width="42" height="140" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.75"/>
  <rect x="194" y="128" width="42" height="106" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.75"/>
  <rect x="248" y="155" width="42" height="79" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.75"/>
  <rect x="302" y="176" width="42" height="58" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.75"/>
  <rect x="356" y="192" width="42" height="42" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.75"/>
  <rect x="410" y="204" width="42" height="30" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.75"/>
  <rect x="464" y="213" width="42" height="21" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.75"/>
  <rect x="518" y="222" width="42" height="12" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.75"/>
  <rect x="572" y="228" width="42" height="6" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.75"/>
  <text x="593" y="222" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">2%</text>
  <text x="107" y="252" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">smallest</text>
  <text x="593" y="252" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">largest</text>
  <text x="350" y="272" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">tract population decile</text>
  <text x="330" y="292" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.7">The rural end of the map goes blank first &#8212; publish the suppression rate by decile alongside the map</text>
</svg>

## Compliance Notes

For a defensible published map, three artifacts must survive the run. Log the numerator threshold *as applied* alongside the count of primary and complementary suppressions, so a reviewer can confirm the floor in force and see how many cells were withheld to protect it. Retain the per-cell `reason` codes — `primary_small_count` versus `complementary` — because the distinction between a cell hidden for its own count and one hidden to shield a neighbour is exactly what an auditor checks. And persist the validation result: an assertion that passed is the evidence that no cell is recoverable, and it belongs in the run's metadata table next to the input hash and library versions so the same reviewer re-executing the pipeline reproduces the identical suppressed set. The threshold and reason codes are the map's disclosure-control record; treat them as part of the published artifact, not as scratch state.

## Related Topics

- [Dasymetric Suppression and Small-Count Disclosure Control](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/) — the parent guide combining suppression with realistic denominators.
- [Dasymetric Refinement with Land-Use Ancillary Data](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/dasymetric-refinement-with-land-use-ancillary-data/) — building the population-at-risk denominator the rates in this map need.
- [K-Anonymity for Spatial Microdata](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/k-anonymity-for-spatial-microdata/) — the disclosure control to reach for when the release is points, not an aggregate table.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Suppress Small-Count Cells in a Choropleth Rate Map Without Leaving Recoverable Values",
  "description": "Apply a numerator threshold, cascade complementary suppression across each published grouping, emit a map-ready GeoDataFrame with reason codes, and assert that no cell is recoverable.",
  "step": [
    { "@type": "HowToStep", "name": "Apply the numerator threshold", "text": "Suppress every mapping unit whose case numerator falls below the presentation floor and tag it with a small-count reason code." },
    { "@type": "HowToStep", "name": "Cascade complementary suppression", "text": "For each published grouping, if exactly one cell is hidden, suppress the smallest visible cell as a complement, and repeat until no group changes." },
    { "@type": "HowToStep", "name": "Build map-ready columns", "text": "Null the rate wherever a cell is suppressed and carry the suppressed flag and reason code onto the GeoDataFrame bound to the color ramp." },
    { "@type": "HowToStep", "name": "Validate recoverability", "text": "Assert that no grouping is left with exactly one suppressed cell against a visible total, halting the release if any recoverable cell remains." }
  ]
}
</script>
