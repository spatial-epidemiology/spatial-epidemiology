---
title: "Crosswalking 2010 to 2020 Census Tracts for Trend Analysis"
description: "How to build a defensible tract crosswalk across a decennial boundary change, which tracts split, merge or shift, and how to keep a ten-year disease trend interpretable across the break."
slug: "crosswalking-2010-to-2020-census-tracts-for-trend-analysis"
type: "article"
breadcrumb: "2010 to 2020 Tract Crosswalk"
datePublished: "2026-08-09"
dateModified: "2026-08-09"
---
# Crosswalking 2010 to 2020 Census Tracts for Trend Analysis

Census tract boundaries are redrawn every decade, and roughly a quarter of them change. A ten-year disease trend computed on "tract 42003140100" is therefore not a trend for one place unless someone has checked, and the join that produces it succeeds silently either way. This guide, part of [Areal Interpolation & Boundary Harmonization](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/areal-interpolation-and-boundary-harmonization/), covers building the crosswalk, classifying each relationship, and reporting a trend across the break honestly.

## Problem Context & Constraints

Four relationships between vintages account for almost everything. A tract may be **unchanged**, keeping its geometry and usually its identifier. It may **split**, when population growth pushes it past the target size, producing two or more 2020 tracts inside one 2010 footprint. It may **merge**, when population loss brings neighbouring tracts under the floor. And it may be **redefined**, where the boundary moved without a clean split or merge — usually following a new road or a revised municipal line.

Identifiers do not reliably signal which happened. A split tract's children often carry suffixed identifiers, which is helpful; a redefined tract frequently keeps its identifier unchanged while its geometry moves, which is not. Joining on the identifier alone therefore produces a trend series that mixes places, and the mixing concentrates in fast-growing and fast-declining areas — precisely where a genuine incidence change is most plausible and most consequential.

The workable constraint is that the Census Bureau publishes block-level relationship files, and blocks are stable enough within a decade to serve as the common currency. Any 2010 tract and any 2020 tract can both be expressed as sets of 2020 blocks, and the crosswalk falls out of that.

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Four relationships between 2010 and 2020 census tracts: unchanged, split, merged and redefined" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>The Four Ways a Tract Changes Between Vintages</title>
  <desc>Four pairs of before-and-after shapes. An unchanged tract keeps the same footprint and identifier. A split tract becomes two 2020 tracts inside the same footprint, with suffixed identifiers. Two merged tracts become one. A redefined tract keeps its identifier while its boundary moves to follow a new road, which is the case an identifier join cannot detect.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Only the last one is invisible to an identifier join</text>
  <text x="94" y="52" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">unchanged</text>
  <text x="264" y="52" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">split</text>
  <text x="434" y="52" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">merged</text>
  <text x="604" y="52" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">redefined</text>
  <text x="30" y="94" text-anchor="end" font-size="9" font-weight="700" fill="currentColor" opacity="0.8">2010</text>
  <text x="30" y="192" text-anchor="end" font-size="9" font-weight="700" fill="currentColor" opacity="0.8">2020</text>
  <rect x="40" y="66" width="108" height="56" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.4" opacity="0.75"/>
  <text x="94" y="99" text-anchor="middle" font-size="9" fill="currentColor">1401.00</text>
  <rect x="40" y="164" width="108" height="56" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.4" opacity="0.75"/>
  <text x="94" y="197" text-anchor="middle" font-size="9" fill="currentColor">1401.00</text>
  <rect x="210" y="66" width="108" height="56" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.4" opacity="0.75"/>
  <text x="264" y="99" text-anchor="middle" font-size="9" fill="currentColor">1402.00</text>
  <rect x="210" y="164" width="52" height="56" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.4" opacity="0.8"/>
  <text x="236" y="197" text-anchor="middle" font-size="8" fill="currentColor">1402.01</text>
  <rect x="266" y="164" width="52" height="56" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.4" opacity="0.8"/>
  <text x="292" y="197" text-anchor="middle" font-size="8" fill="currentColor">1402.02</text>
  <rect x="380" y="66" width="52" height="56" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.4" opacity="0.8"/>
  <text x="406" y="99" text-anchor="middle" font-size="8" fill="currentColor">1403</text>
  <rect x="436" y="66" width="52" height="56" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.4" opacity="0.8"/>
  <text x="462" y="99" text-anchor="middle" font-size="8" fill="currentColor">1404</text>
  <rect x="380" y="164" width="108" height="56" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.4" opacity="0.75"/>
  <text x="434" y="197" text-anchor="middle" font-size="9" fill="currentColor">1403.00</text>
  <rect x="550" y="66" width="108" height="56" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.4" opacity="0.75"/>
  <text x="604" y="99" text-anchor="middle" font-size="9" fill="currentColor">1405.00</text>
  <path d="M574,164 L682,164 L682,220 L550,220 Z" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.6" opacity="0.85"/>
  <text x="616" y="197" text-anchor="middle" font-size="9" fill="currentColor">1405.00</text>
  <text x="350" y="258" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Same identifier, different place &#8212; and the join reports a clean match</text>
  <text x="350" y="280" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">which is why the crosswalk has to be built from geometry, not from the identifier</text>
</svg>

## Prerequisites

- 2010 and 2020 tract boundary files for the study area, both valid and in a common equal-area CRS
- A **2020 census block layer with population**, which is the common currency for the transfer
- `python` 3.11, `geopandas` 1.0.1, `pandas` 2.2.2, `numpy` 1.26.4
- Case counts by 2010 tract for the historical periods, and by 2020 tract thereafter — or, better, the geocoded points, in which case skip to re-aggregation

## Step-by-Step Solution

```python
# Build and classify a 2010-to-2020 tract crosswalk through 2020 blocks.
# Pinned: geopandas==1.0.1, pandas==2.2.2, numpy==1.26.4
import logging
import numpy as np
import pandas as pd
import geopandas as gpd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("interp.vintage")

EQUAL_AREA = "EPSG:5070"


def tract_crosswalk(t2010: gpd.GeoDataFrame, t2020: gpd.GeoDataFrame,
                    blocks: gpd.GeoDataFrame, pop_col: str = "pop20") -> pd.DataFrame:
    """Population-weighted fractions from each 2010 tract to each 2020 tract."""
    a = t2010.to_crs(EQUAL_AREA)[["geoid10", "geometry"]]
    b = t2020.to_crs(EQUAL_AREA)[["geoid20", "geometry"]]
    blk = blocks.to_crs(EQUAL_AREA).copy()
    blk["geometry"] = blk.geometry.representative_point()

    blk = gpd.sjoin(blk, a, how="left", predicate="within").drop(columns="index_right")
    blk = gpd.sjoin(blk, b, how="left", predicate="within").drop(columns="index_right")

    unassigned = blk["geoid10"].isna() | blk["geoid20"].isna()
    if unassigned.any():
        log.warning("%d blocks (%.0f people) fell outside one of the vintages",
                    int(unassigned.sum()), float(blk.loc[unassigned, pop_col].sum()))

    cw = (blk.dropna(subset=["geoid10", "geoid20"])
             .groupby(["geoid10", "geoid20"])[pop_col].sum().reset_index())
    tot = cw.groupby("geoid10")[pop_col].transform("sum")
    cw["w"] = np.where(tot > 0, cw[pop_col] / tot, 0.0)
    return cw[["geoid10", "geoid20", "w"]]


def classify_relationship(cw: pd.DataFrame, thresh: float = 0.98) -> pd.DataFrame:
    """Label each 2010 tract as unchanged, split, merged or redefined.

    `thresh` is the fraction of population that must stay together for a pair to
    count as a clean one-to-one relationship. It is deliberately below 1.0: a
    handful of people moving across a boundary is a digitisation artefact, not a
    redefinition."""
    fan_out = cw.groupby("geoid10")["geoid20"].nunique()
    fan_in = cw.groupby("geoid20")["geoid10"].nunique()
    top = cw.sort_values("w").groupby("geoid10").tail(1).set_index("geoid10")

    rel = pd.DataFrame(index=fan_out.index)
    rel["n_targets"] = fan_out
    rel["best_w"] = top["w"]
    rel["best_target"] = top["geoid20"]
    rel["n_sources_of_best"] = rel["best_target"].map(fan_in)

    rel["relationship"] = np.select(
        [
            (rel["best_w"] >= thresh) & (rel["n_sources_of_best"] == 1),
            (rel["best_w"] < thresh) & (rel["n_targets"] > 1),
            (rel["best_w"] >= thresh) & (rel["n_sources_of_best"] > 1),
        ],
        ["unchanged", "split", "merged"],
        default="redefined",
    )
    log.info("relationships: %s", rel["relationship"].value_counts().to_dict())
    return rel


def harmonize_series(counts_2010_tracts: pd.DataFrame, cw: pd.DataFrame,
                     value_col: str = "cases") -> pd.DataFrame:
    """Express a pre-2020 count series on 2020 tract geography."""
    m = cw.merge(counts_2010_tracts, on="geoid10", how="left")
    m[value_col] = m[value_col].fillna(0.0) * m["w"]
    out = m.groupby("geoid20")[value_col].sum().reset_index()
    src, tgt = counts_2010_tracts[value_col].sum(), out[value_col].sum()
    assert abs(src - tgt) < 1e-6 * max(1.0, src), f"conservation failed: {src} != {tgt}"
    log.info("harmonized %.0f cases from %d 2010 tracts onto %d 2020 tracts",
             tgt, counts_2010_tracts["geoid10"].nunique(), out["geoid20"].nunique())
    return out
```

Harmonize forward, onto the newer geography, rather than backward. The newer vintage is the one future data will arrive on, so harmonizing forward means the transformation is applied once to a fixed historical archive rather than repeatedly to every incoming period.

## Validation & Edge Cases

**1. Reconcile the relationship counts against expectation.** Roughly 70–80% of tracts are typically unchanged in a decennial revision, with splits outnumbering merges in growing regions. A run reporting 40% redefined almost certainly has a CRS or validity problem rather than an unusually turbulent county:

```text
INFO relationships: {'unchanged': 682, 'split': 141, 'merged': 38, 'redefined': 47}
WARNING 214 blocks (1,882 people) fell outside one of the vintages
INFO harmonized 18,442 cases from 908 2010 tracts onto 972 2020 tracts
```

**2. Investigate blocks outside a vintage.** Coastal and riverine boundaries are refined between vintages, so a small number of blocks legitimately fall outside the older tract layer. A large number indicates a mismatched extent — a state file joined to a county study area, for instance.

**3. Do not harmonize the denominator from the same crosswalk.** The 2020 population is published on 2020 tracts already; use it directly. Running it through the crosswalk backwards and forwards introduces error into a number that was exact.

**4. Watch what harmonization does to variance.** A split tract's historical count is divided between its children in fixed proportion, so the two children's historical series are perfectly correlated by construction. Any spatial statistic that treats them as independent observations — including the neighbour-based tests in [Global & Local Moran's I Implementation](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/) — is working with fewer effective observations than it thinks.

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A tract-level trend series before and after harmonization, showing the artificial discontinuity that a vintage change introduces" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>The Discontinuity a Vintage Change Creates</title>
  <desc>A tract's case count plotted over ten years. Joined naively on the identifier, the series drops sharply at 2020 because the tract split and only one child kept the original identifier. Harmonized onto 2020 geography, the series is continuous and shows a gentle rise. The naive series would be read as a fifty-eight percent decline in incidence; nothing about the disease changed.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">A 58% &#8220;decline&#8221; that is a boundary change</text>
  <rect x="89" y="52" width="1.6" height="184" fill="currentColor" opacity="0.55"/>
  <rect x="90" y="235" width="560" height="1.6" fill="currentColor" opacity="0.55"/>
  <text x="80" y="240" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">0</text>
  <text x="80" y="148" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">30</text>
  <text x="80" y="60" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">60</text>
  <text x="48" y="146" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor" transform="rotate(-90 48 146)">cases</text>
  <rect x="399" y="52" width="1.6" height="184" fill="currentColor" opacity="0.5"/>
  <text x="408" y="66" font-size="9" font-weight="700" fill="currentColor" opacity="0.85">2020 boundaries adopted</text>
  <path d="M110,150 L168,146 L226,142 L284,138 L342,134 L400,130 L458,196 L516,193 L574,190 L630,188" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.9"/>
  <path d="M110,150 L168,146 L226,142 L284,138 L342,134 L400,130 L458,126 L516,122 L574,118 L630,114" fill="none" stroke="currentColor" stroke-width="1.9" opacity="0.6" stroke-dasharray="7 4"/>
  <text x="560" y="212" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">joined on identifier</text>
  <text x="548" y="102" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">harmonized onto 2020 tracts</text>
  <text x="110" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">2016</text>
  <text x="400" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">2021</text>
  <text x="630" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">2025</text>
  <text x="350" y="282" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">The break lands exactly on the vintage change, which is the diagnostic signature</text>
</svg>

**5. Sanity-check the break.** Plot the county total on both bases across the changeover. The county is stable across a tract revision, so its total must be continuous; a step in the county total means the crosswalk itself is wrong, not the tracts.

**6. Decide what to do with tracts that did not exist.** New tracts carved from previously
unpopulated land have no 2010 predecessor with meaningful population, so their harmonized history
is zero — which is correct in the sense that nobody lived there, and misleading in a trend chart
that shows a rise from nothing. Mark them, and consider starting their series at first
habitation rather than at the series start.

**7. Verify the crosswalk against the Census Bureau's own relationship file where one exists.** For
US tracts a published block relationship file is available, and comparing your derived fractions
against it is a strong check: material disagreement usually means a boundary file of the wrong
vintage or an extent mismatch, both of which are easier to find now than after the series is
published.

**8. Apply the same crosswalk to every variable in the series.** Using population weighting for
cases and area weighting for a covariate produces a rate whose numerator and denominator live on
subtly different geographies. One crosswalk, applied uniformly, is the only version that composes.

The relationship counts from a real state file show where the attention belongs:

<svg viewBox="0 0 660 276" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Relationship classification for 908 tracts between two census vintages" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>Share of Tracts by Relationship Type</title>
  <desc>Relationship classification for 908 tracts in one state. Seventy-five percent are unchanged, sixteen percent split, four percent merged and five percent redefined. The redefined group is small and carries most of the risk, because those tracts keep their identifier while their geometry moves, so an identifier-based join silently mixes places for exactly those forty-seven tracts.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">908 tracts, and the risk is in the smallest group</text>
  <rect x="30" y="52" width="580" height="42" rx="4" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.2" opacity="0.8"/>
  <text x="320" y="79" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">unchanged &#183; 682 &#183; 75%</text>
  <rect x="30" y="102" width="124" height="42" rx="4" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.2" opacity="0.8"/>
  <text x="166" y="129" font-size="10.5" font-weight="700" fill="currentColor">split &#183; 141 &#183; 16%</text>
  <rect x="30" y="152" width="31" height="42" rx="4" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.2" opacity="0.8"/>
  <text x="73" y="179" font-size="10.5" font-weight="700" fill="currentColor">merged &#183; 38 &#183; 4%</text>
  <rect x="30" y="202" width="39" height="42" rx="4" fill="currentColor" fill-opacity="0.45" stroke="currentColor" stroke-width="1.5" opacity="0.9"/>
  <text x="81" y="222" font-size="10.5" font-weight="700" fill="currentColor">redefined &#183; 47 &#183; 5%</text>
  <text x="81" y="238" font-size="9" fill="currentColor" opacity="0.8">identifier unchanged, geometry moved</text>
  <text x="330" y="266" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.7">An identifier join is correct for 96% of tracts and silently wrong for the rest</text>
</svg>

## Compliance Notes

- **Publish the vintage with every tract-level figure.** "Tract 1402.01, 2020 vintage" is unambiguous; the bare identifier is not, and the ambiguity is invisible to a reader.
- **Persist the crosswalk table alongside the harmonized series**, since regenerating it later from re-downloaded boundary files may not reproduce the same fractions.
- **Flag harmonized values as derived.** A pre-2020 count on 2020 geography was distributed, not observed, and it must not share a column with observed post-2020 counts.
- **Re-run the disclosure review on harmonized outputs.** Splitting a historical count across two children can push both below a suppression threshold that the parent cleared, as covered in [Small-Count Cell Suppression in Rate Maps](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/small-count-cell-suppression-in-rate-maps/).

## Related Topics

- [Areal Interpolation & Boundary Harmonization](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/areal-interpolation-and-boundary-harmonization/) — the parent guide covering weighting methods and the conservation gate.
- [Allocating ZIP Code Case Counts to Census Tracts](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/areal-interpolation-and-boundary-harmonization/allocating-zip-code-case-counts-to-census-tracts/) — the same machinery applied to crossing rather than nested geographies.
- [Detecting Coordinate Drift Between Geocoding Vintages](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/geocoding-quality-and-address-standardization/detecting-coordinate-drift-between-geocoding-vintages/) — the companion break, where the case moves rather than the boundary.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Crosswalk 2010 to 2020 census tracts for a disease trend series",
  "description": "Build a population-weighted tract crosswalk through census blocks, classify each tract as unchanged, split, merged or redefined, and harmonize a historical series onto the newer geography.",
  "step": [
    { "@type": "HowToStep", "name": "Assemble both vintages and a block layer", "text": "Load 2010 and 2020 tract boundaries and a 2020 census block layer with population, reprojecting all three to a common equal-area CRS." },
    { "@type": "HowToStep", "name": "Build the crosswalk through blocks", "text": "Assign block representative points to a tract in each vintage and cross-tabulate block population to obtain the fraction of each 2010 tract falling in each 2020 tract." },
    { "@type": "HowToStep", "name": "Classify each relationship", "text": "Label tracts unchanged, split, merged or redefined from the fan-out, fan-in and largest-fraction statistics, using a threshold slightly below one so digitisation artefacts are not mistaken for redefinitions." },
    { "@type": "HowToStep", "name": "Harmonize forward onto the newer geography", "text": "Apply the crosswalk to historical counts to express them on 2020 tracts, asserting conservation of the total, and take the denominator directly from the published 2020 figures." },
    { "@type": "HowToStep", "name": "Verify the break disappears", "text": "Plot the county total on both bases across the changeover; a step in the county total indicates a crosswalk error rather than a tract-level change." }
  ]
}
</script>
